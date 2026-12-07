---
layout: page
name: "Meet the Squirrels of Central Park"
tools: [Python, HTML, vega-lite, Altair]
image: assets/pngs/map.png
description: "Explore 3,023 squirrel sightings through a linked park map, behavior comparisons, and morning/afternoon observations."
author: Yiwen Tu
custom_js:
  - vega.min
  - vega-lite.min
  - vega-embed.min
  - squirrel-explorer
---

# Meet the Squirrels of Central Park

<p class="byline">By Yiwen Tu · 2018 census observations</p>
<nav class="article-nav" aria-label="Article sections"><a href="#explore">Explore the park</a><a href="#behavior-section">Behaviors</a><a href="#session-section">Morning & afternoon</a><a href="#methods">Methods & sources</a></nav>

In October 2018, volunteers recorded 3,023 squirrel sightings across Central Park. Explore where different fur colors were observed, what squirrels were doing, and how their recorded responses to people varied between morning and late afternoon. Choose a fur color, adjust the grid size, and select cells on the map to compare their records with the full census. Each count represents a sighting recorded during the survey.

{% include squirrel_explorer.html %}

## What a map of sightings can tell us

This census is a portrait of observed urban wildlife in one park during a short period. Its value lies in the details: a coat color, a marked behavior, a field note, and a location that can be explored together. The same record can contribute to several behavior bars, so the chart describes recorded activities rather than a squirrel's time budget.

The map also asks us to pay attention to how data was collected. Observations are not unique, continuously tracked animals; unmarked behaviors are not proof that a squirrel never does them. Changing the date or drawing an area changes the set of observations available for comparison. These records can suggest questions about shared urban space, but they do not establish population density, predict where squirrels are today, or identify a causal effect of time of day.

<details id="methods" markdown="1">
<summary>Methods, data preparation and limitations</summary>

All 3,023 source rows are retained, including 55 with no primary fur color. Missing fur color and location become “Not recorded”; 121 blank ages and four “?” ages are grouped as “Not recorded” (125 total). Observation dates are parsed from MMDDYYYY into ISO dates. Documented boolean behavior fields are preserved as recorded. No missing behavior is imputed, no repeated sighting is treated as an identified animal, and no population model is fitted.

Points and the official NYC Parks boundary are projected together into Web Mercator. The map is a locator with a park outline, not a street-level navigation map. South, Middle and North are three equal latitude bands derived from this snapshot, not official park neighborhoods. Boundary data was retrieved in 2026 and is geographic context, not a reconstruction of all park features in 2018. Five source ID values each occur twice (ten records); no complete rows are duplicates. All are retained. A stable snapshot row key S0001–S3023 is generated for map selection, and the original source ID remains available in detail cards and exports. All source records remain available in the raw data and full-census analysis.

The public heatmap is rotated approximately 29 degrees to align the park’s long boundary vertically. The rotation is applied to both the boundary and sighting coordinates before grid aggregation, so the cells stay square. Original longitude/latitude are preserved. The park remains aligned vertically for display. The public map aggregates sightings into a fixed-origin square grid. Cell sides are approximately 50–250 ground meters, default 100 m; Web Mercator distances are corrected using the cosine of the full snapshot’s mean latitude. Fur color is a single selection; All fur colors is the combined overview. Cell counts use a light-to-dark version of the selected fur color (green for the combined overview). The numeric legend rescales to the largest count under the current filters and cell size. Zero-count cells remain visible. Clicking a cell selects its records; a drawn rectangle selects whole cells whose centers fall inside it. Changing cell size or a filter clears the spatial selection. The grid-cell menu is a keyboard equivalent. The displayed grid now includes zero-count cells across the park-aligned bounding rectangle. A cell is displayed when its center falls inside that rectangle. This removes the protruding C10/R6 cell at 100 m. Source observations outside the displayed grid are retained in the raw data, full-census comparisons and unselected record downloads, with their count reported below the map. Selecting a cell or brushing uses only records in the selected displayed cells. A zero means no matching survey records. The Park section filter and direction indicator have been removed.

