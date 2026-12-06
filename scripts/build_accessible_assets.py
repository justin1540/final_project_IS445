"""Rebuild the shared chart assets; run from any folder after installing requirements.

MAIDR is a build-time dependency only: pip install maidr==1.29.0 vl-convert-python.
The published browser apps consume the generated HTML, not the Python package.
"""
from pathlib import Path
import os
import sys
import tempfile

os.environ.setdefault('MPLCONFIGDIR', str(Path(tempfile.gettempdir()) / 'student-performance-matplotlib'))

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from story_charts import build_charts, load_data

charts = build_charts(*load_data(ROOT))
helper = (ROOT / 'assets/js/justcharts.js').read_text()
css = (ROOT / 'assets/css/chart-accessibility.css').read_text()
style = '''html,body{margin:0;padding:0;background:white;color:#142c3b;font:16px/1.65 system-ui,sans-serif}
#vis{width:100%;margin:0;padding:0}.vega-embed{display:flex;flex-direction:column;align-items:flex-start;max-width:100%}
.vega-bindings{order:-1;font-size:16px;line-height:1.6;margin:.4rem 0 1rem}.vega-bind-name{font-weight:650}
select{font:inherit;max-width:100%;border:1px solid #697f8a;border-radius:5px;padding:.4rem .5rem;background:white;color:#142c3b}
'''
responsive = '''
function fitChart(node, width) {
  if (!node || typeof node !== 'object') return;
  if (typeof node.width === 'number') node.width = width;
  ['layer','vconcat','hconcat','concat'].forEach(k => {
    if (Array.isArray(node[k])) node[k].forEach(v => fitChart(v,width));
  });
}
function drawChart() {
  const chartSpec=structuredClone(spec), container=document.querySelector('#vis');
  fitChart(chartSpec,Math.max(200,Math.min(660,document.documentElement.clientWidth-92)));
  window.articleView?.finalize();
  return vegaEmbed(container,chartSpec,embedOpt).then(r => {
    window.articleView=r.view;
    window.mountStudentAccessibility(container,chartSpec,r.view);
    container.dataset.chartReady='true';
  });
}
drawChart().catch(console.error);
let resizeTimer;
window.addEventListener('resize',()=>{clearTimeout(resizeTimer);resizeTimer=setTimeout(drawChart,180);});
'''
for key, chart in charts.items():
    chart.save(ROOT / f'assets/json/{key}.json')
    chart.save(ROOT / f'assets/pngs/{key}.png', scale_factor=1.5)
    html = chart.to_html(inline=True, embed_options={'renderer':'svg','actions':False})
    needle = "vegaEmbed('#vis', spec, embedOpt).catch(console.error);"
    assert needle in html
    # Insert at the document's first opening head. Bundled Vega code also
    # contains HTML closing-head strings; replacing those would corrupt it.
    html = html.replace(needle,responsive).replace('<head>',f'<head>\n<style>{style}\n{css}</style>\n<script>{helper}</script>',1)
    (ROOT / f'assets/charts/{key}.html').write_text(html)

import maidr
import altair as alt
# The MAIDR adapter must receive the eight plotted means, not 790 raw grades:
# its data exploration can otherwise expose source rows instead of aggregates.
source = charts['starting'].to_dict()
rows = source['usermeta']['accessibility']['rows']
summary = [{'study_band': band, 'period': period, 'grade': row[field], 'n': row['n']}
           for band in source['usermeta']['accessibility']['order']
           for row in rows if row['study_band'] == band
           for period, field in [('First period', 'first'), ('Final grade', 'final')]]
source.pop('datasets', None)
source['data'] = {'values': summary}
source['encoding']['y'].pop('aggregate')
source['encoding']['tooltip'] = [
    {'field':'study_band','type':'nominal','title':'Weekly study time'},
    {'field':'period','type':'nominal','title':'Course period'},
    {'field':'grade','type':'quantitative','title':'Average grade / 20','format':'.2f'},
    {'field':'n','type':'quantitative','title':'Students'}]
maidr.save_html(alt.Chart.from_dict(source), str(ROOT / 'assets/charts/starting-accessible.html'))
path = ROOT / 'assets/charts/starting-accessible.html'
html = path.read_text().replace('</head>', '<meta name="viewport" content="width=device-width,initial-scale=1"><title>Explore first-period and final grades with MAIDR</title><style>body{margin:0;font:16px/1.6 system-ui,sans-serif}svg{max-width:100%;height:auto}</style></head>')
html = html.replace('window.maidrVegaLite.embed(', 'spec.width=Math.max(200,Math.min(660,window.innerWidth-92));\n                        window.maidrVegaLite.embed(')
html = html.replace(').catch(function(err)', ').then(function(result){window.studentMaidr=result;return result;}).catch(function(err)')
audio_gate = '''<script>
// This opt-in master gain leaves MAIDR's keyboard shortcuts intact and avoids
// depending on its private audio-service API. Nothing is audible until allowed.
window.studentAudio={enabled:false,contexts:[]};
if(window.AudioContext){
 const Base=window.AudioContext;
 class OptionalAudioContext extends Base {
  constructor(...args){super(...args);const gate=super.createGain();gate.gain.value=window.studentAudio.enabled?1:0;gate.connect(super.destination);this.studentAudioGate=gate;window.studentAudio.contexts.push(this);}
  get destination(){return this.studentAudioGate||super.destination;}
 }
 window.AudioContext=OptionalAudioContext;
}
document.addEventListener('DOMContentLoaded',()=>{
 document.querySelector('#allow-sound').addEventListener('change',event=>{
  window.studentAudio.enabled=event.target.checked;
  window.studentAudio.contexts.forEach(context=>{if(context.state!=='closed')context.studentAudioGate.gain.value=event.target.checked?1:0;});
  document.querySelector('#audio-status').textContent=event.target.checked?'Chart audio allowed. Use S inside the chart to toggle MAIDR tones.':'Chart audio is off.';
 });
});
</script>'''
html = html.replace('</head>', audio_gate+'</head>')
toolbar = '''<section aria-label="Optional chart audio" style="padding:.7rem;border:1px solid #697f8a;margin:.5rem">
<label><input type="checkbox" id="allow-sound"> Allow chart sound (off by default)</label>
<p id="audio-status" role="status" aria-live="polite" style="margin:.4rem 0">Chart audio is off. When allowed, the S key toggles MAIDR tones.</p></section>'''
html = html.replace('<body>', '<body>'+toolbar)
path.write_text(html)
print('Built three described charts, shared keyboard/text/table alternatives, PNGs, and the MAIDR contextual chart.')
