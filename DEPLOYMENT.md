# Deployment record and instructions

Author: **Yiwen Tu**. Updated December 6, 2026.

## Streamlit: published on Hugging Face

- Submission URL: https://huggingface.co/spaces/evantu/student-performance-is445
- App host returned by Hugging Face: https://evantu-student-performance-is445.static.hf.space
- The published app runs the actual `app.py` Streamlit article with
  **Stlite/Pyodide in the browser**, using Hugging Face's free static SDK.
- Browser verification confirmed the title, all three charts, and the live
  past-failure filter: selecting no past failures yields 312 mathematics records.
- Chart code, data, and the analysis notebook are also stored in that Space;
  the published Streamlit edition links to those working copies.

The account's Docker Space creation request returned HTTP 402: free cpu-basic
Docker/Gradio hosting requires a PRO subscription for this account. No paid
hardware or subscription was purchased. The root `Dockerfile` and `README.md`
still support a conventional server-hosted Streamlit Space if an eligible account
is used. The free browser edition uses the same prose, Python app, and charts.
It downloads a browser Python runtime on the first visit, which can take longer
than subsequent cached visits. If the instructional team specifically requires
a server-hosted Docker Space, use the supplied Docker edition on an eligible account.

To regenerate a free static-Space folder:

```sh
python scripts/prepare_hf_static.py --space-id evantu/student-performance-is445
```

Upload the **contents** of `build/huggingface-static` into a static Space. Its
README selects `sdk: static` and `app_file: index.html`. Do not use the root
Docker README for that free static deployment.

## Jekyll: published on GitHub Pages

- Target repository: https://github.com/justin1540/final_project_IS445
- Homepage displays the complete article and all three charts directly:
  https://justin1540.github.io/final_project_IS445/
- Verified public article:
  https://justin1540.github.io/final_project_IS445/projects/student-performance/
- Initial source commit: `1216fca0c9fb21d57eb1042c4faa5e68e4b72fcd`.
- The actual Jekyll 4.4.1 build completed successfully in Ruby 3.3.
- Public browser verification passed for all three charts, eight selection
  scenarios (including combined filters), both template buttons, and phone-width
  layout with no horizontal overflow.
- Build and deployment both succeeded in workflow run
  https://github.com/justin1540/final_project_IS445/actions/runs/47631956414
- The article is `_projects/student-performance.md`, with course-format front
  matter, the required `custom_js` entries, and The Data / The Analysis buttons.
- The Analysis points to a GitHub-rendered notebook (`/blob/main/...ipynb`),
  not a local notebook or raw download. Notebook, data, and chart-code links have
  been checked and return HTTP 200.

The GitHub connection published all project files. The repository owner enabled
GitHub Actions as the Pages source, resolving the initial enablement failure.
The retried workflow successfully built and deployed the public article; its
HTTP 200 response and chart interactions were then verified. Future pushes can
build and deploy automatically.

For future updates, clone the existing repository with an account that has
repository and workflow write permission, then copy the edited files into it:

```sh
git clone https://github.com/justin1540/final_project_IS445.git
cd final_project_IS445
# Copy any edited project files into this checkout before committing.
git add .
git commit -m "Publish Student Performance data stories"
git push -u origin main
```

The included workflow builds the Jekyll collection and deploys the resulting
`_site` directory.

## Local checks

The accessibility update is published at GitHub source commit
`025bc37d444b63e8c2c52d766517c42a63563c16`. Its successful Pages workflow is
https://github.com/justin1540/final_project_IS445/actions/runs/47696226338
The public homepage passed ten keyboard/mouse/filter/resize scenarios, semantic
table checks, all eight MAIDR mean-value announcements, audio opt-in, keyboard
exit, and mobile layout checks. The public Hugging Face edition passed keyboard
selection/reset, live summary and frequency-table consistency, embedded MAIDR
values, muted-by-default audio, and mobile checks. The conventional local
Streamlit edition also passed nine mouse/filter/offline scenarios.

VoiceOver listening, perceptual audio quality and physical braille hardware were
not tested; these checks do not establish full WCAG conformance.

The analysis notebook ran from a fresh kernel with no errors. Strict JSON parsing
was checked for all three chart specs. The local Streamlit browser test exercised
single selection, multiple selection, reset, both past-failure filters, a
single-record subset, offline interactions after load, and phone-width sizing.
The Jekyll engine generated the real site rather than a Markdown-only mockup.

Neither the course forum post nor a presentation/video submission has been made.
