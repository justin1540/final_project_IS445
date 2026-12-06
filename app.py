"""Streamlit edition of the public-facing data story. Author: Yiwen Tu."""
from pathlib import Path
import json
import inspect
import streamlit as st

ROOT = Path(__file__).resolve().parent
CONTENT = json.loads((ROOT / 'story_content.json').read_text())
st.set_page_config(page_title='Study time and grades | Yiwen Tu', page_icon='📚', layout='centered')

def chart_frame(path, height, description):
    # Stlite's bundled Streamlit can lag the server release. Prefer the current
    # native iframe API, with the documented legacy equivalent when necessary.
    if hasattr(st, 'iframe'):
        st.iframe(path, height=height, width='stretch', alt=description)
    else:
        from streamlit.components.v1 import html
        html(path.read_text(), height=height, scrolling=True)

st.html('''<style>
.stMainBlockContainer {max-width: 980px; padding-top: 3rem; padding-bottom: 4rem;}
h1 {font-family: Georgia, serif !important; font-weight: 700 !important; line-height: 1.13 !important;}
p, .stMarkdown p {font-size: 1.08rem; line-height: 1.8;}
[data-testid="stCaptionContainer"] p {font-size: .94rem; line-height: 1.6; color: #425767;}
</style>''')

st.caption('EDUCATION / A DATA STORY')
st.title(CONTENT['title'])
st.markdown(f"**By {CONTENT['author']}**")
st.markdown(CONTENT['subtitle'])
st.divider()
st.markdown(CONTENT['intro'])
st.header(CONTENT['main_heading'])
st.markdown(CONTENT['main_intro'])
chart_frame(ROOT / 'assets/charts/main.html', 1240,
            'Interactive study-time averages linked to a final-grade histogram; select bars and compare past-failure groups.')
st.caption(CONTENT['main_caption'])
st.markdown(CONTENT['after_main'])

for section, chart_key, height in [('starting', 'starting', 700), ('subjects', 'subjects', 700)]:
    st.header(CONTENT[f'{section}_heading'])
    st.markdown(CONTENT[f'{section}_intro'])
    chart_frame(ROOT / f'assets/charts/{chart_key}.html', height, CONTENT[f'{section}_heading'])
    st.caption(CONTENT[f'{section}_caption'])
    if section == 'starting':
        with st.expander('Explore this chart by keyboard and sound (MAIDR)', expanded=False):
            st.markdown('This is the same first-period and final-grade comparison. Tab to the chart and use the arrow keys to explore values. Press **T** for text, **S** for optional sound, and **R** for screen-reader review. Press **Ctrl + /** (Mac: **Command + /**) for help. To hear tones, first check Allow chart sound inside the explorer; S then toggles MAIDR tones. Audio is off by default.')
            chart_frame(ROOT / 'assets/charts/starting-accessible.html', 700,
                        'MAIDR keyboard, text, sound, and braille exploration of first-period and final mathematics grades.')
            st.markdown('[About MAIDR and its controls](https://maidr.ai/docs/CONTROLS.html)')
    st.markdown(f"[Chart code]({CONTENT['code_url']}) · [Analysis notebook]({CONTENT['notebook_url']})")

st.header(CONTENT['ending_heading'])
st.markdown(CONTENT['ending'])
with st.expander('Methods and limitations', expanded=False):
    st.markdown(CONTENT['methods'])
st.header('Sources and reproducibility')
st.markdown(f"""
All three visualizations were created by **Yiwen Tu** from the original UCI tables.

**Dataset:** Cortez, P. (2008). *Student Performance* [Dataset]. UCI Machine Learning Repository.
[Dataset DOI]({CONTENT['doi']}) · [Documentation]({CONTENT['source_url']}) ·
[Original ZIP]({CONTENT['download_url']}) · [CC BY 4.0]({CONTENT['license_url']}).
Raw files are unchanged. Calculations and graphics are derived work.

**Collection context:** Cortez, P., & Silva, A. (2008). *Using data mining to predict
secondary school student performance*. School reports and questionnaires from two
Portuguese secondary schools, as described in the linked UCI documentation.
""")
left, right = st.columns(2)
button_options = ({'width': 'stretch'} if 'width' in inspect.signature(st.link_button).parameters
                  else {'use_container_width': True})
left.link_button('The Data', CONTENT['data_url'], **button_options)
right.link_button('The Analysis', CONTENT['notebook_url'], **button_options)
st.markdown(f"[Source code for all three charts]({CONTENT['code_url']})")
