/* Course-template <vegachart> loader, extended for responsive public charts.
   Original course helper: jnaiman/online_cv_public (see TEMPLATE_LICENSE.md). */
(() => {
  function resizeSpec(spec, container) {
    const width = Math.max(200, Math.min(660, container.clientWidth - 92));
    function visit(node) {
      if (!node || typeof node !== 'object') return;
      if (typeof node.width === 'number') node.width = width;
      ['layer', 'vconcat', 'hconcat', 'concat'].forEach(key => {
        if (Array.isArray(node[key])) node[key].forEach(visit);
      });
    }
    visit(spec);
    return spec;
  }
  window.renderStudentChart = async (container, source) => {
    const original = typeof source === 'string' ? await (await fetch(source)).json() : source;
    const spec = resizeSpec(structuredClone(original), container);
    const result = await vegaEmbed(container, spec, {actions: false, renderer: 'svg'});
    container.chartView = result.view;
    container.setAttribute('data-chart-ready', 'true');
    return result;
  };
  window.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('vegachart[schema-url]').forEach(container => {
      let timer;
      const draw = () => window.renderStudentChart(container, container.getAttribute('schema-url'))
        .catch(error => {
          console.error(error);
          container.textContent = 'The chart could not load. Please reload the page.';
        });
      draw();
      window.addEventListener('resize', () => {
        clearTimeout(timer);
        timer = setTimeout(draw, 180);
      });
    });
  });
})();
