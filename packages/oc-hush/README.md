# oc-hush

![oc-hush: your agent uses the key, it never sees it](https://raw.githubusercontent.com/OpeOginni/oc-plugins/main/packages/oc-hush/assets/banner.png)

Credentials your agent can use without reading them.

When a command needs an API key or token, Hush asks for it in a private prompt. Use it temporarily or save it to the project's `.env`. The tool returns a temporary file path or a variable name, never the credential.

Works in the OpenCode TUI and desktop app. Requires OpenCode 2.2.6 or newer.

## Install

```sh
opencode plugin add oc-hush
```

The Electron desktop app loads Hush's interface from the global plugin config.

### OpenCode Rune (experimental)

Install the server plugin above. Rune also needs the `rune` folder shipped with the package. Copy it as `oc-hush` under Rune's data directory:

- macOS: `~/Library/Application Support/rune-opencode/plugins/oc-hush/`
- Windows: `%APPDATA%\rune-opencode\plugins\oc-hush\`
- Linux: `$XDG_DATA_HOME/rune-opencode/plugins/oc-hush/` (normally `~/.local/share/rune-opencode/plugins/oc-hush/`)

`plugin.toml` and `init.js` go directly inside `oc-hush`. Enable the plugin when Rune asks. This adapter targets Rune plugin contract 1.15 or newer.

## Usage

Just work as usual. When a command needs a credential, the agent asks through Hush, or you can ask it to:

```
Use Hush to get my GitHub token, then run gh repo list with it.
```

A **Credential request** dialog names what the agent needs. Paste or type the credential there, never in chat.

In the TUI, click **Use temporarily**, **Use & save to .env**, or **Deny**. Click the optional `.env` name below the credential or press Tab to edit it. Editing the name alone doesn't save anything.

![Credential request in the TUI](assets/tui-request.png)

On desktop, check **Save to .env** to edit the suggested name and save when you approve. The checkbox starts off for every request.

### Saved credentials

Hush appends a plaintext entry such as `GH_TOKEN='…' # oc-hush` to `.env` in the OpenCode location directory. The file must be ignored by Git and untracked. Hush won't overwrite a variable. If saving fails, you can still use the credential temporarily.

Hush recognizes its marked entries across restarts. When a project shell command references a saved variable, Hush supplies it, for example `GH_TOKEN="$GH_TOKEN" gh repo list`. Other sessions in the same project can use it too. Delete the entry from `.env` to stop reuse. Saved entries have no Hush expiration, and `/hush-forget` only clears temporary credentials and pending requests.

**In the TUI**

- The credential shows as dots and stays out of the prompt and its history.
- **Enter** approves temporarily, **Esc** denies. **Ctrl+Enter** saves and approves on terminals that distinguish it from Enter.

**In the Electron desktop app**

- The credential goes into a password field.
- The **eye button** shows what you typed; click it again to hide it.
- **Cmd+Enter** or **Ctrl+Enter** saves and approves. **Deny** refuses. Esc closes the dialog and leaves a lock pill above the composer. Click it to reopen the request.

If the agent asks in a session you are not looking at, a toast lets you jump to it, and you get a system notification while OpenCode is in the background. Requests from subagents show up in the session you are watching.

## Options

```jsonc
{ "plugins": [{ "package": "oc-hush", "options": { "ttlMinutes": 15 } }] }
```

- `ttlMinutes`: how long Hush keeps a temporary credential. Default `15`, maximum `1440`. `0` forgets it after the first command that uses it.

## How it keeps your credential safe

- **You never paste it into chat.** It goes into Hush’s own dialog, which starts hidden every time.
- **Output is scrubbed.** Hush replaces recognized credentials and common encodings with `[redacted by Hush]` in tool output.
- **Temporary files expire.** Hush deletes them after 15 minutes (or your `ttlMinutes`), on `/hush-forget`, and when OpenCode exits. Unanswered requests expire after five minutes.

> [!NOTE]
> Commands run with your permissions and can read both temporary files and `.env`. Redaction can't catch every transformation, such as printing a credential in pieces. Other tools that load `.env` can also access saved values.

Hush protects your credential from the agent and the conversation. It does not protect against malware, other plugins or programs running on your machine.

## Contributing

See [DEVELOPMENT.md](DEVELOPMENT.md).
