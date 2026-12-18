import { expect, test } from 'bun:test'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { projectEnv } from '../src/env.js'
import { createHush } from '../src/hush.js'

const input = { label: 'GitHub token', envName: 'GH_TOKEN', sessionID: 'test' }
const secret = 'dummy#test=credential'

function fixture() {
  const cwd = mkdtempSync(join(tmpdir(), 'hush-test-'))
  execFileSync('git', ['init', '-q'], { cwd })
  writeFileSync(join(cwd, '.gitignore'), '.env\n')
  const file = join(cwd, '.env')
  writeFileSync(file, 'OTHER_KEY=existing')
  return { cwd, file, [Symbol.dispose]: () => rmSync(cwd, { recursive: true, force: true }) }
}

test('only an explicit save persists, and a fresh instance can use and redact the edited name', async () => {
  using dir = fixture()
  const signal = new AbortController().signal
  const hush = createHush(undefined, 0, projectEnv(dir.cwd))
  const temporary = hush.request(input, signal)
  const id = hush.pending('test')[0].id
  hush.reply(id, secret)
  expect(await temporary).toHaveProperty('file')
  expect(hush.reply(id, secret, 'GH_TOKEN')).toEqual({ accepted: false })
  expect(readFileSync(dir.file, 'utf8')).toBe('OTHER_KEY=existing')
  const request = hush.request(input, signal)
  const envName = 'CUSTOM_TOKEN'
  hush.reply(hush.pending('test')[0].id, secret, envName)
  expect(await request).toEqual({ envName })
  hush.dispose()
  expect(statSync(dir.file).mode & 0o777).toBe(0o600)
  const project = projectEnv(dir.cwd)
  const next = createHush(undefined, 0, project)
  expect(next.redact(secret)).toBe('[redacted by Hush]')
  expect(await next.request({ ...input, envName }, signal)).toEqual({ envName })
  const env = {}
  const command = 'printf %s "$CUSTOM_TOKEN"'
  project.inject({ cwd: tmpdir(), command, env })
  project.inject({ cwd: dir.cwd, command: 'printenv', env })
  expect(env).toEqual({})
  project.inject({ cwd: dir.cwd, command, env })
  expect(env).toEqual({ CUSTOM_TOKEN: secret })
  const output = execFileSync('/bin/sh', ['-c', command], { cwd: dir.cwd, env, encoding: 'utf8' })
  expect(next.redact(output)).toBe('[redacted by Hush]')
  next.dispose()
})

test('the request fixes the destination and reuse is scoped to that filename', async () => {
  using dir = fixture()
  writeFileSync(join(dir.cwd, '.gitignore'), '.env\n.env.dev\n.env.local\n')
  const signal = new AbortController().signal
  const hush = createHush(undefined, 0, projectEnv(dir.cwd))
  for (const envFile of ['../.env', '.env/../.env', '.gitignore', '']) {
    await expect(hush.request({ ...input, envFile }, signal)).rejects.toThrow('project root')
  }
  const pending = hush.request({ ...input, envFile: '.env.dev' }, signal)
  const [item] = hush.pending('test')
  expect(item.envFile).toBe('.env.dev')
  expect(hush.reply(item.id, secret, input.envName, '.env.local')).toHaveProperty('error')
  expect(hush.reply(item.id, secret, input.envName)).toEqual({ accepted: true })
  expect(await pending).toEqual({ envName: input.envName })
  expect(readFileSync(dir.file, 'utf8')).toBe('OTHER_KEY=existing')
  expect(readFileSync(join(dir.cwd, '.env.dev'), 'utf8')).toContain(secret)
  hush.dispose()
  const project = projectEnv(dir.cwd)
  const next = createHush(undefined, 0, project)
  expect(next.redact(secret)).toBe('[redacted by Hush]')
  expect(await next.request({ ...input, envFile: '.env.dev' }, signal)).toEqual({ envName: input.envName })
  const env = {}
  project.inject({ command: 'echo "$GH_TOKEN"', cwd: dir.cwd, env })
  expect(env).toEqual({ GH_TOKEN: secret })
  const defaultRequest = next.request(input, signal)
  const [fallback] = next.pending('test')
  expect(fallback.envFile).toBe('.env')
  expect(next.reply(fallback.id, secret, input.envName)).toHaveProperty('error')
  next.reply(fallback.id)
  await expect(defaultRequest).rejects.toThrow('declined')
  next.dispose()
})

test('without a project env, the suggested name is dropped and saves are refused', async () => {
  using dir = fixture()
  const hush = createHush(undefined, 0)
  const request = hush.request({ ...input, envFile: '.env.dev' }, new AbortController().signal)
  const [pending] = hush.pending('test')
  expect(pending.saveable).toBe(false)
  expect(pending.envName).toBeUndefined()
  expect(pending.envFile).toBeUndefined()
  expect(hush.reply(pending.id, secret, 'GH_TOKEN')).toEqual({ accepted: false, error: 'Saving to .env is turned off for this project.' })
  expect(hush.pending('test')).toHaveLength(1)
  hush.reply(pending.id, secret)
  expect(await request).toHaveProperty('file')
  expect(readFileSync(dir.file, 'utf8')).toBe('OTHER_KEY=existing')
  hush.dispose()
})

test('unsafe saves keep the request open without overwriting the file', async () => {
  using dir = fixture()
  const hush = createHush(undefined, 0, projectEnv(dir.cwd))
  const request = hush.request(input, new AbortController().signal)
  const id = hush.pending('test')[0].id
  for (const name of ['OTHER_KEY', 'PATH', 'X\nOTHER_KEY', '']) {
    expect(hush.reply(id, secret, name)).toHaveProperty('error')
  }
  execFileSync('git', ['add', '-f', '.env'], { cwd: dir.cwd })
  expect(hush.reply(id, secret, 'GH_TOKEN')).toHaveProperty('error')
  expect(readFileSync(dir.file, 'utf8')).toBe('OTHER_KEY=existing')
  execFileSync('git', ['rm', '-q', '-f', '.env'], { cwd: dir.cwd })
  symlinkSync('.gitignore', dir.file)
  expect(hush.reply(id, secret, 'GH_TOKEN')).toHaveProperty('error')
  expect(readFileSync(dir.file, 'utf8')).toBe('.env\n')
  hush.reply(id)
  await expect(request).rejects.toThrow('declined')
  hush.dispose()
})
