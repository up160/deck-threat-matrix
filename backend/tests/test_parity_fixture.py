import asyncio
import runpy
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]


def test_committed_parity_fixture_is_what_the_generator_writes():
    """The deploy workflow's parity check, run with the normal tests."""
    generator = runpy.run_path(str(ROOT / "scripts/generate-parity.py"))
    current = asyncio.run(generator["generate"]()) == (ROOT / "frontend/tests/parity.json").read_bytes()
    assert current, "Run python scripts/generate-parity.py and commit frontend/tests/parity.json"
