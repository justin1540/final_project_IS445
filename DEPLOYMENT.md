# Deployment

Existing repository: https://github.com/justin1540/final_project_IS445

The existing GitHub Pages Actions workflow builds Jekyll and deploys main. Canonical project: https://justin1540.github.io/final_project_IS445/projects/central-park-squirrels/ . The complete article is also the homepage. The former project URL redirects.

Streamlit is `app.py`; Docker support remains in `Dockerfile`. The existing Hugging Face Space is updated in place, retaining its legacy URL to preserve the submission link. Its display title and app content are Central Park squirrels. `huggingface_static/index.html` uses Stlite/Pyodide to run the same app without paid hardware. Browser runtime files: `app.py`, `story_content.json`, `assets/charts/explorer.html`.

Static Space staging must include `data/`, `SOURCES.md`, notebooks and chart code for reproducibility. Replace obsolete files when uploading. No tokens are stored in the repository.
