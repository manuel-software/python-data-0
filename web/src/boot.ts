// The runner: pick a module, an exercise and a case; run it as real Python in
// the page (Pyodide) or replay what CI recorded, next to the source. Data comes
// from hub/collect.mjs (data.gen.json), which reads each module's sources and
// the cases its tests/run.py checks in CI.
import raw from "./data.gen.json";
import { highlight } from "./highlight";
import { load, normalise, run as runPython, split } from "./python";

type Case = { name: string; command: string; about: string; stdout: string; figures: string[] };
type Exercise = { title: string; about: string; files: Record<string, string>; data: { name: string; bytes: number }[]; runnable: boolean; cases: Case[] };
type Module = { title: string; summary: string; repo: string; exercises: Record<string, Exercise> };
const data = raw as { modules: Record<string, Module> };

const $ = <T extends HTMLElement>(sel: string) => document.querySelector(sel) as T;
const el = (tag: string, cls?: string, text?: string) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
};

const state = { mod: "0", ex: "ex00", run: 0, file: "" };
let busy = false;

function chips(container: HTMLElement, items: [string, string, string?][], current: string, pick: (id: string) => void) {
  container.querySelectorAll("button").forEach((b) => b.remove());
  for (const [id, label, title] of items) {
    const b = el("button", "chip", label) as HTMLButtonElement;
    b.setAttribute("aria-pressed", String(id === current));
    b.dataset.id = id;
    if (title) b.title = title;
    b.addEventListener("click", () => pick(id));
    container.append(b);
  }
}

const mod = () => data.modules[state.mod];
const ex = () => mod().exercises[state.ex];
const kase = (): Case | undefined => ex().cases[state.run];

function render() {
  const m = mod(), e = ex();
  chips($("#modules"), Object.entries(data.modules).map(([n, mm]) => [n, `${n} · ${mm.title}`]), state.mod, (n) => { state.mod = n; state.ex = Object.keys(data.modules[n].exercises)[0]; state.run = 0; state.file = ""; go(); });
  chips($("#exercises"), Object.entries(m.exercises).map(([id, x]) => [id, `${id} · ${x.title}`]), state.ex, (id) => { state.ex = id; state.run = 0; state.file = ""; go(); });
  chips($("#cases"), e.cases.map((c, i) => [String(i), c.name, c.about]), String(state.run), (i) => { state.run = Number(i); go(); });
  $("#cases").hidden = e.cases.length < 2;
  $("#about h2").textContent = `Module ${state.mod} · ${m.title}`;
  $("#about p").textContent = `${e.title}: ${e.about}`;
  const c = kase();
  ($("#cmd") as HTMLInputElement).value = c?.command ?? "tester.py";
  ($("[data-run]") as HTMLButtonElement).hidden = !e.runnable;
  ($("#cmd") as HTMLInputElement).readOnly = !e.runnable;
  document.body.dataset.runnable = String(e.runnable);
  renderFiles();
  replay();
}

function renderFiles() {
  const e = ex(), names = Object.keys(e.files);
  if (!names.includes(state.file)) state.file = names[0];
  const bar = $("#files");
  bar.replaceChildren();
  for (const f of names) {
    const b = el("button", "", f) as HTMLButtonElement;
    b.setAttribute("role", "tab");
    b.setAttribute("aria-selected", String(f === state.file));
    b.addEventListener("click", () => { state.file = f; renderFiles(); });
    bar.append(b);
  }
  const code = $("#code");
  code.replaceChildren(...highlight(e.files[state.file]));
  code.setAttribute("aria-label", `${state.file} source`);
  $("#data").textContent = e.data.length ? `Data in the folder: ${e.data.map((d) => `${d.name} (${Math.round(d.bytes / 1024)} KB)`).join(", ")}` : "";
}

function show(command: string, output: string, kind: "recorded" | "live") {
  const term = $("#term");
  term.replaceChildren(el("span", "cmd", `$ python ${command}`), "\n", output.replace(/\n$/, ""));
  term.dataset.kind = kind;
  term.scrollTop = 0;
}

