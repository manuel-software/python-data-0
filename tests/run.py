#!/usr/bin/env python3
"""Run every recorded case and compare its output with tests/out/.

    python tests/run.py            check (exit 1 on any difference)
    python tests/run.py --update   record the current outputs

tests/cases.txt has one case per line:  name | exNN | command | what it shows
The command runs as `python <command>` inside exNN, like a person would run
it. stdout is compared after normalising what changes between runs (memory
addresses, random ids, timings). matplotlib runs headless: tests/shim makes
plt.show() save each figure to tests/out/figures/<name>-<n>.png instead.
"""
import os
import re
import shlex
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
TESTS = ROOT / "tests"
OUT = TESTS / "out"
FIGURES = OUT / "figures"

NORMALISE = [
    (re.compile(r" at 0x[0-9a-f]+"), " at 0x…"),
    (re.compile(r"id='[a-z]{15}'"), "id='<random>'"),
    (re.compile(r"\d\d:\d\d<\d\d:\d\d, *[\d.]+it/s"), "MM:SS<MM:SS, N it/s"),
    (re.compile(r"Seconds since (.+?): [\d,]+\.\d{4} or [\d.]+e\+\d\d"),
     r"Seconds since \1: <now> or <now>"),
    (re.compile(r"^[A-Z][a-z]{2} \d\d \d{4}$", re.M), "<today>"),
]


def cases():
    for line in (TESTS / "cases.txt").read_text().splitlines():
        if not line.strip() or line.lstrip().startswith("#"):
            continue
        name, ex, command, about = [p.strip() for p in line.split("|", 3)]
        yield name, ex, command, about


SET_OF_STRINGS = re.compile(r"^\{'[^']*'(?:, '[^']*')*\}$", re.M)


def sort_set(match: re.Match) -> str:
    """Sets print in hash order, which changes between Python builds."""
    items = match.group(0)[1:-1].split(", ")
    return "{" + ", ".join(sorted(items)) + "}"


def normalise(text: str) -> str:
    # absolute paths differ between machines: show them from the repo root
    text = text.replace(str(ROOT) + "/", "<repo>/")
    for pattern, repl in NORMALISE:
        text = pattern.sub(repl, text)
    text = SET_OF_STRINGS.sub(sort_set, text)
    # progress bars redraw with \r: keep the final state of each line
    text = "\n".join(line.split("\r")[-1] for line in text.split("\n"))
    return text


def run(name: str, ex: str, command: str) -> str:
    env = dict(os.environ, MPLBACKEND="Agg", COLUMNS="80",
               PYTHONPATH=str(TESTS / "shim"),
               FIGURE_PREFIX=str(FIGURES / name), PYTHONHASHSEED="0")
    proc = subprocess.run([sys.executable, *shlex.split(command)],
                          cwd=ROOT / ex, env=env, capture_output=True,
                          timeout=120)
    # bytes, not text=True: universal newlines would turn the progress
    # bar's \r into \n
    out = normalise(proc.stdout.decode())
    if proc.returncode:
        out += f"[exit {proc.returncode}]\n"
    return out


def main() -> int:
    update = "--update" in sys.argv
    only = [a for a in sys.argv[1:] if not a.startswith("--")]
    OUT.mkdir(exist_ok=True)
    FIGURES.mkdir(exist_ok=True)
    failed = 0
    for name, ex, command, _ in cases():
        if only and name not in only:
            continue
        for old in FIGURES.glob(f"{name}-*.png"):
            old.unlink()
        got = run(name, ex, command)
        path = OUT / f"{name}.txt"
        if update:
            path.write_text(got)
            print(f"  recorded  {name}")
            continue
        want = path.read_text() if path.exists() else None
        if got == want:
            print(f"  ok        {name}")
        else:
            failed += 1
            print(f"  FAIL      {name}  ({ex}: python {command})")
            import difflib
            sys.stdout.writelines(difflib.unified_diff(
                (want or "").splitlines(True), got.splitlines(True),
                "recorded", "now"))
    if not update:
        print("\nall cases match" if not failed
              else f"\n{failed} case(s) differ")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
