import * as assert from "assert";
import { findPairs, linkedRangesAt, partnerEdit } from "../src/scanner";

/** Cursor marked with "|" in src. Returns the two linked names as text, or undefined. */
function linked(src: string, lang: string): string[] | undefined {
    const offset = src.indexOf("|");
    const text = src.slice(0, offset) + src.slice(offset + 1);
    const r = linkedRangesAt(text, lang, offset);
    return r?.map(([s, e]) => `${s}:${text.slice(s, e)}`);
}
function names(src: string, lang: string): string[] {
    return findPairs(src, lang)
        .map((p) => p.open.name)
        .sort();
}
/** Apply a typed edit at "|" (insert ins, deleting del chars) and return the classic-mode result text. */
function classic(src: string, lang: string, ins: string, del = 0): string {
    const offset = src.indexOf("|");
    const old = src.slice(0, offset) + src.slice(offset + 1);
    const after = old.slice(0, offset) + ins + old.slice(offset + del);
    const e = partnerEdit(old, lang, { offset, length: del, text: ins });
    if (!e) return after;
    assert.strictEqual(after.slice(e.offset, e.offset + e.length), e.expect);
    return after.slice(0, e.offset) + e.text + after.slice(e.offset + e.length);
}

describe("pairing basics", () => {
    it("pairs open and close names at the cursor, both ends", () => {
        assert.deepStrictEqual(linked("<di|v>x</div>", "php"), ["1:div", "8:div"]);
        assert.deepStrictEqual(linked("<div>x</d|iv>", "php"), ["1:div", "8:div"]);
        assert.deepStrictEqual(linked("<div|>x</div>", "php"), ["1:div", "8:div"]); // touching the end
        assert.deepStrictEqual(linked("<|div>x</div>", "php"), ["1:div", "8:div"]); // touching the start
    });
    it("nothing outside a name", () => {
        assert.strictEqual(linked("<div cl|ass='a'>x</div>", "php"), undefined);
        assert.strictEqual(linked("<div>x|</div>", "php"), undefined);
    });
    it("nested tags of the same name pair correctly", () => {
        const src = "<div><div>a</div><di|v>b</div></div>";
        const r = linked(src, "php")!;
        assert.deepStrictEqual(r.map((x) => x.split(":")[0]), ["18", "25"]);
    });
    it("outer pair across nested same-name tags (#16)", () => {
        assert.deepStrictEqual(
            linked("<d|iv>\n  <div></div>\n  <div>x</div>\n</div>", "php")!.map((x) => +x.split(":")[0]),
            [1, 37],
        );
    });
    it("multi-line start tag with attributes (#19, the most upvoted issue)", () => {
        const src = '<but|ton\n  class="a"\n  type="submit"\n  disabled\n>\n  Go\n</button>';
        assert.deepStrictEqual(linked(src, "php")!.map((x) => x.split(":")[1]), ["button", "button"]);
    });
    it("> inside quoted attribute values does not end the tag", () => {
        assert.deepStrictEqual(linked("<a| title='1 > 0' data-x=\"<b>\">t</a>", "php")!.length, 2);
    });
    it("void and self-closing elements are not pushed", () => {
        assert.deepStrictEqual(names("<p><br><img src=x><input/><span/>t</p>", "php"), ["p"]);
    });
    it("XML is case-sensitive and has no void elements", () => {
        assert.deepStrictEqual(names("<br>x</br><A></a>", "xml"), ["br"]);
        assert.deepStrictEqual(names("<DIV>x</div>", "php"), ["DIV"]);
        assert.strictEqual(linked("<DI|V>x</div>", "php"), undefined); // different spelling: don't force one
    });
    it("implicitly closed HTML tags (li, p) don't break outer pairs", () => {
        assert.deepStrictEqual(linked("<u|l><li>a<li>b</ul>", "php")!.map((x) => x.split(":")[0]), ["1", "16"]);
    });
    it("stray close tag ignored", () => {
        assert.deepStrictEqual(names("</span><p>x</p>", "php"), ["p"]);
    });
    it("unterminated tag while typing does not swallow the next tag", () => {
        assert.deepStrictEqual(names("<section>\n<div class=\n<p>x</p>\n</section>", "php"), ["p", "section"]);
    });
    it("comparisons are not tags", () => {
        assert.deepStrictEqual(names("a < b and 3<4 <p>x</p>", "php"), ["p"]);
    });
    it("custom elements, namespaces, dotted and non-ASCII names", () => {
        assert.deepStrictEqual(names("<my-el>a</my-el><svg:rect></svg:rect><Foo.Bar>b</Foo.Bar><café>c</café>", "xml").length, 4);
    });
    it("fragments <></>", () => {
        assert.deepStrictEqual(linked("<|>x</>", "astro"), ["1:", "5:"]);
    });
});

