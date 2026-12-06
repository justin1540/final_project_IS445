---
layout: page
name: "More study time, higher grades? The averages leave something out."
tools: [Python, HTML, vega-lite, Altair]
image: assets/pngs/main.png
description: "A public data story about study time, past failures, and course grades in two Portuguese schools."
author: Yiwen Tu
custom_js:
  - vega.min
  - vega-lite.min
  - vega-embed.min
  - justcharts
---


<div class="eyebrow">EDUCATION / A DATA STORY</div>

# More study time, higher grades? The averages leave something out.

<p class="subtitle">A closer look at 395 mathematics students in two Portuguese schools shows why time spent studying is only part of the picture.</p>

<p class="byline">By Yiwen Tu</p>

---

It is an appealing idea: spend more time studying and your grades will rise. In this dataset, students who reported five to ten hours of weekly study had an average final mathematics grade of 11.40 out of 20, compared with 10.05 among students reporting less than two hours. But the group reporting more than ten hours averaged 11.26. The pattern is modest, and it does not rise at every step.

## Explore the pattern, then look inside the groups

Each bar below is an average for a reported study-time band, not a prediction for an individual student. Use the study-time checkboxes with Tab and Space, or click a bar; Shift-click combines groups. A thick border marks each selected group. Double-click restores all study-time groups, and Reset all filters also resets the comparison menu. The menu compares students with and without recorded past failures. A written summary, grade histogram, and expandable data tables update with your choices. The highest study-time band has just 27 students in the full sample, so a few records can noticeably change its average.

<vegachart schema-url="{{ site.baseurl }}/assets/json/main.json" aria-label="Interactive study-time averages and selected grade distribution"></vegachart>

<p class="caption">Primary dataset: UCI Student Performance, mathematics course, 395 records. Study time is reported in four bands. All recorded final grades, including 38 zeros, are retained. Charts and analysis by Yiwen Tu.</p>

The grade distribution explains why a single average is not the whole story. Students within the same study-time band received a wide range of grades. And when only students without past failures are shown, the averages are 11.59, 10.82, 12.02, and 11.31 as study time increases. A simple ladder from more hours to higher grades is no longer apparent. This comparison does not isolate the effect of study time; it shows how much the choice of comparison group matters.

## The difference was visible earlier in the course

The groups with more reported study time also had higher grades in the first period. For example, the less-than-two-hour group averaged 10.44 in that period, while the five-to-ten-hour group averaged 12.05. The chart compares the same mathematics records at two course stages. First-period grades are an earlier course result, not a measure taken before students began studying, so they should not be treated as an untouched starting ability score.

<vegachart schema-url="{{ site.baseurl }}/assets/json/starting.json" aria-label="The difference was visible earlier in the course"></vegachart>

<p class="caption">Contextual visualization 1. Created by Yiwen Tu from the mathematics table in UCI Student Performance. Each pair compares group averages for the same students' first-period and final grades. Reproducible code and notebook are linked below.</p>

<details class="maidr-explorer">
<summary>Explore this chart by keyboard and sound (MAIDR)</summary>
<p>This is the same first-period and final-grade comparison. Tab to the chart and use the arrow keys to explore values. Press <strong>T</strong> for text, <strong>S</strong> for optional sound, and <strong>R</strong> for screen-reader review. Press <strong>Ctrl + /</strong> (Mac: <strong>Command + /</strong>) for help. To hear tones, first check Allow chart sound inside the explorer; S then toggles MAIDR tones. Audio is off by default.</p>
<iframe class="maidr-frame" src="{{ site.baseurl }}/assets/charts/starting-accessible.html" title="MAIDR exploration of first-period and final mathematics grades" loading="lazy"></iframe>
<p><a href="https://maidr.ai/docs/CONTROLS.html">About MAIDR and its controls</a>. The written summary and data table remain available above.</p>
</details>

