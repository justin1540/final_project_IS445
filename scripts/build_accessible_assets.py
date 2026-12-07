"""Rebuild every published figure from the bundled source snapshots."""
from pathlib import Path
import json
import os
import sys
import tempfile

ROOT = Path(__file__).resolve().parents[1]
os.environ.setdefault('MPLCONFIGDIR', str(Path(tempfile.gettempdir()) / 'central-park-squirrels-matplotlib'))
sys.path.insert(0, str(ROOT))
import altair as alt
import maidr
from story_charts import load_data, behavior_rates, build_assets

_, data, _ = load_data(ROOT)
benchmark = behavior_rates(data).assign(percent=lambda d: d.rate * 100)
chart = alt.Chart(benchmark).mark_bar(color='#20634b').encode(
    y=alt.Y('behavior:N', sort=benchmark.behavior.tolist(), title='Recorded behavior'),
    x=alt.X('percent:Q', title='Share of all observations (%)', scale=alt.Scale(domain=[0, 100])),
    tooltip=['behavior:N', alt.Tooltip('percent:Q', format='.1f'), 'count:Q', 'n:Q']
).properties(width=500, height=280, title='Full-census benchmark: 3,023 observations')
target = ROOT / 'assets/charts/behavior-benchmark-accessible.html'
target.parent.mkdir(parents=True, exist_ok=True)
maidr.save_html(chart, str(target))
html = target.read_text()
gate = '''<script>
window.squirrelAudio={enabled:false,contexts:[]};
if(window.AudioContext){const Base=window.AudioContext;window.AudioContext=class extends Base{
constructor(...args){super(...args);const gate=super.createGain();gate.gain.value=window.squirrelAudio.enabled?1:0;gate.connect(super.destination);this.squirrelGate=gate;window.squirrelAudio.contexts.push(this);}
get destination(){return this.squirrelGate||super.destination;}};}
document.addEventListener('DOMContentLoaded',()=>{document.querySelector('#allow-benchmark-sound').addEventListener('change',e=>{
window.squirrelAudio.enabled=e.target.checked;window.squirrelAudio.contexts.forEach(c=>{if(c.state!=='closed')c.squirrelGate.gain.value=e.target.checked?1:0;});
document.querySelector('#benchmark-audio-status').textContent=e.target.checked?'Audio allowed; S toggles MAIDR tones.':'Audio is off.';});});
</script>'''
head = '<meta name="viewport" content="width=device-width,initial-scale=1"><title>MAIDR full-census squirrel behavior benchmark</title><style>body{margin:0;color:#18332c;background:white;font:16px/1.6 system-ui,sans-serif}svg{max-width:100%;height:auto}:focus-visible{outline:3px solid #ad5424;outline-offset:3px}</style>'
html = html.replace('<head>', '<head>' + head + gate, 1)
html = html.replace('<body>', '<body><div style="padding:.8rem"><label><input type="checkbox" id="allow-benchmark-sound"> Allow benchmark chart sound (off by default)</label><p id="benchmark-audio-status" role="status">Audio is off.</p><p>Fixed reference: all 3,023 observations. Use the arrow keys in the chart to explore behavior percentages.</p></div>', 1)
html = html.replace('window.maidrVegaLite.embed(', 'spec.width=Math.max(150,Math.min(500,innerWidth-140));window.maidrVegaLite.embed(')
target.write_text(html)
print(json.dumps(build_assets(ROOT)['stats'], indent=2))
