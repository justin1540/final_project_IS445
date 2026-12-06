"""Prepare the free Hugging Face browser-Streamlit edition. No credentials needed."""
from pathlib import Path
import argparse
import json
import shutil

parser = argparse.ArgumentParser()
parser.add_argument('--space-id', default='evantu/student-performance-is445')
args = parser.parse_args()
ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'build/huggingface-static'
OUT.mkdir(parents=True, exist_ok=True)
for name in ['README.md', 'index.html']:
    shutil.copy2(ROOT / 'huggingface_static' / name, OUT / name)
for name in ['app.py', 'story_charts.py', 'requirements.txt']:
    shutil.copy2(ROOT / name, OUT / name)
for name in ['data', 'python_notebooks', 'assets/charts', 'assets/json', 'assets/pngs']:
    shutil.copytree(ROOT / name, OUT / name, dirs_exist_ok=True)
(OUT / 'assets/js').mkdir(parents=True, exist_ok=True)
for path in (ROOT / 'assets/js').glob('LICENSE*'):
    shutil.copy2(path, OUT / 'assets/js' / path.name)
content = json.loads((ROOT / 'story_content.json').read_text())
hub = f'https://huggingface.co/spaces/{args.space_id}'
content.update({'code_url': hub + '/blob/main/story_charts.py',
                'notebook_url': hub + '/blob/main/python_notebooks/student_performance_part3.ipynb',
                'data_url': hub + '/tree/main/data'})
(OUT / 'story_content.json').write_text(json.dumps(content, indent=2) + '\n')
print(OUT)
