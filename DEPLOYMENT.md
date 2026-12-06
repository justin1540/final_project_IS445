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

## Jekyll: built and tested; GitHub publication pending write access

- Target repository: https://github.com/justin1540/final_project_IS445
- Intended URL after Pages deployment:
  https://justin1540.github.io/final_project_IS445/projects/student-performance/
- That URL is an expected deployment address, **not a verified live submission**.
- The actual Jekyll 4.4.1 build completed successfully in Ruby 3.3.
- Browser verification passed for all three charts, the live filter, the two
  template buttons, and phone-width layout.
- The article is `_projects/student-performance.md`, with course-format front
  matter, the required `custom_js` entries, and The Data / The Analysis buttons.
- The Analysis points to a GitHub-rendered notebook (`/blob/main/...ipynb`),
  not a local notebook or raw download. It becomes usable after the files are pushed.

Publication was attempted through both the GitHub connection and local Git.
The connection returned `403 Resource not accessible by integration`. Local Git
was authenticated as `evantu1108`, which lacked push permission on the target
repository. The user is switching Git login. No existing repository files were
overwritten; the remote was empty when checked.

After signing Git into an account with repository and workflow write permission,
push the prepared project to `main`. For a fresh copy extracted from this package:

```sh
git init -b main
git remote add origin https://github.com/justin1540/final_project_IS445.git
git add .
git commit -m "Publish Student Performance data stories"
git push -u origin main
```

In repository Settings > Pages, use **GitHub Actions** as the source if it has not
been enabled automatically. The included workflow builds the Jekyll collection
and deploys it. Wait for a successful Pages workflow, then open the intended URL
above and check the three charts and the two bottom buttons before submitting it.

## Local checks

The analysis notebook ran from a fresh kernel with no errors. Strict JSON parsing
was checked for all three chart specs. The local Streamlit browser test exercised
single selection, multiple selection, reset, both past-failure filters, a
single-record subset, offline interactions after load, and phone-width sizing.
The Jekyll engine generated the real site rather than a Markdown-only mockup.

Neither the course forum post nor a presentation/video submission has been made.
