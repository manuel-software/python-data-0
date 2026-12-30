"""Loaded at start-up by tests/golden_run.py (via PYTHONPATH) for every case.

matplotlib's show() opens a window; under the tests it saves each open
figure to $FIGURE_PREFIX-<n>.png instead, so the plots become test outputs
the docs can show.
"""
import os

_prefix = os.environ.get("FIGURE_PREFIX")
_count = 0

if _prefix:
    try:
        import matplotlib

        matplotlib.use("Agg")
        import matplotlib.pyplot as plt

        def _save(*args, **kwargs):
            global _count
            for num in plt.get_fignums():
                _count += 1
                plt.figure(num).savefig(f"{_prefix}-{_count}.png", dpi=80)
            plt.close("all")

        plt.show = _save
    except ImportError:  # modules without matplotlib
        pass
