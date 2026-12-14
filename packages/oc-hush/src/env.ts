import { spawnSync } from 'node:child_process'
import { closeSync, constants, fchmodSync, fstatSync, lstatSync, openSync, readFileSync, writeFileSync } from 'node:fs'
import { join, relative, isAbsolute, sep } from 'node:path'
import { parseEnv } from 'node:util'

// Keep agent suggestions away from shell controls such as PATH and NODE_OPTIONS.
const credentialName = /^(?=.{1,80}$)[A-Z][A-Z0-9_]*_(?:KEY|TOKEN|SECRET|PASSWORD|CREDENTIALS?|PAT|DSN|URL|ID)$/
const maxBytes = 1024 * 1024

export function projectEnv(directory: string) {
  const path = join(directory, '.env')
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
  refresh()

  return {
    saved,
    refresh,
    save(name: string, value: string) {
      if (!credentialName.test(name)) return 'Use a name like GH_TOKEN or STRIPE_API_KEY.'
      if (!/^[!-~]+$/.test(value) || /['\\$]/.test(value)) return 'This credential needs escaping. Use it temporarily instead.'
      // check-ignore also rejects tracked files, even if a later rule ignores them.
      const git = spawnSync('git', ['check-ignore', '-q', '--', '.env'], { cwd: directory, stdio: 'ignore' })
      if (git.status !== 0) return 'Save requires a Git-ignored, untracked .env in this project.'
      try {
        const fd = open(true)
        try {
          const source = readFileSync(fd, 'utf8')
          if (new RegExp(`^\\s*(?:export\\s+)?${name}\\s*[=:]`, 'im').test(source)) return `${name} already exists in .env. Hush won't overwrite it.`
          const newline = source.includes('\r\n') ? '\r\n' : '\n'
          const line = `${source && !source.endsWith('\n') ? newline : ''}${name}='${value}' # oc-hush${newline}`
          if (Buffer.byteLength(source + line) > maxBytes) return 'The .env file would exceed 1 MB.'
          if (parseEnv(source + line)[name] !== value) return 'Check the quoting in .env before saving.'
          fchmodSync(fd, 0o600)
          writeFileSync(fd, line)
          saved.set(name, value)
        } finally { closeSync(fd) }
      } catch { return 'Could not safely write .env. Check the file and its permissions.' }
    },
    inject({ command, cwd, env }: { command: string; cwd: string; env: Record<string, string | undefined> }) {
      const rel = relative(directory, cwd)
      if (isAbsolute(rel) || rel.split(sep)[0] === '..') return
      for (const [name, value] of refresh()) {
        if (new RegExp(`(?:\\$\\{?|\\$env:|%|process\\.env\\.)${name}\\b`).test(command)) env[name] = value
      }
    },
  }
}
