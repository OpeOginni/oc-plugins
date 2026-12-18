import { spawnSync } from 'node:child_process'
import { closeSync, constants, fchmodSync, fstatSync, lstatSync, openSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, relative, isAbsolute, sep } from 'node:path'
import { parseEnv } from 'node:util'

// Keep agent suggestions away from shell controls such as PATH and NODE_OPTIONS.
const credentialName = /^(?=.{1,80}$)[A-Z][A-Z0-9_]*_(?:KEY|TOKEN|SECRET|PASSWORD|CREDENTIALS?|PAT|DSN|URL|ID)$/
const maxBytes = 1024 * 1024

export const envFilename = /^(?=.{1,80}$)\.env(?:\.[a-zA-Z0-9_-]+)*$/

function envFile(directory: string, file: string) {
  const path = join(directory, file)
  const { O_RDONLY, O_RDWR, O_APPEND, O_CREAT, O_NOFOLLOW, O_NONBLOCK } = constants
  const open = (write: boolean) => {
    if (!O_NOFOLLOW && lstatSync(path, { throwIfNoEntry: false })?.isSymbolicLink()) throw new Error('Unsafe .env link')
    const fd = openSync(path, (write ? O_RDWR | O_APPEND | O_CREAT : O_RDONLY) | O_NOFOLLOW | O_NONBLOCK, 0o600)
    const stat = fstatSync(fd)
    if (!stat.isFile() || stat.nlink !== 1 || stat.size > maxBytes) {
      closeSync(fd)
      throw new Error('Unsafe .env file')
    }
    return fd
  }
  const read = () => {
    const fd = open(false)
    try { return readFileSync(fd, 'utf8') } finally { closeSync(fd) }
  }
  const saved = new Map<string, string>()
  const refresh = () => {
    saved.clear()
    try {
      const source = read()
      const parsed = parseEnv(source)
      for (const [, name, value] of source.matchAll(/^(\w+)='([!-~]+)' # oc-hush\r?$/gm)) {
        if (credentialName.test(name) && parsed[name] === value) saved.set(name, value)
      }
    } catch { /* Missing or unsafe files provide no credentials. */ }
    return saved
  }
  return {
    saved,
    refresh,
    save(name: string, value: string) {
      if (!credentialName.test(name)) return 'Use a name like GH_TOKEN or STRIPE_API_KEY.'
      if (!/^[!-~]+$/.test(value) || /['\\$]/.test(value)) return 'This credential needs escaping. Use it temporarily instead.'
      // check-ignore also rejects tracked files, even if a later rule ignores them.
      const git = spawnSync('git', ['check-ignore', '-q', '--', file], { cwd: directory, stdio: 'ignore' })
      if (git.status !== 0) return `Save requires a Git-ignored, untracked ${file} in this project.`
      try {
        const fd = open(true)
        try {
          const source = readFileSync(fd, 'utf8')
          if (new RegExp(`^\\s*(?:export\\s+)?${name}\\s*[=:]`, 'im').test(source)) return `${name} already exists in ${file}. Hush won't overwrite it.`
          const newline = source.includes('\r\n') ? '\r\n' : '\n'
          const line = `${source && !source.endsWith('\n') ? newline : ''}${name}='${value}' # oc-hush${newline}`
          if (Buffer.byteLength(source + line) > maxBytes) return `${file} would exceed 1 MB.`
          if (parseEnv(source + line)[name] !== value) return `Check the quoting in ${file} before saving.`
          fchmodSync(fd, 0o600)
          writeFileSync(fd, line)
          saved.set(name, value)
        } finally { closeSync(fd) }
      } catch { return `Could not safely write ${file}. Check the file and its permissions.` }
    },
  }
}

export function projectEnv(directory: string) {
  const files = new Map<string, ReturnType<typeof envFile>>()
  // The shell hook sees variable names, but no session or filename. Never guess between duplicates.
  const refresh = () => {
    const sources = new Map<string, { file: string; value: string } | undefined>()
    // Another OpenCode instance may have created a file since the last command.
    try {
      for (const file of readdirSync(directory)) {
        if (envFilename.test(file) && !files.has(file)) files.set(file, envFile(directory, file))
      }
    } catch { /* Keep refreshing known files if directory listing is unavailable. */ }
    for (const [file, store] of files) {
      for (const [name, value] of store.refresh()) sources.set(name, sources.has(name) ? undefined : { file, value })
    }
    return sources
  }
  files.set('.env', envFile(directory, '.env'))
  refresh()
  return {
    *secrets() {
      for (const store of files.values()) yield* store.saved.values()
    },
    has(name: string, file = '.env') {
      return refresh().get(name)?.file === file
    },
    save(name: string, value: string, file = '.env') {
      if (!envFilename.test(file)) return 'Use .env or a filename like .env.dev in the project root.'
      const sources = refresh()
      if (sources.has(name) && sources.get(name)?.file !== file) return 'Hush already uses this name in another file. Choose a different variable.'
      const store = files.get(file) ?? envFile(directory, file)
      const error = store.save(name, value)
      if (!error) files.set(file, store)
      return error
    },
    inject({ command, cwd, env }: { command: string; cwd: string; env: Record<string, string | undefined> }) {
      const rel = relative(directory, cwd)
      if (isAbsolute(rel) || rel.split(sep)[0] === '..') return
      for (const [name, source] of refresh()) {
        if (source && new RegExp(`(?:\\$\\{?|\\$env:|%|process\\.env\\.)${name}\\b`).test(command)) env[name] = source.value
      }
    },
  }
}
