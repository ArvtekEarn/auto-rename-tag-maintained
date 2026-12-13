// Tolerant tag scanner and pairer for HTML-like text embedded in template languages.
// Pure (no vscode import) so it is unit-tested directly. Linear in the document size.

export interface Tag {
    name: string;
    /** offset of the first character of the name (just after "<" or "</") */
    nameStart: number;
    /** offset just after the last character of the name */
    nameEnd: number;
    closing: boolean;
    selfClosing: boolean;
}

export interface Pair {
    open: Tag;
    close: Tag;
}

export interface Flavor {
    /** XML rules: case-sensitive names, no void elements, no raw-text elements, no template delimiters */
    xml: boolean;
    /** `{...}` inside a tag is an expression (Svelte, Astro, MDX, Templ): `>` inside it does not end the tag */
    braces: boolean;
    /** YAML/JS frontmatter between `---` lines at the top (Astro, Markdown, MDX) */
    frontmatter: boolean;
    /** Markdown: skip fenced code blocks and inline code spans */
    markdown: boolean;
}

const XML_LANGS = new Set(["xml", "xsl", "xslt", "svg", "xaml", "plist", "wxml", "xhtml", "xquery", "rss", "atom"]);
const BRACE_LANGS = new Set(["svelte", "astro", "mdx", "templ"]);
const FRONTMATTER_LANGS = new Set(["astro", "markdown", "mdx"]);
const MARKDOWN_LANGS = new Set(["markdown", "mdx"]);

export function flavorFor(languageId: string): Flavor {
    return {
        xml: XML_LANGS.has(languageId),
        braces: BRACE_LANGS.has(languageId),
        frontmatter: FRONTMATTER_LANGS.has(languageId),
        markdown: MARKDOWN_LANGS.has(languageId),
    };
}

export const VOID_ELEMENTS = new Set([
    "area", "base", "br", "col", "command", "embed", "hr", "img", "input", "keygen", "link", "menuitem", "meta",
    "param", "source", "track", "wbr",
]);
const RAW_TEXT = new Set(["script", "style", "textarea", "title"]);

/** Characters a tag name may contain (after the first). Anything else ends the name. */
function isNameChar(c: number): boolean {
    return (
        (c >= 97 && c <= 122) || // a-z
        (c >= 65 && c <= 90) || // A-Z
        (c >= 48 && c <= 57) || // 0-9
        c === 45 || c === 95 || c === 46 || c === 58 || c === 36 || c === 64 || // - _ . : $ @
        c >= 0xb7 // non-ASCII letters (custom elements may use them)
    );
}
function isNameStart(c: number): boolean {
    return (c >= 97 && c <= 122) || (c >= 65 && c <= 90) || c === 95 || c === 58 || c >= 0xc0;
}
function isSpace(c: number): boolean {
    return c === 32 || c === 9 || c === 10 || c === 13 || c === 12;
}

