from pathlib import Path
import argparse
import json
import math
import sys
from playwright.sync_api import sync_playwright, expect

ROOT=Path(__file__).resolve().parents[1]
BASE=ROOT
sys.path.insert(0,str(ROOT))
from story_charts import load_data, grid_metadata, grid_counts, park_aligned_coordinates, BEHAVIORS, REACTIONS
_, data, boundary=load_data(ROOT)
grid_meta=grid_metadata(data,boundary)
data,aligned_boundary,_=park_aligned_coordinates(data,boundary)
edges=[(z["map_x"]-a["map_x"],z["map_y"]-a["map_y"]) for a,z in zip(aligned_boundary,aligned_boundary[1:]) if a["ring"]==z["ring"]]
longest=max(edges,key=lambda v:math.hypot(*v))
assert abs(longest[0]) < 1e-6, longest
parser=argparse.ArgumentParser()
parser.add_argument('--url',default='http://127.0.0.1:8000/assets/charts/explorer.html')
parser.add_argument('--name',default='squirrel_local')
parser.add_argument('--iframe',action='store_true')
parser.add_argument('--skip-maidr',action='store_true')
args=parser.parse_args()
(BASE/'build').mkdir(exist_ok=True)
checks=[]
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless=True)
    page=browser.new_page(viewport={'width':1280,'height':1000},accept_downloads=True)
    errors=[];page.on('pageerror',lambda error:errors.append(str(error)))
    response=page.goto(args.url,wait_until='domcontentloaded',timeout=90000)
    assert response.status==200
    if args.iframe:
        expect(page.get_by_role('heading',name='Meet the Squirrels of Central Park',exact=True)).to_be_visible(timeout=180000)
        page.wait_for_function('''() => [...document.querySelectorAll('iframe')].some(f=>{try{return f.contentDocument?.querySelector('#squirrel-explorer[data-ready=true]')}catch{return false}})''',timeout=180000)
        frame=next(f for f in page.frames if f!=page.main_frame and f.query_selector('#squirrel-explorer'))
    else:
        frame=page.main_frame
        frame.wait_for_function('document.querySelector("#squirrel-explorer").dataset.ready==="true"',timeout=60000)
    def wait():
        frame.evaluate('async()=>{await window.SquirrelExplorer.whenIdle()}')
    def check(name,expected):
        wait()
        state=frame.evaluate('window.SquirrelExplorer.getState()')
        assert sorted(state['selectedIds'])==sorted(expected.id.tolist()),(name,state['n'],len(expected))
        f=state['filters']
        filtered=data[(data.color==f['fur'])] if f['fur']!='all' else data
        for key in ['shift','date','age','location']:
            if f[key]!='all':filtered=filtered[filtered[key]==f[key]]
        if f['behavior']!='all':filtered=filtered[filtered[f['behavior']]]
        grid=frame.evaluate('SquirrelExplorer.getGrid()')
        mapped=sum(cell['count'] for cell in grid)
        outside=len(filtered)-mapped
        assert 0<=outside<=len(filtered)
        assert sum(cell['count'] for cell in grid if cell['active'])+(0 if state['bounds'] or state['cellId'] else outside)==len(expected)
        step=f['cell_size']/grid_meta['ground_factor']
        import numpy as np
        column=np.floor((filtered.map_x-grid_meta['origin_x'])/step).astype(int)
        line=np.floor((filtered.map_y-grid_meta['origin_y'])/step).astype(int)
        cellkeys=column.astype(str)+':'+line.astype(str)
        reference=cellkeys.value_counts().to_dict()
        assert all(cell['count']==reference.get(cell['cell_id'],0) for cell in grid)
        assert all(grid_meta['park_min_x']<=cell['cx']<=grid_meta['park_max_x'] and grid_meta['park_min_y']<=cell['cy']<=grid_meta['park_max_y'] for cell in grid)
        values=frame.evaluate('window.SquirrelExplorer.views.behavior.data("behavior_rates").map(({behavior,group,count,n,rate})=>({behavior,group,count,n,rate}))')
        for row in values:
            d=expected if row['group']=='Selected observations' else data
            assert row['n']==len(d)
            assert row['count']==int(d[row['behavior']].sum())
            if len(d):assert math.isclose(row['rate'],d[row['behavior']].mean(),abs_tol=1e-10)
            else:assert row['rate'] is None
        values=frame.evaluate('window.SquirrelExplorer.views.reaction.data("reaction_rates").map(({reaction,shift,count,n,rate})=>({reaction,shift,count,n,rate}))')
        labels={'Approaches people':'Approaches','Runs from people':'Runs from','Indifferent':'Indifferent'}
        for row in values:
            d=expected[expected['shift']==row['shift']]
            assert row['n']==len(d) and row['count']==int(d[labels[row['reaction']]].sum())
            if len(d):assert math.isclose(row['rate'],d[labels[row['reaction']]].mean(),abs_tol=1e-10)
            else:assert row['rate'] is None
        expect(frame.locator('#selection-summary')).to_contain_text(f'{len(expected):,} of 3,023 observations selected')
        assert frame.locator('#behavior-table tbody tr').count()==5
        assert frame.locator('#reaction-table tbody tr').count()==6
        checks.append({'case':name,'n':len(expected),'chart_rates_match_source':True})
        print(name,len(expected),flush=True)
        return state
    check('initial full census',data)
    assert not frame.locator('#allow-sound').is_checked()
    expect(frame.locator('#fur-color')).to_have_count(1)
    assert frame.locator('input[name=fur]').count()==0
    assert frame.locator('#region').count()==0
    assert frame.locator('#north-indicator').count()==0
    initial_grid=frame.evaluate('SquirrelExplorer.getGrid()')
    assert len(initial_grid)==378
    assert '9:5' not in {c['cell_id'] for c in initial_grid}
    empty_cell=next(c for c in initial_grid if c['count']==0)
    frame.locator('#cell-picker').select_option(empty_cell['cell_id'])
    check('select zero-count cell',data.iloc[:0])
    expect(frame.locator('#behavior-table')).to_contain_text('N/A')
    frame.locator('#clear-area').click();check('clear zero-count cell',data)
    # The independent fixed reference is checked on initial load; then the linked grid is exercised.
    maidr_values=[]
    if not args.skip_maidr:
        # Test the independent, fixed reference in its own document. The linked
        # dashboard and responsive layout are exercised separately below.
        reference=browser.new_page(viewport={'width':900,'height':800})
        reference.set_content(frame.locator('#maidr-document').evaluate('el=>JSON.parse(el.textContent)'),wait_until='load',timeout=90000)
        entry=reference.locator('[tabindex="0"][role="img"]')
        expect(entry).to_be_visible(timeout=90000)
        reference.wait_for_timeout(1200)
        entry.focus()
        for index in range(5):
            reference.keyboard.press('ArrowRight' if index==0 else 'ArrowDown')
            announcement=reference.locator('[aria-live="assertive"]').first
            expect(announcement).to_contain_text(BEHAVIORS[index],timeout=10000)
            text=announcement.inner_text()
            assert str(round(data[BEHAVIORS[index]].mean()*100,2)) in text,text
            maidr_values.append(text)
        assert reference.evaluate('squirrelAudio.contexts.every(c=>c.squirrelGate.gain.value===0)')
        reference.locator('#allow-benchmark-sound').check()
        assert reference.evaluate('squirrelAudio.enabled && squirrelAudio.contexts.every(c=>c.squirrelGate.gain.value===1)')
        reference.locator('#allow-benchmark-sound').uncheck()
        reference.close()
        page.bring_to_front()
    frame.locator('[data-preset=black]').click()
    check('black fur preset',data[data.color=='Black'])
    frame.locator('#session').select_option('AM')
    check('session filter without park section',data[(data.color=='Black')&(data['shift']=='AM')])
    frame.locator('#reset-filters').focus();page.keyboard.press('Enter')
    check('keyboard reset',data)
    frame.locator('#fur-color').select_option('Not recorded')
    check('missing fur explicitly retained',data[data.color=='Not recorded'])
    frame.locator('.more-filters summary').click()
    frame.locator('#date').select_option('2018-10-20')
    frame.locator('#age').select_option('Juvenile')
    check('empty selection',data.iloc[:0])
    expect(frame.locator('#behavior-table')).to_contain_text('N/A')
    frame.locator('#reset-filters').click();wait()
    frame.locator('#date').select_option('2018-10-19')
    frame.locator('#age').select_option('Juvenile')
    frame.locator('#location').select_option('Ground Plane')
    check('date age and location',data[(data.date=='2018-10-19')&(data.age=='Juvenile')&(data.location=='Ground Plane')])
    assert frame.locator('#date option').count()==12
    frame.locator('#reset-filters').click();wait()
    frame.locator('[data-preset=foraging]').click()
    check('foraging preset',data[data.Foraging])
    expect(frame.locator('#behavior-table tbody tr').first).to_contain_text('100.0%')
    frame.locator('[data-preset=approaches]').click()
    check('human response preset',data[data.Approaches])
    frame.locator('.field-card summary').click()
    first_id=data[data.Approaches].iloc[0].id
    frame.locator('#record-picker').select_option(first_id)
    expect(frame.locator('#record-detail')).to_contain_text(first_id)
    expect(frame.locator('#record-detail')).to_contain_text(data[data.id==first_id].iloc[0].source_id)
    frame.locator('#records-details summary').click()
    with page.expect_download() as info:frame.locator('#download-records').click()
    path=BASE/f'build/{args.name}_selected.csv';info.value.save_as(path)
    import pandas as pd
    downloaded=pd.read_csv(path)
    assert sorted(downloaded.id)==sorted(data[data.Approaches].id)
    frame.locator('#next-records').click()
    expect(frame.locator('#record-page')).to_contain_text('13–24')
    frame.locator('#reset-filters').click();wait()
    # Counts are conserved at multiple grid sizes; filter colors change the palette.
    for size in [50,250,100]:
        frame.locator('#cell-size').evaluate('(el,size)=>{el.value=String(size);el.dispatchEvent(new Event("input",{bubbles:true}))}',size)
        page.wait_for_timeout(220)
        check(f'grid size {size} m preserves counts',data)
        expect(frame.locator('#cell-size-value')).to_have_text(f'{size} m × {size} m')
    frame.locator('#cell-size').focus();page.keyboard.press('ArrowRight');page.wait_for_timeout(220)
    check('keyboard grid-size adjustment',data)
    assert frame.evaluate('SquirrelExplorer.getState().filters.cell_size')==125
    frame.locator('#reset-filters').click();wait()
    frame.locator('#fur-color').select_option('Cinnamon');check('single cinnamon palette',data[data.color=='Cinnamon'])
    assert frame.evaluate('''()=>{const context=document.createElement('canvas').getContext('2d');context.fillStyle=SquirrelExplorer.views.map.scale('color').range().at(-1);return context.fillStyle}''')=='#a04b24'
    frame.locator('#reset-filters').click();wait()
    # Cell clicks select all source observations in that cell, not a single point.
    grid=frame.evaluate('SquirrelExplorer.getGrid()');target=max(grid,key=lambda c:c['count'])
    index=frame.locator('#park-map g.mark-rect.role-mark path').evaluate_all('(els,id)=>els.findIndex(e=>e.__data__?.datum?.cell_id===id)',target['cell_id'])
    assert index>=0
    frame.locator('#park-map g.mark-rect.role-mark path').nth(index).click(force=True);page.wait_for_timeout(140)
    expected_cell=data[data.map_x.ge(target['x0'])&data.map_x.lt(target['x1'])&data.map_y.ge(target['y0'])&data.map_y.lt(target['y1'])]
    check('mouse grid-cell selection',expected_cell)
    frame.locator('#clear-area').click();check('clear clicked cell',data)
    frame.locator('#cell-picker').select_option(target['cell_id']);check('keyboard-equivalent grid cell',expected_cell)
    frame.locator('#clear-area').click();check('clear keyboard cell',data)
    # A real mouse drag must drive all charts, beyond dropdown-only interaction.
    map_svg=frame.locator('#park-map svg');map_svg.scroll_into_view_if_needed()
    box=map_svg.bounding_box()
    plot=frame.evaluate('''()=>{const v=SquirrelExplorer.views.map;return {origin:v.origin(),w:v.width(),h:v.height()}}''')
    ox,oy=plot['origin'];x1=box['x']+ox+plot['w']*.22;y1=box['y']+oy+plot['h']*.28
    x2=box['x']+ox+plot['w']*.78;y2=box['y']+oy+plot['h']*.65
    page.mouse.move(x1,y1);page.mouse.down();page.mouse.move(x2,y2,steps=18);page.mouse.up();page.wait_for_timeout(220)
    state=frame.evaluate('window.SquirrelExplorer.getState()');bounds=state['bounds'];assert bounds,state
    grid=frame.evaluate('SquirrelExplorer.getGrid()')
    ids={c['cell_id'] for c in grid if bounds['x'][0]<=c['cx']<=bounds['x'][1] and bounds['y'][0]<=c['cy']<=bounds['y'][1]}
    step=100/grid_meta['ground_factor']
    col=((data.map_x-grid_meta['origin_x'])/step).apply(math.floor).astype(str)
    line=((data.map_y-grid_meta['origin_y'])/step).apply(math.floor).astype(str)
    brushed=data[(col+':'+line).isin(ids)]
    assert 0<len(brushed)<len(data)
    check('real map rectangle drives linked charts',brushed)
    page.set_viewport_size({'width':390,'height':844});page.wait_for_timeout(650)
    check('brush survives mobile resize',brushed)
    assert frame.evaluate('document.documentElement.scrollWidth<=innerWidth+2')
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+2')
    page.screenshot(path=str(BASE/f'build/{args.name}_mobile.png'),full_page=not args.iframe)
    page.set_viewport_size({'width':1280,'height':1000});page.wait_for_timeout(600)
    frame.locator('#clear-area').click();check('clear area',data)
    frame.locator('#sound-explorer summary').click()
    frame.locator('#sound-next').click();expect(frame.locator('#sound-value')).to_contain_text('Eating:')
    frame.locator('#allow-sound').check();expect(frame.locator('#sound-play')).to_be_enabled()
    frame.locator('#sound-play').click();frame.locator('#allow-sound').uncheck()
    expect(frame.locator('#sound-play')).to_be_disabled()
    assert not errors,errors
    page.screenshot(path=str(BASE/f'build/{args.name}_desktop.png'),full_page=not args.iframe)
    report={'url':args.url,'checks':checks,'csv_download_matches':True,'grid_counts_match_source':True,'grid_cell_linking':True,'mobile_no_overflow':True,'audio_opt_in':True,'maidr_announcements':maidr_values,'page_errors':errors}
    (BASE/f'build/{args.name}_report.json').write_text(json.dumps(report,indent=2)+'\n')
    print(json.dumps({'passed':len(checks),'maidr':bool(maidr_values)},indent=2))
    browser.close()
