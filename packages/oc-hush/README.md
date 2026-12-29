# oc-hush

![oc-hush: your agent uses the key, it never sees it](https://raw.githubusercontent.com/OpeOginni/oc-plugins/main/packages/oc-hush/assets/banner.png)

Credentials your agent can use without reading them.

When a command needs an API key or token, Hush asks for it in a private prompt and you choose how long to keep it: 15 minutes, 1 hour or 1 day. The agent gets the path of a temporary file, never the credential.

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
- Press **Tab** to change how long Hush keeps it, or click a time.
- Press **Enter** to use it or **Esc** to deny.

```text
Test API key                                        Esc
Hush keeps this credential out of chat.

┃ Paste or type a credential

Keep for    15 min    1 hour    1 day          Tab
          ▔▔▔▔▔▔▔▔▔▔

 Enter Use                                     Esc Deny
```

**In OpenCode Desktop**

- The credential goes into a masked field.
- Pick how long to keep it, then click **Use** or press **Enter**.
- **Deny** refuses. Closing the dialog leaves a request pill above the composer. Click it to reopen the request.

If the agent asks in a session you are not looking at, a toast lets you jump to it, and you get a system notification while OpenCode is in the background. Requests from subagents show up in the session you are watching.

### Saving to `.env`

Hush doesn't write to your project. If you want the credential in a file, ask for it:

```
Use Hush to get my Stripe API key and save it to .env as STRIPE_API_KEY.
```

The agent copies it from the temporary file without printing it. From then on it is an ordinary `.env` entry: Hush stops redacting it once the time you picked is up.

## Options

```jsonc
{ "plugins": [{ "package": "oc-hush", "options": { "ttlMinutes": 15 } }] }
```

- `ttlMinutes`: the time selected when the dialog opens. Default `15`, maximum `1440`. The dialog also offers 1 hour and 1 day when they are longer. `0` forgets the credential after the first command that uses it.

## How it keeps your credential safe

- **You never paste it into chat.** It goes into Hush’s own dialog, which starts hidden every time.
- **Output is scrubbed.** Hush replaces recognized credentials and common encodings with `[redacted by Hush]` in tool output.
- **Temporary files expire.** Hush deletes them when the time you picked is up, on `/hush-forget`, and when OpenCode exits, even if you picked 1 day. Unanswered requests expire after five minutes.

> [!NOTE]
> Commands run with your permissions and can read the temporary file until it expires. Redaction can't catch every transformation, such as printing a credential in pieces.

Hush protects your credential from the agent and the conversation. It does not protect against malware, other plugins or programs running on your machine.

## Contributing

See [DEVELOPMENT.md](DEVELOPMENT.md).
