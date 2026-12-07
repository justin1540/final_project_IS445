# Data sources and notices

Author: Yiwen Tu. Snapshot retrieved December 6, 2026.

## Primary dataset

The Squirrel Census, **2018 Central Park Squirrel Census — Squirrel Data**.
Publisher: NYC Open Data. Dataset ID: `vfnx-vebw`.

- Landing page and column documentation: https://data.cityofnewyork.us/Environment/2018-Central-Park-Squirrel-Census-Squirrel-Data/vfnx-vebw
- Exact download endpoint: https://data.cityofnewyork.us/api/views/vfnx-vebw/rows.csv?accessType=DOWNLOAD
- Collection team: https://thesquirrelcensus.squarespace.com/about
- Original collection guide: https://data.cityofnewyork.us/api/views/vfnx-vebw/files/038f2dd2-2eb6-4152-968a-b075705c9986?download=true
- Local unmodified snapshot: `data/squirrel_observations.csv`, 747,760 bytes, 3,023 rows, 31 columns.
- SHA-256: `947d5e9f0206a552b8e48a400eab09e5ec8d0d73922fd6d8d37376d2ecf00b2a`.
- Original collection guide is bundled as `data/collection_guide.docx`; the column descriptions are bundled in `data/data_dictionary.json`.

**License:** NYC Open Data explicitly displays “The license for this dataset is unspecified.” The data was released by its creators for public download through NYC Open Data. Our best guess is that attributed educational exploration and derived visualization are consistent with that release. We do not assert a CC BY license, public-domain status, or unrestricted redistribution rights. Keep the creator and portal attribution with the data; consult the creator for uses beyond the documented release. Access terms: https://opendata.cityofnewyork.us/overview/#termsofuse .

The guide describes digitally transcribed field tally sheets from 323 volunteers, 700 sessions and 350 countable hectares. The 3,023 rows are sightings, not unique tracked animals. They concern Eastern gray squirrels, with different coat colors. The CSV contains 11 observed dates from October 6 to 20, 2018. Metadata update dates do not mean that new sightings were collected in 2023.

## Geographic context

NYC Department of Parks & Recreation, Parks Properties / Central Park.

- Portal: https://data.cityofnewyork.us/Recreation/Parks-Properties-Map/krz2-j7bn
- Service: https://services1.arcgis.com/8cuieNI8NbqQZQVJ/ArcGIS/rest/services/NYC_Parks_Properties_view/FeatureServer/0
- Query: `SIGNNAME='Central Park'`, `outFields=SIGNNAME,ACRES`, `returnGeometry=true`, `outSR=4326`, `f=geojson`.
- Exact returned one-feature GeoJSON is bundled as `data/central_park_boundary.geojson`.
- This is publicly offered municipal geographic data; no separate license was returned with this query. We use it with attribution as educational map context under the portal's applicable terms, without inventing a CC license. It is a 2026 retrieval, not a claim about every 2018 park feature.

## Additional contextual dataset identified for Part 2

The Squirrel Census, **2018 Central Park Squirrel Census — Hectare Data**:
https://data.cityofnewyork.us/Environment/2018-Central-Park-Squirrel-Census-Hectare-Data/ej9h-v6g2 .
The collection guide describes environmental notes including weather, litter and human density. These could support an extension about surrounding conditions. They are identified here, not merged into this project; no environmental explanation is claimed. The official Parks boundary is the contextual dataset actually used.

## Code and third-party notices

Original project code, graphics and prose: Yiwen Tu. No new blanket license is imposed on third-party source data.
The Jekyll collection pattern and button include are adapted from https://github.com/jnaiman/online_cv_public; retain `TEMPLATE_LICENSE.md`.
Bundled Vega, Vega-Lite and Vega Embed retain their original licenses under `assets/js/LICENSE.*`.
MAIDR web runtime 4.18.1: https://github.com/xability/maidr/tree/v4.18.1 . The unmodified runtime and companion stylesheet are bundled locally for the optional accessibility checkbox on the behavior chart. See `assets/js/LICENSE.maidr` (GPL v3) and `assets/js/NOTICE.maidr` for the corresponding source and attribution. The analysis environment also includes py-maidr 1.29.0: https://github.com/xability/py-maidr .
Stlite 1.13.0: https://github.com/whitphx/stlite. Streamlit: https://streamlit.io/ .

## GitHub size plan

The raw CSV is about 0.71 MiB. All tracked artifacts are below GitHub's 25 MiB browser upload limit, 50 MiB Git warning and 100 MiB Git block. A large-data hosting plan is **not applicable**; bundle the data in the repository and submission ZIP. Reference: https://docs.github.com/en/repositories/working-with-files/managing-large-files/about-large-files-on-github .


Five source ID values each occur twice (ten records); no complete rows are duplicates. All are retained. A stable snapshot row key S0001–S3023 is generated for map selection, and the original source ID remains available in detail cards and exports.


## Public heatmap preparation

The public map aggregates sightings into a fixed-origin square grid. Cell sides are approximately 50–250 ground meters, default 100 m; Web Mercator distances are corrected using the cosine of the full snapshot’s mean latitude. Fur color is a single selection; All fur colors is the combined overview. Cell counts use a light-to-dark version of the selected fur color (green for the combined overview). The numeric legend rescales to the largest count under the current filters and cell size. The public heatmap uses a square-root color scale with darker fur-specific endpoints to distinguish lower counts; zero remains the lightest color. Zero-count cells remain visible. Clicking a cell selects its records; a drawn rectangle selects whole cells whose centers fall inside it. Changing cell size or a filter clears the spatial selection. The grid-cell menu is a keyboard equivalent. The displayed grid now includes zero-count cells across the park-aligned bounding rectangle. A cell is displayed when its center falls inside that rectangle. This removes the protruding C10/R6 cell at 100 m. Source observations outside the displayed grid are retained in the raw data, full-census comparisons and unselected record downloads, with their count reported below the map. Selecting a cell or brushing uses only records in the selected displayed cells. A zero means no matching survey records. The Park section filter and direction indicator have been removed.


The public heatmap is rotated approximately 29 degrees to align the park’s long boundary vertically. The rotation is applied to both the boundary and sighting coordinates before grid aggregation, so the cells stay square. Original longitude/latitude are preserved. The park remains aligned vertically for display.
