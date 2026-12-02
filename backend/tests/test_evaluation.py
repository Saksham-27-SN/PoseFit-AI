import sys
from pathlib import Path
import json

import pytest

root = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(root / "evaluation"))
from evaluate import Cycle, compare  # noqa: E402

fixtures = json.loads((root / "evaluation/synthetic_cycles.json").read_text())


@pytest.mark.parametrize("case", fixtures["cases"])
def test_offline_cycle_fixture(case):
    cycle = Cycle(case["exercise"])
    results = [cycle.sample(angle, i*fixtures["intervalMs"]) for i, angle in enumerate(case["angles"])]
    assert sum(rep for rep, _ in results) == case["expectedReps"]
    assert sum(rule == "partial_rep" for _, rule in results) == case["expectedPartials"]


def test_event_matching_is_one_to_one():
    predicted = [
        {"rule": "partial_rep", "time_s": 1.0}, {"rule": "partial_rep", "time_s": 1.05},
        {"rule": "torso_lean", "time_s": 3.0},
    ]
    reference = [{"rule": "partial_rep", "time_s": 1.1}, {"rule": "torso_lean", "time_s": 4.0}]
    assert compare(predicted, reference, .3) == (1, 2, 1)
