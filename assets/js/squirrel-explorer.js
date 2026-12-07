/* Shared by Jekyll and Streamlit. Author: Yiwen Tu. */
(() => {
  'use strict';
  const root = document.querySelector('#squirrel-explorer');
  if (!root) return;
  const $ = selector => root.querySelector(selector);
  const data = JSON.parse($('#squirrel-data').textContent);
  const rows = data.rows, fields = data.behaviors, reactions = data.reactions;
  const views = {};
  let filtered = rows, selected = rows, bounds = null, currentId = '', page = 0;
  let ignoreBrush = false, refreshQueue = Promise.resolve(), soundIndex = 0, audioContext;
  let resizeTimer, brushTimer;
  const pageSize = 12;
  const pct = value => value === null ? 'N/A' : `${(value * 100).toFixed(1)}%`;
  const number = value => value.toLocaleString('en-US');
  const label = value => ({'AM': 'Morning', 'PM': 'Late afternoon', 'Runs from': 'Runs from people', 'Approaches': 'Approaches people'})[value] || value;
  const escape = value => String(value).replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[char]);
  const rate = (records, field) => records.length ? records.reduce((sum, row) => sum + Number(row[field]), 0) / records.length : null;
  const embedConfig = {renderer: 'svg', actions: false, tooltip: true};
  const common = {view: {stroke: null}, font: 'system-ui', axis: {labelFontSize: 13, titleFontSize: 14, titlePadding: 14, labelColor:'#334c40', titleColor:'#18332c', gridColor:'#e3ebe5'}, legend: {labelFontSize: 13, titleFontSize: 14, orient:'top'}};

  function mapSpec() {
    const width = Math.max(220, Math.floor($('#park-map').clientWidth - 12));
    const height = innerWidth < 650 ? 410 : 510;
    const coordinates = [...data.boundary, ...rows];
    const xs = coordinates.map(row => row.map_x), ys = coordinates.map(row => row.map_y);
    const minX=Math.min(...xs), maxX=Math.max(...xs), minY=Math.min(...ys), maxY=Math.max(...ys);
    const cx=(minX+maxX)/2, cy=(minY+maxY)/2;
    const unit=Math.max((maxX-minX)/width,(maxY-minY)/height)*1.06;
    const x={field:'map_x',type:'quantitative',axis:null,scale:{domain:[cx-unit*width/2,cx+unit*width/2],zero:false,nice:false}};
    const y={field:'map_y',type:'quantitative',axis:null,scale:{domain:[cy-unit*height/2,cy+unit*height/2],zero:false,nice:false}};
    return {$schema:'https://vega.github.io/schema/vega-lite/v5.json',width,height,padding:3,
      description:'Central Park boundary with squirrel observation marks. Drag a rectangle to select; use the Park section menu as a keyboard alternative.',
      datasets:{observations:filtered},layer:[
        {data:{values:data.boundary},mark:{type:'line',fill:'#e4efe7',stroke:'#718d7a',strokeWidth:1.3},encoding:{x,y,detail:{field:'ring',type:'nominal'},order:{field:'order',type:'quantitative'}}},
        {data:{name:'observations'},params:[{name:'park_brush',select:{type:'interval',encodings:['x','y'],clear:'dblclick'}}],
          mark:{type:'point',filled:true,size:32,stroke:'white',strokeWidth:.35},encoding:{x,y,
            color:{field:'color',type:'nominal',scale:{domain:data.colors,range:data.palette},legend:null},
            shape:{field:'color',type:'nominal',scale:{domain:data.colors,range:['circle','triangle-up','square','diamond']},legend:null},
            opacity:{condition:{param:'park_brush',value:.87},value:.14},
            tooltip:[{field:'id',title:'Observation'},{field:'source_id',title:'Source ID'},{field:'date',title:'Date'},{field:'shift',title:'Session'},
              {field:'color',title:'Fur color'},{field:'age',title:'Age'},{field:'hectare',title:'Hectare'},
              {field:'Foraging',title:'Foraging'},{field:'Climbing',title:'Climbing'}]}}
      ],config:common};
  }

  function behaviorRows() {
    return fields.flatMap(behavior => [['Selected observations',selected],['Full census',rows]].map(([group,records])=>({
      behavior,group,count:records.reduce((n,row)=>n+Number(row[behavior]),0),n:records.length,rate:rate(records,behavior)
    })));
  }
  function reactionRows() {
    return reactions.flatMap(reaction=>['AM','PM'].map(shift=>{
      const records=selected.filter(row=>row.shift===shift);
      return {reaction:label(reaction),shift,count:records.reduce((n,row)=>n+Number(row[reaction]),0),n:records.length,rate:rate(records,reaction)};
    }));
  }
  function behaviorSpec() {
    return {$schema:'https://vega.github.io/schema/vega-lite/v5.json',data:{name:'behavior_rates'},datasets:{behavior_rates:behaviorRows()},
      description:'Five recorded behavior rates, compared with the entire census. Behaviors may overlap.',
      width:Math.max(125,Math.min(680,$('#behavior-chart').clientWidth-130)),height:260,
      mark:{type:'bar',cornerRadiusEnd:2},encoding:{
        y:{field:'behavior',type:'nominal',sort:fields,title:null,axis:{labelFontSize:14}},
        yOffset:{field:'group',sort:['Selected observations','Full census']},
        x:{field:'rate',type:'quantitative',scale:{domain:[0,1]},axis:{format:'%',tickCount:5},title:'Share of observation records'},
        color:{field:'group',type:'nominal',sort:['Selected observations','Full census'],scale:{domain:['Selected observations','Full census'],range:['#20634b','#7a8984']},title:null},
        tooltip:[{field:'behavior',title:'Behavior'},{field:'group',title:'Group'},{field:'count',type:'quantitative',title:'Marked true'},{field:'n',type:'quantitative',title:'Records'},{field:'rate',type:'quantitative',title:'Share',format:'.1%'}]
      },config:common};
  }
  function reactionSpec() {
    return {$schema:'https://vega.github.io/schema/vega-lite/v5.json',data:{name:'reaction_rates'},datasets:{reaction_rates:reactionRows()},
      description:'Recorded responses to people within the selected morning and afternoon observations.',
      width:Math.max(160,Math.min(680,$('#reaction-chart').clientWidth-85)),height:260,
      mark:{type:'bar',cornerRadiusTopLeft:2,cornerRadiusTopRight:2},encoding:{
        x:{field:'reaction',type:'nominal',sort:reactions.map(label),title:null,axis:{labelAngle:0,labelLimit:160,labelFontSize:innerWidth<450?11:14,labelExpr:"replace(datum.label, ' people', '')"}},
        xOffset:{field:'shift',sort:['AM','PM']},
        y:{field:'rate',type:'quantitative',scale:{domain:[0,1]},axis:{format:'%',tickCount:5},title:'Share within each session'},
        color:{field:'shift',type:'nominal',scale:{domain:['AM','PM'],range:['#20634b','#85502f']},title:'Observation session'},
        tooltip:[{field:'reaction',title:'Response'},{field:'shift',title:'Session'},{field:'count',type:'quantitative',title:'Marked true'},{field:'n',type:'quantitative',title:'Session records'},{field:'rate',type:'quantitative',title:'Share',format:'.1%'}]
      },config:common};
  }
  function readFilters() {
    const colors=[...root.querySelectorAll('input[name=fur]:checked')].map(input=>input.value);
    return {colors,shift:$('#session').value,behavior:$('#behavior').value,region:$('#region').value,
      date:$('#date').value,age:$('#age').value,location:$('#location').value};
  }
  function applyFilters() {
    const f=readFilters();
    filtered=rows.filter(row=>f.colors.includes(row.color)&&
      (f.shift==='all'||row.shift===f.shift)&&(f.behavior==='all'||row[f.behavior]===true)&&
      ['region','date','age','location'].every(key=>f[key]==='all'||row[key]===f[key]));
    selected=bounds ? filtered.filter(row=>row.map_x>=bounds.x[0]&&row.map_x<=bounds.x[1]&&row.map_y>=bounds.y[0]&&row.map_y<=bounds.y[1]) : filtered;
  }
  function description() {
    const f=readFilters(), parts=[];
    if(f.colors.length!==4) parts.push(f.colors.length?f.colors.join(', '):'no fur colors');
    if(f.shift!=='all') parts.push(label(f.shift));
    if(f.behavior!=='all') parts.push(label(f.behavior));
    if(f.region!=='all') parts.push(`${f.region.toLowerCase()} section`);
    if(f.date!=='all') parts.push(f.date);
    if(f.age!=='all') parts.push(f.age);
    if(f.location!=='all') parts.push(f.location);
    if(bounds) parts.push('drawn map area');
    return parts.length?parts.join(' · '):'all colors, sessions and sections';
  }
  function renderRecord() {
    const row=selected.find(row=>row.id===currentId);
    if(!row){$('#record-detail').innerHTML='<p class="empty-note">Choose a map mark or an observation record to read its field note.</p>';return;}
    const activities=fields.filter(field=>row[field]).map(label), responses=reactions.filter(field=>row[field]).map(label);
    const note=row.note||row.other_activity||row.other_interaction;
    $('#record-detail').innerHTML=`<h4>${escape(row.id)}</h4><span class="record-color">${escape(row.color)} fur</span>
      <dl class="record-meta"><dt>Source ID</dt><dd>${escape(row.source_id)}</dd><dt>Observed</dt><dd>${escape(row.date)} · ${label(row.shift)}</dd><dt>Age</dt><dd>${escape(row.age)}</dd><dt>Place</dt><dd>${escape(row.region)} · hectare ${escape(row.hectare)}</dd><dt>Location</dt><dd>${escape(row.location)}</dd><dt>Activities</dt><dd>${activities.join(', ')||'None of the five listed behaviors marked true'}</dd><dt>Response</dt><dd>${responses.join(', ')||'None of the three listed responses marked true'}</dd></dl>
      ${note?`<div class="record-note"><strong>Observer's note</strong><p>${escape(note)}</p></div>`:'<p class="small-note">No additional location or behavior note was recorded.</p>'}`;
  }
  function renderRecordsTable() {
    const maxPage=Math.max(0,Math.ceil(selected.length/pageSize)-1); page=Math.min(page,maxPage);
    const start=page*pageSize, slice=selected.slice(start,start+pageSize);
    $('#records-table tbody').innerHTML=slice.length ? slice.map(row=>`<tr><th scope="row">${escape(row.id)}</th><td>${row.date}<br>${row.shift}</td><td>${escape(row.color)}<br>${escape(row.age)}</td><td>${row.region}</td><td>${fields.filter(field=>row[field]).join(', ')||'None of the five marked true'}</td></tr>`).join('') : '<tr><td colspan="5">No observations match these filters. Reset or widen the selection.</td></tr>';
    $('#record-page').textContent=selected.length?`${start+1}–${Math.min(start+pageSize,selected.length)} of ${number(selected.length)}`:'0 records';
    $('#previous-records').disabled=page===0;$('#next-records').disabled=page===maxPage;
    $('#download-records').disabled=selected.length===0;
  }
  function renderSoundValue() {
    const field=fields[soundIndex], count=selected.reduce((n,row)=>n+Number(row[field]),0);
    $('#sound-value').textContent=`${field}: ${count} of ${number(selected.length)} selected observations; ${pct(rate(selected,field))}. ${$('#allow-sound').checked?'Sound allowed.':'Sound off.'}`;
    $('#sound-play').disabled=!$('#allow-sound').checked||!selected.length;
  }
  function renderText() {
    $('#selection-summary').textContent=`${number(selected.length)} of ${number(rows.length)} observations selected (${pct(selected.length/rows.length)}): ${description()}.${selected.length?'':' No matching observations; reset or widen the selection.'}`;
    if(!selected.some(row=>row.id===currentId)) currentId='';
    $('#record-picker').innerHTML='<option value="">Choose a record</option>'+selected.map(row=>`<option value="${escape(row.id)}">${escape(row.id)} · ${row.color}</option>`).join('');
    $('#record-picker').value=currentId;renderRecord();renderRecordsTable();renderSoundValue();
    $('#behavior-table tbody').innerHTML=fields.map(field=>{
      const n=selected.reduce((n,row)=>n+Number(row[field]),0), full=rows.reduce((n,row)=>n+Number(row[field]),0);
      return `<tr><th scope="row">${field}</th><td>${n} / ${number(selected.length)}</td><td>${pct(rate(selected,field))}</td><td>${number(full)} / ${number(rows.length)}</td><td>${pct(full/rows.length)}</td></tr>`;
    }).join('');
    const rr=reactionRows();
    $('#reaction-table tbody').innerHTML=rr.map(row=>`<tr><th scope="row">${row.reaction}</th><td>${label(row.shift)}</td><td>${row.count} / ${number(row.n)}</td><td>${pct(row.rate)}</td></tr>`).join('');
    const am=selected.filter(row=>row.shift==='AM').length, pm=selected.filter(row=>row.shift==='PM').length;
    $('#session-summary').textContent=`Selected denominators: morning n = ${number(am)}; late afternoon n = ${number(pm)}. N/A means no matching observations in that session. Responses can overlap and need not sum to 100%.`;
    $('#clear-area').disabled=!bounds;
    root.dataset.selectedCount=String(selected.length);
  }
  async function updateCharts() {
    await Promise.all([views.behavior.change('behavior_rates',vega.changeset().remove(()=>true).insert(behaviorRows())).runAsync(),
      views.reaction.change('reaction_rates',vega.changeset().remove(()=>true).insert(reactionRows())).runAsync()]);
  }
  function queueRefresh(changeMap=false) {
    refreshQueue=refreshQueue.then(async()=>{
      applyFilters();page=0;
      if(changeMap){ignoreBrush=true;views.map.data('park_brush_store',[]);await views.map.change('observations',vega.changeset().remove(()=>true).insert(filtered)).runAsync();ignoreBrush=false;}
      renderText();await updateCharts();
    }).catch(error=>{ignoreBrush=false;reportError(error);});
    return refreshQueue;
  }
  function attachMapEvents() {
    views.map.addSignalListener('park_brush',(_,value)=>{
      if(ignoreBrush)return;
      clearTimeout(brushTimer);brushTimer=setTimeout(()=>{
        bounds=value?.map_x&&value?.map_y?{x:[...value.map_x].sort((a,b)=>a-b),y:[...value.map_y].sort((a,b)=>a-b)}:null;
        queueRefresh();
      },70);
    });
    views.map.addEventListener('click',(_,item)=>{
      const id=item?.datum?.id;
      if(id&&selected.some(row=>row.id===id)){currentId=id;$('#record-picker').value=id;renderRecord();}
    });
  }
  function reset() {
    $('#squirrel-filters').reset();bounds=null;currentId='';page=0;
  }
  function playTone() {
    if(!$('#allow-sound').checked||!selected.length)return;
    audioContext ||= new (window.AudioContext||window.webkitAudioContext)();audioContext.resume();
    const tone=audioContext.createOscillator(), gain=audioContext.createGain(), now=audioContext.currentTime;
    tone.frequency.value=220+660*rate(selected,fields[soundIndex]);tone.type='sine';
    gain.gain.setValueAtTime(0,now);gain.gain.linearRampToValueAtTime(.09,now+.025);gain.gain.exponentialRampToValueAtTime(.0001,now+.3);
    tone.connect(gain);gain.connect(audioContext.destination);tone.start(now);tone.stop(now+.32);
  }
  function reportError(error){console.error(error);$('#map-error').hidden=false;$('#map-error').textContent='A chart could not be drawn. The selected observations and data tables remain available.';root.dataset.chartError=String(error);}
  async function initialize() {
    data.dates.forEach(date=>{const option=document.createElement('option');option.value=date;option.textContent=date;$('#date').append(option);});
    renderText();
    const rendered=await Promise.all([vegaEmbed($('#park-map'),mapSpec(),embedConfig),vegaEmbed($('#behavior-chart'),behaviorSpec(),embedConfig),vegaEmbed($('#reaction-chart'),reactionSpec(),embedConfig)]);
    [views.map,views.behavior,views.reaction]=rendered.map(result=>result.view);attachMapEvents();
    $('#squirrel-filters').addEventListener('change',()=>{bounds=null;queueRefresh(true);});
    $('#reset-filters').addEventListener('click',()=>{reset();queueRefresh(true);});
    $('#clear-area').addEventListener('click',()=>{bounds=null;queueRefresh(true);});
    root.querySelectorAll('[data-preset]').forEach(button=>button.addEventListener('click',()=>{
      reset();const preset=button.dataset.preset;
      if(preset==='black')root.querySelectorAll('input[name=fur]').forEach(input=>input.checked=input.value==='Black');
      if(preset==='foraging')$('#behavior').value='Foraging';
      if(preset==='approaches')$('#behavior').value='Approaches';
      queueRefresh(true);
    }));
    $('#record-picker').addEventListener('change',event=>{currentId=event.target.value;renderRecord();});
    $('#previous-records').addEventListener('click',()=>{page--;renderRecordsTable();});
    $('#next-records').addEventListener('click',()=>{page++;renderRecordsTable();});
    $('#download-records').addEventListener('click',()=>{
      const columns=['id','source_id','date','shift','color','age','region','hectare','lon','lat','location',...fields,...reactions];
      const quote=value=>'"'+String(value).replace(/"/g,'""')+'"';
      const csv=[columns.join(','),...selected.map(row=>columns.map(field=>quote(row[field])).join(','))].join('\n');
      const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'})),anchor=document.createElement('a');
      anchor.href=url;anchor.download='selected_squirrel_observations.csv';anchor.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
    });
    $('#allow-sound').addEventListener('change',()=>{if(!$('#allow-sound').checked&&audioContext)audioContext.suspend();renderSoundValue();});
    ['previous','next'].forEach(direction=>$('#sound-'+direction).addEventListener('click',()=>{soundIndex=(soundIndex+(direction==='next'?1:fields.length-1))%fields.length;renderSoundValue();}));
    $('#sound-play').addEventListener('click',playTone);
    $('#maidr-explorer').addEventListener('toggle',()=>{
      if($('#maidr-explorer').open&&!$('#maidr-frame').srcdoc)$('#maidr-frame').srcdoc=JSON.parse($('#maidr-document').textContent);
    });
    window.addEventListener('resize',()=>{clearTimeout(resizeTimer);resizeTimer=setTimeout(()=>{
      refreshQueue=refreshQueue.then(async()=>{
        const savedBounds=bounds; ignoreBrush=true;
        views.map.finalize();views.behavior.finalize();views.reaction.finalize();
        const rendered=await Promise.all([vegaEmbed($('#park-map'),mapSpec(),embedConfig),vegaEmbed($('#behavior-chart'),behaviorSpec(),embedConfig),vegaEmbed($('#reaction-chart'),reactionSpec(),embedConfig)]);
        [views.map,views.behavior,views.reaction]=rendered.map(result=>result.view);
        if(savedBounds){views.map.signal('park_brush_x',savedBounds.x.map(views.map.scale('x')));views.map.signal('park_brush_y',savedBounds.y.map(views.map.scale('y')).sort((a,b)=>a-b));await views.map.runAsync();}
        bounds=savedBounds;ignoreBrush=false;attachMapEvents();renderText();
      }).catch(reportError);
    },180);});
    window.SquirrelExplorer={views,data,getState:()=>({filters:readFilters(),bounds,selectedIds:selected.map(row=>row.id),n:selected.length,currentId}),
      whenIdle:()=>refreshQueue};
    root.dataset.ready='true';
  }
  initialize().catch(reportError);
})();