<p class="chart-links"><a href="https://github.com/justin1540/final_project_IS445/blob/main/story_charts.py">Chart code</a> · <a href="https://github.com/justin1540/final_project_IS445/blob/main/python_notebooks/student_performance_part3.ipynb">Analysis notebook</a></p>

## Another subject, a similar caution

The companion Portuguese-language course table shows a larger average-grade difference between the lowest and higher study-time bands: 10.84 in the lowest band and 13.23 in the five-to-ten-hour band. Yet the more-than-ten-hour group again has a slightly lower average, 13.06. These are course records with different sample sizes and potentially different grading practices, not standardized tests of the two subjects. The original documentation reports 382 students in both tables, so this is a useful second perspective rather than an independent replication.

<vegachart schema-url="{{ site.baseurl }}/assets/json/subjects.json" aria-label="Another subject, a similar caution"></vegachart>

<p class="caption">Contextual visualization 2. Created by Yiwen Tu from UCI's mathematics (395 records) and Portuguese-language (649 records) tables. Students can occur in both courses. No student-level merge was performed. Reproducible code and notebook are linked below.</p>

<p class="chart-links"><a href="https://github.com/justin1540/final_project_IS445/blob/main/story_charts.py">Chart code</a> · <a href="https://github.com/justin1540/final_project_IS445/blob/main/python_notebooks/student_performance_part3.ipynb">Analysis notebook</a></p>

## What this tells us about studying

This small study supports a careful statement: reported study time and grades are related in these two schools, but hours alone do not explain the results. Earlier performance, past failures, school support, and other circumstances may all be connected to both studying and grades. Because students were not randomly assigned study hours, the charts cannot tell us how many grade points an extra hour would cause. The most useful habit for reading this evidence is the same one the interactive chart encourages: ask who is being compared, how many students are in the group, and what the average hides.

<details markdown="1">
<summary>Methods and limitations</summary>

The article uses the original semicolon-delimited UCI CSVs without dropping records. Group averages are arithmetic means of the recorded grades; the histogram counts course records. No missing-value imputation, student matching, weighting, or causal model is used. The mathematics table has 395 rows and no blank cells. Study-time bands are categories rather than exact durations. Zero grades are preserved as recorded; the CSV alone does not establish why each zero occurred. The study covers two schools, so the results should not be generalized to all students or current school systems.

</details>

## Sources and reproducibility

All three visualizations were created by **Yiwen Tu** from the original UCI tables. [The chart code](https://github.com/justin1540/final_project_IS445/blob/main/story_charts.py) and [the analysis notebook](https://github.com/justin1540/final_project_IS445/blob/main/python_notebooks/student_performance_part3.ipynb) reproduce them.

**Dataset:** Cortez, P. (2008). *Student Performance* [Dataset]. UCI Machine Learning Repository. [Dataset DOI](https://doi.org/10.24432/C5TG7T) · [Documentation](https://archive.ics.uci.edu/dataset/320/student+performance) · [Original ZIP](https://archive.ics.uci.edu/static/public/320/student+performance.zip) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Raw files are unchanged. Calculations and graphics are derived work.

**Collection context:** Cortez, P., & Silva, A. (2008). *Using data mining to predict secondary school student performance*. School reports and questionnaires from two Portuguese secondary schools, as described in the linked UCI documentation.

<div class="buttons">
{% include elements/button.html link="https://github.com/justin1540/final_project_IS445/tree/main/data" text="The Data" %}
{% include elements/button.html link="https://github.com/justin1540/final_project_IS445/blob/main/python_notebooks/student_performance_part3.ipynb" text="The Analysis" %}
</div>

<p class="caption">Page structure adapted from the <a href="https://github.com/jnaiman/online_cv_public/blob/main/_projects/1_Vega_lite_project.md">course Jekyll template</a>. Charts use Vega, Vega-Lite, and Vega Embed. See the repository for third-party notices.</p>
