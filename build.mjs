import { build } from "esbuild";
import { rmSync } from "node:fs";
rmSync("./dist", { recursive: true, force: true });
await build({ entryPoints: ["src/extension.ts"], outfile: "dist/extension.js", platform: "node", format: "cjs", target: "node18", external: ["vscode"], bundle: true, minify: true, logLevel: "info" });
