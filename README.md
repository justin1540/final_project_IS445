# Meet the Squirrels of Central Park

**Author: Yiwen Tu · IS445 Final Project**

Explore 3,023 Central Park squirrel sightings through an interactive grid heatmap, behavior comparison and morning/afternoon response chart. This project replaces the former dataset in this same repository. Previous work remains in Git history.

- Website: https://justin1540.github.io/final_project_IS445/
- Course project route: https://justin1540.github.io/final_project_IS445/projects/central-park-squirrels/
- Existing Hugging Face Space (updated in place): https://huggingface.co/spaces/evantu/student-performance-is445
- Reproducible notebook: `python_notebooks/squirrel_exploration.ipynb`.
- Source data, dictionary and collection guide: `data/`; attribution and licensing: `SOURCES.md`.

## Run locally

```sh
python -m pip install -r requirements.txt
python -m streamlit run app.py
```

The app uses the prebuilt explorer with bundled data and Vega libraries. No data API, map key or build is needed for the core app. MAIDR is bundled locally.

## Reproduce the analysis and figures

```sh
python -m pip install -r requirements-a11y.txt
python scripts/build_accessible_assets.py
jupyter notebook python_notebooks/squirrel_exploration.ipynb
```

Run the notebook from a fresh kernel in order. It includes data provenance, field types, attempted approaches that did not work (commented out), an exploratory plot, an Altair map brush linked to a behavior chart, contextual charts, and methods. The browser application uses the same cleaned rows and definitions.

## Jekyll

```sh
bundle install
bundle exec jekyll serve
```

The article lives in `_projects/central-park-squirrels.md`, with course-template front matter, `custom_js`, and The Data / The Analysis buttons. The homepage contains the complete article. The former project route redirects to the new article. The existing GitHub Actions workflow publishes Pages on main.

## Interactions and access

- Select one fur color (or the combined overview), then filter session, behavior, date, age or location.
- Use the 50–250 m grid-size slider; darker cells have more matching sighting records. The count legend rescales with filters and resolution. A square-root color scale and darker palette endpoints distinguish lower counts, while white cell borders separate neighboring tiles.
- Zoom in/out or use Reset view to restore the view without changing filters or selected records. A vertical slider on the right scrolls the zoomed view; arrow keys and Ctrl/Command + scroll are also supported.
- Cells with no matching observations use the lightest shade, with no numeric labels inside the map.
- Accessibility offers opt-in cell tones with a volume control and keyboard replay. Counts map to 220–880 Hz against the current legend, using a two-octave pitch scale; zero counts use the lowest tone. Cell tones default off and are separate from the behavior-rate audio.
- Click a grid cell or drag across cells to update the observation records, field notes and CSV selection.
- The behavior comparison has exactly two independent filters: Fur color and Observation session. Its filtered group, table and optional MAIDR navigation are separate from the map; its full-census benchmark remains fixed.
- The response comparison has its own Fur color filter and always compares AM with PM, independently of the map and behavior chart. It has no time filter or all-day comparison series.
- Use the grid-cell menu as a keyboard alternative; choose a record to read the same detail card as a map click.
- Quick explorations, reset, pagination, selected CSV download and explicit empty results are included.
- Semantic tables, live selection summaries, visible focus, cell counts and a numbered color legend, and a responsive layout supplement the charts.
- The checkbox below the two behavior filters enables MAIDR on the visible grouped chart. Its keyboard, text, sound and highlights follow both displayed groups as those filters change. MAIDR and map cell tones default off. Enabling MAIDR allows chart sound; S toggles its sound mode.
- Physical braille and VoiceOver listening are not verified; this is not full WCAG certification.

## Scope

One species, one park, a short 2018 census. Fur colors are not species. Dates have morning/late-afternoon precision, with no exact time or animal trajectories. Source rows and zero/false values are retained; missing categorical fields are labeled. Denominators and overlapping behaviors are explicit. See the notebook and SOURCES.md.


The public heatmap is rotated approximately 29 degrees to align the park’s long boundary vertically. The rotation is applied to both the boundary and sighting coordinates before grid aggregation, so the cells stay square. Original longitude/latitude are preserved. The park remains aligned vertically for display.