function replay() {
  const c = kase(), e = ex();
  const figs = $("#figures");
  figs.replaceChildren();
  if (!c) {
    show($("#cmd") instanceof HTMLInputElement ? ($("#cmd") as HTMLInputElement).value : "", "", "recorded");
    $("#note").textContent = "No recorded case. Press Run to try it.";
    return;
  }
  show(c.command, c.stdout, "recorded");
  for (const f of c.figures) {
    const img = el("img") as HTMLImageElement;
    img.src = `../${f}`;
    img.alt = `${e.title}: the figure plt.show() opens`;
    img.loading = "lazy";
    figs.append(img);
  }
  $("#note").textContent = e.runnable
    ? "Recorded by tests/run.py in CI with Python 3.10. Run it here: the same code, in CPython 3.10 compiled to WebAssembly."
    : `Recorded by tests/run.py in CI with Python 3.10${c.figures.length ? "; plots are saved where plt.show() would open a window" : ""}. This one needs ${needs(e)}, so it is not run in the page.`;
  document.body.dataset.result = "recorded";
}

function needs(e: Exercise) {
  const all = Object.values(e.files).join("\n");
  return ["numpy", "pandas", "matplotlib", "PIL", "tqdm"].filter((p) => new RegExp(`^\\s*(import|from)\\s+${p}\\b`, "m").test(all)).map((p) => (p === "PIL" ? "Pillow" : p)).join(", ");
}

async function live() {
  if (busy) return;
  busy = true;
  const btn = $("[data-run]") as HTMLButtonElement;
  btn.disabled = true;
  const command = ($("#cmd") as HTMLInputElement).value.trim() || "tester.py";
  const term = $("#term");
  term.replaceChildren(el("span", "cmd", `$ python ${command}`), "\n", el("span", "dim", "loading Python…"));
  document.body.dataset.result = "running";
  try {
    const output = await runPython(`${state.mod}-${state.ex}`, ex().files, split(command));
    show(command, output, "live");
    $("#figures").replaceChildren();
    const c = kase();
    const same = c && c.command === command && normalise(output) === c.stdout;
    document.body.dataset.result = !c || c.command !== command ? "ran" : same ? "match" : "differs";
    $("#note").textContent = !c || c.command !== command
      ? "Ran in your browser. Change the arguments and run again."
      : same ? "Ran in your browser: same output as the recording from CI." : "Ran in your browser: the output differs from the recording.";
  } catch (err) {
    term.append("\n", el("span", "err", String(err)));
    document.body.dataset.result = "error";
  } finally {
    busy = false;
    btn.disabled = false;
  }
}

function go() {
  history.replaceState(null, "", `#${state.mod}/${state.ex}/${kase()?.name ?? ""}`);
  render();
}

function fromHash() {
  const [m, e, c] = location.hash.slice(1).split("/");
  if (m && data.modules[m]) {
    state.mod = m;
    const exs = data.modules[m].exercises;
    state.ex = e && exs[e] ? e : Object.keys(exs)[0];
    const i = exs[state.ex].cases.findIndex((x) => x.name === c);
    state.run = i >= 0 ? i : 0;
  }
}

$("[data-run]").addEventListener("click", live);
$("[data-replay]").addEventListener("click", replay);
$("#cmd").addEventListener("keydown", (e) => { if ((e as KeyboardEvent).key === "Enter" && ex().runnable) live(); });
$("[data-share]").addEventListener("click", async () => {
  const url = location.href;
  try {
    if (navigator.share) await navigator.share({ title: document.title, url });
    else { await navigator.clipboard.writeText(url); ($("[data-share]") as HTMLButtonElement).textContent = "Copied"; }
  } catch { /* cancelled */ }
});
window.addEventListener("hashchange", () => { fromHash(); render(); });
fromHash();
render();
document.body.dataset.ready = "true";

// Probe for the Playwright tests.
(globalThis as unknown as { runner: unknown }).runner = {
  modules: () => Object.keys(data.modules),
  count: () => Object.values(data.modules).reduce((n, m) => n + Object.keys(m.exercises).length, 0),
  runnable: () => Object.entries(data.modules).flatMap(([n, m]) => Object.entries(m.exercises).filter(([, e]) => e.runnable).map(([id]) => `${n}/${id}`)),
  cases: () => Object.entries(data.modules).flatMap(([n, m]) => Object.entries(m.exercises).flatMap(([id, e]) => e.runnable ? e.cases.map((c) => ({ id: `${n}/${id}/${c.name}`, files: e.files, command: c.command, stdout: c.stdout })) : [])),
  // run a case in Pyodide and return the normalised output
  run: async (n: string, id: string, command: string) => normalise(await runPython(`${n}-${id}`, data.modules[n].exercises[id].files, split(command))),
  load,
  text: () => $("#term").textContent ?? "",
  state: () => ({ ...state, case: kase()?.name }),
};
