import * as vscode from "vscode";
import { findPairs, linkedRangesAt, NAME_PATTERN, Pair, partnerEditForSpans, Span, spansAt, transformSpans } from "./scanner";

export const DEFAULT_LANGUAGES = [
    "html", "handlebars", "php", "blade", "twig", "html.twig", "django-html", "jinja", "jinja-html", "nunjucks", "njk", "liquid",
    "svelte", "astro", "vue", "vue-html", "xml", "xsl", "svg", "markdown", "mdx", "erb", "html.erb", "ejs",
    "aspnetcorerazor", "razor", "jsp", "gohtml", "go-template", "templ", "html-eex", "heex", "edge", "wxml",
    "mjml", "volt", "smarty", "latte", "freemarker", "ftl", "velocity", "thymeleaf", "htmldjango", "jinja2",
];

const ORIGINAL_ID = "formulahendry.auto-rename-tag";

let cache: { uri: string; version: number; pairs: Pair[] } | undefined;
function pairsOf(doc: vscode.TextDocument): Pair[] {
    const uri = doc.uri.toString();
    if (!cache || cache.uri !== uri || cache.version !== doc.version) {
        cache = { uri, version: doc.version, pairs: findPairs(doc.getText(), doc.languageId) };
    }
    return cache.pairs;
}

/** The pair being renamed: kept through edits so an emptied name ("<>" ... "</>") still renames. */
let session: { uri: string; spans: Span[] } | undefined;
const VALID = new RegExp("^(" + NAME_PATTERN.source + ")?$");

function sessionSpans(doc: vscode.TextDocument, offset: number): Span[] | undefined {
    if (!session || session.uri !== doc.uri.toString()) return undefined;
    const [a, b] = session.spans;
    if (!session.spans.some(([s, e]) => offset >= s && offset <= e)) return undefined;
    const text = doc.getText();
    const ta = text.slice(a[0], a[1]);
    if (ta !== text.slice(b[0], b[1]) || !VALID.test(ta)) return undefined;
    return session.spans;
}

/** Spans to rename together for a cursor at offset: from the tags in the file, else from the current session. */
function spansFor(doc: vscode.TextDocument, offset: number): Span[] | undefined {
    const spans = spansAt(pairsOf(doc), offset) ?? sessionSpans(doc, offset);
    if (spans) session = { uri: doc.uri.toString(), spans };
    return spans;
}

/** Languages this extension handles: its own setting, else the original extension's setting, else the default list. */
export function configuredLanguages(): string[] {
    const ours = vscode.workspace.getConfiguration("autoRenameTag").inspect<string[]>("languages");
    const set = ours?.workspaceFolderValue ?? ours?.workspaceValue ?? ours?.globalValue;
    if (set) return set;
    const old = vscode.workspace.getConfiguration("auto-rename-tag").get<string[]>("activationOnLanguage");
    if (old && old.length && !old.includes("*")) return old;
    return DEFAULT_LANGUAGES;
}

function mode(doc: vscode.TextDocument): "linked" | "classic" | "off" {
    const m = vscode.workspace.getConfiguration("autoRenameTag", doc).get<string>("mode", "auto");
    if (m === "off" || m === "classic" || m === "linked") return m;
    return vscode.workspace.getConfiguration("editor", doc).get<boolean>("linkedEditing") ? "linked" : "classic";
}

