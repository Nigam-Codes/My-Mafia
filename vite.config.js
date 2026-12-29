import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { createHash } from "node:crypto";
import { join, relative } from "node:path";

const files = (dir, root = dir) => readdirSync(dir).flatMap((n) => { const f = join(dir, n); return statSync(f).isDirectory() ? files(f, root) : [relative(root, f)]; });

/** Writes sw.js with the exact list of files this build produced. */
const serviceWorker = () => ({
  name: "mafia-service-worker", apply: "build", enforce: "post",
  generateBundle(_, bundle) {
    const list = [...new Set(["./", ...Object.keys(bundle), ...files("public")])].sort();
    const version = createHash("sha256").update(list.join("\n")).digest("hex").slice(0, 12);
    const source = readFileSync("pwa/service-worker.js", "utf8").replace("__VERSION__", version).replace("__PRECACHE__", JSON.stringify(list));
    this.emitFile({ type: "asset", fileName: "sw.js", source });
  },
});

/** The review copy describes itself for claude.ai's search. */
const describe = () => ({ name: "describe", transformIndexHtml: (html) => html.replace("</title>", `</title>\n    <meta name="claude:search" content="A Mafia social deduction party game, like Werewolf or Town of Salem. Play against bots, or pass one phone around a table of 5 to 25 people. 26 illustrated roles, night actions, voting, a moderator dashboard, and a dark art deco city look." />`).replace(/\s*<link rel="manifest"[^>]*>/, "") });

// Relative URLs, so it works from https://user.github.io/repo/.
export default defineConfig({ base: "./", plugins: [react(), ...(process.env.VITE_PREVIEW ? [describe()] : [serviceWorker()])] });