describe("skipped regions", () => {
    it("comments, CDATA, doctype", () => {
        assert.deepStrictEqual(names("<!DOCTYPE html><!-- <div> --><p><![CDATA[<b>]]></p>", "php"), ["p"]);
    });
    it("script and style contents are text (generics, comparisons, strings)", () => {
        const src = "<div><script>if (a<b) x = '<span>'; let m: Map<string, T> = f<div>();</script></div>";
        assert.deepStrictEqual(names(src, "php"), ["div", "script"]);
    });
    it("PHP blocks inside text and inside tags", () => {
        const src = "<?php if ($a < 2) { echo '<span>'; } ?>\n<div <?php echo $x > 1 ? 'a' : 'b'; ?> class=\"<?= $c ?>\">\n<p>x</p>\n</div>";
        assert.deepStrictEqual(names(src, "php"), ["div", "p"]);
        assert.deepStrictEqual(linked(src.replace("<div", "<d|iv"), "php")!.map((x) => x.split(":")[1]), ["div", "div"]);
    });
    it("unterminated <?php at the end of a file (valid PHP) swallows the rest", () => {
        assert.deepStrictEqual(names("<p>x</p>\n<?php\n$a = '<b></b>';", "php"), ["p"]);
    });
    it("ERB / EJS / ASP delimiters", () => {
        assert.deepStrictEqual(names("<ul><% if a < b %><li>x</li><% end %></ul>", "erb"), ["li", "ul"]);
    });
    it("Twig / Jinja / Liquid / Blade / Handlebars delimiters", () => {
        const src = "{# <b> #}{% if a < b %}<div {{ attrs }} {% if x > 1 %}hidden{% endif %}>{{ a < b }}</div>{% endif %}{!! '<i>' !!}{{-- <em> --}}";
        assert.deepStrictEqual(names(src, "twig"), ["div"]);
    });
    it("lone {{ in text is just text", () => {
        assert.deepStrictEqual(names("price {{ <p>x</p>", "php"), ["p"]);
    });
    it("XML processing instruction and CDATA", () => {
        assert.deepStrictEqual(names('<?xml version="1.0"?><root><![CDATA[<x>]]><item>a</item></root>', "xml"), ["item", "root"]);
    });
});

describe("Svelte / Astro / MDX", () => {
    it("arrow functions and comparisons in attribute expressions (Svelte)", () => {
        const src = "<button on:click={() => count > 1 && go()} disabled={a > b}>{count}</button>";
        assert.deepStrictEqual(names(src, "svelte"), ["button"]);
        assert.deepStrictEqual(linked(src.replace("</button>", "</butt|on>"), "svelte")!.length, 2);
    });
    it("Svelte blocks {#if}/{:else}/{/if} and comparisons in text", () => {
        const src = "{#if count<10}<p>small</p>{:else}<strong>big</strong>{/if}";
        assert.deepStrictEqual(names(src, "svelte"), ["p", "strong"]);
    });
    it("svelte:head and components", () => {
        assert.deepStrictEqual(names("<svelte:head><title>x</title></svelte:head><Card>a</Card>", "svelte"), ["Card", "svelte:head", "title"]);
    });
    it("Astro frontmatter is skipped, tags inside .map() still pair", () => {
        const src = "---\nconst a = b < c;\nconst t = '<div>';\n---\n<ul>{items.map((i) => <li>{i}</li>)}</ul>";
        assert.deepStrictEqual(names(src, "astro"), ["li", "ul"]);
    });
    it("Astro attribute with object literal and template string", () => {
        const src = "<div style={{ width: `${w > 1 ? 2 : 3}px` }} class:list={['a', { b: x > y }]}>x</div>";
        assert.deepStrictEqual(names(src, "astro"), ["div"]);
    });
});

