# oc-invaders

Play [TUI Invaders](https://github.com/OpeOginni/tui-invaders) in [OpenCode](https://opencode.ai) while your agent works. This plugin is a work in progress.

## Install

```sh
opencode plugin add oc-invaders
```

Restart OpenCode after installing.

## Play

Open a session and run `/invaders`. Your agent keeps working while you play. When it finishes, the game pauses and tells you.

| Key | Action |
| --- | --- |
| `←` `→` or `A` `D` | Move |
| `Space` | Shoot |
| `P` | Pause or resume |
| `R` | Restart after game over |
| `Ctrl+F` | Full screen on or off |
| `Esc` | Back to OpenCode |

## Options

To keep playing when your agent finishes:

```jsonc
{ "plugins": [{ "package": "oc-invaders", "options": { "pauseOnCompletion": false } }] }
```

To work on the plugin, see [DEVELOPMENT.md](../../DEVELOPMENT.md).
