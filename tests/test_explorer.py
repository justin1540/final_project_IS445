from pathlib import Path
import argparse
import json
import math
import re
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
    page.on('console',lambda message:errors.append(message.text) if message.type=='error' and message.text.startswith('ERROR ') else None)
    page.add_init_script("""window.testChartAudio={contexts:[],starts:0};
    const NativeAudio=window.AudioContext;
    window.AudioContext=class extends NativeAudio {
      constructor(...args){super(...args);window.testChartAudio.contexts.push(this);}
      createOscillator(){const node=super.createOscillator(),start=node.start.bind(node);
        node.start=(...args)=>{window.testChartAudio.starts++;return start(...args);};return node;}
    };""")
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
        behavior_state=frame.evaluate('SquirrelExplorer.getBehaviorState()')
        behavior_expected=data
        if behavior_state['filters']['fur']!='all':behavior_expected=behavior_expected[behavior_expected.color==behavior_state['filters']['fur']]
        if behavior_state['filters']['shift']!='all':behavior_expected=behavior_expected[behavior_expected['shift']==behavior_state['filters']['shift']]
        assert sorted(behavior_state['ids'])==sorted(behavior_expected.id.tolist())
        for row in values:
            d=behavior_expected if row['group']=='Filtered observations' else data
            assert row['n']==len(d)
            assert row['count']==int(d[row['behavior']].sum())
            if len(d):assert math.isclose(row['rate'],d[row['behavior']].mean(),abs_tol=1e-10)
            else:assert row['rate'] is None
        values=frame.evaluate('window.SquirrelExplorer.views.reaction.data("reaction_rates").map(({reaction,shift,count,n,rate})=>({reaction,shift,count,n,rate}))')
        reaction_state=frame.evaluate('SquirrelExplorer.getReactionState()')
        reaction_expected=data if reaction_state['filters']['fur']=='all' else data[data.color==reaction_state['filters']['fur']]
        assert sorted(reaction_state['ids'])==sorted(reaction_expected.id.tolist())
        assert {row['shift'] for row in values}=={'AM','PM'} and len(values)==6
        labels={'Approaches people':'Approaches','Runs from people':'Runs from','Indifferent':'Indifferent'}
        for row in values:
            d=reaction_expected[reaction_expected['shift']==row['shift']]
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
    expect(frame.locator('#reaction-filters select')).to_have_count(1)
    expect(frame.locator('#reaction-filters #reaction-fur')).to_have_count(1)
    expect(frame.locator('#reaction-filters')).not_to_contain_text('Observation session')
    expect(frame.locator('#session-section')).not_to_contain_text('The chart follows the current filters and drawn area.')
    initial_behavior=frame.evaluate('SquirrelExplorer.getBehaviorState()')
    for fur in ['Black','Cinnamon','Gray','Not recorded','all']:
        frame.locator('#reaction-fur').select_option(fur)
        check(f'independent response fur {fur} preserves map',data)
        assert frame.evaluate('SquirrelExplorer.getBehaviorState()')==initial_behavior
    frame.locator('#reaction-fur').select_option('Black')
    frame.locator('#session').select_option('AM')
    check('map AM filter keeps both response sessions',data[data['shift']=='AM'])
    expect(frame.locator('#session-summary')).to_contain_text('Morning n = 51; late afternoon n = 52')
    frame.locator('#reset-filters').click()
    check('map reset preserves independent response fur',data)
    expect(frame.locator('#reaction-fur')).to_have_value('Black')
    frame.locator('#reaction-fur').select_option('all')
    expect(frame.locator('#behavior-filters select')).to_have_count(2)
    frame.locator('#behavior-fur').select_option('Black')
    frame.locator('#behavior-session').select_option('AM')
    check('independent behavior filters leave map unchanged',data)
    expect(frame.locator('#behavior-summary')).to_contain_text('51 filtered observations')
    frame.locator('[data-preset=foraging]').click()
    check('map behavior filter does not change contextual group',data[data.Foraging])
    expect(frame.locator('#behavior-fur')).to_have_value('Black')
    expect(frame.locator('#behavior-session')).to_have_value('AM')
    frame.locator('#reset-filters').click()
    check('map reset keeps independent contextual filters',data)
    for fur,shift in [('Black','PM'),('Cinnamon','AM'),('Not recorded','PM'),('all','AM')]:
        frame.locator('#behavior-fur').select_option(fur)
        frame.locator('#behavior-session').select_option(shift)
        check(f'independent behavior group {fur} {shift}',data)
    frame.locator('#behavior-fur').select_option('all')
    frame.locator('#behavior-session').select_option('all')
    check('context returns to full census independently',data)
    assert not frame.locator('#enable-behavior-maidr').is_checked()
    expect(frame.locator('#fur-color')).to_have_count(1)
    assert frame.locator('input[name=fur]').count()==0
    assert frame.locator('#region').count()==0
    assert frame.locator('#north-indicator').count()==0
    assert frame.locator('#park-map g.mark-text.role-mark text').count()==0
    assert frame.locator('#pan-mode').count()==0
    expect(frame.locator('#zoom-fit')).to_have_text('Reset view')
    expect(frame.locator('#map-scroll')).to_be_disabled()
    assert frame.evaluate('SquirrelExplorer.getCellAudioState().contextCreated') is False
    initial_grid=frame.evaluate('SquirrelExplorer.getGrid()')
    assert len(initial_grid)==378
    assert '9:5' not in {c['cell_id'] for c in initial_grid}
    empty_cell=next(c for c in initial_grid if c['count']==0)
    frame.locator('#cell-picker').select_option(empty_cell['cell_id'])
    check('select zero-count cell',data.iloc[:0])
    expect(frame.locator('#reaction-table')).not_to_contain_text('N/A')
    frame.locator('#clear-area').click();check('clear zero-count cell',data)
    # MAIDR attaches to this visible chart, with the same filtered percentages.
    maidr_values=[]
    expect(frame.locator('#maidr-explorer, #maidr-frame, #sound-explorer')).to_have_count(0)
    expect(frame.locator('#enable-behavior-maidr')).not_to_be_checked()
    assert frame.evaluate('testChartAudio.contexts.length')==0
    assert frame.locator('#behavior-section #enable-behavior-maidr').count()==1
    expect(frame.locator('.behavior-accessibility > p')).to_have_count(1)
    expect(frame.locator('#behavior-maidr-help #behavior-maidr-status')).to_have_count(1)
    if not args.skip_maidr:
        def enter_maidr():
            entry=frame.locator('#behavior-chart [tabindex="0"][role="img"]')
            expect(entry).to_be_visible()
            entry.focus();page.wait_for_timeout(200)
            return entry
        def read_maidr(expected_data):
            enter_maidr()
            for index,behavior in enumerate(BEHAVIORS):
                page.keyboard.press('ArrowRight' if index==0 else 'ArrowDown')
                announcement=frame.locator('#behavior-chart [aria-live="assertive"]').first
                expect(announcement).to_contain_text(behavior)
                expect(announcement).to_contain_text('Filtered observations')
                assert math.isclose(float(re.search(r'share of observations is ([0-9.]+)%',announcement.inner_text()).group(1)),round(expected_data[behavior].mean()*100,2),abs_tol=.005),announcement.inner_text()
                expect(announcement).to_contain_text(f'share of full census is {data[behavior].mean()*100:.2f}%')
                assert 'Observation group is' not in announcement.inner_text()
                expect(frame.locator('#behavior-chart article p').filter(has_text='Recorded behavior is').first).to_have_text(announcement.inner_text())
                maidr_values.append(announcement.inner_text())
                page.keyboard.press('ArrowRight')
                expect(announcement).to_contain_text('Full census')
                assert math.isclose(float(re.search(r'share of observations is ([0-9.]+)%',announcement.inner_text()).group(1)),round(data[behavior].mean()*100,2),abs_tol=.005),announcement.inner_text()
                expect(announcement).to_contain_text(f'share of full census is {data[behavior].mean()*100:.2f}%')
                assert 'Observation group is' not in announcement.inner_text()
                expect(frame.locator('#behavior-chart article p').filter(has_text='Recorded behavior is').first).to_have_text(announcement.inner_text())
                maidr_values.append(announcement.inner_text())
                page.keyboard.press('ArrowLeft')
        frame.locator('#enable-behavior-maidr').check();wait()
        read_maidr(data)
        assert frame.evaluate('testChartAudio.starts')>0
        # S controls the actual MAIDR sound, without a second reference chart.
        page.keyboard.press('S');page.wait_for_timeout(350)
        starts=frame.evaluate('testChartAudio.starts')
        page.keyboard.press('ArrowUp');page.wait_for_timeout(350)
        assert frame.evaluate('testChartAudio.starts')==starts
        page.keyboard.press('S');page.keyboard.press('ArrowUp');page.wait_for_timeout(350)
        assert frame.evaluate('testChartAudio.starts')>starts
        frame.locator('#behavior-fur').select_option('Black')
        frame.locator('#behavior-session').select_option('AM');wait()
        read_maidr(data[(data.color=='Black')&(data['shift']=='AM')])
        check('MAIDR reads independently filtered actual chart',data)
        frame.locator('#behavior-session').select_option('PM');wait()
        read_maidr(data[(data.color=='Black')&(data['shift']=='PM')])
        # Repeated filters do not accumulate wrappers, and resizing preserves opt-in.
        assert frame.locator('#behavior-chart article').count()==1
        page.set_viewport_size({'width':390,'height':844});page.wait_for_timeout(650);wait()
        read_maidr(data[(data.color=='Black')&(data['shift']=='PM')])
        assert frame.evaluate('document.documentElement.scrollWidth<=innerWidth+2')
        frame.locator('#enable-behavior-maidr').uncheck();wait()
        expect(frame.locator('#behavior-chart article')).to_have_count(0)
        expect(frame.locator('#behavior-chart svg')).to_have_count(1)
        assert frame.evaluate('testChartAudio.contexts.every(context=>context.state==="closed")')
        frame.locator('#enable-behavior-maidr').check();wait()
        read_maidr(data[(data.color=='Black')&(data['shift']=='PM')])
        frame.locator('#enable-behavior-maidr').uncheck();wait()
        page.set_viewport_size({'width':1280,'height':1000});page.wait_for_timeout(650);wait()
        frame.locator('#behavior-fur').select_option('all')
        frame.locator('#behavior-session').select_option('all');wait()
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
    expect(frame.locator('#reaction-table')).not_to_contain_text('N/A')
    frame.locator('#reset-filters').click();wait()
    frame.locator('#date').select_option('2018-10-19')
    frame.locator('#age').select_option('Juvenile')
    frame.locator('#location').select_option('Ground Plane')
    check('date age and location',data[(data.date=='2018-10-19')&(data.age=='Juvenile')&(data.location=='Ground Plane')])
    assert frame.locator('#date option').count()==12
    frame.locator('#reset-filters').click();wait()
    frame.locator('[data-preset=foraging]').click()
    check('foraging preset',data[data.Foraging])
    expect(frame.locator('#behavior-table tbody tr').first).to_contain_text('47.5%')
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
    assert frame.evaluate('''()=>{const context=document.createElement('canvas').getContext('2d');context.fillStyle=SquirrelExplorer.views.map.scale('color').range().at(-1);return context.fillStyle}''')=='#873509'
    frame.locator('#reset-filters').click();wait()
    # Cell clicks select all source observations in that cell, not a single point.
    grid=frame.evaluate('SquirrelExplorer.getGrid()');target=max(grid,key=lambda c:c['count'])
    index=frame.locator('#park-map g.mark-rect.role-mark path').evaluate_all('(els,id)=>els.findIndex(e=>e.__data__?.datum?.cell_id===id)',target['cell_id'])
    assert index>=0
    frame.locator('#park-map g.mark-rect.role-mark path').nth(index).click(force=True);page.wait_for_timeout(140)
    expected_cell=data[data.map_x.ge(target['x0'])&data.map_x.lt(target['x1'])&data.map_y.ge(target['y0'])&data.map_y.lt(target['y1'])]
    check('mouse grid-cell selection',expected_cell)
    frame.locator('#reaction-fur').select_option('Black')
    check('response fur filter preserves selected map cell',expected_cell)
    frame.locator('#reaction-fur').select_option('all')
    frame.locator('#behavior-fur').select_option('Black')
    frame.locator('#behavior-session').select_option('PM')
    check('context filters do not change a selected map cell',expected_cell)
    frame.locator('#behavior-fur').select_option('all')
    frame.locator('#behavior-session').select_option('all');wait()
    assert frame.evaluate('SquirrelExplorer.getCellAudioState().contextCreated') is False
    frame.locator('#cell-accessibility summary').click()
    assert not frame.locator('#allow-cell-sound').is_checked()
    frame.locator('#allow-cell-sound').check()
    frame.wait_for_function('SquirrelExplorer.getCellAudioState().contextState === "running"')
    frame.locator('#park-map g.mark-rect.role-mark path').nth(index).click(force=True);page.wait_for_timeout(140);wait()
    tone=frame.evaluate('SquirrelExplorer.getCellAudioState().lastTone')
    assert tone['count']==target['count'] and math.isclose(tone['frequency'],880),tone
    check('enabled map click plays count-based tone',data)
    frame.locator('#cell-picker').select_option(empty_cell['cell_id']);wait()
    tone=frame.evaluate('SquirrelExplorer.getCellAudioState().lastTone')
    assert tone['count']==0 and math.isclose(tone['frequency'],220),tone
    check('keyboard zero cell plays lowest tone',data.iloc[:0])
    frame.locator('#cell-picker').select_option(target['cell_id']);wait()
    before_play=frame.evaluate('SquirrelExplorer.getCellAudioState().lastTone.playedAt')
    frame.locator('#play-cell-sound').click()
    assert frame.evaluate('SquirrelExplorer.getCellAudioState().lastTone.playedAt')>before_play
    frame.locator('#allow-cell-sound').uncheck()
    muted_time=frame.evaluate('SquirrelExplorer.getCellAudioState().lastTone.playedAt')
    frame.locator('#cell-picker').select_option(empty_cell['cell_id']);wait()
    assert frame.evaluate('SquirrelExplorer.getCellAudioState().lastTone.playedAt')==muted_time
    assert frame.evaluate('SquirrelExplorer.getCellAudioState().enabled') is False
    frame.locator('#cell-picker').select_option(target['cell_id']);wait()
    check('muting cell tones preserves normal selection',expected_cell)
    frame.locator('#clear-area').click();check('clear clicked cell',data)
    frame.locator('#cell-picker').select_option(target['cell_id']);check('keyboard-equivalent grid cell',expected_cell)
    tile_width=frame.evaluate('''()=>{const c=SquirrelExplorer.getGrid().find(c=>c.cell_id===SquirrelExplorer.getState().cellId),s=SquirrelExplorer.views.map.scale('x');return s(c.x1)-s(c.x0)}''')
    frame.locator('#zoom-in').focus();page.keyboard.press('Enter');wait()
    check('zoom preserves selected records and counts',expected_cell)
    assert frame.evaluate('SquirrelExplorer.getState().zoom')==1.5
    zoomed_width=frame.evaluate('''()=>{const c=SquirrelExplorer.getGrid().find(c=>c.cell_id===SquirrelExplorer.getState().cellId),s=SquirrelExplorer.views.map.scale('x');return s(c.x1)-s(c.x0)}''')
    assert math.isclose(zoomed_width/tile_width,1.5,rel_tol=1e-8)
    frame.locator('#park-map').focus()
    old_view=frame.evaluate('SquirrelExplorer.getState().viewport')
    page.keyboard.press('ArrowUp');wait()
    assert frame.evaluate('SquirrelExplorer.getState().viewport')!=old_view
    check('keyboard pan preserves cell selection',expected_cell)
    frame.locator('#zoom-out').click();wait()
    assert frame.evaluate('SquirrelExplorer.getState().zoom')==1
    frame.locator('#zoom-fit').click();wait()
    frame.locator('#clear-area').click();check('clear keyboard cell',data)
    # A real mouse drag must drive all charts, beyond dropdown-only interaction.
    map_svg=frame.locator('#park-map svg');map_svg.scroll_into_view_if_needed()
    box=map_svg.bounding_box()
    plot=frame.evaluate('''()=>{const v=SquirrelExplorer.views.map;return {origin:v.origin(),w:v.width(),h:v.height()}}''')
    ox,oy=plot['origin'];x1=box['x']+ox+plot['w']*.22;y1=box['y']+oy+plot['h']*.28
    x2=box['x']+ox+plot['w']*.78;y2=box['y']+oy+plot['h']*.65
    page.mouse.move(x1,y1);page.mouse.down();page.mouse.move(x2,y2,steps=18);page.mouse.up();page.wait_for_timeout(220)
    state=frame.evaluate('window.SquirrelExplorer.getState()');bounds=state['bounds'];assert bounds,{k:v for k,v in state.items() if k!='selectedIds'}
    grid=frame.evaluate('SquirrelExplorer.getGrid()')
    ids={c['cell_id'] for c in grid if bounds['x'][0]<=c['cx']<=bounds['x'][1] and bounds['y'][0]<=c['cy']<=bounds['y'][1]}
    step=100/grid_meta['ground_factor']
    col=((data.map_x-grid_meta['origin_x'])/step).apply(math.floor).astype(str)
    line=((data.map_y-grid_meta['origin_y'])/step).apply(math.floor).astype(str)
    brushed=data[(col+':'+line).isin(ids)]
    assert 0<len(brushed)<len(data)
    check('map rectangle preserves independent contextual charts',brushed)
    frame.locator('#zoom-in').click();wait()
    check('zoom preserves map brush',brushed)
    expect(frame.locator('#map-scroll')).to_be_enabled()
    start_view=frame.evaluate('SquirrelExplorer.getState().viewport')
    frame.locator('#map-scroll').evaluate('el=>{el.value="0";el.dispatchEvent(new Event("input",{bubbles:true}))}');wait()
    assert frame.evaluate('SquirrelExplorer.getState().viewport')!=start_view
    check('right slider preserves brush and chart data',brushed)
    frame.locator('#map-scroll').focus();page.keyboard.press('ArrowDown');wait()
    assert float(frame.locator('#map-scroll').input_value())>0
    check('keyboard right-slider scrolling',brushed)
    page.set_viewport_size({'width':390,'height':844});page.wait_for_timeout(650)
    check('brush survives mobile resize',brushed)
    assert frame.evaluate('SquirrelExplorer.getState().zoom')==1.5
    assert frame.evaluate('document.documentElement.scrollWidth<=innerWidth+2')
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+2')
    page.screenshot(path=str(BASE/f'build/{args.name}_mobile.png'),full_page=not args.iframe)
    page.set_viewport_size({'width':1280,'height':1000});page.wait_for_timeout(600)
    frame.locator('#zoom-fit').click();wait()
    check('show whole park preserves selected data',brushed)
    assert frame.evaluate('SquirrelExplorer.getState().zoom')==1
    expect(frame.locator('#map-scroll')).to_be_disabled()
    frame.locator('#clear-area').click();check('clear area',data)
    assert not errors,errors
    page.screenshot(path=str(BASE/f'build/{args.name}_desktop.png'),full_page=not args.iframe)
    report={'url':args.url,'checks':checks,'csv_download_matches':True,'grid_counts_match_source':True,'grid_cell_linking':True,'mobile_no_overflow':True,'audio_opt_in':True,'maidr_announcements':maidr_values,'page_errors':errors}
    (BASE/f'build/{args.name}_report.json').write_text(json.dumps(report,indent=2)+'\n')
    print(json.dumps({'passed':len(checks),'maidr':bool(maidr_values)},indent=2))
    browser.close()
