"""Central Park squirrel data preparation and Altair charts. Author: Yiwen Tu.

All builds use the bundled source snapshots. No API is needed to run the app.
"""
from pathlib import Path
import hashlib
import json
import math
import pandas as pd
import altair as alt

ROOT = Path(__file__).resolve().parent
BEHAVIORS = ['Foraging', 'Eating', 'Climbing', 'Running', 'Chasing']
REACTIONS = ['Approaches', 'Indifferent', 'Runs from']
COLORS = ['Gray', 'Cinnamon', 'Black', 'Not recorded']
PALETTE = ['#53656a', '#a04b24', '#252b31', '#6c4b92']
SOURCE_URL = 'https://data.cityofnewyork.us/Environment/2018-Central-Park-Squirrel-Census-Squirrel-Data/vfnx-vebw'


def project(lon, lat):
    """Spherical Web Mercator, meters; geometry and points share this projection."""
    r = 6378137
    return r * math.radians(lon), r * math.log(math.tan(math.pi / 4 + math.radians(lat) / 2))


def load_data(root=ROOT):
    root = Path(root)
    raw = pd.read_csv(root / 'data/squirrel_observations.csv')
    data = pd.DataFrame({
        'id': [f'S{i+1:04d}' for i in range(len(raw))],
        'source_id': raw['Unique Squirrel ID'], 'lon': raw.X, 'lat': raw.Y,
        'hectare': raw.Hectare, 'shift': raw.Shift,
        'date': pd.to_datetime(raw.Date.astype(str), format='%m%d%Y').dt.strftime('%Y-%m-%d'),
        'color': raw['Primary Fur Color'].fillna('Not recorded'),
        'age': raw.Age.where(raw.Age.isin(['Adult', 'Juvenile']), 'Not recorded'),
        'location': raw.Location.fillna('Not recorded'),
        'note': raw['Specific Location'].fillna(''),
        'other_activity': raw['Other Activities'].fillna(''),
        'other_interaction': raw['Other Interactions'].fillna(''),
    })
    data[['map_x', 'map_y']] = pd.DataFrame([project(x, y) for x, y in zip(data.lon, data.lat)])
    # Equal latitude bands are a navigation aid, not official park districts.
    south, north = data.lat.min(), data.lat.max()
    data['region'] = pd.cut(data.lat, [south - 1e-8, south + (north-south)/3,
                                     south + 2*(north-south)/3, north + 1e-8],
                            labels=['South', 'Middle', 'North']).astype(str)
    for column in BEHAVIORS + REACTIONS:
        if not pd.api.types.is_bool_dtype(raw[column]):
            raise ValueError(f'Expected documented boolean field: {column}')
        data[column] = raw[column]
    assert data.id.is_unique and data[['lon', 'lat', 'date']].notna().all().all()
    assert set(data['shift']) == {'AM', 'PM'}
    geojson = json.loads((root / 'data/central_park_boundary.geojson').read_text())
    boundary = []
    for f_index, feature in enumerate(geojson['features']):
        geometry = feature['geometry']
        polygons = geometry['coordinates'] if geometry['type'] == 'MultiPolygon' else [geometry['coordinates']]
        for p_index, polygon in enumerate(polygons):
            for r_index, ring in enumerate(polygon):
                for order, (lon, lat, *_) in enumerate(ring):
                    x, y = project(lon, lat)
                    boundary.append({'map_x': x, 'map_y': y, 'ring': f'{f_index}-{p_index}-{r_index}', 'order': order})
    return raw, data, boundary


def payload(root=ROOT):
    raw, data, boundary = load_data(root)
    return {'rows': data.to_dict('records'), 'boundary': boundary,
            'behaviors': BEHAVIORS, 'reactions': REACTIONS,
            'colors': COLORS, 'palette': PALETTE,
            'dates': sorted(data.date.unique().tolist()),
            'source_url': SOURCE_URL,
            'stats': {'n': len(data), 'columns': len(raw.columns),
                      'csv_bytes': (Path(root) / 'data/squirrel_observations.csv').stat().st_size,
                      'date_min': data.date.min(), 'date_max': data.date.max(),
                      'observation_days': data.date.nunique(),
                      'sha256': hashlib.sha256((Path(root) / 'data/squirrel_observations.csv').read_bytes()).hexdigest()}}


def behavior_rates(data):
    n = len(data)
    return pd.DataFrame([{'behavior': b, 'count': int(data[b].sum()), 'n': n,
                          'rate': float(data[b].mean()) if n else None} for b in BEHAVIORS])


def reaction_rates(data):
    return pd.DataFrame([{'shift': s, 'reaction': b, 'count': int(data.loc[data['shift'] == s, b].sum()),
                          'n': int((data['shift'] == s).sum()),
                          'rate': float(data.loc[data['shift'] == s, b].mean()) if (data['shift'] == s).any() else None}
                         for s in ['AM', 'PM'] for b in REACTIONS])


