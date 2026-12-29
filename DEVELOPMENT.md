# Developing oc-plugins

Each plugin is its own npm package in `packages/`. Clone [`tui-invaders`](https://github.com/OpeOginni/tui-invaders) next to this repo first, because `oc-invaders` uses that copy.

```sh
bun install
bun run check
bun run test
bun run build
```

Add `--filter` to run a command for one plugin:

```sh
bun run --filter oc-ping test
```

## Try a plugin locally

```sh
cd packages/oc-ping
cp opencode.example.jsonc opencode.jsonc
bun run build
opencode --standalone
```

The example loads the plugin from `./dist`, so build again after each change.

`oc-invaders` stays on OpenTUI 0.5 for development until `tui-invaders` moves to a newer version.

## Release

Plugins are versioned separately with [Changesets](https://github.com/changesets/changesets).

```sh
bun run changeset
bun run version-packages
bun run pack:dry-run
bun run release
```
