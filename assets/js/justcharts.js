/* Course-template chart loader with shared keyboard and text alternatives.
   Original helper: jnaiman/online_cv_public (see TEMPLATE_LICENSE.md). */
(() => {
  let nextId = 0;
  const node = (tag, text, attrs = {}) => {
    const el = document.createElement(tag);
    if (text !== null) el.textContent = text;
    Object.entries(attrs).forEach(([key, value]) => el.setAttribute(key, value));
    return el;
  };
  const mean = rows => rows.length ? rows.reduce((s, r) => s + r.G3, 0) / rows.length : null;
  const number = value => value === null ? 'Not applicable' : value.toFixed(2);
  function table(caption, headers, rows) {
    const wrapper = node('div', null, {class: 'accessible-table-scroll', tabindex: '0', role: 'region', 'aria-label': caption});
    const t = node('table', null);
    t.append(node('caption', caption));
    const head = node('thead', null), header = node('tr', null);
    headers.forEach(title => header.append(node('th', title, {scope: 'col'})));
    head.append(header);
    const body = node('tbody', null);
    rows.forEach(values => {
      const row = node('tr', null);
      values.forEach((value, i) => row.append(node(i === 0 ? 'th' : 'td', String(value), i === 0 ? {scope: 'row'} : {})));
      body.append(row);
    });
    t.append(head, body); wrapper.append(t); return wrapper;
  }
  function bands(view) { return view.data('study_group_store').map(row => row.values[0]); }
  function selectBands(container, chosen) {
    const view = container.chartView;
    const records = chosen.map(band => ({...container._studyTemplate, values: [band]}));
    // Use the View API: Altair's inline bundles do not expose global vega.
    return view.data('study_group_store', records).runAsync();
  }
  window.mountStudentAccessibility = (container, spec, view) => {
    const meta = spec.usermeta?.accessibility;
    if (!meta) return;
    container.chartView = view;
    container.setAttribute('aria-label', spec.description);
    container.querySelector('svg')?.setAttribute('aria-label', spec.description);
    let ui = container._accessibleUI;
    if (!ui) {
      const id = `chart-access-${++nextId}`;
      const before = node('section', null, {class: 'chart-accessibility', 'aria-label': 'Chart controls and written summary'});
      const summary = node('p', '', {id: `${id}-summary`, class: 'chart-summary'});
      if (meta.key === 'main') {
        const fieldset = node('fieldset', null);
        fieldset.append(node('legend', 'Choose study-time groups'));
        const help = node('p', 'Use Tab to move between controls and Space to select a group. Multiple groups can be selected. Uncheck every group to show no students.', {id: `${id}-help`, class: 'control-help'});
        fieldset.setAttribute('aria-describedby', `${id}-help`);
        const choices = node('div', null, {class: 'study-checkboxes'});
        const boxes = meta.order.map(band => {
          const label = node('label', null);
          const input = node('input', null, {type: 'checkbox', value: band});
          input.checked = true; label.append(input, document.createTextNode(` ${band}`)); choices.append(label); return input;
        });
        const reset = node('button', 'Reset all filters', {type: 'button', class: 'chart-reset'});
        fieldset.append(help, choices, reset); before.append(fieldset);
        ui = {before, summary, boxes, reset};
      } else ui = {before, summary};
      before.append(summary); container.before(before);
      const details = node('details', null, {class: 'chart-data'});
      details.append(node('summary', 'Show the values behind this chart'));
      const tables = node('div', null); details.append(tables); container.after(details);
      ui.tables = tables; container._accessibleUI = ui;
    }
    const ordered = [...meta.rows].sort((a, b) => meta.order.indexOf(a.study_band) - meta.order.indexOf(b.study_band));
    if (meta.key !== 'main') {
      ui.summary.textContent = spec.description;
      if (meta.key === 'starting') {
        ui.tables.replaceChildren(table('First-period and final mathematics grades by weekly study time',
          ['Weekly study time', 'Students', 'First-period mean / 20', 'Final mean / 20'],
          ordered.map(r => [r.study_band, r.n, number(r.first), number(r.final)])));
      } else {
        ui.tables.replaceChildren(table('Final course grades by weekly study time; course records may overlap',
          ['Weekly study time', 'Mathematics records', 'Mathematics mean / 20', 'Portuguese records', 'Portuguese mean / 20'],
          meta.order.map(band => {
            const a = ordered.find(r => r.study_band === band && r.subject === 'Mathematics');
            const b = ordered.find(r => r.study_band === band && r.subject === 'Portuguese');
            return [band, a.n, number(a.average), b.n, number(b.average)];
          })));
      }
      return;
    }
    // Vega tuples contain internal accessor functions; retain only JSON fields.
    container._studyTemplate = JSON.parse(JSON.stringify(view.data('study_group_store')[0]));
    const update = () => {
      const chosen = bands(view), history = view.signal('history');
      const cohort = meta.rows.filter(r => history === 'All students' || (history === 'No past failures' ? r.failures === 0 : r.failures > 0));
      const selected = cohort.filter(r => chosen.includes(r.study_band));
      const selection = chosen.length ? meta.order.filter(b => chosen.includes(b)).join(', ') : 'No study-time groups';
      const text = `${history}. Weekly study time: ${selection}. ${selected.length} students selected. ` +
        (selected.length ? `Average final mathematics grade: ${number(mean(selected))} out of 20. The histogram and grade-frequency table describe these students.` : 'Average grade is not applicable. Select a study-time group to show students.');
      ui.summary.textContent = text;
      ui.summary.setAttribute('role', 'status'); ui.summary.setAttribute('aria-live', 'polite'); ui.summary.setAttribute('aria-atomic', 'true');
      ui.boxes.forEach(box => { box.checked = chosen.includes(box.value); });
      ui.tables.replaceChildren(
        table(`Study-time group averages for ${history.toLowerCase()}`, ['Weekly study time', 'Included', 'Students', 'Average final grade / 20'],
          meta.order.map(band => {
            const rows = cohort.filter(r => r.study_band === band);
            return [band, chosen.includes(band) ? 'Yes' : 'No', rows.length, number(mean(rows))];
          })),
        table(`Final-grade frequencies for the ${selected.length} selected students`, ['Final grade / 20', 'Students'],
          Array.from({length: 21}, (_, grade) => [grade, selected.filter(r => r.G3 === grade).length]))
      );
      container._savedFilters = {chosen, history};
      container.setAttribute('aria-label', text);
      container.querySelector('svg')?.setAttribute('aria-label', text);
    };
    ui.boxes.forEach(box => { box.onchange = () => selectBands(container, ui.boxes.filter(b => b.checked).map(b => b.value)); });
    ui.reset.onclick = () => { view.signal('history', 'All students'); selectBands(container, meta.order); };
    view.addDataListener('study_group_store', update);
    view.addSignalListener('history', update);
    if (ui.doubleClickHandler) container.removeEventListener('dblclick', ui.doubleClickHandler, true);
    // Capture the native event consistently across bundled Vega versions.
    ui.doubleClickHandler = () => setTimeout(() => selectBands(container, meta.order), 0);
    container.addEventListener('dblclick', ui.doubleClickHandler, true);
    if (container._savedFilters) {
      view.signal('history', container._savedFilters.history);
      selectBands(container, container._savedFilters.chosen).then(update);
    } else update();
  };
  function resizeSpec(spec, container) {
    const width = Math.max(200, Math.min(660, container.clientWidth - 92));
    function visit(node) {
      if (!node || typeof node !== 'object') return;
      if (typeof node.width === 'number') node.width = width;
      ['layer', 'vconcat', 'hconcat', 'concat'].forEach(key => {
        if (Array.isArray(node[key])) node[key].forEach(visit);
      });
    }
    visit(spec); return spec;
  }
  window.renderStudentChart = async (container, source) => {
    const original = typeof source === 'string' ? await (await fetch(source)).json() : source;
    const spec = resizeSpec(structuredClone(original), container);
    container.chartView?.finalize();
    const result = await vegaEmbed(container, spec, {actions: false, renderer: 'svg'});
    window.mountStudentAccessibility(container, spec, result.view);
    container.setAttribute('data-chart-ready', 'true'); return result;
  };
  window.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('vegachart[schema-url]').forEach(container => {
      let timer;
      const draw = () => window.renderStudentChart(container, container.getAttribute('schema-url')).catch(error => {
        console.error(error); container.textContent = 'The chart could not load. The written findings remain available. Please reload the page to retry.';
      });
      draw();
      window.addEventListener('resize', () => { clearTimeout(timer); timer = setTimeout(draw, 180); });
    });
  });
})();
