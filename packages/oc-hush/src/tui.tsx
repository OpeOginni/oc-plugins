import { Plugin } from '@opencode/plugin/tui'
import type { InputRenderable, KeyEvent } from '@opentui/core'
import { createEffect, createSignal, For, on, Show } from 'solid-js'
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
        // Servers before 0.5 don't send `keep`; hide the choice.
        const choices = item.keep ?? []
        const [keep, setKeep] = createSignal(choices[0])
        const [value, setValue] = createSignal('')
        const length = () => value().length
        const [error, setError] = createSignal('')
        const [busy, setBusy] = createSignal(false)
        let field: InputRenderable
        // Credentials are header values: printable ASCII without spaces.
        const invalid = (value: string) => !/^[\x21-\x7e]*$/.test(value) || value.length > 8192
        const input = (text: string) => {
          setValue(text)
          setError(invalid(text.trim()) ? 'Credentials cannot contain spaces or line breaks.' : '')
        }
        const submit = async () => {
          const secret = value().trim()
          if (busy() || invalid(secret)) return
          if (!secret) {
            field.focus()
            return setError('Enter a credential first.')
          }
          setBusy(true)
          try {
            await ctx.client.rpc(Hush).reply({ id: item.id, secret, keep: keep() }, options())
            if (open?.id === item.id) open.close()
            void refresh()
          } catch { report() } finally { setBusy(false) }
        }
        const cycle = (step: number) => setKeep(choices[(choices.indexOf(keep()) + step + choices.length) % choices.length])
        const onKeyDown = (key: KeyEvent) => {
          if (key.name !== 'tab') return
          key.preventDefault()
          cycle(key.shift ? -1 : 1)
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
          <Show when={choices.length > 1}>
            <Space />
            <box flexDirection="row" alignItems="flex-start" columnGap={2} flexShrink={0} flexWrap="wrap">
              <text fg={ctx.theme.text.base} flexShrink={0}>Keep for</text>
              <box flexDirection="row" flexShrink={0}>
                <For each={choices}>{choice => {
                  const [hover, setHover] = createSignal(false)
                  const picked = () => keep() === choice
                  return <box
                    flexShrink={0}
                    onMouseOver={() => setHover(true)}
                    onMouseOut={() => setHover(false)}
                    onMouseDown={event => {
                      if (event.button === 0) setKeep(choice)
                    }}
                  >
                    <text selectable={false} fg={picked() || hover() ? ctx.theme.text.base : ctx.theme.text.muted}>
                      {'  '}<Show when={picked()} fallback={choice}><b>{choice}</b></Show>{'  '}
                    </text>
                    {/* Drawn at the top of its row, so it sits right under the text. */}
                    <text selectable={false} fg={picked() ? ctx.theme.hue.interactive[400] : ctx.theme.background.raised.max}>{'▔'.repeat(choice.length + 4)}</text>
                  </box>
                }}</For>
              </box>
              <box marginLeft="auto"><Action shortcut="Tab" run={() => cycle(1)} /></box>
            </box>
          </Show>
          <Show when={error()}><text fg={ctx.theme.text.feedback.error.base} flexShrink={0}>{error()}</text></Show>
          <Space />
          <box flexDirection="row" gap={1} justifyContent="space-between" flexShrink={0} flexWrap="wrap">
            <Action shortcut="Enter" label="Use" run={() => void submit()} />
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
