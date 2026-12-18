import { Plugin } from '@opencode/plugin/tui'
import type { InputRenderable, KeyEvent } from '@opentui/core'
import { createEffect, createSignal, on, Show } from 'solid-js'
import { Hush, type Pending } from './rpc.js'

// OpenCode's prompt bar: only the left side is drawn, as a heavy vertical line.
const bar = { topLeft: '┃', topRight: ' ', bottomLeft: '┃', bottomRight: ' ', horizontal: ' ', vertical: '┃', topT: ' ', bottomT: ' ', leftT: ' ', rightT: ' ', cross: ' ' }

export default Plugin.define({
  id: 'oc-hush.tui',
  setup(ctx) {
    const controller = new AbortController()
    const options = () => ({ location: ctx.location ?? ctx.data.location.default(), signal: controller.signal })
    const session = () => {
      const route = ctx.ui.router.current()
      return route.type === 'session' ? route.sessionID : undefined
    }
    const report = () => ctx.ui.toast.show({ title: 'oc-hush', message: 'Could not reach Hush. Check that its server plugin is loaded.', variant: 'error' })
    // The request whose dialog is open, and a way to close it when the plugin goes away.
    let open: { id: string; close: () => void } | undefined

    // Asks as soon as the agent does. Typing goes to a focused input whose text is invisible; the dialog draws a mask
    // from its length. Nothing reaches the prompt or its history. Enter approves; closing the dialog denies.
    const ask = (item: Pending) => {
      const Dialog = () => {
        // Older servers don't send `saveable`; treat those as saveable.
        const saveable = item.saveable !== false
        const [value, setValue] = createSignal('')
        const length = () => value().length
        const [error, setError] = createSignal('')
        const [busy, setBusy] = createSignal(false)
        let field: InputRenderable
        let variable: InputRenderable
        // Credentials are header values: printable ASCII without spaces.
        const invalid = (value: string) => !/^[\x21-\x7e]*$/.test(value) || value.length > 8192
        const input = (text: string) => {
          setValue(text)
          setError(invalid(text.trim()) ? 'Credentials cannot contain spaces or line breaks.' : '')
        }
        const submit = async (saveAs?: string) => {
          const secret = value().trim()
          if (busy() || invalid(secret)) return
          if (!secret) {
            field.focus()
            return setError('Enter a credential first.')
          }
          setBusy(true)
          try {
            const result = await ctx.client.rpc(Hush).reply({ id: item.id, secret, ...(saveAs ? { saveAs, envFile: item.envFile } : {}) }, options())
            if (result.error) return setError(result.error)
            if (open?.id === item.id) open.close()
            void refresh()
          } catch { report() } finally { setBusy(false) }
        }
        const save = () => {
          const name = variable.value.trim()
          if (name) return void submit(name)
          variable.focus()
          setError('Enter a variable name to save the credential.')
        }
        const onKeyDown = (key: KeyEvent) => {
          if (key.name === 'tab' && saveable) {
            key.preventDefault()
            if (field.focused) variable.focus()
            else field.focus()
          } else if ((key.super || key.ctrl) && key.name === 'return') {
            key.preventDefault()
            if (saveable) save()
          }
        }
        const Space = () => <box height={1} flexShrink={0} />
        const deny = () => ctx.ui.dialog.clear()
        const Action = (props: { shortcut: string; label?: string; run: () => void }) => {
          const [hover, setHover] = createSignal(false)
          return <box
            flexDirection="row"
            flexShrink={0}
            backgroundColor={hover() ? ctx.theme.background.raised.max : ctx.theme.background.raised.high}
            onMouseOver={() => setHover(true)}
            onMouseOut={() => setHover(false)}
            onMouseDown={event => {
              if (event.button !== 0) return
              event.stopPropagation()
              props.run()
            }}
          >
            <text selectable={false} fg={ctx.theme.text.muted}> {props.shortcut} </text>
            <Show when={props.label}><text selectable={false} fg={ctx.theme.text.base}><b>{props.label} </b></text></Show>
          </box>
        }
        return <box paddingLeft={2} paddingRight={2} paddingBottom={1}>
          <box flexDirection="row" gap={1} justifyContent="space-between" alignItems="flex-start" flexShrink={0}>
            <text fg={ctx.theme.text.base} flexShrink={1} minWidth={0}><b>{item.label}</b></text>
            <Action shortcut="Esc" run={deny} />
          </box>
          <text fg={ctx.theme.text.muted}>Hush keeps this credential out of chat.</text>
          <Space />
          {/* A field like OpenCode's own prompt: raised background behind a heavy bar, red while the value is invalid. */}
          <box
            onMouseDown={() => field.focus()}
            flexDirection="row"
            flexShrink={0}
            border={['left']}
            customBorderChars={bar}
            borderColor={invalid(value().trim()) ? ctx.theme.text.feedback.error.base : ctx.theme.hue.interactive[400]}
            backgroundColor={ctx.theme.background.raised.high}
            paddingLeft={1}
            paddingRight={1}
            paddingTop={1}
            paddingBottom={1}
            overflow="hidden"
          >
            <Show when={length()}><text fg={ctx.theme.text.base} flexShrink={1} minWidth={0} wrapMode="none">{'•'.repeat(Math.min(length(), 200))}</text></Show>
            <input
              ref={element => { field = element }}
              focused
              flexGrow={length() ? 0 : 1}
              width={length() ? 1 : undefined}
              flexShrink={0}
              placeholder="Paste or type a credential"
              placeholderColor={ctx.theme.text.muted}
              textColor="transparent"
              focusedTextColor="transparent"
              backgroundColor="transparent"
              focusedBackgroundColor="transparent"
              onInput={input}
              onSubmit={() => void submit()}
              onKeyDown={onKeyDown}
            />
          </box>
          <Show when={saveable}>
            <Space />
            <box flexDirection="row" gap={1} flexShrink={0} onMouseDown={() => variable.focus()}>
              <text fg={ctx.theme.text.muted} maxWidth="50%">{item.envFile ?? '.env'} variable</text>
              <input
                ref={element => { variable = element }}
                value={item.envName ?? ''}
                placeholder="e.g. API_KEY"
                maxLength={80}
                flexGrow={1}
                minWidth={4}
                placeholderColor={ctx.theme.text.muted}
                textColor={ctx.theme.text.base}
                focusedTextColor={ctx.theme.text.base}
                backgroundColor={ctx.theme.background.raised.high}
                focusedBackgroundColor={ctx.theme.background.raised.max}
                onInput={() => { if (!invalid(value().trim())) setError('') }}
                onSubmit={() => void submit()}
                onKeyDown={onKeyDown}
              />
              <text fg={ctx.theme.text.muted}>Tab to edit</text>
            </box>
          </Show>
          <Show when={error()}><text fg={ctx.theme.text.feedback.error.base} flexShrink={0}>{error()}</text></Show>
          <Space />
          <box flexDirection="row" gap={1} justifyContent="space-between" flexShrink={0} flexWrap="wrap">
            <Action shortcut="Enter" label="Use" run={() => void submit()} />
            <Show when={saveable}>
              <Action shortcut={process.platform === 'darwin' ? '⌘Enter' : 'Ctrl+Enter'} label="Save & use" run={save} />
            </Show>
            <Action shortcut="Esc" label="Deny" run={deny} />
          </box>
        </box>
      }
      open = { id: item.id, close: () => { open = undefined; ctx.ui.dialog.clear() } }
      ctx.ui.dialog.show(Dialog, () => {
        if (open?.id !== item.id) return
        open = undefined
        void ctx.client.rpc(Hush).reply({ id: item.id }, options()).then(refresh, report)
      })
    }

    const refresh = async () => {
      const sessionID = session()
      if (!sessionID) return
      try {
        const items = await ctx.client.rpc(Hush).pending({ sessionID }, options())
        if (session() !== sessionID || controller.signal.aborted) return
        // The request on screen expired, was interrupted, or was answered elsewhere: its dialog can no longer answer it.
        if (open && !items.some(item => item.id === open?.id)) open.close()
        if (!open && items.length) ask(items[0])
      } catch { if (!controller.signal.aborted) report() }
    }

    ctx.keymap.layer(() => ({
      mode: 'global',
      commands: [
        { id: 'oc-hush.forget', title: 'Forget Hush credentials for this session', group: 'oc-hush', palette: true, slash: { name: 'hush-forget' }, run: async () => {
          const sessionID = session()
          if (!sessionID) return
          try {
            await ctx.client.rpc(Hush).forget({ sessionID }, options())
            ctx.ui.toast.show({ title: 'oc-hush', message: 'Session credentials forgotten.', variant: 'success' })
          } catch { report() }
        } },
      ],
    }))

    let stopEvents = () => {}
    const subscribe = () => {
      stopEvents()
      stopEvents = ctx.client.rpc(Hush).events.on('changed', event => {
        if (event.location.directory !== options().location.directory) return
        const current = session()
        const here = !!current && event.data.sessionIDs.includes(current)
        if (here) void refresh()
        const added = event.data.added
        if (!added) return
        const message = added.label
        // On screen, the dialog is the alert. Elsewhere, the toast offers to open the top-level session.
        if (!here) {
          const root = event.data.sessionIDs[event.data.sessionIDs.length - 1]
          ctx.ui.toast.show({ title: 'Hush needs a credential', message, variant: 'warning', duration: 10_000, sessionID: root })
        }
        void ctx.attention.notify({ title: 'Hush needs a credential', message, notification: { when: 'blurred' }, sound: { name: 'question', when: 'blurred' } })
      }, { signal: controller.signal })
      void refresh()
    }
    const stopReconnect = ctx.data.on('server.connected', subscribe)
    subscribe()
    createEffect(on(session, () => void refresh(), { defer: true }))
    return () => {
      controller.abort()
      stopEvents()
      stopReconnect()
      open?.close()
    }
  },
})
