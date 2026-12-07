---
layout: page
name: "Meet the Squirrels of Central Park"
tools: [Python, HTML, vega-lite, Altair]
image: assets/pngs/map.png
description: "Explore 3,023 squirrel sightings through an interactive park map, behavior comparisons, and morning/afternoon observations."
author: Yiwen Tu
custom_js:
  - vega.min
  - vega-lite.min
  - vega-embed.min
  - maidr.min
  - squirrel-explorer
---

# Meet the Squirrels of Central Park

<p class="byline">By Yiwen Tu · 2018 census observations</p>
<nav class="article-nav" aria-label="Article sections"><a href="#explore">Explore the park</a><a href="#behavior-section">Behaviors</a><a href="#session-section">Morning & afternoon</a><a href="#methods">Methods & sources</a></nav>

In October 2018, volunteers recorded 3,023 squirrel sightings across Central Park. Explore where different fur colors were observed, what squirrels were doing, and how their recorded responses to people varied between morning and late afternoon. Choose a fur color, adjust the grid size, and select map cells to read observation records. Each contextual chart has its own filters. Each count represents a sighting recorded during the survey.

{% include squirrel_explorer.html %}

## What a map of sightings can tell us

This census is a portrait of observed urban wildlife in one park during a short period. Its value lies in the details: a coat color, a marked behavior, a field note, and a location that can be explored together. The same record can contribute to several behavior bars, so the chart describes recorded activities rather than a squirrel's time budget.

The map also asks us to pay attention to how data was collected. Observations are not unique, continuously tracked animals; unmarked behaviors are not proof that a squirrel never does them. Changing the date or drawing an area changes the set of observations available for comparison. These records can suggest questions about shared urban space, but they do not establish population density, predict where squirrels are today, or identify a causal effect of time of day.

<details id="methods" markdown="1">
<summary>Methods, data preparation and limitations</summary>

All 3,023 sightings are retained. Dates are standardized, missing fur color, age and location are labeled “Not recorded,” and recorded behavior flags are preserved. Sightings and the park boundary are projected and rotated into an upright heatmap with approximately 50–250 m cells. Empty cells remain visible; records outside the displayed grid remain in the source data and full-census analysis. Rates use each group’s record count, with separate morning/afternoon denominators and N/A for empty groups. Behaviors can overlap, sightings may include the same animal, and uneven survey coverage limits population estimates and causal conclusions.

</details>

<details markdown="1">
<summary>Accessibility and optional audio</summary>

Use Tab, Space, Enter and arrow keys with the filters, sliders and grid-cell menu. Announced counts, data tables, field notes and CSV downloads provide alternatives to the charts. Map cell tones and MAIDR are off by default. Enable MAIDR below the behavior filters for keyboard navigation, text and sound on the current chart; S toggles sound. Physical braille and VoiceOver listening have not been tested.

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

<p class="caption">Jekyll collection structure and buttons adapted from the course's <a href="https://github.com/jnaiman/online_cv_public">online_cv_public template</a>. Charts use Altair and Vega-Lite. The optional behavior-chart accessibility uses <a href="https://py.maidr.ai/">MAIDR</a>. Source files and notices are included in the repository.</p>
