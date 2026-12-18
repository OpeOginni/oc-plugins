# oc-hush

![oc-hush: your agent uses the key, it never sees it](https://raw.githubusercontent.com/OpeOginni/oc-plugins/main/packages/oc-hush/assets/banner.png)

Credentials your agent can use without reading them.

When a command needs an API key or token, Hush asks for it in a private prompt. Use it temporarily or save it to the project's `.env`. The tool returns a temporary file path or a variable name, never the credential.

Works in the OpenCode TUI and OpenCode Desktop. Requires OpenCode 2.6.0 or newer.

## Install

```sh
opencode plugin add oc-hush
```

Restart OpenCode after installing. This sets up both the TUI and OpenCode Desktop. In the desktop app, approve the plugin when it asks. It requests the `server-write` capability, which sends your reply to the server.

## Usage

Just work as usual. When a command needs a credential, the agent asks through Hush, or you can ask it to:

```
Use Hush to get my GitHub token, then run gh repo list with it.
```

Hush opens a dialog with the name of the requested credential. Paste or type it there, never in chat.

**In the TUI**

- The credential shows as dots and stays out of the prompt and its history.
- Press **Enter** to use temporarily or **Esc** to deny. **Cmd+Enter** on macOS or **Ctrl+Enter** elsewhere saves and uses the credential. You can click anywhere on each button, including its shortcut.
- Press **Tab** to edit the variable name. Editing the name alone doesn't save anything.

```text
Test API key                                        Esc
Hush keeps this credential out of chat.

┃ Paste or type a credential

.env variable TEST_API_KEY                   Tab to edit

 Enter Use           ⌘Enter Save & use          Esc Deny
```

**In OpenCode Desktop**

- The credential goes into a masked field.
- Check **Save to .env** to edit the variable name, then click **Save & use**. **Cmd+Enter** or **Ctrl+Enter** also saves and approves.
- **Deny** refuses. Closing the dialog leaves a request pill above the composer. Click it to reopen the request.

If the agent asks in a session you are not looking at, a toast lets you jump to it, and you get a system notification while OpenCode is in the background. Requests from subagents show up in the session you are watching.

### Saved credentials

Hush defaults to `.env`. Ask for a different file in your prompt, for example, “Use Hush for my Stripe API key and save it to `.env.dev`.” The filename is fixed for each request. If it's wrong, deny the request and ask again with the filename you want.

Hush appends a plaintext entry such as `GH_TOKEN='…' # oc-hush` to the chosen file in the OpenCode location directory. Use `.env` or a name like `.env.dev.local`. The file must be ignored by Git and untracked. Hush won't overwrite a variable. Use distinct variable names across files so shell commands can identify the right credential. If saving fails, you can still use the credential temporarily.

Hush recognizes its marked entries across restarts. When a project shell command references a saved variable, Hush supplies it, for example `GH_TOKEN="$GH_TOKEN" gh repo list`. Other sessions in the same project can use it too. Delete the entry from its file to stop reuse. Saved entries have no Hush expiration, and `/hush-forget` only clears temporary credentials and pending requests.

## Options

```jsonc
{ "plugins": [{ "package": "oc-hush", "options": { "ttlMinutes": 15, "allowSave": true } }] }
```

- `ttlMinutes`: how long Hush keeps a temporary credential. Default `15`, maximum `1440`. `0` forgets it after the first command that uses it.
- `allowSave`: set `false` to hide the save controls and prevent Hush from reading or writing any environment files. Default `true`.

## How it keeps your credential safe

- **You never paste it into chat.** It goes into Hush’s own dialog, which starts hidden every time.
- **Output is scrubbed.** Hush replaces recognized credentials and common encodings with `[redacted by Hush]` in tool output.
- **Temporary files expire.** Hush deletes them after 15 minutes (or your `ttlMinutes`), on `/hush-forget`, and when OpenCode exits. Unanswered requests expire after five minutes.

> [!NOTE]
> Commands run with your permissions and can read both temporary files and `.env`. Redaction can't catch every transformation, such as printing a credential in pieces. Other tools that load `.env` can also access saved values.

Hush protects your credential from the agent and the conversation. It does not protect against malware, other plugins or programs running on your machine.

## Contributing

See [DEVELOPMENT.md](DEVELOPMENT.md).
