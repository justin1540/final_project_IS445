---
title: Study time and grades
emoji: 📚
colorFrom: blue
colorTo: indigo
sdk: docker
app_port: 7860
short_description: An interactive education data story by Yiwen Tu
---

# Student Performance: Final Project Part 3.1

**Author: Yiwen Tu**

One public-facing data story, two submission formats:

- Streamlit app for Hugging Face Docker Spaces: `app.py` and `Dockerfile`.
- Jekyll article: `_projects/student-performance.md`, using the course template's
  collection format, front matter, `custom_js`, and Data/Analysis buttons.
- Reproducible notebook: `python_notebooks/student_performance_part3.ipynb`.
- Shared chart code: `story_charts.py`. Shared prose: `story_content.json`.

## Run Streamlit

Use Python 3.12 or later. Install `requirements.txt`, then run:

```sh
python -m pip install -r requirements.txt
streamlit run app.py
```

The prebuilt, self-contained chart HTML files load the original bundled data and
need no external data API. To regenerate chart assets, run the analysis notebook.

## Run Jekyll

Use Ruby 3.3 or later:

```sh
bundle install
bundle exec jekyll serve
```

The article path is `/final_project_IS445/projects/student-performance/`.
The included workflow builds Jekyll and deploys to GitHub Pages on pushes to main.
See `DEPLOYMENT.md` for the exact expected URLs and account settings.

## Sources and notices

Data: Cortez, P. (2008). Student Performance [Dataset]. UCI Machine Learning
Repository. https://doi.org/10.24432/C5TG7T. License: CC BY 4.0,
https://creativecommons.org/licenses/by/4.0/. Raw files are unchanged.

The data directory preserves original variable notes and the supplied R matching
example. The contextual charts are new graphics by Yiwen Tu using the same UCI
release, not externally copied images. The mathematics and Portuguese cohorts
overlap and are not treated as independent samples.

Jekyll structure and button include adapted from
https://github.com/jnaiman/online_cv_public; see `TEMPLATE_LICENSE.md`.
Vega-family JavaScript libraries retain their original notices.
