# End-to-end test (real VS Code, keyboard)

`web.py` drives the VS Code **web server** build with Chromium/Playwright: it types into real editors and reads the
saved files back. 18 checks: PHP, Svelte, Astro, Markdown, XML (classic mode), HTML, and the original's reported bugs
(#19, #16, #36, #565/#588, #629, #632, #637). `lang-stub/` registers the `svelte` and `astro` language ids.

1. download `https://update.code.visualstudio.com/latest/server-linux-x64-web/stable`, untar (keep it outside the repo)
2. `code-server --extensions-dir ext --server-data-dir data --install-extension auto-rename-tag-maintained.vsix --install-extension stub.vsix`
   (`stub.vsix`: `npx @vscode/vsce package --allow-missing-repository --skip-license` in `lang-stub/`)
3. `code-server --host 127.0.0.1 --port 8137 --without-connection-token --accept-server-license-terms --extensions-dir ext --server-data-dir data`
4. copy `fixture/` to `$WS`, then `WS=$WS PORT=8137 python3 e2e/web.py` (`EXPECT=original` to run it against another extension and only report)

Results, 13 Dec 2026, VS Code 1.150.0 web server:
- **this extension 1.0.0: 18/18 PASS.**
- **original formulahendry.auto-rename-tag 0.1.10 (from Open VSX): 17/18.** It fails #629: Ctrl+Delete right after
  `<div` gives `<divclass="text">a</divclass=>` (it copies the attribute into the closing tag). The 2017–2022 bug
  reports (#19, #16, #36, #565, #588, #632, #637) do **not** reproduce on VS Code 1.150 with slow or 15 ms/key typing.
- VS Code's built-in HTML linked editing alone (without this extension's provider) fails the "delete the whole name
  with Backspace, retype" check: the closing tag stays `</>`.
