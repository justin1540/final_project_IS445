from pathlib import Path
import argparse
import json
import math
import sys
from playwright.sync_api import sync_playwright, expect

ROOT=Path(__file__).resolve().parents[1]
BASE=ROOT
sys.path.insert(0,str(ROOT))
from story_charts import load_data, BEHAVIORS, REACTIONS
_, data, _=load_data(ROOT)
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
    frame.locator('[data-preset=black]').click()
    check('black fur preset',data[data.color=='Black'])
    frame.locator('#session').select_option('AM')
    frame.locator('#region').select_option('North')
    check('session plus keyboard-equivalent region',data[(data.color=='Black')&(data['shift']=='AM')&(data.region=='North')])
    frame.locator('#reset-filters').focus();page.keyboard.press('Enter')
    check('keyboard reset',data)
    for value in ['Gray','Cinnamon','Black']:
        box=frame.locator(f'input[name=fur][value="{value}"]');box.focus();page.keyboard.press('Space')
    check('missing fur explicitly retained',data[data.color=='Not recorded'])
    frame.locator('input[name=fur][value="Not recorded"]').uncheck()
    check('empty selection',data.iloc[:0])
    expect(frame.locator('#behavior-table')).to_contain_text('N/A')
    frame.locator('#reset-filters').click();wait()
    frame.locator('.more-filters summary').click()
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
    # A real mouse drag must drive all charts, beyond dropdown-only interaction.
    map_svg=frame.locator('#park-map svg');map_svg.scroll_into_view_if_needed()
    box=map_svg.bounding_box()
    plot=frame.evaluate('''()=>{const v=SquirrelExplorer.views.map;return {origin:v.origin(),w:v.width(),h:v.height()}}''')
    ox,oy=plot['origin'];x1=box['x']+ox+plot['w']*.22;y1=box['y']+oy+plot['h']*.28
    x2=box['x']+ox+plot['w']*.78;y2=box['y']+oy+plot['h']*.65
    page.mouse.move(x1,y1);page.mouse.down();page.mouse.move(x2,y2,steps=18);page.mouse.up();page.wait_for_timeout(220)
    state=frame.evaluate('window.SquirrelExplorer.getState()');bounds=state['bounds'];assert bounds,state
    brushed=data[data.map_x.between(*bounds['x'])&data.map_y.between(*bounds['y'])]
    assert 0<len(brushed)<len(data)
    check('real map rectangle drives linked charts',brushed)
    page.set_viewport_size({'width':390,'height':844});page.wait_for_timeout(650)
    check('brush survives mobile resize',brushed)
    assert frame.evaluate('document.documentElement.scrollWidth<=innerWidth+2')
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+2')
    page.screenshot(path=str(BASE/f'build/{args.name}_mobile.png'),full_page=not args.iframe)
    page.set_viewport_size({'width':1280,'height':1000});page.wait_for_timeout(600)
    frame.locator('#clear-area').click();check('clear area',data)
    # A mouse point click and the native record menu expose the same record data.
    frame.locator('#park-map g.mark-symbol.role-mark path').nth(50).click(force=True)
    page.wait_for_timeout(150)
    assert frame.evaluate('window.SquirrelExplorer.getState().currentId')
    frame.locator('#sound-explorer summary').click()
    frame.locator('#sound-next').click();expect(frame.locator('#sound-value')).to_contain_text('Eating:')
    frame.locator('#allow-sound').check();expect(frame.locator('#sound-play')).to_be_enabled()
    frame.locator('#sound-play').click();frame.locator('#allow-sound').uncheck()
    expect(frame.locator('#sound-play')).to_be_disabled()
    maidr_values=[]
    if not args.skip_maidr:
        frame.locator('#maidr-explorer summary').click()
        iframe=frame.frame_locator('#maidr-frame')
        entry=iframe.locator('[tabindex="0"][role="img"]')
        expect(entry).to_be_visible(timeout=90000)
        assert not iframe.locator('#allow-benchmark-sound').is_checked()
        entry.focus()
        for index in range(5):
            page.keyboard.press('ArrowRight' if index==0 else 'ArrowDown');page.wait_for_timeout(100)
            text=iframe.locator('[aria-live="assertive"]').first.inner_text()
            assert BEHAVIORS[index] in text, text
            assert str(round(data[BEHAVIORS[index]].mean()*100,2)) in text, text
            maidr_values.append(text)
        assert iframe.locator('body').evaluate('squirrelAudio.contexts.every(c=>c.squirrelGate.gain.value===0)')
        iframe.locator('#allow-benchmark-sound').check()
        assert iframe.locator('body').evaluate('squirrelAudio.enabled && squirrelAudio.contexts.every(c=>c.squirrelGate.gain.value===1)')
        iframe.locator('#allow-benchmark-sound').uncheck()
        entry.focus();page.keyboard.press('Tab')
    assert not errors,errors
    page.screenshot(path=str(BASE/f'build/{args.name}_desktop.png'),full_page=not args.iframe)
    report={'url':args.url,'checks':checks,'csv_download_matches':True,'mouse_point_details':True,'mobile_no_overflow':True,'audio_opt_in':True,'maidr_announcements':maidr_values,'page_errors':errors}
    (BASE/f'build/{args.name}_report.json').write_text(json.dumps(report,indent=2)+'\n')
    print(json.dumps({'passed':len(checks),'maidr':bool(maidr_values)},indent=2))
    browser.close()
