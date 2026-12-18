# Developing oc-hush

An OpenCode V2 plugin with three parts:

- **Server** (`src/index.ts`, `src/hush.ts`, `src/env.ts`): the agent tool, credential storage, `.env` saving, output redaction and the RPC.
- **TUI** (`src/tui.tsx`): the dialog and `/hush-forget` in the terminal.
- **Desktop** (`rune/`): a Psychoscript window plugin with the dialog, composer pill, notifications and `/hush-forget` in OpenCode Desktop. It uses `Server.RpcAsync` against the server and directory of the routed session.

## Commands

```sh
bun run check
bun run test
bun run build
bun run publish:dry-run
```

`bun run build` runs tsup for the server and TUI parts. Check the Rune adapter with the 2.6.0 type files:

```sh
tsc --noEmit --allowJs --checkJs --strict --skipLibCheck --target es2022 --module commonjs --types node_modules/@opencode/plugin/gui-experimental/opencode.d.ts rune/init.js
```

## Running it locally

From this package:

```sh
bun run build
cp opencode.example.jsonc opencode.jsonc
opencode --standalone
```

For another project, add this package’s absolute `dist` directory to `plugins` in its `opencode.jsonc`. Build before loading it.

To load the desktop plugin from this checkout, run:

```sh
opencode-desktop --plugin-dir /absolute/path/to/oc-hush/rune
```

Desktop plugins loaded this way run without asking. Saving a file reloads the plugin in development builds, or in any build started with `--plugin-hot`.

## Agent tool

- `hush_request_secret` takes `{ label, envName?, envFile? }`. The request fixes the filename, which defaults to `.env`. Only a private UI reply with `saveAs` saves a credential. The user can edit the variable name. A temporary approval returns `{ file }` for use inside a command such as `GH_TOKEN="$(cat <file>)" gh repo list`.
- With `allowSave: false`, pending requests omit both suggestions, report `saveable: false`, and saves are refused.
- A save or a match for an existing Hush entry returns `{ envName }`. The `create.before` shell hook supplies the credential to commands referencing that variable in the location directory or its descendants. Use `GH_TOKEN="$GH_TOKEN" gh repo list`.

It works as a native tool call when Code Mode is off and through the Code Mode catalog when it is on, where programs use the file through the shell tool.

## RPC

The `./rpc` export exposes the typed UI contract for other trusted clients. It contains pending request metadata, reply, and session revocation methods, and a `changed` event with the affected session IDs and any new request’s metadata. Events never carry credentials or file paths.

The reply method accepts credentials but never returns them. There is no credential-read RPC or tool. Custom clients must submit replies directly, not through an agent tool call.

## Security details

- Temporary credentials are kept in the server plugin’s memory and written to `<tmp>/oc-hush-<pid>/<n>` (directory mode 700, file mode 600). The file is deleted when the credential expires, on `/hush-forget`, on plugin reload, and when OpenCode exits. If the process is killed, the next start removes the leftover directory. The plugin creates no conversation messages or form answers.
- `src/env.ts` discovers `.env` and `.env.*` files at startup and refreshes marked entries on named requests and project shell calls. It saves only to Git-ignored, untracked files and restricts permissions to mode 600 on POSIX. Saved credentials outlive the session TTL.
- The `execute.after` hook redacts every tool result before the model sees it: each live credential and its base64, hex, URL-encoded and reversed forms become `[redacted by Hush]`. This covers all tools, including the shell and Code Mode, and what OpenCode saves in the session. Credentials shorter than 8 characters are only matched exactly.
- With `ttlMinutes: 0`, a credential is deleted after the first tool call whose input contains its file path, or after five minutes if never used.
- The TUI reads the credential through a focused input whose text is invisible and renders only a mask. The desktop field is a secure field. Nothing reaches the prompt or its history.
- This protects the conversation boundary, not a compromised machine, malicious plugin, terminal recorder, HTTP proxy, debugger, or hostile process running as the user. JavaScript strings are garbage-collected, not securely zeroized. OpenCode’s authenticated client/server transport is trusted; use an encrypted connection for remote servers. Do not enable request-body capture on that transport.
