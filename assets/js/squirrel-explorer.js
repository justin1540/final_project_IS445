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
  let cells = [], cellId = '', pointerStart = null, gridTimer;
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

  function rowCell(row) {
    const step=Number($('#cell-size').value)/data.grid.ground_factor;
    const column=Math.floor((row.map_x-data.grid.origin_x)/step), line=Math.floor((row.map_y-data.grid.origin_y)/step);
    return {id:`${column}:${line}`,column,line,step};
  }
  function buildGrid() {
    const grid=new Map();
    const step=Number($('#cell-size').value)/data.grid.ground_factor;
    const minColumn=Math.ceil((data.grid.park_min_x-data.grid.origin_x)/step-.5),
      maxColumn=Math.floor((data.grid.park_max_x-data.grid.origin_x)/step-.5),
      minLine=Math.ceil((data.grid.park_min_y-data.grid.origin_y)/step-.5),
      maxLine=Math.floor((data.grid.park_max_y-data.grid.origin_y)/step-.5);
    for(let line=minLine;line<=maxLine;line++)for(let column=minColumn;column<=maxColumn;column++){
        const id=`${column}:${line}`,x0=data.grid.origin_x+column*step, y0=data.grid.origin_y+line*step;
        grid.set(id,{cell_id:id,cell_label:`C${column+1} · R${line+1}`,column,line,
          x0,x1:x0+step,y0,y1:y0+step,cx:x0+step/2,cy:y0+step/2,count:0,
          cell_size:Number($('#cell-size').value)});
    }
    for(const row of filtered){const cell=grid.get(rowCell(row).id);if(cell)cell.count++;}
    cells=[...grid.values()].sort((a,b)=>a.line-b.line||a.column-b.column);
    if(cellId&&!grid.has(cellId))cellId='';
    const inArea=cell=>!bounds||(cell.cx>=bounds.x[0]&&cell.cx<=bounds.x[1]&&cell.cy>=bounds.y[0]&&cell.cy<=bounds.y[1]);
    cells.forEach(cell=>{cell.hasSelection=Boolean(bounds||cellId);cell.active=inArea(cell)&&(!cellId||cell.cell_id===cellId);});
    const selectedCells=new Set(cells.filter(cell=>cell.active).map(cell=>cell.cell_id));
    selected=bounds||cellId?filtered.filter(row=>selectedCells.has(rowCell(row).id)):filtered;
  }

  function mapSpec() {
    const width = Math.max(220, Math.floor($('#park-map').clientWidth - 12));
    const height = innerWidth < 650 ? 540 : 760;
    const padding=250/data.grid.ground_factor;
    const minX=data.grid.min_x-padding, maxX=data.grid.max_x+padding,
      minY=data.grid.min_y-padding, maxY=data.grid.max_y+padding;
    const cx=(minX+maxX)/2, cy=(minY+maxY)/2;
    const unit=Math.max((maxX-minX)/width,(maxY-minY)/height)*1.06;
    const xScale={domain:[cx-unit*width/2,cx+unit*width/2],zero:false,nice:false};
    const yScale={domain:[cy-unit*height/2,cy+unit*height/2],zero:false,nice:false};
    const fur=$('#fur-color').value;
    const palette={all:['#eef5ef','#20634b'],Gray:['#eef2f4','#53656a'],Cinnamon:['#fcf0e3','#a04b24'],Black:['#f0f1f2','#252b31'],'Not recorded':['#f1eaf7','#6c4b92']}[fur];
    const zeroLabelSize=Number($('#cell-size').value)/data.grid.ground_factor/unit;
    const maxCount=Math.max(1,...cells.map(c=>c.count));
    const legendValues=[...new Set([0,Math.ceil(maxCount/4),Math.ceil(maxCount/2),Math.ceil(3*maxCount/4),maxCount])];
    $('#distance-bar').style.width=`${200/data.grid.ground_factor/unit}px`;
    return {$schema:'https://vega.github.io/schema/vega-lite/v5.json',width,height,padding:3,
      description:'Central Park grid heatmap. Darker cells contain more matching sighting records. Click a cell or drag a rectangle to select whole cells; the grid-cell menu is a keyboard alternative.',
      datasets:{grid_cells:cells},layer:[
        {data:{values:data.boundary},mark:{type:'line',fill:'#f4f7f3',stroke:'#718d7a',strokeWidth:1.3},encoding:{
          x:{field:'map_x',type:'quantitative',axis:null,scale:xScale},y:{field:'map_y',type:'quantitative',axis:null,scale:yScale},
          detail:{field:'ring',type:'nominal'},order:{field:'order',type:'quantitative'}}},
        {data:{name:'grid_cells'},params:[{name:'park_brush',select:{type:'interval',encodings:['x','y'],clear:'dblclick'}}],
          mark:{type:'rect',cornerRadius:1},encoding:{
            x:{field:'x0',type:'quantitative',axis:null,scale:xScale},x2:{field:'x1'},
            y:{field:'y0',type:'quantitative',axis:null,scale:yScale},y2:{field:'y1'},
            color:{field:'count',type:'quantitative',title:'Records per cell',scale:{domain:[0,maxCount],range:palette,clamp:true},
              legend:{orient:'bottom',direction:'horizontal',gradientLength:Math.min(300,width-40),gradientThickness:12,values:legendValues,format:'d',titleFontSize:14,labelFontSize:13}},
            opacity:{condition:{test:'datum.active',value:1},value:.22},
            stroke:{condition:{test:'datum.active && datum.hasSelection',value:'#18332c'},value:'#d0dad3'},
            strokeWidth:{condition:{test:'datum.active && datum.hasSelection',value:1.4},value:.55},
            tooltip:[{field:'cell_label',title:'Grid cell'},{field:'count',type:'quantitative',title:'Matching records',format:'d'},
              {field:'cell_size',type:'quantitative',title:'Approximate cell side (m)',format:'d'}]}},
        ...(zeroLabelSize>=12?[{data:{name:'grid_cells'},transform:[{filter:'datum.count === 0'}],mark:{type:'text',text:'0',fontSize:10,color:'#5b6d60',tooltip:false},encoding:{
          x:{field:'cx',type:'quantitative',axis:null,scale:xScale},y:{field:'cy',type:'quantitative',axis:null,scale:yScale},
          opacity:{condition:{test:'datum.active',value:1},value:.22}}}]:[])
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
    return {fur:$('#fur-color').value,cell_size:Number($('#cell-size').value),shift:$('#session').value,behavior:$('#behavior').value,
      date:$('#date').value,age:$('#age').value,location:$('#location').value};
  }
  function applyFilters() {
    const f=readFilters();
    filtered=rows.filter(row=>(f.fur==='all'||row.color===f.fur)&&
      (f.shift==='all'||row.shift===f.shift)&&(f.behavior==='all'||row[f.behavior]===true)&&
      ['date','age','location'].every(key=>f[key]==='all'||row[key]===f[key]));
    buildGrid();
  }
  function description() {
    const f=readFilters(), parts=[];
    if(f.fur!=='all') parts.push(f.fur+' fur');
    if(f.shift!=='all') parts.push(label(f.shift));
    if(f.behavior!=='all') parts.push(label(f.behavior));
    if(f.date!=='all') parts.push(f.date);
    if(f.age!=='all') parts.push(f.age);
    if(f.location!=='all') parts.push(f.location);
    if(bounds) parts.push('drawn grid cells');
    if(cellId) parts.push(cells.find(cell=>cell.cell_id===cellId)?.cell_label||'selected grid cell');
    return parts.length?parts.join(' · '):'all colors and sessions';
  }
  function renderRecord() {
    const row=selected.find(row=>row.id===currentId);
    if(!row){$('#record-detail').innerHTML='<p class="empty-note">Choose an observation record to read its field note.</p>';return;}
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
    $('#cell-size-value').textContent=`${$('#cell-size').value} m × ${$('#cell-size').value} m`;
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
    $('#cell-picker').innerHTML='<option value="">All observations</option>'+(bounds?'<option value="brush" disabled>Drawn grid cells</option>':'')+
      cells.map(cell=>`<option value="${cell.cell_id}">${cell.cell_label} · ${cell.count} record${cell.count===1?'':'s'}</option>`).join('');
    $('#cell-picker').value=bounds?'brush':cellId;
    const mapped=cells.reduce((n,cell)=>n+cell.count,0),outside=filtered.length-mapped;
    $('#grid-summary').textContent=`${number(cells.length)} cells · ${cells.filter(cell=>cell.count===0).length} with 0 · ${$('#cell-size').value} m grid${outside?` · ${outside} record${outside===1?'':'s'} outside displayed grid`:''}`;
    $('#grid-table tbody').innerHTML=cells.length?cells.map(cell=>`<tr><th scope="row">${cell.cell_label}</th><td>${cell.count}</td><td>${cell.active?'Included':'Outside selection'}</td></tr>`).join(''):'<tr><td colspan="3">No cells contain matching observations.</td></tr>';
    $('#clear-area').disabled=!bounds&&!cellId;
    root.dataset.selectedCount=String(selected.length);
  }
  async function updateCharts() {
    await Promise.all([views.behavior.change('behavior_rates',vega.changeset().remove(()=>true).insert(behaviorRows())).runAsync(),
      views.reaction.change('reaction_rates',vega.changeset().remove(()=>true).insert(reactionRows())).runAsync()]);
  }
  function queueRefresh(changeMap=false) {
    refreshQueue=refreshQueue.then(async()=>{
      applyFilters();page=0;
      if(changeMap)await redrawMap();
      else {ignoreBrush=true;if(!bounds)views.map.data('park_brush_store',[]);await views.map.change('grid_cells',vega.changeset().remove(()=>true).insert(cells)).runAsync();ignoreBrush=false;}
      renderText();await updateCharts();
    }).catch(error=>{ignoreBrush=false;reportError(error);});
    return refreshQueue;
  }
  function attachMapEvents() {
    views.map.addSignalListener('park_brush',(_,value)=>{
      if(ignoreBrush)return;
      clearTimeout(brushTimer);brushTimer=setTimeout(()=>{
        bounds=value?.x0&&value?.y0?{x:[...value.x0].sort((a,b)=>a-b),y:[...value.y0].sort((a,b)=>a-b)}:null;
        if(bounds)cellId='';
        queueRefresh();
      },70);
    });
    const surface=$('#park-map svg');
    surface.addEventListener('pointerdown',event=>{
      pointerStart={x:event.clientX,y:event.clientY,id:event.target.__data__?.datum?.cell_id};
    },true);
    surface.addEventListener('pointerup',event=>{
      const id=pointerStart?.id;
      if(!id||Math.hypot(event.clientX-pointerStart.x,event.clientY-pointerStart.y)>5)return;
      clearTimeout(brushTimer);bounds=null;cellId=cellId===id?'':id;queueRefresh();
    },true);
    views.map.addEventListener('dblclick',()=>{clearSpatial();queueRefresh();});
  }
  async function redrawMap() {
    ignoreBrush=true;
    views.map?.finalize();
    views.map=(await vegaEmbed($('#park-map'),mapSpec(),embedConfig)).view;
    if(bounds){views.map.signal('park_brush_x',bounds.x.map(views.map.scale('x')));views.map.signal('park_brush_y',bounds.y.map(views.map.scale('y')).sort((a,b)=>a-b));await views.map.runAsync();}
    ignoreBrush=false;attachMapEvents();
  }
  function clearSpatial() {
    clearTimeout(brushTimer);bounds=null;cellId='';
  }
  function reset() {
    $('#squirrel-filters').reset();clearSpatial();currentId='';page=0;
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
    applyFilters();renderText();
    const rendered=await Promise.all([vegaEmbed($('#park-map'),mapSpec(),embedConfig),vegaEmbed($('#behavior-chart'),behaviorSpec(),embedConfig),vegaEmbed($('#reaction-chart'),reactionSpec(),embedConfig)]);
    [views.map,views.behavior,views.reaction]=rendered.map(result=>result.view);attachMapEvents();
    $('#squirrel-filters').addEventListener('change',event=>{if(event.target.id==='cell-size')return;clearSpatial();queueRefresh(true);});
    $('#cell-size').addEventListener('input',()=>{
      $('#cell-size-value').textContent=`${$('#cell-size').value} m × ${$('#cell-size').value} m`;
      clearTimeout(gridTimer);gridTimer=setTimeout(()=>{clearSpatial();queueRefresh(true);},120);
    });
    $('#reset-filters').addEventListener('click',()=>{reset();queueRefresh(true);});
    $('#clear-area').addEventListener('click',()=>{clearSpatial();queueRefresh();});
    $('#cell-picker').addEventListener('change',event=>{clearSpatial();cellId=event.target.value;queueRefresh();});
    root.querySelectorAll('[data-preset]').forEach(button=>button.addEventListener('click',()=>{
      reset();const preset=button.dataset.preset;
      if(preset==='black')$('#fur-color').value='Black';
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
        await redrawMap();views.behavior.finalize();views.reaction.finalize();
        const rendered=await Promise.all([vegaEmbed($('#behavior-chart'),behaviorSpec(),embedConfig),vegaEmbed($('#reaction-chart'),reactionSpec(),embedConfig)]);
        [views.behavior,views.reaction]=rendered.map(result=>result.view);renderText();
      }).catch(reportError);
    },180);});
    window.SquirrelExplorer={views,data,getGrid:()=>cells,getState:()=>({filters:readFilters(),bounds,cellId,selectedIds:selected.map(row=>row.id),n:selected.length,currentId}),
      whenIdle:()=>refreshQueue};
    root.dataset.ready='true';
  }
  initialize().catch(reportError);
})();
