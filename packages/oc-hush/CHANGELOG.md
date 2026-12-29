# oc-hush

## 0.5.0

### Minor Changes

- Choose how long Hush keeps a credential when you enter it: 15 minutes, 1 hour or 1 day. `ttlMinutes` sets the default. Hush now keeps it for that long even when OpenCode unloads an idle project, and still deletes it when OpenCode exits.
- Remove saving to `.env`, along with the `allowSave` option and the agent's `envName` and `envFile` suggestions. Ask the agent to save a credential to `.env` instead. Entries Hush already saved stay in your files, but Hush no longer supplies them to commands or redacts them.

## 0.4.1

### Patch Changes

- Restore the compact, single-row layout in both credential dialogs. You can edit the variable name. To change the filename, deny the request and ask again with the file you want.

## 0.4.0

### Minor Changes

- Choose where to save credentials in the TUI and desktop app. Hush defaults to `.env`. Ask for a file like `.env.dev` in your prompt or edit the filename before saving.
- Save only to Git-ignored, untracked `.env` or `.env.*` files in the project root. Hush rejects duplicate variable names across files so shell commands use the intended credential.
- Group each TUI shortcut and label into one clickable button. The input bar follows the active theme.

## 0.3.4

### Patch Changes

- Reduce the gap above the desktop dialog buttons when there is no validation error.
- Shorten the TUI actions to **Use**, **Save & use**, and **Deny**. Click **Esc** in the top right or **Deny** in the footer to decline the request.

## 0.3.3

### Patch Changes

- Update the desktop credential dialog with a full-width masked field and clearer temporary and save actions.
- Show keyboard shortcuts beside clickable TUI actions. Enter uses the credential temporarily, Cmd+Enter or Ctrl+Enter saves it to `.env`, and Esc denies the request.
- Show an error when the TUI credential field is empty.

## 0.3.2

### Patch Changes

- OpenCode Desktop loads the Hush dialog from the installed package. `opencode plugin add oc-hush` now sets up both the TUI and the desktop app; copying the `rune` folder is no longer needed.

## 0.3.1

### Minor Changes

- Add the `allowSave` option (default `true`). Set it to `false` to hide the save actions, ignore suggested names and keep `.env` untouched.

## 0.3.0

### Minor Changes

- Replace the Electron desktop dialog with an OpenCode Desktop (Rune) plugin. Install it by copying the `rune` folder; see the README.
- Target OpenCode 2.6.0 and plugin contract 1.21. The Rune adapter requests the `server-write` capability.
- The TUI credential border turns red only for an invalid credential, and the empty `.env` name shows an example placeholder.

## 0.2.0

### Minor Changes

- Save credentials to a Git-ignored project `.env` and reuse them across sessions. Temporary approval remains the default.
- Edit the suggested variable name in the TUI and desktop dialogs. The TUI keeps the credential masked and offers separate temporary and save actions.
- Include an experimental OpenCode Rune adapter with a private dialog, pending request pill and `/hush-forget`.
