import { Plugin } from '@opencode/plugin'
import { z } from 'zod'
import { createHush } from './hush.js'
import { projectEnv } from './env.js'
import { Hush, request } from './rpc.js'

export default Plugin.define({
  id: 'oc-hush',
  async setup(ctx) {
    const minutes = ctx.options.ttlMinutes ?? 15
    if (typeof minutes !== 'number' || !(minutes >= 0 && minutes <= 1440)) throw new Error('oc-hush: ttlMinutes must be a number from 0 to 1440.')
    const allowSave = ctx.options.allowSave ?? true
    if (typeof allowSave !== 'boolean') throw new Error('oc-hush: allowSave must be true or false.')
    const lifetime = minutes ? `valid for ${minutes} minute${minutes === 1 ? '' : 's'}` : 'valid for one use'
    let registration: Awaited<ReturnType<typeof ctx.rpc.register<typeof Hush>>> | undefined
    // With allowSave: false the project's .env is never read or written, so no saved credential is reused.
    const env = allowSave ? projectEnv(ctx.location.directory) : undefined
    const hush = createHush(change => void registration?.events.emit('changed', change).catch(() => {}), minutes * 60_000, env)
    if (env) await ctx.shell.hook('create.before', env.inject)
    // The session and its ancestors, so requests made by subagents surface in the session the user is looking at.
    const lineage = async (sessionID: string) => {
      const ids = [sessionID]
      while (ids.length < 16) {
        const parent = await ctx.session.get({ sessionID: ids[ids.length - 1] }).then(info => info.parentID, () => undefined)
        if (!parent || ids.includes(parent)) break
        ids.push(parent)
      }
      return ids
    }
    registration = await ctx.rpc.register(Hush, {
      pending: async input => hush.pending(input.sessionID),
      reply: async input => hush.reply(input.id, input.secret, input.saveAs, input.envFile),
      forget: async input => hush.forget(input.sessionID),
    })
    // Every tool result passes through here before the model sees it, so a command that prints a credential, or an
    // encoding of it, shows the model a placeholder instead.
    await ctx.tool.hook('execute.after', call => {
      if (call.status === 'completed') call.result = hush.redact(call.result)
      if (call.status === 'error') {
        const error = call.error
        const message = hush.redact(error.message)
        // Tool errors are schema classes; rebuild one with the redacted message.
        if (message !== error.message) call.error = new (error.constructor as new (fields: { message: string }) => typeof error)({ message })
      }
      hush.used(JSON.stringify(call.input ?? ''))
    })
    await ctx.tool.transform(editor => {
      editor.namespace({ name: 'hush', description: 'Request credentials privately for shell commands. Never ask for credentials in chat.' })
      editor.add({
        name: 'request_secret',
        options: { namespace: 'hush' },
        description: [
          'Ask the user for a credential through a private prompt OpenCode shows them; wait for the result, and do not tell them to run a command. Never ask the user to paste a credential into chat.',
          ...(env ? ['Suggest envName. Omit envFile unless the user requests a specific .env file like .env.dev. For a saved credential, returns { envName }; reference that exact variable in the project shell command, e.g. GH_TOKEN="$GH_TOKEN" gh repo list. Hush supplies it. Do not read credential files.'] : []),
          `Otherwise returns { file }, ${lifetime}. Use it inside the command, e.g. GH_TOKEN="$(cat '<file>')" gh repo list. Never print or copy credentials.`,
        ].join(' '),
        input: request,
        output: z.union([z.object({ file: z.string() }), z.object({ envName: z.string() })]),
        execute: async (input, context) => {
          const output = await hush.request({ ...input, sessionID: context.sessionID }, context.signal, await lineage(context.sessionID))
          return { output, content: JSON.stringify(output) }
        },
      })
    })
    return () => hush.dispose()
  },
})
