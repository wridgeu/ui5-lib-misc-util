> [Docs](../README.md) › Getting Started › Using with AI Agents

# Using with AI Agents

Coding agents can read these docs as plain Markdown. An optional Agent Skill tells them how to install the library, choose a module or control, and find the docs for your version.

## Choose a format

| Format                                                                                                                              | Use it when                                                                                                                 |
| :---------------------------------------------------------------------------------------------------------------------------------- | :-------------------------------------------------------------------------------------------------------------------------- |
| [Agent Skill (`SKILL.md`)](../../skills/ui5-lib-misc-util/SKILL.md)                                                                 | You use the library regularly and your agent supports skills.                                                               |
| [`llms.txt`](https://wridgeu.github.io/ui5-lib-misc-util/llms.txt)                                                                  | The agent can open links. This index lists every guide, recipe and API page.                                                |
| [`llms-full.txt`](https://wridgeu.github.io/ui5-lib-misc-util/llms-full.txt)                                                        | The agent needs the guides and the API reference in one file. It omits the recipes and can exceed a model's context window. |
| A single Markdown page, for example `guides/modules/barcode.md`. Add `.md` to a page URL, or `index.md` if a guide URL ends in `/`. | The question concerns one module or control.                                                                                |

## Install the skill

Run the [`skills` CLI](https://github.com/vercel-labs/skills) in your app's root directory:

```bash
npx skills add wridgeu/ui5-lib-misc-util
```

This installs the skill from the `main` branch. To pin it to a release, use the tag URL (v0.1.3 or later):

```bash
npx skills add https://github.com/wridgeu/ui5-lib-misc-util/tree/v0.1.3/skills/ui5-lib-misc-util
```

To install it without the CLI, copy the `skills/ui5-lib-misc-util` folder from the repository into your agent's skills directory. For example, use `.claude/skills/` for Claude Code or `.agents/skills/` for Codex.

## Match your installed version

The `llms.txt` at the site root describes the latest release. If your app uses an older one, give the agent the index for that version:

1. Run `npm ls ui5-lib-misc-util` in your app.
2. Put the version in the URL, for example `https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/llms.txt`.

Versions before v0.1.3 have no index. For those, point the agent to the `docs/` folder at the matching Git tag.
