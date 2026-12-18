const plugin = require('@opencode/plugin')
const ui = require('@opencode/ui')

module.exports = plugin.defineWindow(ctx => {
  const sessions = ctx.GetService('Sessions')
  const server = ctx.GetService('Server')
  const dialog = ctx.GetService('Dialog')
  const toast = ctx.GetService('Toast')
  const notifications = ctx.GetService('Notifications')
  const secret = ctx.CreateEditor()
  const name = ctx.CreateEditor()
  const changed = ctx.CreateSignal()
  let save = false
  let busy = false
  let error = ''
  let generation = 0
  /** @type {Session | null | undefined} */
  let session
  /** @type {{ id: string, label: string, envName?: string, envFile?: string, saveable?: boolean } | undefined} */
  let pending

  /** @param {Session} target @param {string} method @param {object} input */
  async function rpc(target, method, input) {
    const response = await server.RpcAsync('oc-hush', method, input, {
      server: target.serverId, directory: target.directory,
    })
    if (!response.ok) throw new Error('Hush RPC failed')
    return response.json.output
  }

  // Older servers don't send `saveable`; treat those as saveable.
  const saveable = () => pending?.saveable !== false

  function reset() {
    secret.SetText('')
    name.SetText('')
    save = busy = false
    error = ''
    changed.Fire()
  }

  function open() {
    if (!pending) return
    reset()
    name.SetText(pending.envName ?? '')
    dialog.Open('request')
    secret.Focus()
  }

  async function refresh() {
    const target = sessions.Routed()
    const current = ++generation
    if (session?.id !== target?.id || session?.serverId !== target?.serverId || session?.directory !== target?.directory) {
      if (dialog.IsOpen('request')) dialog.Close()
      session = target
      pending = undefined
      reset()
    }
    if (!target) return
    try {
      const items = await rpc(target, 'pending', { sessionID: target.id })
      if (current !== generation || pending?.id === items[0]?.id) return
      if (dialog.IsOpen('request')) dialog.Close()
      pending = items[0]
      reset()
      if (pending && !dialog.AnyOpen()) open()
    } catch {
      if (current === generation && pending) toast.Error('Could not reach Hush.')
    }
  }

  /** @param {boolean} approve */
  async function reply(approve) {
    if (!pending || !session || busy) return
    const id = pending.id
    const value = secret.Text().trim()
    if (approve && !/^[!-~]{1,8192}$/.test(value)) {
      error = 'Enter a credential without spaces or line breaks.'
      changed.Fire()
      return
    }
    busy = true
    changed.Fire()
    try {
      const input = approve ? { id, secret: value, ...(save ? { saveAs: name.Text().trim(), envFile: pending.envFile } : {}) } : { id }
      const result = await rpc(session, 'reply', input)
      if (pending?.id !== id) return
      if (result.error) {
        error = result.error
        return
      }
      if (!result.accepted) toast.Info('This credential request has expired.')
      dialog.Close()
      pending = undefined
      reset()
      await refresh()
    } catch {
      if (pending?.id === id) error = 'Could not reach Hush. Try again.'
    } finally {
      if (pending?.id === id) {
        busy = false
        changed.Fire()
      }
    }
  }

  ctx.AddDialog({
    id: 'request',
    title: 'Credential request',
    radius: 12,
    onDismiss: reset,
    render: view => {
      if (!pending) return null
      const submit = view.Handler(event => {
        if (event.mod && saveable()) save = true
        return reply(true)
      })
      return ui.col({ w: 'full' }, [
        ui.dialogHeader({
          title: pending.label, wrapTitle: true, description: 'Hush keeps this credential out of chat.',
        }),
        ui.col({ w: 'full', px: 16, pb: 12, gap: 8 }, [
          ui.field({
            w: 'full', size: 'large', icon: 'lock', label: 'Credential', placeholder: 'Paste or type a credential',
            editor: secret, secure: true, disabled: busy, onSubmit: submit,
          }),
          saveable() && ui.row({ w: 'full', align: 'center', gap: 12 }, [
            ui.checkbox({
              text: `Save to ${pending.envFile ?? '.env'}`, checked: save, disabled: busy,
              onChange: view.Handler(event => {
                save = !!event.checked
                error = ''
                changed.Fire()
              }),
            }),
            save && ui.field({
              grow: 1, minW: 0, shrink: true, mono: true, editor: name, label: 'Variable name',
              placeholder: 'API_KEY', disabled: busy, onSubmit: submit,
            }),
          ]),
          error ? ui.text(error, { color: 'status-danger', wrap: true }) : null,
          ui.row({ w: 'full', gap: 8, justify: 'end' }, [
            ui.button({ text: 'Deny', variant: 'ghost', disabled: busy, onPress: view.Handler(() => reply(false)) }),
            ui.button({
              text: save ? 'Save & use' : 'Use temporarily', variant: 'contrast',
              disabled: busy, onPress: view.Handler(() => reply(true)),
            }),
          ]),
        ]),
      ])
    },
  })
  ctx.AddComposerPill({
    id: 'requests',
    show: props => pending && props.sessionId === session?.id
      ? { icon: 'lock', label: `Hush · ${pending.label}`, tone: 'warning' } : null,
    run: open,
  })
  ctx.AddCommand({
    id: 'forget', title: 'Forget Hush credentials for this session', slash: { name: 'hush-forget' },
    run: async () => {
      if (!session) return
      try {
        await rpc(session, 'forget', { sessionID: session.id })
        toast.Success('Session credentials forgotten.')
      } catch { toast.Error('Could not reach Hush.') }
    },
  })
  server.OnEvent('rpc.oc-hush.changed', { server: '*' }).Connect(event => {
    const change = event.data?.data ?? event.data
    if (change?.added) notifications.Notify({
      id: change.added.id, title: 'Hush needs a credential', body: change.added.label,
      sessionId: change.sessionIDs.at(-1), server: event.serverId,
    })
    if (event.serverId === session?.serverId) void refresh()
  })
  sessions.RoutedChanged.Connect(refresh)
  reset()
  void refresh()
})
