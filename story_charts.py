"""Reproducible Altair charts for the Student Performance public article."""
from pathlib import Path
import json
import pandas as pd
import altair as alt

LABELS = {1: '<2 hours', 2: '2-5 hours', 3: '5-10 hours', 4: '>10 hours'}
ORDER = list(LABELS.values())
BLUE = '#145b78'
ORANGE = '#b65d27'


def load_data(root):
    root = Path(root)
    math = pd.read_csv(root / 'data/student-mat.csv', sep=';')
    portuguese = pd.read_csv(root / 'data/student-por.csv', sep=';')
    return math, portuguese


def finish(chart):
    return chart.configure_view(stroke=None).configure_axis(
        labelFontSize=15, titleFontSize=15, titlePadding=14,
        gridColor='#e6edf0', labelColor='#243747', titleColor='#243747'
    ).configure_legend(labelFontSize=14, titleFontSize=14).configure_title(
        fontSize=19, anchor='start', color='#142c3b', subtitleFontSize=14,
        subtitleColor='#425767', subtitlePadding=9
    )


def build_charts(math, portuguese, width=660):
    d = math[['studytime', 'failures', 'G1', 'G3']].copy()
    d['study_band'] = d['studytime'].map(LABELS)
    history = alt.param(
        name='history', value='All students',
        bind=alt.binding_select(
            options=['All students', 'No past failures', 'At least one past failure'],
            name='Compare students: '
        )
    )
    history_expr = (
        "history === 'All students' || "
        "(history === 'No past failures' && datum.failures === 0) || "
        "(history === 'At least one past failure' && datum.failures > 0)"
    )
    group = alt.selection_point(name='study_group', fields=['study_band'],
                                on='click', clear='dblclick', toggle='event.shiftKey', empty=False,
                                value=[{'study_band': band} for band in ORDER])
    base = alt.Chart(d).transform_filter(history_expr)
    grouped = base.transform_aggregate(
        mean_grade='mean(G3)', n='count()', groupby=['study_band']
    )
    bars = grouped.mark_bar(color=BLUE, cornerRadiusTopLeft=5,
                            cornerRadiusTopRight=5, cursor='pointer').encode(
        x=alt.X('study_band:O', sort=ORDER, title='Reported study time per week',
                axis=alt.Axis(labelAngle=0)),
        y=alt.Y('mean_grade:Q', title='Average final mathematics grade (0-20)',
                scale=alt.Scale(domain=[0, 20]), axis=alt.Axis(values=[0, 5, 10, 15, 20])),
        stroke=alt.condition(group, alt.value('#142c3b'), alt.value('#697f8a')),
        strokeWidth=alt.condition(group, alt.value(3), alt.value(1)),
        tooltip=[alt.Tooltip('study_band:N', title='Weekly study time'),
                 alt.Tooltip('mean_grade:Q', title='Average final grade', format='.2f'),
                 alt.Tooltip('n:Q', title='Students in this group')]
    )
    numbers = grouped.mark_text(dy=-11, fontSize=15, color='#142c3b').encode(
        x=alt.X('study_band:O', sort=ORDER), y='mean_grade:Q',
        text=alt.Text('mean_grade:Q', format='.2f')
    )
    driver = (bars + numbers).add_params(group).properties(
        width=width, height=265,
        title=alt.TitleParams(text=['Does more study time go', 'with higher grades?'],
                             subtitle=['Click a bar or use the study-time checkboxes.', 'A thick border marks a selected group.']),
        description='Bar chart of average final mathematics grades by reported weekly study time. Means range from 10.05 to 11.40 out of 20 and do not rise at every step.'
    )
    distribution = base.transform_filter(group).mark_bar(color=BLUE).encode(
        x=alt.X('G3:Q', bin=alt.Bin(step=1, extent=[0, 21]),
                title='Final mathematics grade (0-20)', scale=alt.Scale(domain=[0, 21]),
                axis=alt.Axis(values=[0, 5, 10, 15, 20])),
        y=alt.Y('count():Q', title='Students', axis=alt.Axis(tickMinStep=1)),
        tooltip=[alt.Tooltip('G3:Q', bin=True, title='Grade'),
                 alt.Tooltip('count():Q', title='Students')]
    ).properties(width=width, height=200, name='selected_distribution',
                 title=['Look beyond the average:', 'the selected students'],
                 description='Histogram of final mathematics grades for the selected students, including recorded zero grades. The controls also update the written summary and data tables.')
    # The summary-only null record guarantees a visible "0 students" state.
    stats_data = d.copy()
    stats_data['is_record'] = 1
    stats_data = pd.concat([stats_data, pd.DataFrame([{
        'studytime': -1, 'study_band': '', 'failures': -1,
        'G1': None, 'G3': None, 'is_record': 0
    }])], ignore_index=True)
    # pandas serializes the placeholder's missing grades to strict JSON nulls.
    # This matters for fetch()/JSON.parse() in Jekyll, which rejects NaN tokens.
    stats_source = alt.Data(values=json.loads(stats_data.to_json(orient='records')))
    stats = alt.Chart(stats_source).transform_filter({'or': [
        {'field': 'is_record', 'equal': 0},
        {'and': [history_expr, {'param': 'study_group', 'empty': False}]}
    ]}).transform_aggregate(
        selected_n='sum(is_record)', selected_mean='mean(G3)'
    ).transform_calculate(
        label="datum.selected_n + ' students selected\\nAverage grade: ' + "
              "(datum.selected_n > 0 ? format(datum.selected_mean, '.2f') + ' / 20' : 'not applicable')"
    ).mark_text(align='left', fontSize=16, color='#142c3b', lineBreak='\n').encode(
        x=alt.value(0), text='label:N'
    ).properties(width=width, height=52, name='selection_summary')
    main = finish(alt.vconcat(driver, stats, distribution, spacing=26).add_params(history).properties(
        description='Interactive bar chart and histogram exploring study time and final mathematics grades for 395 students. Use the keyboard-accessible checkboxes and comparison menu to filter; a written summary and data tables report the same results.',
        usermeta={'accessibility': {'key': 'main', 'order': ORDER,
                                   'rows': json.loads(d.to_json(orient='records'))}}
    ))

    # Context 1: identical students and study-time groups, two course periods.
    periods = d.melt(id_vars=['study_band'], value_vars=['G1', 'G3'],
                     var_name='period', value_name='grade')
    periods['period'] = periods['period'].map({'G1': 'First period', 'G3': 'Final grade'})
    starting = alt.Chart(periods).mark_bar().encode(
        x=alt.X('study_band:O', sort=ORDER, title='Reported study time per week',
                axis=alt.Axis(labelAngle=0)),
        xOffset=alt.XOffset('period:N', sort=['First period', 'Final grade']),
        y=alt.Y('mean(grade):Q', title='Average mathematics grade (0-20)',
                scale=alt.Scale(domain=[0, 20])),
        color=alt.Color('period:N', title=None,
                        scale=alt.Scale(domain=['First period', 'Final grade'],
                                        range=['#697f8a', BLUE]),
                        legend=alt.Legend(orient='top')),
        tooltip=[alt.Tooltip('study_band:N', title='Weekly study time'), 'period:N',
                 alt.Tooltip('mean(grade):Q', title='Average grade', format='.2f'),
                 alt.Tooltip('count():Q', title='Students')]
    ).properties(width=width, height=290,
                 title=['The groups already differed', 'in the first period'],
                 description='Grouped bar chart comparing first-period and final mathematics grades across four study-time bands. The groups already differed earlier in the course. Within each pair, first-period grades are on the left and final grades on the right.',
                 usermeta={'accessibility': {'key': 'starting', 'order': ORDER,
                     'rows': json.loads(d.groupby('study_band').agg(n=('G3', 'size'), first=('G1', 'mean'), final=('G3', 'mean')).reset_index().to_json(orient='records'))}})

    # Context 2: course records, not two independent populations of students.
    subject_rows = []
    for frame, subject in [(math, 'Mathematics'), (portuguese, 'Portuguese')]:
        summary = frame.groupby('studytime').G3.agg(n='size', average='mean').reset_index()
        summary['study_band'] = summary.studytime.map(LABELS)
        summary['subject'] = subject
        subject_rows.append(summary)
    subjects = pd.concat(subject_rows, ignore_index=True)
    comparison = alt.Chart(subjects).mark_bar().encode(
        x=alt.X('study_band:O', sort=ORDER, title='Reported study time per week',
                axis=alt.Axis(labelAngle=0)),
        xOffset=alt.XOffset('subject:N', sort=['Mathematics', 'Portuguese']),
        y=alt.Y('average:Q', title='Average final course grade (0-20)',
                scale=alt.Scale(domain=[0, 20])),
        color=alt.Color('subject:N', title=None,
                        scale=alt.Scale(domain=['Mathematics', 'Portuguese'],
                                        range=[BLUE, ORANGE]), legend=alt.Legend(orient='top')),
        tooltip=[alt.Tooltip('study_band:N', title='Weekly study time'),
                 alt.Tooltip('subject:N', title='Course'),
                 alt.Tooltip('average:Q', title='Average grade', format='.2f'),
                 alt.Tooltip('n:Q', title='Course records')]
    ).properties(width=width, height=290,
                 title='A second subject adds perspective',
                 description='Grouped bar chart comparing final course grades in mathematics and Portuguese across four study-time bands. Portuguese averages are higher in each band; neither course has its highest mean in the highest study-time band. Mathematics is on the left of each pair and Portuguese on the right.',
                 usermeta={'accessibility': {'key': 'subjects', 'order': ORDER,
                                           'rows': json.loads(subjects.to_json(orient='records'))}})
    return {'main': main, 'starting': finish(starting), 'subjects': finish(comparison)}