def map_chart(data, boundary, brush=None, width=440, height=560):
    # Fixed equal-aspect domains keep geographic shapes undistorted at this size.
    all_x = [r['map_x'] for r in boundary] + data.map_x.tolist()
    all_y = [r['map_y'] for r in boundary] + data.map_y.tolist()
    cx, cy = (min(all_x)+max(all_x))/2, (min(all_y)+max(all_y))/2
    unit = max((max(all_x)-min(all_x))/width, (max(all_y)-min(all_y))/height) * 1.08
    x = alt.X('map_x:Q', axis=None, scale=alt.Scale(domain=[cx-unit*width/2, cx+unit*width/2], zero=False, nice=False))
    y = alt.Y('map_y:Q', axis=None, scale=alt.Scale(domain=[cy-unit*height/2, cy+unit*height/2], zero=False, nice=False))
    outline = alt.Chart(pd.DataFrame(boundary)).mark_line(fill='#e4efe7', stroke='#718d7a', strokeWidth=1.3).encode(x=x, y=y, detail='ring:N', order='order:Q')
    points = alt.Chart(data).mark_point(filled=True, size=30, stroke='white', strokeWidth=.35).encode(
        x=x, y=y, color=alt.Color('color:N', scale=alt.Scale(domain=COLORS, range=PALETTE), legend=None),
        shape=alt.Shape('color:N', scale=alt.Scale(domain=COLORS, range=['circle', 'triangle-up', 'square', 'diamond']), legend=None),
        tooltip=[alt.Tooltip('id:N', title='Observation'), alt.Tooltip('source_id:N', title='Source ID'), alt.Tooltip('color:N', title='Fur color'),
                 alt.Tooltip('date:N', title='Date'), alt.Tooltip('shift:N', title='Session'),
                 alt.Tooltip('hectare:N', title='Hectare'), alt.Tooltip('region:N', title='Latitude band')])
    if brush is not None:
        points = points.add_params(brush).encode(opacity=alt.condition(brush, alt.value(.86), alt.value(.14)))
    return (outline + points).properties(width=width, height=height, title='Where were squirrels observed?')


def notebook_dashboard(data, boundary):
    brush = alt.selection_interval(name='park_brush', encodings=['x', 'y'])
    driver = map_chart(data, boundary, brush, width=360, height=470)
    driven = alt.Chart(data).transform_filter(brush).transform_fold(BEHAVIORS, as_=['behavior', 'observed']).transform_aggregate(
        rate='mean(observed)', n='count()', groupby=['behavior']).mark_bar(color='#20634b').encode(
        x=alt.X('rate:Q', title='Share of selected observations', axis=alt.Axis(format='%'), scale=alt.Scale(domain=[0, 1])),
        y=alt.Y('behavior:N', sort=BEHAVIORS, title=None),
        tooltip=['behavior:N', alt.Tooltip('rate:Q', format='.1%'), alt.Tooltip('n:Q', title='Selected records')]
    ).properties(width=260, height=220, title='What were the selected squirrels doing?')
    return alt.hconcat(driver, driven).configure_view(stroke=None).configure(font='system-ui', title={'fontSize':16}, axis={'labelFontSize':13})


def contextual_charts(data):
    behavior = alt.Chart(behavior_rates(data)).mark_bar(color='#20634b').encode(
        x=alt.X('rate:Q', title='Share of all observations', scale=alt.Scale(domain=[0,1]), axis=alt.Axis(format='%')),
        y=alt.Y('behavior:N', sort=BEHAVIORS, title=None),
        tooltip=['behavior:N', 'count:Q', 'n:Q', alt.Tooltip('rate:Q', format='.1%')]
    ).properties(width=570, height=230, title='A squirrel can be recorded doing more than one thing')
    reaction = alt.Chart(reaction_rates(data)).mark_bar().encode(
        x=alt.X('reaction:N', sort=REACTIONS, title='Recorded response to people', axis=alt.Axis(labelAngle=0)),
        xOffset='shift:N', y=alt.Y('rate:Q', title='Share within each observation session', scale=alt.Scale(domain=[0,1]), axis=alt.Axis(format='%')),
        color=alt.Color('shift:N', scale=alt.Scale(domain=['AM','PM'], range=['#20634b','#85502f']), title='Session'),
        tooltip=['reaction:N', 'shift:N', 'count:Q', 'n:Q', alt.Tooltip('rate:Q', format='.1%')]
    ).properties(width=570, height=290, title='Morning and afternoon: recorded responses to people')
    return {'behavior': behavior, 'reactions': reaction}


def build_assets(root=ROOT):
    root = Path(root)
    _, data, boundary = load_data(root)
    for directory in ['assets/charts', 'assets/json', 'assets/pngs', '_includes']:
        (root / directory).mkdir(parents=True, exist_ok=True)
    info = payload(root)
    (root / 'assets/json/squirrels.json').write_text(json.dumps(info, ensure_ascii=False, separators=(',', ':')) + '\n')
    charts = {'map': map_chart(data, boundary), **contextual_charts(data), 'dashboard': notebook_dashboard(data, boundary)}
    for name, chart in charts.items():
        chart.save(root / f'assets/json/{name}.json')
        if name != 'dashboard':
            chart.save(root / f'assets/pngs/{name}.png', scale_factor=1.5)
    template = (root / 'templates/explorer.html').read_text()
    fragment = template.replace('__SQUIRREL_DATA__', json.dumps(info, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/'))
    fragment = fragment.replace('__MAIDR_DOCUMENT__', json.dumps((root / 'assets/charts/behavior-benchmark-accessible.html').read_text()).replace('</', '<\\/'))
    (root / '_includes/squirrel_explorer.html').write_text(fragment)
    libraries = '\n'.join('<script>' + (root / f'assets/js/{name}.js').read_text().replace('</script', '<\\/script') + '</script>'
                           for name in ['vega.min', 'vega-lite.min', 'vega-embed.min'])
    html = '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Meet the Squirrels of Central Park: explorer</title>'
    html += '<style>' + (root / 'assets/css/explorer.css').read_text() + '</style>' + libraries + '</head><body>'
    html += fragment + '<script>' + (root / 'assets/js/squirrel-explorer.js').read_text() + '</script></body></html>'
    (root / 'assets/charts/explorer.html').write_text(html)
    (root / 'assets/charts/dashboard.html').write_text(charts['dashboard'].to_html(inline=True, embed_options={'renderer': 'svg', 'actions': False}))
    return info


if __name__ == '__main__':
    print(json.dumps(build_assets()['stats'], indent=2))
