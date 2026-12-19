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
