"""End-to-end in a real VS Code (VS Code server web build + Chromium via Playwright), for machines without GTK.
Setup: see e2e/README.md. Usage: WS=/path/to/copy/of/e2e/fixture PORT=8131 python3 e2e/web.py
Types into real editors with the keyboard and reads the saved files back. Prints PASS/FAIL per check, exits 1 on FAIL.
EXPECT=original runs the same steps against the original extension and only reports (no exit code)."""
import os
import sys
import time

from playwright.sync_api import sync_playwright

WS = os.environ.get("WS", "/tmp/art-e2e/ws")
PORT = os.environ.get("PORT", "8131")
SHOT = os.environ.get("SHOT", os.path.join(os.path.dirname(WS), "art-e2e.png"))
results = []


def check(name, ok, detail=""):
    results.append(("PASS " if ok else "FAIL ") + name + ("" if ok else f": {detail[:400]!r}"))


def read(name):
    with open(os.path.join(WS, name), encoding="utf8") as f:
        return f.read()


def open_file(pg, name):
    pg.keyboard.press("Control+p"); time.sleep(1)
    pg.keyboard.type(name); time.sleep(1.5); pg.keyboard.press("Enter"); time.sleep(3)


def goto(pg, line, col):
    pg.keyboard.press("Control+g"); time.sleep(0.8)
    pg.keyboard.type(f"{line}:{col}"); time.sleep(0.5); pg.keyboard.press("Enter")
    time.sleep(1.5)  # linked editing ranges are computed shortly after the cursor moves


def retype(pg, backspaces, text):
    for _ in range(backspaces):
        pg.keyboard.press("Backspace"); time.sleep(0.15)
    pg.keyboard.type(text, delay=120)
    time.sleep(1)


def save(pg):
    pg.keyboard.press("Escape"); pg.keyboard.press("Control+s"); time.sleep(1.5)


