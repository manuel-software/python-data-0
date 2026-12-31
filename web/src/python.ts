// Real Python in the page: Pyodide 0.22 (CPython 3.10, the version the
// modules are tested with) compiled to WebAssembly, served from ./pyodide/.
// Loaded on the first Run, then reused.
type Pyodide = {
  FS: { mkdirTree(p: string): void; writeFile(p: string, d: string): void };
  runPythonAsync(code: string): Promise<unknown>;
  globals: { set(k: string, v: unknown): void };
};
declare const loadPyodide: (o: { indexURL: string; stdout?: (s: string) => void; stderr?: (s: string) => void }) => Promise<Pyodide>;

let ready: Promise<Pyodide> | null = null;

function script(src: string) {
  return new Promise<void>((ok, fail) => {
    const s = document.createElement("script");
    s.src = src;
    s.onload = () => ok();
    s.onerror = () => fail(new Error(`could not load ${src}`));
    document.head.append(s);
  });
}

export function load(): Promise<Pyodide> {
  ready ??= (async () => {
    const base = new URL("pyodide/", location.href).href;
    await script(base + "pyodide.js");
    const py = await loadPyodide({ indexURL: base });
    return py;
  })();
  return ready;
}

// Runs `python <argv...>` (or `python -c code`) in a folder holding the
// exercise's files. Modules from an earlier exercise are dropped first: several
// exercises have a file with the same name and different contents.
const RUN = `
import sys, os, io, runpy, contextlib, traceback
for name, mod in list(sys.modules.items()):
    if (getattr(mod, "__file__", "") or "").startswith("/work/"):
        del sys.modules[name]
os.chdir(folder)
sys.path[:] = [folder] + [p for p in sys.path if not p.startswith("/work/")]
out = io.StringIO()
with contextlib.redirect_stdout(out), contextlib.redirect_stderr(out):
    try:
        if argv[0] == "-c":
            sys.argv = ["-c"] + list(argv[2:])
            exec(compile(argv[1], "<string>", "exec"), {"__name__": "__main__"})
        else:
            sys.argv = list(argv)
            runpy.run_path(argv[0], run_name="__main__")
    except SystemExit:
        pass
    except BaseException:
        traceback.print_exc()
out.getvalue()
`;

export async function run(id: string, files: Record<string, string>, argv: string[]): Promise<string> {
  const py = await load();
  const folder = `/work/${id}`;
  py.FS.mkdirTree(folder);
  for (const [name, body] of Object.entries(files)) py.FS.writeFile(`${folder}/${name}`, body);
  py.globals.set("folder", folder);
  py.globals.set("argv", argv);
  return String(await py.runPythonAsync(RUN));
}

// The same normalising the recorded cases get, so a live run can be compared with
// the recording.
export function normalise(text: string): string {
  return text
    .replace(/ at 0x[0-9a-f]+/g, " at 0x…")
    .replace(/id='[a-z]{15}'/g, "id='<random>'")
    .replace(/Seconds since (.+?): [\d,]+\.\d{4} or [\d.]+e\+\d\d/g, "Seconds since $1: <now> or <now>")
    .replace(/^[A-Z][a-z]{2} \d\d \d{4}$/gm, "<today>")
    // sets print in hash order, which differs between Python builds
    .replace(/^\{'[^']*'(?:, '[^']*')*\}$/gm, (s) => "{" + s.slice(1, -1).split(", ").sort().join(", ") + "}");
}

// shlex.split for the commands in tests/cases.txt (quotes, no escapes needed).
export function split(cmd: string): string[] {
  const out: string[] = [];
  for (const m of cmd.matchAll(/"([^"]*)"|'([^']*)'|(\S+)/g)) out.push(m[1] ?? m[2] ?? m[3]);
  return out;
}
