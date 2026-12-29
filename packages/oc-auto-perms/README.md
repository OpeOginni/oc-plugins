# oc-auto-perms

Write permission rules for [OpenCode](https://opencode.ai) in plain English. TypeSafe AI's Jev model checks each tool call against your rules, then allows it, blocks it or asks you.

A rule like "only access google.com" applies whether your agent uses `webfetch`, `curl` or another tool.

Requires OpenCode 2.2.6 or newer.

## Setup

1. Set `JEV_API_KEY` in `.env` or in the OpenCode server's environment. You can also use [another gateway](#gateways).
2. Add the plugin and your rules to `opencode.jsonc`:

   ```jsonc
   {
     "plugins": [
       {
         "package": "oc-auto-perms",
         "options": {
           "permissions": [
             {
               "effect": "allow",
               "when": "Only inspects repository status.",
               "tools": ["shell"],
               "examples": ["git status", "git diff --stat"]
             },
             {
               "effect": "allow",
               "when": "Only accesses web content from google.com or its subdomains.",
               "examples": ["curl https://google.com", "!curl https://example.com"]
             },
             { "effect": "deny", "when": "Sends secrets or credentials over the network." }
           ]
         }
       }
     ]
   }
   ```

3. Restart OpenCode.

> [!WARNING]
> Rules don't cover Code Mode. An agent can use its `execute` tool to get around them. Restrict Code Mode with OpenCode's own permissions.

## Rules

| Field | Required | What it does |
| --- | --- | --- |
| `effect` | Yes | `"allow"`, `"ask"` or `"deny"` |
| `when` | Yes | When the rule applies, in plain English |
| `tools` | No | Tool names, or `"all"`. Defaults to every guarded tool |
| `examples` | No | Hints for Jev. Start one with `!` to show what the rule doesn't cover |

If several rules apply, the last one wins. If no `allow` rule applies, the call is denied.

## Options

| Option | Default | What it does |
| --- | --- | --- |
| `permissions` | Required | Your rules, in order |
| `guardedTools` | `"all"` | Which tools to check. `"all"` includes MCP and plugin tools |
| `minConfidence` | `0.8` | How sure Jev must be to decide without you, from 0 to 1 |
| `historyLimit` | `3` | How many of your recent messages Jev sees, from 1 to 50 |
| `gateway` | `"typesafe"` | Where to call Jev. See below |
| `model` | Set by the gateway | Which Jev model to use |

## Gateways

| `gateway` | Service | Default model |
| --- | --- | --- |
| `"typesafe"` | TypeSafe | `jev-latest` |
| `"openrouter"` | OpenRouter | `jev-latest` |
| `"vercel"` | Vercel AI Gateway | `typesafe-ai/jev` |
| `"opencode"` | OpenCode Zen | `jev-1.13` |

OpenRouter, Vercel and Zen use the account you connected with `/connect` in OpenCode. If there isn't one, they use `JEV_API_KEY`. TypeSafe always uses `JEV_API_KEY`.

## Good to know

- **OpenCode's own permissions come first.** If OpenCode would ask or deny, that stands. The plugin only checks calls OpenCode would allow, so keep your hard limits there.
- **When in doubt, it asks you.** That includes when Jev isn't sure enough, or the gateway can't be reached.
- **What gets sent:** your rules, your recent messages and the tool call go to the gateway you picked.

To work on the plugin, see [DEVELOPMENT.md](../../DEVELOPMENT.md).
