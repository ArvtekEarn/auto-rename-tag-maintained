# Distribution: where people ask for this, and reply drafts

Research notes, 13 Dec 2026. Nothing here has been posted. Every reply below is a draft for the maintainer to
post himself, under his own account, if he wants to. Each one **says up front that he maintains the fork**. Stack
Overflow requires that disclosure, and GitHub users expect it.

Docs site: https://arvtekearn.github.io/auto-rename-tag-maintained/ (one page per question below).

## 1. The original repository's open issues (formulahendry/vscode-auto-rename-tag)

481 open issues. The last release was 0.1.10 (Feb 2022) and the last push was March 2023. The original has 26.4M Marketplace installs, and 644k
downloads of the frozen 0.1.10 on Open VSX. Most open issues are VS Code's automatic "Extension causes high cpu load" reports (344 of them,
mostly with no text), which aren't worth replying to. The ones below are where a reply helps the people subscribed to
them. Post **one comment per issue at most**, and don't spam the CPU duplicates.

| Issue | 👍 / comments | Intent | Page |
|---|---|---|---|
| [#19](https://github.com/formulahendry/vscode-auto-rename-tag/issues/19) Does not handle multi-line starting tags | 20 / 11 | multi-line | multi-line-tags |
| [#565](https://github.com/formulahendry/vscode-auto-rename-tag/issues/565) undo/redo broken after IntelliSense rename | 14 / 3 | undo | undo-redo-broken |
| [#588](https://github.com/formulahendry/vscode-auto-rename-tag/issues/588) Breaks Undo History | 12 / 2 | undo | undo-redo-broken |
| [#624](https://github.com/formulahendry/vscode-auto-rename-tag/issues/624) Obsolete since VS Code 1.79? | 8 / 5 | built-in vs extension | linked-editing-vs-auto-rename-tag |
| [#547](https://github.com/formulahendry/vscode-auto-rename-tag/issues/547) ReactJS Component Renaming | 7 / 7 | JSX | svelte-astro-vue-jsx |
| [#32](https://github.com/formulahendry/vscode-auto-rename-tag/issues/32) Causing 99% CPU usage | 5 / 9 | CPU | high-cpu |
| [#640](https://github.com/formulahendry/vscode-auto-rename-tag/issues/640) This is now built-in | 5 / 2 | built-in vs extension | linked-editing-vs-auto-rename-tag |
| [#608](https://github.com/formulahendry/vscode-auto-rename-tag/issues/608) Cut/delete causes undo loop | 3 / 1 | undo | undo-redo-broken |
| [#628](https://github.com/formulahendry/vscode-auto-rename-tag/issues/628) Add support for php blade files | 0 / 0 | PHP/Blade | php-blade-twig |
| [#559](https://github.com/formulahendry/vscode-auto-rename-tag/issues/559) vscodium | 1 / 1 | Open VSX | cursor-vscodium-open-vsx |
| [#629](https://github.com/formulahendry/vscode-auto-rename-tag/issues/629) stops working when name appended with `=` | 0 / 0 | bug fixed in 1.0.0 (Ctrl+Delete → `</divclass=>`) | undo-redo-broken |
| [#637](https://github.com/formulahendry/vscode-auto-rename-tag/issues/637) support colons in tags (Ember) | 0 / 0 | fixed in 1.0.0 | multi-line-tags |
| [#41](https://github.com/formulahendry/vscode-auto-rename-tag/issues/41), [#465](https://github.com/formulahendry/vscode-auto-rename-tag/issues/465) ERB | 0 / 1 | templates | php-blade-twig |

### Reply drafts (GitHub)

**#19 (multi-line start tags)**

```
I maintain a fork of this extension (Auto Rename Tag (Maintained), MIT, credits Jun Han). It pairs multi-line start tags, `>` inside attribute values and nested same-name tags; #19 is one of its end-to-end tests in a real VS Code. Marketplace: arvtekearn.auto-rename-tag-maintained, also on Open VSX. Details: https://arvtekearn.github.io/auto-rename-tag-maintained/multi-line-tags/
```

**#565 / #588 / #608 (undo)**

```
For anyone still hitting this: I maintain a fork (Auto Rename Tag (Maintained), MIT) that renames both tags through VS Code's linked editing instead of a second edit, so one Ctrl+Z undoes both names. Undo is covered by its end-to-end test. arvtekearn.auto-rename-tag-maintained on the Marketplace and Open VSX. Why the original's undo goes wrong: https://arvtekearn.github.io/auto-rename-tag-maintained/undo-redo-broken/
```

**#624 / #640 (built-in?)**

```
Partly true: `editor.linkedEditing` covers HTML, Handlebars and JSX/TSX, and it's off by default. PHP, Blade, Twig, Svelte, Astro, Markdown and others get nothing from it. Disclosure: I maintain a fork built on the same linked-editing API that adds those languages and switches the built-in on for HTML/JSX. Comparison table: https://arvtekearn.github.io/auto-rename-tag-maintained/linked-editing-vs-auto-rename-tag/ If you only write HTML/React, the setting alone is enough.
```

**#628 (Blade) / #41 / #465 (ERB)**

```
I maintain a fork (Auto Rename Tag (Maintained), MIT) that pairs tags in Blade, PHP, Twig, ERB, Razor and more, and skips {{ }}, {!! !!}, <?php ?> and <% %>. arvtekearn.auto-rename-tag-maintained on the Marketplace and Open VSX: https://arvtekearn.github.io/auto-rename-tag-maintained/php-blade-twig/
```

**#559 (VSCodium)**

```
The original is on Open VSX as 0.1.10. Disclosure: I maintain a fork that's also on Open VSX and kept current: https://open-vsx.org/extension/arvtekearn/auto-rename-tag-maintained (works in VSCodium, Cursor, Windsurf).
```

**#629 (`</divclass=>`) and #637 (colons)**

```
Fixed in a fork I maintain (Auto Rename Tag (Maintained) 1.0.0, MIT). It's covered by an end-to-end test. arvtekearn.auto-rename-tag-maintained on the Marketplace and Open VSX.
```

## 2. Stack Overflow

Questions found through the Stack Exchange API (votes, views, as of 13 Dec 2026). The accepted answers point to
`editor.linkedEditing` or to the original extension. A new answer is only worth posting where it adds something
(the template-language gap). Stack Overflow's self-promotion rule: disclose the affiliation in the answer itself,
answer the question first, and link at most once.

| Question | Score / views | Angle |
|---|---|---|
| [How to automatically change the matching closing tag](https://stackoverflow.com/q/51803668) | 137 / 85.7k | Answers cover linkedEditing (200), the original extension (103) and F2 (54). Gap: PHP/Blade/Svelte/Astro, and linkedEditing is off by default |
| [Select matching element / rename HTML tag](https://stackoverflow.com/q/36628833) | 95 / 63k | same gap |
| [How to disable VS Code auto-rename-tag / HTML mirror](https://stackoverflow.com/q/59392671) | 29 / 12.5k | the opposite intent (turning it off); per-language `editor.linkedEditing: false`, or `autoRenameTag.mode: off` |
| [Why isn't linked editing disabled even when false](https://stackoverflow.com/q/76698689) | −1 / 1.4k | the answer already blames the original extension; nothing to add |
| [Implement Auto rename tag in Monaco](https://stackoverflow.com/q/77373237) | 1 / 158 | not our user |

### Answer draft (51803668), only if he wants it

```
The built-in `editor.linkedEditing` (answer above) works in HTML, Handlebars and, since VS Code 1.79, JSX/TSX. Two catches: it's off by default, and other language modes (PHP, Blade, Twig, Svelte, Astro, Markdown...) don't get it. Turn it on per language:

"[html]": { "editor.linkedEditing": true },
"[typescriptreact]": { "editor.linkedEditing": true }

For PHP and template files you need an extension. Disclosure: I maintain Auto Rename Tag (Maintained), an MIT rewrite of the original Auto Rename Tag on the same linked-editing API, covering about 40 template languages: https://marketplace.visualstudio.com/items?itemName=arvtekearn.auto-rename-tag-maintained
```

## 3. Reddit

Reddit blocks this server (HTTP 403 and a "blocked by network security" page through a real browser), so these
threads were found through a search engine and **not read**. Check them before replying, and check each subreddit's
self-promotion rules. Many subreddits ban links to your own project unless they're in a weekly thread.

- r/vscode, "VSCode 1.79.0 adds support for linked editing of JSX": https://www.reddit.com/r/vscode/comments/146uv85/ . This is the "built-in vs extension" discussion. Best fit for the comparison page.
- r/webdev, "What VS Code extensions do you actually enjoy/use": https://www.reddit.com/r/webdev/comments/1dhrpzp/ . Auto Rename Tag is usually in such lists. Low value unless the thread is new.
- r/webdev, "I hate VS Code": https://www.reddit.com/r/webdev/comments/15bhiuw/ . Old. Skip.

Better than replying to old threads: a single post in r/vscode (or r/PHP, r/laravel, r/sveltejs, r/astrojs) when
there is something to show, e.g. "Auto Rename Tag for Blade/Svelte/Astro, maintained, with a GIF". **Only if the
subreddit's rules allow it**, and written by him.

## 4. Other places (not checked in depth)

- dev.to articles telling people they "don't need Auto Rename Tag anymore" (e.g. https://dev.to/vozmi/you-dont-need-auto-rename-tag-extension-anymore-1f86,
  https://dev.to/robole/vs-code-auto-rename-html-tags-in-react-vue-svelte-nunjucks-and-others-1foo). Their comment sections
  ask about Vue, JSX and PHP. A disclosed comment pointing to the comparison page would fit there.
- Laracasts / Laravel forums (Blade) and the Svelte / Astro Discords: not searched.

## Measuring

`tools/live_numbers.py` in the private tracking repo records Marketplace installs, Open VSX downloads and whether this site
is up and indexed. The kill line is under 300 installs eight weeks after listing.
