# oc-plugins

Plugins for [OpenCode](https://opencode.ai), by [Ope Oginni](https://github.com/OpeOginni).

| Plugin | What it does |
| --- | --- |
| [oc-hush](./packages/oc-hush) | Lets your agent use API keys and tokens without reading them. |
| [oc-auto-perms](./packages/oc-auto-perms) | Checks tool calls against rules you write in plain English, using TypeSafe AI's Jev model. |
| [oc-ping](./packages/oc-ping) | Texts you on iMessage when your agent finishes or needs you, and lets you reply. Work in progress. |
| [oc-invaders](./packages/oc-invaders) | Lets you play TUI Invaders while your agent works. Work in progress. |

## Install

```sh
opencode plugin add oc-hush
```

Swap in the plugin you want, then restart OpenCode. Each plugin's README covers its setup and options.

## Contributing

See [DEVELOPMENT.md](./DEVELOPMENT.md).
