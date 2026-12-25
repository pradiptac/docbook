# Project skills

These Claude Code skills come from
[nextlevelbuilder/ui-ux-pro-max-skill](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill)
v2.15.0 (commit 04665d8, MIT licence, see `LICENSE-ui-ux-pro-max`):
`ui-ux-pro-max`, `design-system`, `ui-styling`, `brand`, `banner-design`, `slides`.

They run offline: they read their bundled data and run local scripts only.
The upstream `design` skill is deliberately left out: its logo and icon
generators send prompts to outside AI image services and read `.env` files
for API keys.

Docbook's own design rules (calm teal/mint, tokens in `apps/web/src/app/globals.css`,
dark theme support) take precedence over any style these skills suggest.

To update: copy the same folders from a newer upstream release and review
the diff before committing.

## Impeccable

`impeccable` (design, critique, audit and polish of web and app UI) and its
five helper agents in `.claude/agents/impeccable-*.md` come from
[pbakaus/impeccable](https://github.com/pbakaus/impeccable) v4.13.20
(commit dfc1d23, Apache 2.0, see `LICENSE-impeccable`). Run it with
`/impeccable` (for example `/impeccable audit apps/web`).

Its automatic design hooks (`settings.json` upstream: SessionStart,
PostToolUse on every Edit/Write, Stop) are deliberately not installed:
they run the skill's engine outside the approval prompts, and the engine
is a binary the launcher downloads (checksum-verified) on first use.
The skill still uses that engine when you invoke it. When a new design
reaches for its online catalog it asks once about anonymous telemetry;
`npx impeccable telemetry off` or `DO_NOT_TRACK=1` turns it off.

To update: copy `.claude/skills/impeccable` and `.claude/agents` from a
newer upstream release and review the diff before committing.