/** Valid content of a tag name while the user types (used to stop mirroring on a space, ">", quote...). */
export const NAME_PATTERN = /[^\s<>\/"'=]+/;

/** Template delimiters skipped in text and inside tags (non-XML only). Order matters: longest first. */
const DELIMS: [string, string][] = [
    ["<?", "?>"], // PHP, XML processing instructions
    ["<%", "%>"], // ERB, EJS, ASP, JSP
    ["{{--", "--}}"], // Blade comments
    ["{!!", "!!}"], // Blade raw echo
    ["{{", "}}"], // Mustache, Handlebars, Vue, Angular, Twig, Jinja, Liquid, Blade
    ["{%", "%}"], // Twig, Jinja, Nunjucks, Liquid, Django
    ["{#", "#}"], // Twig / Jinja comments
];

export function scanTags(text: string, flavor: Flavor): Tag[] {
    const tags: Tag[] = [];
    const n = text.length;
    let i = 0;

    if (flavor.frontmatter) {
        const m = /^(?:﻿)?---[ \t]*\r?\n[\s\S]*?\r?\n---[ \t]*(?:\r?\n|$)/.exec(text);
        if (m) i = m[0].length;
    }

    /** If a template delimiter starts at j, return the offset after its end (or n), else -1. */
    const skipDelim = (j: number): number => {
        if (flavor.xml) {
            if (text.startsWith("<?", j)) {
                const e = text.indexOf("?>", j + 2);
                return e < 0 ? n : e + 2;
            }
            return -1;
        }
        // Svelte {#if}/{:else}/{/if} are plain text for us, not Twig comments
        for (const [open, close] of DELIMS) {
            if (flavor.braces && open[0] === "{") continue;
            if (text.startsWith(open, j)) {
                const e = text.indexOf(close, j + open.length);
                // An unterminated "{{" in plain text is just text
                if (e < 0) return open[0] === "{" ? -1 : n;
                return e + close.length;
            }
        }
        return -1;
    };

    /** Skip a quoted string starting at j (text[j] is the quote); returns offset after the closing quote. */
    const skipString = (j: number, stopAtNewline: boolean): number => {
        const q = text.charCodeAt(j);
        let k = j + 1;
        while (k < n) {
            const c = text.charCodeAt(k);
            if (c === q) return k + 1;
            if (c === 92 /* \ */ && flavor.braces) {
                k += 2;
                continue;
            }
            if (stopAtNewline && c === 10) return k;
            k++;
        }
        return n;
    };

    /** Skip a balanced {...} expression starting at j; returns offset after the matching "}". */
    const skipBraces = (j: number): number => {
        let depth = 0;
        let k = j;
        while (k < n) {
            const c = text.charCodeAt(k);
            if (c === 123) depth++;
            else if (c === 125) {
                depth--;
                if (depth === 0) return k + 1;
            } else if (c === 34 || c === 39 || c === 96) {
                k = skipString(k, c !== 96);
                continue;
            }
            k++;
        }
        return n;
    };

    /**
     * Scan the inside of a tag from j (just after the name) to its ">".
     * Returns [offsetAfterTag, selfClosing]. Stops early (unterminated tag) at a "<" that starts another tag.
     */
    const scanTagBody = (j: number): [number, boolean] => {
        let k = j;
        while (k < n) {
            const c = text.charCodeAt(k);
            if (c === 62 /* > */) return [k + 1, text.charCodeAt(k - 1) === 47 /* / */ && k - 1 >= j];
            if (c === 34 || c === 39) {
                k = skipString(k, false);
                continue;
            }
            if (c === 123 /* { */ && flavor.braces) {
                k = skipBraces(k);
                continue;
            }
            const d = skipDelim(k);
            if (d >= 0) {
                k = d;
                continue;
            }
            if (c === 60 /* < */) return [k, false]; // unterminated tag: let the outer loop see the next tag
            k++;
        }
        return [n, false];
    };

    let lineStart = true;
    while (i < n) {
        const c = text.charCodeAt(i);

        if (flavor.markdown) {
            if (lineStart) {
                const fence = /^[ ]{0,3}(`{3,}|~{3,})/.exec(text.slice(i, i + 64));
                if (fence) {
                    const marker = fence[1];
                    const re = new RegExp("\\n[ ]{0,3}" + (marker[0] === "`" ? "`" : "~") + "{" + marker.length + ",}[ \\t]*(?=\\r?\\n|$)", "g");
                    re.lastIndex = i + fence[0].length;
                    const m = re.exec(text);
                    i = m ? m.index + m[0].length : n;
                    continue;
                }
            }
            if (c === 96 /* ` */) {
                let ticks = 1;
                while (text.charCodeAt(i + ticks) === 96) ticks++;
                const closer = "`".repeat(ticks);
                const e = text.indexOf(closer, i + ticks);
                const para = text.indexOf("\n\n", i);
                if (e >= 0 && (para < 0 || e < para)) {
                    i = e + ticks;
                    lineStart = false;
                    continue;
                }
                i += ticks;
                continue;
            }
        }
        lineStart = c === 10;

        if (c !== 60 /* < */ && c !== 123 /* { */) {
            i++;
            continue;
        }

        const d = skipDelim(i);
        if (d >= 0) {
            i = d;
            continue;
        }
        if (c === 123) {
            i++;
            continue;
        }

        // c === "<"
        if (text.startsWith("<!--", i)) {
            const e = text.indexOf("-->", i + 4);
            i = e < 0 ? n : e + 3;
            continue;
        }
        if (text.startsWith("<![CDATA[", i)) {
            const e = text.indexOf("]]>", i + 9);
            i = e < 0 ? n : e + 3;
            continue;
        }
        if (text.charCodeAt(i + 1) === 33 /* ! */) {
            // <!DOCTYPE ...> and other declarations
            const e = text.indexOf(">", i + 2);
            i = e < 0 ? n : e + 1;
            continue;
        }

        const closing = text.charCodeAt(i + 1) === 47; /* / */
        const nameStart = i + (closing ? 2 : 1);
        const first = text.charCodeAt(nameStart);
        let nameEnd = nameStart;
        if (isNameStart(first)) {
            nameEnd++;
            while (nameEnd < n && isNameChar(text.charCodeAt(nameEnd))) nameEnd++;
        } else if (first !== 62 /* > */) {
            // "<" followed by a space, digit, "=", etc.: a comparison, not a tag. "<>" / "</>" are fragments.
            i++;
            continue;
        }
        const after = nameEnd < n ? text.charCodeAt(nameEnd) : 62;
        if (!(isSpace(after) || after === 62 || after === 47 || after === 60 || (flavor.braces && after === 123))) {
            // e.g. "<a"b" or "<div{": not a tag name we understand
            i = nameEnd;
            continue;
        }
        const name = text.slice(nameStart, nameEnd);
        const [end, selfClosing] = scanTagBody(nameEnd);
        tags.push({ name, nameStart, nameEnd, closing, selfClosing: !closing && selfClosing });
        i = end;

        if (!closing && !selfClosing && !flavor.xml && RAW_TEXT.has(name.toLowerCase())) {
            // contents of <script>, <style>, <textarea>, <title> are text: jump to the matching close tag
            const re = new RegExp("</" + name + "(?=[\\s/>])", "ig");
            re.lastIndex = i;
            const m = re.exec(text);
            i = m ? m.index : n;
        }
    }
    return tags;
}

export function pairTags(tags: Tag[], flavor: Flavor): Pair[] {
    const pairs: Pair[] = [];
    const stack: Tag[] = [];
    const norm = flavor.xml ? (s: string) => s : (s: string) => s.toLowerCase();
    for (const t of tags) {
        if (!t.closing) {
            if (t.selfClosing) continue;
            if (!flavor.xml && VOID_ELEMENTS.has(t.name.toLowerCase())) continue;
            stack.push(t);
            continue;
        }
        const key = norm(t.name);
        for (let k = stack.length - 1; k >= 0; k--) {
            if (norm(stack[k].name) === key) {
                pairs.push({ open: stack[k], close: t });
                stack.length = k; // tags left open inside are implicitly closed (HTML <li>, <p>...)
                break;
            }
        }
        // a close tag with no open tag is ignored
    }
    return pairs;
}

export function findPairs(text: string, languageId: string): Pair[] {
    const f = flavorFor(languageId);
    return pairTags(scanTags(text, f), f);
}

/** The pair whose open or close tag name contains (or touches) offset, innermost first. */
export function pairAt(pairs: Pair[], offset: number): Pair | undefined {
    for (const p of pairs) {
        if ((offset >= p.open.nameStart && offset <= p.open.nameEnd) || (offset >= p.close.nameStart && offset <= p.close.nameEnd)) {
            return p;
        }
    }
    return undefined;
}

/** Name ranges [start, end) to edit together for a cursor at offset, or undefined. */
export function linkedRangesAt(text: string, languageId: string, offset: number): [number, number][] | undefined {
    const p = pairAt(findPairs(text, languageId), offset);
    if (!p) return undefined;
    if (p.open.name !== p.close.name) return undefined; // <DIV>...</div> in HTML: don't force one spelling
    return [
        [p.open.nameStart, p.open.nameEnd],
        [p.close.nameStart, p.close.nameEnd],
    ];
}

export interface Edit {
    offset: number;
    length: number;
    text: string;
    /** text currently expected at [offset, offset+length) (the partner's old name) */
    expect?: string;
}

/**
 * Classic mode (when linked editing is off): given the text before a single change and the change,
 * return the edit to apply to the partner tag, in offsets of the text after the change.
 */
export function partnerEdit(oldText: string, languageId: string, change: Edit): Edit | undefined {
    const spans = spansAt(findPairs(oldText, languageId), change.offset);
    return spans && partnerEditForSpans(oldText, spans, change);
}

// ---- Rename sessions: keep the two name ranges while the user edits them, even through an empty name ("<>").

export type Span = [number, number];

/**
 * Move tracked spans through one document change event (changes use offsets of the text before the event, as
 * VS Code reports them). Returns undefined when a change cuts across a span (the session is over).
 */
export function transformSpans(spans: Span[], changes: Edit[]): Span[] | undefined {
    let out = spans.map((s) => [...s] as Span);
    const sorted = [...changes].sort((a, b) => b.offset - a.offset);
    for (const c of sorted) {
        const end = c.offset + c.length;
        const delta = c.text.length - c.length;
        for (const s of out) {
            if (c.offset >= s[0] && end <= s[1]) s[1] += delta; // inside, or typing at an edge: the span grows
            else if (end <= s[0]) {
                s[0] += delta;
                s[1] += delta;
            } else if (c.offset >= s[1]) continue;
            else return undefined;
        }
    }
    return out;
}

/** The partner edit for a change inside one of two linked spans (classic mode), offsets of the text after the change. */
export function partnerEditForSpans(oldText: string, spans: Span[], change: Edit): Edit | undefined {
    if (spans.length !== 2) return undefined;
    const end = change.offset + change.length;
    const i = spans.findIndex(([s, e]) => change.offset >= s && end <= e);
    if (i < 0) return undefined;
    const [es, ee] = spans[i];
    const [ps, pe] = spans[1 - i];
    const oldName = oldText.slice(es, ee);
    if (oldText.slice(ps, pe) !== oldName) return undefined;
    const newName = oldName.slice(0, change.offset - es) + change.text + oldName.slice(end - es);
    if (newName === oldName) return undefined;
    if (newName !== "" && !new RegExp("^" + NAME_PATTERN.source + "$").test(newName)) return undefined;
    const delta = change.text.length - change.length;
    return { offset: ps > change.offset ? ps + delta : ps, length: pe - ps, text: newName, expect: oldName };
}

/** Linked name spans of the pair at offset (same spelling only). */
export function spansAt(pairs: Pair[], offset: number): Span[] | undefined {
    const p = pairAt(pairs, offset);
    if (!p || p.open.name !== p.close.name) return undefined;
    return [
        [p.open.nameStart, p.open.nameEnd],
        [p.close.nameStart, p.close.nameEnd],
    ];
}
