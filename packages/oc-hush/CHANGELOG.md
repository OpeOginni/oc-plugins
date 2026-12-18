# oc-hush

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