with sync_playwright() as p:
    b = p.chromium.launch(args=["--no-sandbox", "--disable-dev-shm-usage"])
    pg = b.new_page(viewport={"width": 1400, "height": 900})
    pg.goto(f"http://127.0.0.1:{PORT}/?folder={WS}")
    pg.wait_for_selector(".monaco-workbench", timeout=60000)
    time.sleep(8)
    for _ in range(3):
        if "Restricted Mode is intended" not in pg.inner_text("body"):
            break
        pg.get_by_text("Manage", exact=True).first.click(); time.sleep(3)
        pg.get_by_role("button", name="Trust", exact=True).first.click(); time.sleep(3)
    while pg.locator(".monaco-modal-editor-block").count():
        pg.keyboard.press("Escape"); time.sleep(1)
        if pg.locator(".monaco-modal-editor-block").count():
            pg.keyboard.press("Control+F4"); time.sleep(1)
            break

    # PHP: HTML around <?php ?> blocks with "<" and ">" in them (VS Code has no tag renaming in PHP)
    open_file(pg, "page.php")
    goto(pg, 2, 5)
    retype(pg, 3, "section")
    pg.screenshot(path=SHOT)
    save(pg)
    t = read("page.php")
    check("PHP: <div> renamed to <section>, closing tag follows", "<section class=\"card\"" in t and "\n</section>" in t, t)
    check("PHP: the '<span>' string inside <?php ?> is untouched", "echo '<span>';" in t, t)
    pg.keyboard.press("Control+z"); time.sleep(0.8)
    save(pg)
    t = read("page.php")
    opened = t.split("\n")[1].split(" ")[0][1:]
    closed = t.strip().split("\n")[-1][2:-1]
    check("PHP: undo keeps both tags in step", opened == closed, t)

    # Svelte: arrow function with ">" in an attribute expression; rename from the closing tag
    open_file(pg, "App.svelte")
    goto(pg, 7, 9)
    retype(pg, 6, "Btn")
    save(pg)
    t = read("App.svelte")
    check("Svelte: </button> renamed to </Btn>, opening tag follows past on:click={() => count > 1}",
          t.count("<Btn on:click={() => count > 1 && go()}") == 1 and "</Btn>" in t, t)

    # Astro: frontmatter with "<", tags inside {items.map(...)}
    open_file(pg, "index.astro")
    goto(pg, 5, 4)
    retype(pg, 2, "ol")
    save(pg)
    t = read("index.astro")
    check("Astro: <ul> renamed to <ol> past the frontmatter and the .map() expression", "<ol class=\"list\">" in t and "\n</ol>" in t and "1 < 2" in t, t)

    # Markdown: inline HTML; the <details> in the code block is not touched
    open_file(pg, "doc.md")
    goto(pg, 7, 9)
    retype(pg, 7, "section")
    save(pg)
    t = read("doc.md")
    check("Markdown: <details> renamed, closing tag follows, fenced code untouched",
          "\n<section>\n<summary>" in t and "\n</section>" in t and "```html\n<details>\n```" in t, t)

    # XML with editor.linkedEditing off in the workspace: classic mode, one undo step
    open_file(pg, "feed.xml")
    goto(pg, 3, 9)
    pg.keyboard.type("Item", delay=200); time.sleep(1.5)
    save(pg)
    t = read("feed.xml")
    check("XML, linked editing off (classic mode): <entry> -> <entryItem>, closing tag follows", "<entryItem id=\"1\">" in t and "</entryItem>" in t, t)
    pg.keyboard.press("Control+z"); time.sleep(1)
    save(pg)
    t = read("feed.xml")
    import re
    m1, m2 = re.search(r"<(entry\w*) id", t), re.search(r"</(entry\w*)>", t)
    check("XML classic mode: Ctrl+Z undoes the keystroke in both tags (never leaves them mismatched)",
          bool(m1 and m2) and m1.group(1) == m2.group(1) and m1.group(1) != "entryItem", t)

    # HTML: VS Code's own linked editing, switched on by this extension's defaults
    open_file(pg, "index.html")
    time.sleep(4)  # the HTML language server starts on first use
    goto(pg, 4, 7)
    retype(pg, 3, "main")
    save(pg)
    t = read("index.html")
    check("HTML: name deleted with Backspace then retyped: closing tag follows (VS Code's built-in alone leaves </>)", "<main id=\"x\">" in t and "</main>" in t, t)

    # Reported bugs of the original
    open_file(pg, "multiline.php")
    goto(pg, 1, 5)
    retype(pg, 3, "main")
    save(pg)
    t = read("multiline.php")
    check("#19 multi-line start tag: closing tag follows", t.startswith("<main\n") and t.rstrip().endswith("</main>"), t)

    open_file(pg, "nested.php")
    goto(pg, 1, 5)
    retype(pg, 3, "main")
    save(pg)
    t = read("nested.php")
    check("#16 nested same-name tags: the outer pair is renamed, not the inner close", t == "<main>\n  <div>a</div>\n</main>\n", t)

    open_file(pg, "comment.php")
    goto(pg, 1, 5)
    retype(pg, 3, "main")
    save(pg)
    t = read("comment.php")
    check("tag inside a comment is not taken as the partner", t == "<main>\n<!-- </div> -->\n<p>a</p>\n</main>\n", t)

    open_file(pg, "fast.php")
    goto(pg, 1, 5)
    for _ in range(3):
        pg.keyboard.press("Backspace")
    pg.keyboard.type("section", delay=15)
    time.sleep(2)
    save(pg)
    t = read("fast.php")
    check("#36 fast typing (15 ms/key): closing tag follows", t == '<section class="x">\n  <p>a</p>\n</section>\n', t)
    for _ in range(12):
        pg.keyboard.press("Control+z"); time.sleep(0.3)
    save(pg)
    t = read("fast.php")
    check("#565/#588 undo all the way back gives the original file", t == '<div class="x">\n  <p>a</p>\n</div>\n', t)

    open_file(pg, "eq.php")
    goto(pg, 1, 5)
    pg.keyboard.press("Control+Delete"); time.sleep(1)
    save(pg)
    t = read("eq.php")
    check("#629 Ctrl+Delete of an attribute after the name: closing tag untouched (no </div=>)", t.endswith("a</div>\n") and "=>" not in t.split("a</")[1], t)

    open_file(pg, "paste.php")
    goto(pg, 4, 6)
    for _ in range(7):
        pg.keyboard.press("Shift+ArrowRight")
    pg.keyboard.press("Control+c"); time.sleep(0.5)
    goto(pg, 1, 2)
    for _ in range(3):
        pg.keyboard.press("Shift+ArrowRight")
    time.sleep(1)
    pg.keyboard.press("Control+v"); time.sleep(1.5)
    save(pg)
    t = read("paste.php")
    check("#632 paste a new name over the tag name: closing tag follows", t.startswith("<section>") and "\n</section>\n" in t, t)
    for _ in range(3):
        pg.keyboard.press("Control+z"); time.sleep(0.5)
    save(pg)
    t = read("paste.php")
    check("#632 then undo: back to the original, and more undos don't redo the paste", t == "<div>\n  <p>a</p>\n</div>\n<!-- section -->\n", t)

    open_file(pg, "colon.hbs")
    time.sleep(3)
    goto(pg, 1, 21)
    retype(pg, 9, "Widget")
    save(pg)
    t = read("colon.hbs")
    check("#637 Ember/Handlebars names with colons (<Path::To::Component>)", t.startswith("<Path::To::Widget ") and "</Path::To::Widget>" in t, t)
    b.close()

print("\n".join(results))
print("screenshot:", SHOT)
if os.environ.get("EXPECT") != "original":
    sys.exit(1 if any(r.startswith("FAIL") for r in results) else 0)
