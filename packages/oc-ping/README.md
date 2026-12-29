# oc-ping

Get an iMessage when your [OpenCode](https://opencode.ai) agent finishes, needs permission or asks a question. Reply from Messages and it carries on.

Messages are sent through [Photon](https://photon.codes/). Requires OpenCode 2.2.6 or newer. This plugin is a work in progress.

## Setup

1. Create a project in the [Photon dashboard](https://app.photon.codes/). You may also need to add your number under **Users** and send a first message to the project's **Texts on** number. See [Photon's iMessage guide](https://photon.codes/docs/spectrum-ts/providers/imessage/connection-and-routing).
2. Set these in `.env` or in the OpenCode server's environment:

   ```sh
   OC_PING_RECIPIENT="+15551234567"
   SPECTRUM_PROJECT_ID="your-project-id"
   SPECTRUM_PROJECT_SECRET="your-project-secret"
   ```

3. Add the plugin and restart OpenCode's background service:

   ```sh
   opencode plugin add oc-ping
   opencode service restart
   ```

## Use

By default you get a message when a task that ran for 30 minutes or more finishes, or when a request has waited 3 minutes for you. **Away mode** skips both waits.

| Command | What it does |
| --- | --- |
| `/ping` | Change the timers or Away mode |
| `/ping-away` or `<leader>p` | Turn Away mode on or off |

The footer shows `PING ON` in Away mode, `PING OFF` when the timers apply, and `PING ERR` if the plugin can't be reached.

## Reply from Messages

Use iMessage's **Reply** on the notification. Other messages are ignored.

**Permissions:** reply `allow` for once, `always` to save it, or `deny`.

**Questions**

- Reply with the option's number or name, or type your answer. Separate several options with commas.
- Reply `yes` or `no` to a yes/no question.
- For several questions, put one answer on each line. Use `-` to skip an optional one.
- Reply `/cancel` to cancel.

You can reply for 24 hours. Questions that need a browser have to be answered in OpenCode.

## Options

```jsonc
{ "plugins": [{ "package": "oc-ping", "options": { "completionMinMinutes": 10 } }] }
```

| Option | Default | What it does |
| --- | --- | --- |
| `events` | `["result", "permission", "question"]` | What to message you about. OpenCode event names like `session.idle` work too |
| `requestDelayMinutes` | `3` | How long a request waits before you get a message. `0` is right away |
| `completionMinMinutes` | `30` | Skip tasks shorter than this. `0` sends them all |
| `away` | `false` | Start in Away mode |
| `awayKeybind` | `<leader>p` | Shortcut for Away mode. `none` turns it off |
| `replies` | `true` | Set to `false` to only get notifications |
| `deviceName` | None | A name to put in front of each message |
| `includeSubagents` | `false` | Also message you about subagents |
| `senderPhone` | None | Which number to send from, if your Photon project has several |
| `serverUrl` | None | Your server's address. Needed for questions on a standalone server. If it uses a token, set `OC_PING_OPENCODE_TOKEN` |

Changes you make in `/ping` are saved for that project and override these.

## Limits

- You won't hear about anything that happened while OpenCode was disconnected.
- If a "finished" message fails to send, it isn't sent again.
- Running several OpenCode servers on one Photon project isn't supported.

To work on the plugin, see [DEVELOPMENT.md](../../DEVELOPMENT.md).
