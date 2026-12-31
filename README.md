# python-data-0

Starting: built-in types, string formatting, argv and assertions, comprehensions, a hand-written filter and progress bar, and a package built with pyproject.toml.

Part 0 of five small Python modules, and the hub for all five: the [docs](https://mlrcbsousa.github.io/python-data-0/), with every recorded output and plot, and a [browser runner](https://mlrcbsousa.github.io/python-data-0/demo/) that runs the pure-Python exercises with Pyodide.

| Module | Repository |
| --- | --- |
| 0 Starting | this one |
| 1 Arrays | [python-data-1](https://github.com/mlrcbsousa/python-data-1) |
| 2 Data tables | [python-data-2](https://github.com/mlrcbsousa/python-data-2) |
| 3 Object-oriented Python | [python-data-3](https://github.com/mlrcbsousa/python-data-3) |
| 4 Data-oriented Python | [python-data-4](https://github.com/mlrcbsousa/python-data-4) |

## Run

```sh
pip install -r requirements.txt   # flake8, tqdm, build
(cd ex07 && python sos.py "sos")
python tests/golden_run.py        # every case below, compared with tests/out/
python tests/golden_run.py --update  # record new outputs
flake8 .
python -m build ex09              # the ex09 package: a wheel and an sdist in ex09/dist/
```

Python 3.10 (`.python-version`); CI runs the cases and flake8 and builds the package on every push.

## Cases

| Case | Exercise | What it shows |
| --- | --- | --- |
| `hello` | `ex00` | list, tuple, set and dict, each changed in its own way |
| `time` | `ex01` | seconds since the epoch, with thousands separators and in scientific notation |
| `types` | `ex02` | the type of each value, or "Type not found" |
| `null` | `ex03` | every kind of "nothing" Python has, told apart |
| `even` | `ex04` | an even number |
| `odd` | `ex04` | a negative odd number |
| `not-int` | `ex04` | not an integer |
| `two-args` | `ex04` | more than one argument |
| `no-args` | `ex04` | no argument: prints nothing |
| `count` | `ex05` | counts upper, lower, punctuation, spaces and digits |
| `filter` | `ex06` | words longer than 4 characters, with a hand-written filter |
| `filter-bad` | `ex06` | the length is not a number |
| `sos` | `ex07` | Morse code |
| `sos-phrase` | `ex07` | letters, digits and spaces |
| `sos-bad` | `ex07` | a character Morse cannot encode |
| `progress` | `ex08` | a hand-written progress bar next to tqdm's |
| `package` | `ex09` | the package's function, imported like any module |

## Docs site and runner

```sh
make docs     # collects the five modules (siblings ../python-N-*), builds site/
make e2e      # Playwright on the built site
make help
```

See [development](https://mlrcbsousa.github.io/python-data-0/development/).

Personal learning project.

## AI usage

An AI assistant helped write the docs, the test runner and recorded cases, and the browser runner; the exercise code is my own.
