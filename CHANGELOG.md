# Changelog

## 1.0.1 (2026-12-15)

- The Sponsor link (VS Code Extensions view, Marketplace, Open VSX) and the README point to a pay-what-you-want support page: https://arvtek.gumroad.com/l/support. No code change.

## 1.0.0 (December 2026)

First release of the maintained version of Auto Rename Tag (formulahendry.auto-rename-tag 0.1.10, last released
February 2022). Rewritten engine, same job.

- Uses VS Code's **linked editing** (the engine behind the built-in HTML tag renaming): both names change in the
  same keystroke, so undo and redo stay in step by design (reported against the original: #565, #588, #632). No
  language server process: the original synced every open document to a separate process on each keystroke, the
  likely cause of the CPU reports (#621, #622, #623, #633). Nothing runs per keystroke in linked mode.
- Ctrl+Delete right after a tag name no longer copies the attribute into the closing tag (#629:
  `<divclass="text">a</divclass=>`).
- Deleting the whole name with Backspace and typing a new one still renames the closing tag (VS Code's built-in HTML
  renaming leaves `</>` there).
- Pairs tags where VS Code has no renaming of its own: **PHP** (HTML around `<?php ?>`), Blade, Twig, Jinja,
  Django, Nunjucks, Liquid, **Svelte**, **Astro**, Vue, **XML**/XSL/SVG, **Markdown**/MDX, ERB, EJS, Razor, JSP,
  Go templates, Templ, HEEx, Edge, WXML, MJML and more (setting `autoRenameTag.languages`).
- Switches on VS Code's own tag renaming (`editor.linkedEditing`) for HTML, Handlebars, JSX and TSX, which is off by
  default (#624, #640).
- Multi-line start tags, attributes containing `>`, comparisons and generics in `<script>`, template tags
  (`<?php ?>`, `<% %>`, `{{ }}`, `{% %}`, `{# #}`, `{!! !!}`), Svelte/Astro expressions (`on:click={() => a > b}`),
  Astro/Markdown frontmatter, Markdown code blocks and inline code, comments, CDATA, void elements, fragments `<></>`,
  names with colons (Ember `<Path::To::Component>`, #637), nested same-name tags.
- Works in Restricted Mode and virtual workspaces.
- Classic mode for files where you turned linked editing off: renames the partner after each keystroke, merged
  into the same undo step (`autoRenameTag.mode`).
- Reads the original's `auto-rename-tag.activationOnLanguage` if you set it. Warns once if the original is still
  enabled.
- On Open VSX (Cursor, VSCodium, Windsurf, Gitpod) and the VS Code Marketplace. No runtime dependencies.
