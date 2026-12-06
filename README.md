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

## Accessibility

Both editions include native study-time checkboxes, a reset button, a written
selection summary announced through a polite live region, and expandable semantic
data tables. Keyboard and mouse selections share the same chart state; resizing
preserves filters. Selected bars have a thick outline, and contextual series are
identified in text and tables as well as by color. Important bar colors meet a
3:1 contrast target against white.

The first contextual chart also includes an embedded MAIDR explorer. It receives
eight precomputed group means, so the values it announces match the visible bars.
The chart-audio permission checkbox is off by default. When enabled, MAIDR's S
key toggles tones; text, keyboard, review and braille features are also available.
The explorer remains within the article page.

To regenerate all assets, install `requirements-a11y.txt` and run
`python scripts/build_accessible_assets.py`. MAIDR is a build-time dependency;
the published Stlite edition loads the generated HTML. MAIDR's Altair adapter
loads versioned JavaScript from jsDelivr, requiring an Internet connection.

Guidance: [IS445 Lecture 26](https://uiuc-ischool-dataviz.github.io/fall2026-acg-acu/week14/lecture26.html)
and [MAIDR](https://py.maidr.ai/), developed by the (x)Ability Design Lab at UIUC.
Browser tests check keyboard filters, matching chart/text/table values, empty
selections, mobile layout, and MAIDR exploration. Physical braille hardware and
VoiceOver listening have not been verified; this is not a full WCAG certification.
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
