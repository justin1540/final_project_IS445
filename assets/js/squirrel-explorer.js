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
  let ignoreBrush = false, refreshQueue = Promise.resolve();
  let behaviorMaidrSvg=null, behaviorMaidrTextObserver=null;
  let resizeTimer, brushTimer;
  let zoomLevel=1, viewport=null, homeView=null;
  let cellAudioContext=null, cellOscillator=null, lastCellTone=null;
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
    const width = Math.max(180, Math.floor($('#park-map').clientWidth - 12));
    const height = innerWidth < 650 ? 540 : 760;
    root.style.setProperty('--map-height',`${height}px`);
    const padding=250/data.grid.ground_factor;
    const minX=data.grid.min_x-padding, maxX=data.grid.max_x+padding,
      minY=data.grid.min_y-padding, maxY=data.grid.max_y+padding;
    const cx=(minX+maxX)/2, cy=(minY+maxY)/2;
    const unit=Math.max((maxX-minX)/width,(maxY-minY)/height)*1.06;
    homeView={x:[cx-unit*width/2,cx+unit*width/2],y:[cy-unit*height/2,cy+unit*height/2]};
    setViewCenter(viewport?(viewport.x[0]+viewport.x[1])/2:cx,viewport?(viewport.y[0]+viewport.y[1])/2:cy);
    const xScale={domain:{expr:'map_view_x'},zero:false,nice:false};
    const yScale={domain:{expr:'map_view_y'},zero:false,nice:false};
    const fur=$('#fur-color').value;
    const palette={all:['#f4faf5','#064b2f'],Gray:['#f5f7f9','#24313d'],Cinnamon:['#fff6e9','#873509'],Black:['#f4f5f6','#080b10'],'Not recorded':['#f8f3fc','#4b1d74']}[fur];
    const maxCount=Math.max(1,...cells.map(c=>c.count));
    const legendValues=[...new Set([0,Math.ceil(maxCount/4),Math.ceil(maxCount/2),Math.ceil(3*maxCount/4),maxCount])];
    $('#distance-bar').style.width=`${200/data.grid.ground_factor/unit*zoomLevel}px`;
    return {$schema:'https://vega.github.io/schema/vega-lite/v5.json',width,height,padding:3,
      params:[{name:'map_view_x',value:viewport.x},{name:'map_view_y',value:viewport.y}],
      description:'Central Park grid heatmap. Darker cells contain more matching sighting records. Click a cell or drag a rectangle to select whole cells; the grid-cell menu is a keyboard alternative.',
      datasets:{grid_cells:cells},layer:[
        {data:{values:data.boundary},mark:{type:'line',fill:'#f4f7f3',stroke:'#718d7a',strokeWidth:1.3,clip:true},encoding:{
          x:{field:'map_x',type:'quantitative',axis:null,scale:xScale},y:{field:'map_y',type:'quantitative',axis:null,scale:yScale},
          detail:{field:'ring',type:'nominal'},order:{field:'order',type:'quantitative'}}},
        {data:{name:'grid_cells'},params:[{name:'park_brush',select:{type:'interval',encodings:['x','y'],on:'[mousedown, window:mouseup] > window:mousemove!',translate:false,zoom:false,clear:'dblclick'}}],
          mark:{type:'rect',cornerRadius:1,clip:true},encoding:{
            x:{field:'x0',type:'quantitative',axis:null,scale:xScale},x2:{field:'x1'},
            y:{field:'y0',type:'quantitative',axis:null,scale:yScale},y2:{field:'y1'},
            color:{field:'count',type:'quantitative',title:'Records per cell',scale:{type:'sqrt',domain:[0,maxCount],range:palette,interpolate:'lab',clamp:true},
              legend:{orient:'bottom',direction:'horizontal',gradientLength:Math.min(300,width-40),gradientThickness:12,values:legendValues,format:'d',titleFontSize:14,labelFontSize:13}},
            opacity:{condition:{test:'datum.active',value:1},value:.22},
            stroke:{condition:{test:'datum.active && datum.hasSelection',value:'#18332c'},value:'#ffffff'},
            strokeWidth:{condition:{test:'datum.active && datum.hasSelection',value:1.8},value:.9},
            tooltip:[{field:'cell_label',title:'Grid cell'},{field:'count',type:'quantitative',title:'Matching records',format:'d'},
              {field:'cell_size',type:'quantitative',title:'Approximate cell side (m)',format:'d'}]}}
      ],config:common};
  }

  function setViewCenter(x,y) {
    const halfX=(homeView.x[1]-homeView.x[0])/zoomLevel/2,halfY=(homeView.y[1]-homeView.y[0])/zoomLevel/2;
    const cx=Math.max(homeView.x[0]+halfX,Math.min(homeView.x[1]-halfX,x));
    const cy=Math.max(homeView.y[0]+halfY,Math.min(homeView.y[1]-halfY,y));
    viewport={x:[cx-halfX,cx+halfX],y:[cy-halfY,cy+halfY]};
  }
  function viewControls() {
    $('#zoom-level').textContent=`${Math.round(zoomLevel*100)}%`;
    $('#zoom-in').disabled=zoomLevel>=6;$('#zoom-out').disabled=zoomLevel<=1;
    const scroll=$('#map-scroll');scroll.disabled=zoomLevel<=1;
    $('#map-scroll-help').textContent=zoomLevel>1?'Scroll':'Zoom first';
    if(viewport&&homeView&&zoomLevel>1){
      const half=(viewport.y[1]-viewport.y[0])/2,top=homeView.y[1]-half,bottom=homeView.y[0]+half;
      scroll.value=String(Math.round(1000*(top-(viewport.y[0]+viewport.y[1])/2)/(top-bottom)));
      scroll.setAttribute('aria-valuetext',`${Math.round(Number(scroll.value)/10)}% from top`);
    }else {scroll.value='500';scroll.setAttribute('aria-valuetext','Whole park visible; zoom in to scroll');}
    $('#play-cell-sound').disabled=!$('#allow-cell-sound').checked||!cellId;
  }
  function updateViewport() {
    refreshQueue=refreshQueue.then(async()=>{
      ignoreBrush=true;
      const target=viewport||homeView;
      await views.map.signal('map_view_x',target.x).signal('map_view_y',target.y).runAsync();
      if(bounds){views.map.signal('park_brush_x',bounds.x.map(views.map.scale('x')));views.map.signal('park_brush_y',bounds.y.map(views.map.scale('y')).sort((a,b)=>a-b));await views.map.runAsync();}
      ignoreBrush=false;viewControls();
      $('#distance-bar').style.width=`${200/data.grid.ground_factor/(target.x[1]-target.x[0])*views.map.width()}px`;
    }).catch(error=>{ignoreBrush=false;reportError(error);});
    return refreshQueue;
  }
  function changeZoom(factor,anchor=null) {
    let cx=(viewport.x[0]+viewport.x[1])/2,cy=(viewport.y[0]+viewport.y[1])/2;
    const previous=zoomLevel;zoomLevel=Math.max(1,Math.min(6,zoomLevel*factor));
    if(anchor){cx=anchor.x+(cx-anchor.x)*previous/zoomLevel;cy=anchor.y+(cy-anchor.y)*previous/zoomLevel;}
    else {
      const cell=cells.find(cell=>cell.cell_id===cellId);
      if(cell){cx=cell.cx;cy=cell.cy;}
      else if(bounds){cx=(bounds.x[0]+bounds.x[1])/2;cy=(bounds.y[0]+bounds.y[1])/2;}
    }
    setViewCenter(cx,cy);updateViewport();
  }

  function behaviorSelection() {
    const fur=$('#behavior-fur').value,shift=$('#behavior-session').value;
    return rows.filter(row=>(fur==='all'||row.color===fur)&&(shift==='all'||row.shift===shift));
  }
  function behaviorRows() {
    return fields.flatMap(behavior => [['Filtered observations',behaviorSelection()],['Full census',rows]].map(([group,records])=>({
      behavior,group,count:records.reduce((n,row)=>n+Number(row[behavior]),0),n:records.length,rate:rate(records,behavior)
    })));
  }
  function reactionSelection() {
    const fur=$('#reaction-fur').value;
    return rows.filter(row=>fur==='all'||row.color===fur);
  }
  function reactionRows() {
    const group=reactionSelection();
    return reactions.flatMap(reaction=>['AM','PM'].map(shift=>{
      const records=group.filter(row=>row.shift===shift);
      return {reaction:label(reaction),shift,count:records.reduce((n,row)=>n+Number(row[reaction]),0),n:records.length,rate:rate(records,reaction)};
    }));
  }
  function behaviorSpec() {
    return {$schema:'https://vega.github.io/schema/vega-lite/v5.json',data:{name:'behavior_rates'},datasets:{behavior_rates:behaviorRows()},
      description:'Five recorded behavior rates for this section\'s independent fur-color and session filters, compared with the entire census. Behaviors may overlap.',
      width:Math.max(125,Math.min(680,$('#behavior-chart').clientWidth-130)),height:260,
      mark:{type:'bar',cornerRadiusEnd:2},encoding:{
        y:{field:'behavior',type:'nominal',sort:fields,title:null,axis:{labelFontSize:14}},
        yOffset:{field:'group',sort:['Filtered observations','Full census']},
        x:{field:'rate',type:'quantitative',scale:{domain:[0,1]},axis:{format:'%',tickCount:5},title:'Share of observation records'},
        color:{field:'group',type:'nominal',sort:['Filtered observations','Full census'],scale:{domain:['Filtered observations','Full census'],range:['#20634b','#7a8984']},title:null},
        tooltip:[{field:'behavior',title:'Behavior'},{field:'group',title:'Group'},{field:'count',type:'quantitative',title:'Marked true'},{field:'n',type:'quantitative',title:'Records'},{field:'rate',type:'quantitative',title:'Share',format:'.1%'}]
      },config:common};
  }
  function removeBehaviorMaidr() {
    behaviorMaidrTextObserver?.disconnect();
    behaviorMaidrTextObserver=null;
    if(!behaviorMaidrSvg)return;
    // MAIDR's documented adapter lifecycle releases its React UI, listeners and audio.
    document.dispatchEvent(new CustomEvent('maidr:unbindchart',{detail:behaviorMaidrSvg}));
    behaviorMaidrSvg.removeAttribute('maidr-data');
    behaviorMaidrSvg=null;
  }
  function formatBehaviorMaidrText() {
    // Keep MAIDR's grouped data/legend intact. Adapt its visible text and
    // live announcement together, only inside this chart's mounted UI.
    const chart=$('#behavior-chart'),fullRates=new Map(fields.map(behavior=>[behavior,rate(rows,behavior)]));
    const phrase=/Recorded behavior is ([^,]+), Share of observation records \(%\) is ([\d.]+), Observation group is (Filtered observations|Full census)/g;
    const update=()=>{
      const walker=document.createTreeWalker(chart,NodeFilter.SHOW_TEXT);
      let node;
      while((node=walker.nextNode())){
        const text=node.nodeValue.replace(phrase,(original,behavior,value,group)=>{
          const full=fullRates.get(behavior);
          if(full===undefined)return original;
          return `Recorded behavior is ${behavior} (${group}), share of observations is ${value}%, share of full census is ${(full*100).toFixed(2)}%`;
        });
        if(text!==node.nodeValue)node.nodeValue=text;
      }
    };
    behaviorMaidrTextObserver=new MutationObserver(update);
    behaviorMaidrTextObserver.observe(chart,{subtree:true,childList:true,characterData:true});
    update();
  }
  async function bindBehaviorMaidr() {
    const status=$('#behavior-maidr-status');
    status.hidden=!$('#enable-behavior-maidr').checked;
    if(status.hidden)return;
    if(!window.maidrLive){status.textContent='MAIDR could not load. Use the behavior data table below.';return;}
    await views.behavior.runAsync();
    const svg=$('#behavior-chart svg'),groups=['Filtered observations','Full census'];
    const values=behaviorRows();
    // Bind the exact SVG marks, by datum rather than DOM order. The MAIDR
    // dodged schema is [series][behavior]; horizontal x values are percentages.
    const selectors=groups.map(()=>fields.map(()=>null));
    svg.querySelectorAll('g.mark-rect.role-mark path').forEach(mark=>{
      const datum=mark.__data__?.datum;
      const series=groups.indexOf(datum?.group),column=fields.indexOf(datum?.behavior);
      if(series<0||column<0)return;
      const key=`${series}-${column}`;
      mark.setAttribute('data-behavior-bar',key);
      selectors[series][column]=`#behavior-chart [data-behavior-bar="${key}"]`;
    });
    const schema={id:'squirrel-behaviors',title:'Recorded behaviors: filtered observations and full census',
      caption:$('#behavior-summary').textContent,hoverMode:'off',
      subplots:[[{legend:groups,layers:[{id:'behavior-comparison',type:'dodged_bar',orientation:'horz',
        axes:{x:{label:'Share of observation records (%)',min:0,max:100},y:{label:'Recorded behavior'},z:{label:'Observation group'}},
        selectors,data:groups.map(group=>fields.map(behavior=>{
          const value=values.find(row=>row.group===group&&row.behavior===behavior);
          return {x:value.rate===null?null:value.rate*100,y:behavior,z:group};
        }))}]}]]};
    behaviorMaidrSvg=svg;
    svg.setAttribute('maidr-data',JSON.stringify(schema));
    formatBehaviorMaidrText();
    svg.dispatchEvent(new CustomEvent('maidr:bindchart',{bubbles:true}));
    // Wait for the MAIDR wrapper to mount before the queued resize/filter work.
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    status.textContent='MAIDR is on. Tab to the chart, then use Up/Down for behaviors and Left/Right for the two groups. S toggles sound, T cycles text, and Command + / (Mac) or Ctrl + / opens help.';
  }
  async function updateBehaviorChart() {
    removeBehaviorMaidr();
    await views.behavior.change('behavior_rates',vega.changeset().remove(()=>true).insert(behaviorRows())).runAsync();
    await bindBehaviorMaidr();
  }
  function reactionSpec() {
    return {$schema:'https://vega.github.io/schema/vega-lite/v5.json',data:{name:'reaction_rates'},datasets:{reaction_rates:reactionRows()},
      description:'Morning and afternoon rates of recorded responses to people for this chart\'s independently selected fur color.',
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
  function renderBehaviorText() {
    const records=behaviorSelection(),fur=$('#behavior-fur').value,shift=$('#behavior-session').value;
    const group=`${fur==='all'?'All fur colors':fur+' fur'} · ${shift==='all'?'Morning + afternoon':label(shift)}`;
    $('#behavior-summary').textContent=`${number(records.length)} filtered observations · ${group}. Full census: ${number(rows.length)} records.${fur==='all'&&shift==='all'?' Both groups are identical when both filters include all observations.':''}`;
    $('#behavior-table tbody').innerHTML=fields.map(field=>{
      const n=records.reduce((n,row)=>n+Number(row[field]),0),full=rows.reduce((n,row)=>n+Number(row[field]),0);
      return `<tr><th scope="row">${field}</th><td>${n} / ${number(records.length)}</td><td>${pct(rate(records,field))}</td><td>${number(full)} / ${number(rows.length)}</td><td>${pct(full/rows.length)}</td></tr>`;
    }).join('');
  }
  function renderReactionText() {
    const records=reactionSelection(),fur=$('#reaction-fur').value;
    const am=records.filter(row=>row.shift==='AM').length,pm=records.filter(row=>row.shift==='PM').length;
    $('#reaction-table tbody').innerHTML=reactionRows().map(row=>`<tr><th scope="row">${row.reaction}</th><td>${label(row.shift)}</td><td>${row.count} / ${number(row.n)}</td><td>${pct(row.rate)}</td></tr>`).join('');
    $('#session-summary').textContent=`${fur==='all'?'All fur colors':fur+' fur'} · Morning n = ${number(am)}; late afternoon n = ${number(pm)}. Shares use each session's records. Responses can overlap; N/A means no records.`;
  }
  function renderText() {
    viewControls();
    $('#cell-size-value').textContent=`${$('#cell-size').value} m × ${$('#cell-size').value} m`;
    $('#selection-summary').textContent=`${number(selected.length)} of ${number(rows.length)} observations selected (${pct(selected.length/rows.length)}): ${description()}.${selected.length?'':' No matching observations; reset or widen the selection.'}`;
    if(!selected.some(row=>row.id===currentId)) currentId='';
    $('#record-picker').innerHTML='<option value="">Choose a record</option>'+selected.map(row=>`<option value="${escape(row.id)}">${escape(row.id)} · ${row.color}</option>`).join('');
    $('#record-picker').value=currentId;renderRecord();renderRecordsTable();
    $('#cell-picker').innerHTML='<option value="">All observations</option>'+(bounds?'<option value="brush" disabled>Drawn grid cells</option>':'')+
      cells.map(cell=>`<option value="${cell.cell_id}">${cell.cell_label} · ${cell.count} record${cell.count===1?'':'s'}</option>`).join('');
    $('#cell-picker').value=bounds?'brush':cellId;
    const mapped=cells.reduce((n,cell)=>n+cell.count,0),outside=filtered.length-mapped;
    $('#grid-summary').textContent=`${number(cells.length)} cells · ${cells.filter(cell=>cell.count===0).length} with 0 · ${$('#cell-size').value} m grid${outside?` · ${outside} record${outside===1?'':'s'} outside displayed grid`:''}`;
    $('#grid-table tbody').innerHTML=cells.length?cells.map(cell=>`<tr><th scope="row">${cell.cell_label}</th><td>${cell.count}</td><td>${cell.active?'Included':'Outside selection'}</td></tr>`).join(''):'<tr><td colspan="3">No cells contain matching observations.</td></tr>';
    $('#clear-area').disabled=!bounds&&!cellId;
    root.dataset.selectedCount=String(selected.length);
  }
  function queueRefresh(changeMap=false) {
    refreshQueue=refreshQueue.then(async()=>{
      applyFilters();page=0;
      if(changeMap)await redrawMap();
      else {ignoreBrush=true;if(!bounds)views.map.data('park_brush_store',[]);await views.map.change('grid_cells',vega.changeset().remove(()=>true).insert(cells)).runAsync();ignoreBrush=false;}
      renderText();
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
      clearTimeout(brushTimer);bounds=null;cellId=cellId===id?'':id;
      playCellTone(cells.find(cell=>cell.cell_id===id));queueRefresh();
    },true);
    surface.addEventListener('wheel',event=>{
      if(!event.ctrlKey&&!event.metaKey)return;
      event.preventDefault();
      const box=surface.getBoundingClientRect(),origin=views.map.origin();
      changeZoom(event.deltaY<0?1.15:1/1.15,{x:views.map.scale('x').invert(event.clientX-box.left-origin[0]),y:views.map.scale('y').invert(event.clientY-box.top-origin[1])});
    },{passive:false});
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
    $('#squirrel-filters').reset();clearSpatial();currentId='';page=0;zoomLevel=1;viewport=null;
  }
  function stopCellTone() {
    if(cellOscillator){try{cellOscillator.stop();}catch{}cellOscillator=null;}
  }
  function ensureCellAudio() {
    if(!cellAudioContext){
      const Audio=window.AudioContext||window.webkitAudioContext;
      if(!Audio){$('#cell-audio-status').textContent='Cell tones are not supported in this browser. Use the tooltips or data tables.';return null;}
      cellAudioContext=new Audio();
    }
    cellAudioContext.resume().catch(()=>{$('#cell-audio-status').textContent='Re-enable cell tones, or use the tooltips and data tables.';});
    return cellAudioContext;
  }
  function playCellTone(cell) {
    if(!cell||!$('#allow-cell-sound').checked)return;
    const context=ensureCellAudio();if(!context)return;
    stopCellTone();
    const maximum=Math.max(1,...cells.map(cell=>cell.count));
    const frequency=220*Math.pow(4,cell.count/maximum),volume=Number($('#cell-volume').value)/100;
    const oscillator=context.createOscillator(),gain=context.createGain(),now=context.currentTime;
    oscillator.type='sine';oscillator.frequency.setValueAtTime(frequency,now);
    gain.gain.setValueAtTime(0,now);gain.gain.linearRampToValueAtTime(.12*volume,now+.015);
    gain.gain.linearRampToValueAtTime(0,now+.23);
    oscillator.connect(gain);gain.connect(context.destination);cellOscillator=oscillator;
    oscillator.onended=()=>{oscillator.disconnect();gain.disconnect();if(cellOscillator===oscillator)cellOscillator=null;};
    oscillator.start(now);oscillator.stop(now+.25);
    lastCellTone={cellId:cell.cell_id,count:cell.count,maximum,frequency,volume,playedAt:performance.now()};
    $('#cell-audio-status').textContent=`${cell.cell_label}: ${cell.count} matching record${cell.count===1?'':'s'}; ${Math.round(frequency)} Hz (legend maximum: ${maximum}).`;
  }
  function reportError(error){console.error(error);$('#map-error').hidden=false;$('#map-error').textContent='A chart could not be drawn. The selected observations and data tables remain available.';root.dataset.chartError=String(error);}
  async function initialize() {
    data.dates.forEach(date=>{const option=document.createElement('option');option.value=date;option.textContent=date;$('#date').append(option);});
    applyFilters();renderText();renderBehaviorText();renderReactionText();
    const rendered=await Promise.all([vegaEmbed($('#park-map'),mapSpec(),embedConfig),vegaEmbed($('#behavior-chart'),behaviorSpec(),embedConfig),vegaEmbed($('#reaction-chart'),reactionSpec(),embedConfig)]);
    [views.map,views.behavior,views.reaction]=rendered.map(result=>result.view);attachMapEvents();
    $('#behavior-filters').addEventListener('change',()=>{
      refreshQueue=refreshQueue.then(async()=>{
        renderBehaviorText();
        await updateBehaviorChart();
      }).catch(reportError);
    });
    $('#reaction-filters').addEventListener('change',()=>{
      refreshQueue=refreshQueue.then(async()=>{
        renderReactionText();
        await views.reaction.change('reaction_rates',vega.changeset().remove(()=>true).insert(reactionRows())).runAsync();
      }).catch(reportError);
    });
    $('#zoom-in').addEventListener('click',()=>changeZoom(1.5));
    $('#zoom-out').addEventListener('click',()=>changeZoom(1/1.5));
    $('#zoom-fit').addEventListener('click',()=>{zoomLevel=1;setViewCenter((homeView.x[0]+homeView.x[1])/2,(homeView.y[0]+homeView.y[1])/2);updateViewport();});
    $('#map-scroll').addEventListener('input',()=>{
      if(zoomLevel<=1)return;
      const half=(viewport.y[1]-viewport.y[0])/2,top=homeView.y[1]-half,bottom=homeView.y[0]+half;
      setViewCenter((viewport.x[0]+viewport.x[1])/2,top-Number($('#map-scroll').value)/1000*(top-bottom));updateViewport();
    });
    $('#allow-cell-sound').addEventListener('change',()=>{
      if($('#allow-cell-sound').checked){ensureCellAudio();$('#cell-audio-status').textContent='Cell tones are on. Click a cell or select one from the menu; higher counts have higher pitches.';}
      else {stopCellTone();cellAudioContext?.suspend();$('#cell-audio-status').textContent='Cell tones are off.';}
      viewControls();
    });
    $('#cell-volume').addEventListener('input',()=>{$('#cell-volume-value').textContent=$('#cell-volume').value+'%';});
    $('#play-cell-sound').addEventListener('click',()=>playCellTone(cells.find(cell=>cell.cell_id===cellId)));
    $('#park-map').addEventListener('keydown',event=>{
      if(zoomLevel<=1||!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(event.key))return;
      event.preventDefault();
      const x=(viewport.x[0]+viewport.x[1])/2,y=(viewport.y[0]+viewport.y[1])/2;
      setViewCenter(x+({'ArrowLeft':-.15,'ArrowRight':.15}[event.key]||0)*(viewport.x[1]-viewport.x[0]),
        y+({'ArrowUp':.15,'ArrowDown':-.15}[event.key]||0)*(viewport.y[1]-viewport.y[0]));updateViewport();
    });
    $('#squirrel-filters').addEventListener('change',event=>{if(event.target.id==='cell-size')return;clearSpatial();queueRefresh(true);});
    $('#cell-size').addEventListener('input',()=>{
      $('#cell-size-value').textContent=`${$('#cell-size').value} m × ${$('#cell-size').value} m`;
      clearTimeout(gridTimer);gridTimer=setTimeout(()=>{clearSpatial();queueRefresh(true);},120);
    });
    $('#reset-filters').addEventListener('click',()=>{reset();queueRefresh(true);});
    $('#clear-area').addEventListener('click',()=>{clearSpatial();queueRefresh();});
    $('#cell-picker').addEventListener('change',event=>{clearSpatial();cellId=event.target.value;playCellTone(cells.find(cell=>cell.cell_id===cellId));queueRefresh();});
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
    $('#enable-behavior-maidr').addEventListener('change',()=>{
      refreshQueue=refreshQueue.then(async()=>{removeBehaviorMaidr();await bindBehaviorMaidr();}).catch(reportError);
    });
    window.addEventListener('resize',()=>{clearTimeout(resizeTimer);resizeTimer=setTimeout(()=>{
      refreshQueue=refreshQueue.then(async()=>{
        await redrawMap();removeBehaviorMaidr();views.behavior.finalize();views.reaction.finalize();
        const rendered=await Promise.all([vegaEmbed($('#behavior-chart'),behaviorSpec(),embedConfig),vegaEmbed($('#reaction-chart'),reactionSpec(),embedConfig)]);
        [views.behavior,views.reaction]=rendered.map(result=>result.view);renderText();await bindBehaviorMaidr();
      }).catch(reportError);
    },180);});
    window.SquirrelExplorer={views,data,getGrid:()=>cells,getState:()=>({filters:readFilters(),bounds,cellId,selectedIds:selected.map(row=>row.id),n:selected.length,currentId,zoom:zoomLevel,viewport}),
      getCellAudioState:()=>({enabled:$('#allow-cell-sound').checked,contextCreated:!!cellAudioContext,contextState:cellAudioContext?.state||null,lastTone:lastCellTone}),
      getBehaviorState:()=>({filters:{fur:$('#behavior-fur').value,shift:$('#behavior-session').value},n:behaviorSelection().length,ids:behaviorSelection().map(row=>row.id)}),
      getReactionState:()=>({filters:{fur:$('#reaction-fur').value},n:reactionSelection().length,ids:reactionSelection().map(row=>row.id)}),
      whenIdle:()=>refreshQueue};
    root.dataset.ready='true';
  }
  initialize().catch(reportError);
})();