export function activate(context: vscode.ExtensionContext) {
    let languages = new Set(configuredLanguages());
    let registration: vscode.Disposable | undefined;

    const provider: vscode.LinkedEditingRangeProvider = {
        provideLinkedEditingRanges(doc, position) {
            if (mode(doc) !== "linked") return undefined;
            const spans = spansFor(doc, doc.offsetAt(position));
            if (!spans) return undefined;
            const ranges = spans.map(([s, e]) => new vscode.Range(doc.positionAt(s), doc.positionAt(e)));
            return new vscode.LinkedEditingRanges(ranges, new RegExp(NAME_PATTERN.source));
        },
    };

    const register = () => {
        registration?.dispose();
        languages = new Set(configuredLanguages());
        registration = vscode.languages.registerLinkedEditingRangeProvider(
            [...languages].map((language) => ({ language })),
            provider,
        );
    };
    register();
    context.subscriptions.push({ dispose: () => registration?.dispose() });
    context.subscriptions.push(
        vscode.workspace.onDidChangeConfiguration((e) => {
            if (e.affectsConfiguration("autoRenameTag.languages") || e.affectsConfiguration("auto-rename-tag.activationOnLanguage")) {
                register();
            }
        }),
    );

    // Classic mode: mirror the edit ourselves when linked editing is off for the file.
    const previous = new Map<string, string>();
    const ours = new Set<string>(); // "uri|offset|text" of edits we are applying
    const remember = (doc: vscode.TextDocument) => {
        // only classic mode needs the text before each change; linked mode does no work per keystroke
        if (languages.has(doc.languageId) && mode(doc) === "classic") previous.set(doc.uri.toString(), doc.getText());
    };
    vscode.workspace.textDocuments.forEach(remember);
    context.subscriptions.push(
        vscode.workspace.onDidOpenTextDocument(remember),
        vscode.window.onDidChangeActiveTextEditor((ed) => ed && !previous.has(ed.document.uri.toString()) && remember(ed.document)),
        vscode.workspace.onDidChangeConfiguration((e) => {
            if (e.affectsConfiguration("editor.linkedEditing") || e.affectsConfiguration("autoRenameTag.mode")) {
                previous.clear();
                vscode.workspace.textDocuments.forEach(remember);
            }
        }),
        vscode.workspace.onDidCloseTextDocument((d) => previous.delete(d.uri.toString())),
        vscode.workspace.onDidChangeTextDocument(async (e) => {
            const doc = e.document;
            if (!languages.has(doc.languageId) || e.contentChanges.length === 0) return;
            const uri = doc.uri.toString();
            const changes = e.contentChanges.map((c) => ({ offset: c.rangeOffset, length: c.rangeLength, text: c.text }));
            const before = session && session.uri === uri ? session.spans : undefined;
            if (before) {
                const after = transformSpans(before, changes);
                session = after ? { uri, spans: after } : undefined;
            }
            if (mode(doc) !== "classic") {
                previous.delete(uri);
                return;
            }
            const old = previous.get(uri);
            previous.set(uri, doc.getText());
            if (old === undefined || changes.length !== 1 || e.reason !== undefined) return; // undo/redo, multi-cursor
            const ch = changes[0];
            if (ours.delete(`${uri}|${ch.offset}|${ch.text}`)) return;
            const spans = spansAt(findPairs(old, doc.languageId), ch.offset) ?? before;
            const edit = spans && partnerEditForSpans(old, spans, ch);
            if (!edit) return;
            const editor = vscode.window.visibleTextEditors.find((ed) => ed.document === doc);
            if (!editor) return;
            const range = new vscode.Range(doc.positionAt(edit.offset), doc.positionAt(edit.offset + edit.length));
            if (doc.getText(range) !== edit.expect) return; // the document moved on (fast typing): don't guess
            const edited = transformSpans(spans, [ch])!;
            session = { uri, spans: edited };
            const key = `${uri}|${edit.offset}|${edit.text}`;
            ours.add(key);
            const ok = await editor.edit((b) => b.replace(range, edit.text), { undoStopBefore: false, undoStopAfter: false });
            if (!ok) ours.delete(key);
        }),
    );

    warnIfOriginalEnabled(context);
}

function warnIfOriginalEnabled(context: vscode.ExtensionContext) {
    if (!vscode.extensions.getExtension(ORIGINAL_ID)) return;
    if (context.globalState.get("warnedOriginal")) return;
    context.globalState.update("warnedOriginal", true);
    vscode.window
        .showInformationMessage(
            "The original Auto Rename Tag is also enabled. Disable it so tags are not renamed twice.",
            "Show it",
        )
        .then((choice) => {
            if (choice) vscode.commands.executeCommand("workbench.extensions.search", ORIGINAL_ID);
        });
}

export function deactivate() {}

// re-exported for tests that only need the pure part
export { linkedRangesAt };
