"""Streamlit public article. Author: Yiwen Tu."""
from pathlib import Path
import json
import streamlit as st

ROOT = Path(__file__).resolve().parent
C = json.loads((ROOT / 'story_content.json').read_text())
st.set_page_config(page_title=C['title'] + ' | Yiwen Tu', page_icon='🌳', layout='wide')
st.html('<style>.stMainBlockContainer{max-width:1120px;padding-top:2.5rem}h1,h2{font-family:Georgia,serif!important}h1{font-size:3.8rem!important;line-height:1.08!important}p{line-height:1.75}iframe{border:0}@media(max-width:600px){h1{font-size:2.6rem!important}}</style>')
st.title(C['title'])
st.markdown('**By Yiwen Tu · 2018 census observations**')
st.divider()
st.markdown(C['intro'])
path = ROOT / 'assets/charts/explorer.html'
if hasattr(st, 'iframe'):
    st.iframe(path, height=3400, width='stretch', alt='Central Park squirrel grid heatmap, independently filtered behavior comparison and map-linked morning/afternoon response chart, with keyboard filters, text and tables.')
else:
    from streamlit.components.v1 import html
    html(path.read_text(), height=3400, scrolling=True)
st.header(C['ending_heading'])
st.markdown(C['ending'])
with st.expander('Methods, data preparation and limitations'):
    st.markdown(C['methods'])
with st.expander('Accessibility and optional audio'):
    st.markdown(C['accessibility'])
st.header('Sources and reproducibility')
st.markdown(f"All maps, charts and calculations by **Yiwen Tu**. Primary source: The Squirrel Census, [2018 Central Park Squirrel Census — Squirrel Data]({C['source_url']}), published through NYC Open Data. [Original CSV]({C['download_url']}). Map context: NYC Parks [Parks Properties Map]({C['boundary_url']}); exact Central Park boundary bundled with this project.")
st.markdown('NYC Open Data lists the squirrel dataset license as **unspecified**. Public download and the collection team’s release support our best-guess use for this attributed educational analysis; no CC BY license or unrestricted downstream rights are claimed. See SOURCES.md in the repository. The 747,760-byte CSV is bundled, so no large-file hosting is needed.')
left, right = st.columns(2)
left.link_button('The Data', C['data_url'])
right.link_button('The Analysis', C['notebook_url'])
st.markdown(f"[Chart code]({C['code_url']}) · [Repository and source notices](https://github.com/justin1540/final_project_IS445)")
