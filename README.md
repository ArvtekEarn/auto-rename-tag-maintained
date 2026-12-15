# Auto Rename Tag (Maintained)

Rename an opening tag and the closing tag follows, and the other way round. In **PHP, Blade, Twig, Svelte, Astro,
Vue, XML, Markdown, ERB, Razor, Jinja, Liquid** and more, and in HTML, JSX and TSX.

A maintained, rewritten version of [Auto Rename Tag](https://github.com/formulahendry/vscode-auto-rename-tag) by
Jun Han (26 million installs, last release February 2022). Same job, new engine:

- **Undo works.** Both names change in the same keystroke, through VS Code's own linked editing, the engine behind
  its built-in HTML tag renaming. No separate edit, no broken undo history, no edit loops.
- **Light**: no language server process, nothing runs on every keystroke (the original syncs every open file to a
  separate process).
- **Where VS Code doesn't do it**: HTML inside PHP files, Blade, Twig, Svelte, Astro, XML, Markdown... VS Code's
  `editor.linkedEditing` covers HTML, Handlebars and JSX/TSX only, and is off by default. This extension switches it
  on there and pairs tags itself everywhere else.
- **Understands the code around the tags**: multi-line start tags, `>` in attribute values, `<?php ?>`, `<% %>`,
  `{{ }}`, `{% %}`, Svelte and Astro expressions like `on:click={() => count > 1}`, Astro frontmatter, `<script>`
  and `<style>` contents, Markdown code blocks, comments and CDATA.
- **In Cursor, VSCodium and Windsurf** too: published on Open VSX.

![Renaming a tag in a PHP file](images/demo.png)

Docs and answers to common questions (undo, CPU, PHP/Blade, Svelte/Astro, built-in linked editing): https://arvtekearn.github.io/auto-rename-tag-maintained/

## Install

Search for "Auto Rename Tag (Maintained)" in the Extensions view (VS Code, Cursor, VSCodium, Windsurf), or
`ext install arvtekearn.auto-rename-tag-maintained`. **Disable the original Auto Rename Tag** so tags are not
renamed twice (the extension reminds you once).

## Settings

| Setting | Default | |
|---|---|---|
| `autoRenameTag.languages` | PHP, Blade, Twig, Svelte, Astro, Vue, XML, Markdown, ERB, Razor... (42 ids) | Language ids where this extension pairs tags. If you never set it, the original's `auto-rename-tag.activationOnLanguage` is used when it lists languages. |
| `autoRenameTag.mode` | `auto` | `auto`: linked editing where `editor.linkedEditing` is on (this extension turns it on for its languages), classic rename elsewhere. `linked`, `classic`, or `off`. Can be set per language. |

To stop tag renaming in one language, for example HTML:

```json
"[html]": { "editor.linkedEditing": false }
```

With linked editing off for a language listed in `autoRenameTag.languages`, the extension falls back to the
classic rename (the partner tag is renamed after each keystroke, in the same undo step). Set
`"autoRenameTag.mode": "off"` for that language to stop that too.

## Support

Free and open source, and it stays free. If it saves you time, you can [chip in what you like](https://arvtek.gumroad.com/l/support) (pay what you want): it pays for the fixes and for testing each new VS Code release.

## Not affiliated

Independent, community-maintained. Not affiliated with Jun Han, the original extension, or Microsoft. Issues and
pull requests welcome on [GitHub](https://github.com/ArvtekEarn/auto-rename-tag-maintained). MIT licence.