describe("Markdown", () => {
    it("inline HTML pairs; fenced code and inline code don't", () => {
        const src = "# T\n\n<details>\n<summary>More</summary>\n\n```html\n<details>\n<div>\n```\n\nUse `<div>` here.\n\n</details>\n";
        assert.deepStrictEqual(names(src, "markdown"), ["details", "summary"]);
    });
    it("frontmatter skipped", () => {
        assert.deepStrictEqual(names("---\ntitle: a < b <x>\n---\n<kbd>K</kbd>", "markdown"), ["kbd"]);
    });
});

describe("classic mode (linked editing off)", () => {
    it("typing in the open tag renames the close tag", () => {
        assert.strictEqual(classic("<div|>a</div>", "php", "x"), "<divx>a</divx>");
    });
    it("typing in the close tag renames the open tag", () => {
        assert.strictEqual(classic("<div>a</d|iv>", "php", "X"), "<dXiv>a</dXiv>");
    });
    it("deleting a character", () => {
        assert.strictEqual(classic("<section>a</sectio|n>", "php", "", 1), "<sectio>a</sectio>");
    });
    it("replacing the whole name (paste)", () => {
        assert.strictEqual(classic("<|div>\n<p>a</p>\n</div>", "php", "main", 3), "<main>\n<p>a</p>\n</main>");
    });
    it("typing a space after the name (adding an attribute) does not touch the close tag", () => {
        assert.strictEqual(classic("<div|>a</div>", "php", " "), "<div >a</div>");
    });
    it("typing > does not touch the close tag", () => {
        assert.strictEqual(classic("<div|>a</div>", "php", ">"), "<div>>a</div>");
    });
    it("works with nested same-name tags and in Svelte", () => {
        assert.strictEqual(classic("<b><b>x</b></b|>", "svelte", "i"), "<bi><b>x</b></bi>");
    });
    it("no partner, no edit", () => {
        assert.strictEqual(classic("<img| src=x>", "php", "g"), "<imgg src=x>");
    });
});

describe("performance", () => {
    it("scans a 1 MB document in well under a second", () => {
        const chunk = '<div class="row"><?php echo $a < $b; ?><span>{{ x }}</span><br><img src="a"></div>\n';
        const big = chunk.repeat(Math.ceil(1_000_000 / chunk.length));
        const t = Date.now();
        const pairs = findPairs(big, "php");
        assert.ok(Date.now() - t < 1000, `${Date.now() - t} ms`);
        assert.strictEqual(pairs.length, 2 * Math.ceil(1_000_000 / chunk.length));
    });
});

describe("rename sessions (emptied names)", () => {
    const { transformSpans, partnerEditForSpans } = require("../src/scanner");
    it("spans follow edits before, inside and at the edges, and survive an empty name", () => {
        // "<div>a</div>": spans [1,4] and [7,10]
        let s = transformSpans([[1, 4], [7, 10]], [{ offset: 1, length: 3, text: "" }, { offset: 7, length: 3, text: "" }]);
        assert.deepStrictEqual(s, [[1, 1], [4, 4]]); // "<>a</>"
        s = transformSpans(s, [{ offset: 1, length: 0, text: "p" }, { offset: 4, length: 0, text: "p" }]);
        assert.deepStrictEqual(s, [[1, 2], [5, 6]]); // "<p>a</p>"
        assert.deepStrictEqual(transformSpans([[5, 8]], [{ offset: 0, length: 0, text: "xx" }]), [[7, 10]]);
        assert.strictEqual(transformSpans([[5, 8]], [{ offset: 4, length: 3, text: "" }]), undefined);
    });
    it("classic mode: typing into an emptied open name renames the emptied close name", () => {
        const old = "< class=a>x</>"; // spans [1,1] and [13,13]
        const e = partnerEditForSpans(old, [[1, 1], [13, 13]], { offset: 1, length: 0, text: "s" });
        assert.deepStrictEqual(e, { offset: 14, length: 0, text: "s", expect: "" });
    });
});