Behavior rates equal records with that field true divided by all records in the relevant selection. The full-census benchmark is always 3,023 records. Session rates have separate AM and PM denominators. Zero records produce N/A, not 0%. Behaviors and responses can overlap. A behavior filter mechanically makes that behavior's selected rate 100%. Dates and locations were not randomly assigned; comparisons are descriptive.

</details>

<details markdown="1">
<summary>Accessibility and optional audio</summary>

Native form controls work with Tab, Space and Enter. The grid-cell menu is a keyboard alternative to clicking or drawing on the heatmap. The range slider also supports arrow keys, and the record selector exposes individual field notes. Updated selection counts are announced through a polite live region. A numbered color legend, cell counts and semantic tables supplement the heatmap colors. Semantic data tables and CSV download provide alternatives to the graphics. Empty selections are explicit, and charts retain the same filters when resized.

The behavior explorer reads the current selection in text and offers optional tones. The separate MAIDR reference always uses the full-census benchmark and is clearly labeled as such. Both audio features are off by default. MAIDR's third-party JavaScript needs an internet connection; the core explorer bundles its libraries and data. Keyboard, linked values and mobile layout are checked in a browser. Physical braille and VoiceOver listening have not been tested; this is not a claim of full WCAG conformance.

</details>

## Sources and reproducibility

All maps, charts, calculations and text on this page were created by **Yiwen Tu**. The interactive map is the central visualization; behavior rates and session responses are the two contextual visualizations.

**Primary data:** The Squirrel Census. *2018 Central Park Squirrel Census — Squirrel Data*, published through [NYC Open Data](https://data.cityofnewyork.us/Environment/2018-Central-Park-Squirrel-Census-Squirrel-Data/vfnx-vebw). [Original CSV](https://data.cityofnewyork.us/api/views/vfnx-vebw/rows.csv?accessType=DOWNLOAD) · [Collection team](https://thesquirrelcensus.squarespace.com/about) · [Bundled collection guide](https://github.com/justin1540/final_project_IS445/blob/main/data/collection_guide.docx).

**Map context:** NYC Department of Parks & Recreation, [Parks Properties Map](https://data.cityofnewyork.us/Recreation/Parks-Properties-Map/krz2-j7bn); the Central Park polygon was retrieved from the [NYC Parks GIS service](https://services1.arcgis.com/8cuieNI8NbqQZQVJ/ArcGIS/rest/services/NYC_Parks_Properties_view/FeatureServer/0) on December 6, 2026. The exact polygon used is bundled with the data.

**Reuse:** NYC Open Data lists the squirrel dataset's license as **unspecified**. Its public download and the team's data release support our best-guess use for this attributed educational analysis; we do not claim a CC BY license or unrestricted downstream rights. Source data, third-party software and original project code have separate notices in [SOURCES.md](https://github.com/justin1540/final_project_IS445/blob/main/SOURCES.md).

**Reproduce:** [Analysis notebook](https://github.com/justin1540/final_project_IS445/blob/main/python_notebooks/squirrel_exploration.ipynb) · [Python chart code](https://github.com/justin1540/final_project_IS445/blob/main/story_charts.py) · [Interaction code](https://github.com/justin1540/final_project_IS445/blob/main/assets/js/squirrel-explorer.js). The bundled raw CSV is 747,760 bytes (about 0.71 MiB); no large-file hosting or Git LFS is needed.

<div class="buttons">
{% include elements/button.html link="https://github.com/justin1540/final_project_IS445/tree/main/data" text="The Data" %}
{% include elements/button.html link="https://github.com/justin1540/final_project_IS445/blob/main/python_notebooks/squirrel_exploration.ipynb" text="The Analysis" %}
</div>

<p class="caption">Jekyll collection structure and buttons adapted from the course's <a href="https://github.com/jnaiman/online_cv_public">online_cv_public template</a>. Charts use Altair and Vega-Lite. The optional benchmark explorer uses <a href="https://py.maidr.ai/">MAIDR</a>. Source files and notices are included in the repository.</p>
