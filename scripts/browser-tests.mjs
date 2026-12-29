/** Serves the production build and runs the browser suites side by side. */
import { spawn } from "node:child_process";
import { preview } from "vite";

const server = await preview({ preview: { port: 4180, strictPort: false } });
const url = server.resolvedUrls.local[0];
const only = process.argv.slice(2);
const suites = ["passplay", "moderator", "online"].filter((s) => !only.length || only.includes(s));
const codes = await Promise.all(suites.map((s) => new Promise((done) => {
  let out = "";
  const p = spawn(process.execPath, [`tests/browser/${s}.mjs`], { env: { ...process.env, APP_URL: url } });
  p.stdout.on("data", (d) => (out += d));
  p.stderr.on("data", (d) => (out += d));
  p.on("close", (c) => { console.log(`\n── ${s} ${c ? "FAILED" : "passed"} ──\n${out.trim()}`); done(c); });
})));
process.exit(codes.some(Boolean) ? 1 : 0);
