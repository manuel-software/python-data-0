// Collect the five module repos into the hub: exercise sources, the cases each
// repo's tests check in CI, their recorded output and saved figures.
//
//   node hub/collect.mjs     reads ../python-data-N (or $MODULES_DIR/python-data-N)
//
// Writes web/src/data.gen.json (the runner), docs/module-N.mdx (one page per
// module) and docs/assets/figures/ (the plots).
import { readFileSync, writeFileSync, readdirSync, existsSync, mkdirSync, copyFileSync, rmSync, statSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const meta = JSON.parse(readFileSync(join(root, "hub/modules.json"), "utf8"));
const owner = "mlrcbsousa";
// A checkout is found by its repo name (python-data-N), or by an older
// python-N-<topic> folder name next to this one.
const dirOf = (n, m) => {
  if (m.repo === "python-data-0") return root;
  const base = process.env.MODULES_DIR ?? join(root, "..");
  const old = existsSync(base) ? readdirSync(base).filter((d) => d.startsWith(`python-${n}-`)) : [];
  return [m.repo, ...old].map((d) => join(base, d)).find((d) => existsSync(join(d, "ex00"))) ?? join(base, m.repo);
};
const SOURCE = /\.(py|toml)$|^build\.txt$/;
// Exercises that import these need packages Pyodide does not ship by default:
// the runner shows their recorded output instead of running them.
const NEEDS = /^\s*(?:import|from)\s+(numpy|pandas|matplotlib|PIL|tqdm)\b/m;
const figOut = join(root, "docs/assets/figures");
rmSync(figOut, { recursive: true, force: true });
mkdirSync(figOut, { recursive: true });

const data = { modules: {} };
const runners = {};
let total = 0, figures = 0;
for (const [n, m] of Object.entries(meta)) {
  const dir = dirOf(n, m);
  if (!existsSync(join(dir, "ex00"))) throw new Error(`module ${n}: no checkout at ${dir}`);
  const cases = readFileSync(join(dir, "tests/cases.txt"), "utf8").split("\n")
    .filter((l) => l.trim() && !l.trimStart().startsWith("#"))
    .map((l) => { const [name, ex, command, about] = l.split("|").map((x) => x.trim()); return { name, ex, command, about }; });
  const exercises = {};
  for (const ex of readdirSync(dir).filter((e) => /^ex\d\d$/.test(e)).sort()) {
    const all = readdirSync(join(dir, ex)).sort();
    const files = {};
    for (const f of all.filter((f) => SOURCE.test(f)).sort((a, b) => (a === "tester.py") - (b === "tester.py") || a.localeCompare(b)))
      files[f] = readFileSync(join(dir, ex, f), "utf8");
    const dataFiles = all.filter((f) => !SOURCE.test(f) && /\.(csv|jpe?g|png)$/.test(f)).map((f) => ({ name: f, bytes: statSync(join(dir, ex, f)).size }));
    const runnable = !Object.values(files).some((s) => NEEDS.test(s));
    const exCases = cases.filter((c) => c.ex === ex).map((c) => {
      const figs = (existsSync(join(dir, "tests/out/figures")) ? readdirSync(join(dir, "tests/out/figures")) : []).filter((f) => f.startsWith(`${c.name}-`) && f.endsWith(".png")).sort();
      const urls = figs.map((f) => { const out = `m${n}-${f}`; copyFileSync(join(dir, "tests/out/figures", f), join(figOut, out)); figures++; return `assets/figures/${out}`; });
      return { name: c.name, command: c.command, about: c.about, stdout: readFileSync(join(dir, "tests/out", `${c.name}.txt`), "utf8"), figures: urls };
    });
    exercises[ex] = { ...(m.exercises[ex] ?? { title: ex, about: "" }), files, data: dataFiles, runnable, cases: exCases };
    total++;
  }
  data.modules[n] = { title: m.title, summary: m.summary, repo: `${owner}/${m.repo}`, exercises };
  runners[n] = ["tests/golden_run.py", "tests/run.py"].find((f) => existsSync(join(dir, f)));
}
writeFileSync(join(root, "web/src/data.gen.json"), JSON.stringify(data));

// ---- docs pages ----------------------------------------------------------
const esc = (s) => s.replace(/[<>{}]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "{": "&#123;", "}": "&#125;" })[c]);
const fence = (s) => "```text\n" + s.replace(/\n$/, "") + "\n```";
for (const [n, m] of Object.entries(data.modules)) {
  const name = m.repo.split("/")[1];
  const out = [];
  out.push("---", `title: "Module ${n}: ${m.title}"`, `description: "${m.summary.replace(/"/g, "'")}"`, "---", "");
  out.push(esc(m.summary), "");
  out.push(`Source: [${m.repo}](https://github.com/${m.repo}). \`${runners[n]}\` runs every case below with Python 3.10 in CI and compares the output with the recording.`, "");
  out.push("```bash", `git clone https://github.com/${m.repo}.git && cd ${name}`, ...(n === "1" || n === "2" ? ["pip install -r requirements.txt"] : []), `python ${runners[n]}`, "```", "");
  for (const [ex, e] of Object.entries(m.exercises)) {
    out.push(`## ${ex} · ${esc(e.title)}`, "", esc(e.about), "");
    const src = Object.keys(e.files);
    const link = e.runnable ? `[Run it in the browser](/demo/#${n}/${ex}).` : e.cases.length ? `[Open in the runner](/demo/#${n}/${ex}).` : "";
    out.push(`Files: ${src.map((f) => `[\`${f}\`](https://github.com/${m.repo}/blob/main/${ex}/${f})`).join(", ")}. ${link}`, "");
    for (const c of e.cases) {
      let shown = `$ python ${c.command}\n` + c.stdout;
      const ls = shown.split("\n");
      if (ls.length > 30) shown = ls.slice(0, 26).join("\n") + `\n… ${ls.length - 26} more lines in the runner`;
      if (e.cases.length > 1) out.push(`**${esc(c.about)}**`, "");
      out.push(fence(shown), "");
      for (const [i, f] of c.figures.entries()) out.push(`![${esc(e.title)}, figure ${i + 1}](/${f})`, "");
    }
  }
  writeFileSync(join(root, `docs/module-${n}.mdx`), out.join("\n"));
}
console.log(`collected ${Object.keys(data.modules).length} modules, ${total} exercises, ${figures} figures`);
