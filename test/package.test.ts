import * as assert from "assert";
import * as fs from "fs";
import * as path from "path";

const pkg = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "package.json"), "utf8"));
const src = fs.readFileSync(path.join(__dirname, "..", "src", "extension.ts"), "utf8");

describe("package.json", () => {
    it("default language list in package.json equals the one in the code", () => {
        const block = src.slice(src.indexOf("DEFAULT_LANGUAGES = ["), src.indexOf("];"));
        const code = [...block.matchAll(/"([^"]+)"/g)].map((m) => m[1]);
        assert.deepStrictEqual(pkg.contributes.configuration.properties["autoRenameTag.languages"].default, code);
    });
    it("linked editing is switched on for every handled language plus VS Code's own (HTML, Handlebars, JSX, TSX)", () => {
        const d = pkg.contributes.configurationDefaults;
        for (const l of [...pkg.contributes.configuration.properties["autoRenameTag.languages"].default, "html", "handlebars", "javascriptreact", "typescriptreact"]) {
            if (l.includes(".")) continue; // see next test
            assert.strictEqual(d[`[${l}]`]?.["editor.linkedEditing"], true, l);
        }
    });
    it("no language id with a dot in configurationDefaults (VS Code splits the key and drops every default after it)", () => {
        for (const k of Object.keys(pkg.contributes.configurationDefaults)) assert.ok(!k.includes("."), k);
    });
    it("does not declare the original's setting id (both installed would clash); reads it instead", () => {
        assert.ok(!pkg.contributes.configuration.properties["auto-rename-tag.activationOnLanguage"]);
        assert.ok(src.includes('getConfiguration("auto-rename-tag")'));
    });
    it("no runtime dependencies, unique id, MIT", () => {
        assert.deepStrictEqual(pkg.dependencies ?? {}, {});
        assert.strictEqual(`${pkg.publisher}.${pkg.name}`, "arvtekearn.auto-rename-tag-maintained");
        assert.strictEqual(pkg.license, "MIT");
    });
});
