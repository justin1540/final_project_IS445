"""Rebuild local figures and the shared explorer, including its bundled MAIDR UI."""
from pathlib import Path
import json
import sys

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from story_charts import build_assets

print(json.dumps(build_assets(ROOT)['stats'], indent=2))
