# oc-hush

## 0.3.0

### Minor Changes

- Replace the Electron desktop dialog with an OpenCode Desktop (Rune) plugin. Install it by copying the `rune` folder; see the README.
- Target OpenCode 2.6.0 and plugin contract 1.21. The Rune adapter requests the `server-write` capability.

## 0.2.0

### Minor Changes

- Save credentials to a Git-ignored project `.env` and reuse them across sessions. Temporary approval remains the default.
- Edit the suggested variable name in the TUI and desktop dialogs. The TUI keeps the credential masked and offers separate temporary and save actions.
- Include an experimental OpenCode Rune adapter with a private dialog, pending request pill and `/hush-forget`.
