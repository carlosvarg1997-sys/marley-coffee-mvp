(() => {
  'use strict';

  const form = document.querySelector('#calculo');
  const fields = form.elements;
  const view = Object.fromEntries([
    'metodo-campo', 'tazas-campo', 'personas-campos', 'venta-campos', 'resultado-titulo',
    'resultado-vacio', 'resultado', 'cifra', 'cifra-etiqueta', 'desglose', 'resultado-nota',
    'formula', 'continuar', 'continuar-nota', 'error-calculo', 'estado-calculo',
    'calcular', 'ejemplo', 'ejemplo-guia', 'nota-ejemplo', 'volver'
  ].map(id => [id, document.getElementById(id)]));
  const params = new URLSearchParams(location.search);
  const origin = {
    catalogo: ['index.html#C10', 'Volver al catálogo'],
    diagnostico: ['index.html#C04', 'Volver al diagnóstico'],
    guias: ['captacion/contenidos/index.html', 'Volver a las guías'],
    blog: ['blog-empresas.html', 'Volver al blog'],
    portal: ['index.html?panel=repetir#C09', 'Volver a Repetir pedido']
  };
  const source = Object.hasOwn(origin, params.get('desde')) ? params.get('desde') : 'empresas';
  const fromPortal = source === 'portal';
  const withOrigin = href => window.MarleyCalculadoraContexto?.link(href) || href;
  const offices = params.get('landing') === 'oficinas' || params.get('contexto') === 'oficina';
  const modes = [...document.querySelectorAll('[name="modo"]')];
  const guideTexts = document.querySelectorAll('[data-taza-guia]');
  const numericFields = [...form.querySelectorAll('input')];
  const clp = new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP' });
  const decimal = new Intl.NumberFormat('es-CL', { maximumFractionDigits: 2 });
  const draftKey = 'marley_calculadora_v1_' + source;
  const handoffKey = 'marley_calculadora_consumo_v1';
  let selling = params.get('modo') === 'venta';
  let estimate = null;
  let beforeExample = null;

  function remember(key, value) {
    try {
      sessionStorage.setItem(key, JSON.stringify(value));
    } catch {
      // La calculadora también funciona con el almacenamiento del navegador bloqueado.
    }
  }

  function restoreDraft() {
    try {
      const draft = JSON.parse(sessionStorage.getItem(draftKey));
      if (!draft || !draft.values) return;
      selling = draft.mode === 'venta';
      fields.metodo.value = draft.method === 'personas' ? 'personas' : 'tazas';
      for (const field of numericFields) {
        const value = draft.values[field.name];
        if (typeof value === 'string') field.value = value;
      }
    } catch {
      // Un borrador vencido o no disponible no impide empezar.
    }
  }

  function snapshot() {
    return {
      mode: selling ? 'venta' : 'consumo',
      method: fields.metodo.value,
      values: Object.fromEntries(numericFields.map(field => [field.name, field.value]))
    };
  }

  function saveDraft() {
    if (!beforeExample) remember(draftKey, snapshot());
  }

  function leaveExample() {
    beforeExample = null;
    view.ejemplo.textContent = 'Ver un ejemplo';
    view['ejemplo-guia'].textContent = 'Cargar un ejemplo';
  }

  function enableGroup(group, active) {
    group.hidden = !active;
    group.disabled = !active;
  }

  function clearError() {
    for (const field of numericFields) field.removeAttribute('aria-invalid');
    view['error-calculo'].hidden = true;
    view['error-calculo'].textContent = '';
  }

  function clearResult() {
    estimate = null;
    view.resultado.hidden = true;
    view['resultado-vacio'].hidden = false;
    view['estado-calculo'].textContent = '';
    view.calcular.classList.remove('is-secondary');
  }

  function setupMode() {
    const perPerson = !selling && fields.metodo.value === 'personas';
    for (const radio of modes) radio.checked = (radio.value === 'venta') === selling;
    for (const text of guideTexts) text.hidden = text.dataset.tazaGuia !== (selling ? 'venta' : 'consumo');
    view['metodo-campo'].hidden = selling;
    view['tazas-campo'].hidden = perPerson;
    fields.tazas.disabled = perPerson;
    enableGroup(view['personas-campos'], perPerson);
    enableGroup(view['venta-campos'], selling);
    view['resultado-titulo'].textContent = selling ? 'Tu resultado por venta' : 'Tu estimación mensual';
    view.calcular.firstChild.textContent = selling ? 'Calcular resultado ' : 'Calcular consumo ';
    clearError();
    clearResult();
  }

  function showError(field, message) {
    const details = field.closest('details');
    if (details) details.open = true;
    field.setAttribute('aria-invalid', 'true');
    view['error-calculo'].textContent = message;
    view['error-calculo'].hidden = false;
    field.focus();
  }

  function appendResult(label, value) {
    const row = document.createElement('div');
    const term = document.createElement('dt');
    const detail = document.createElement('dd');
    term.textContent = label;
    detail.textContent = value;
    row.append(term, detail);
    view.desglose.append(row);
  }

  function track(name) {
    const detail = { name, surface: source, mode: selling ? 'venta' : 'consumo' };
    window.dispatchEvent(new CustomEvent('marley:calculator', { detail }));
  }

  function calculate(event) {
    event?.preventDefault();
    clearError();
    clearResult();
    const invalid = numericFields.find(field => field.willValidate && !field.validity.valid);
    if (invalid) {
      const label = invalid.closest('label').firstChild.textContent.trim();
      showError(invalid, label + '. ' + (invalid.validity.valueMissing ? 'Completa este dato.' : 'Ingresa una cifra válida entre ' + invalid.min + ' y ' + invalid.max + '.'));
      return;
    }

    const perPerson = !selling && fields.metodo.value === 'personas';
    const value = name => fields[name].valueAsNumber;
    const daily = perPerson ? Math.round(value('personas') * value('porPersona') * 10) / 10 : value('tazas');
    if (daily > Number(fields.tazas.max)) {
      clearResult();
      showError(fields.personas, 'Ajusta los datos a un máximo de 100.000 tazas diarias por punto.');
      return;
    }
    const days = value('dias');
    const dose = value('gramos');
    const bagGrams = value('pesoBolsa');
    const bagPrice = value('costoBolsa');
    const monthly = daily * days;
    const kilograms = monthly * dose / 1000;
    const bags = monthly * dose / bagGrams;
    const coffeePerCup = bagPrice * dose / bagGrams;
    estimate = { daily, kilograms, bags, bagGrams };

    view.desglose.replaceChildren();
    if (selling) {
      const price = value('precio');
      const extras = value('extras');
      const balance = price - coffeePerCup - extras;
      view.cifra.textContent = clp.format(balance);
      view['cifra-etiqueta'].textContent = 'saldo por taza antes de otros costos';
      appendResult('Precio de venta por taza', clp.format(price));
      appendResult('Café por taza', clp.format(coffeePerCup));
      appendResult('Otros costos ingresados por taza', clp.format(extras));
      appendResult('Costo registrado por taza', clp.format(coffeePerCup + extras));
      appendResult('Saldo mensual estimado', clp.format(balance * monthly));
      view['resultado-nota'].textContent = (balance < 0 ? 'Con estos datos, el precio de venta queda por debajo del costo registrado. ' : '') +
        'Cifras netas, sin IVA. El saldo deja fuera mano de obra, mermas y demás costos que no hayas incluido.';
      view.formula.textContent = 'Precio neto de venta menos café, vaso, tapa y otros costos ingresados. Multiplicamos el saldo por las tazas del mes sin redondear los cálculos intermedios.';
    } else {
      view.cifra.textContent = decimal.format(kilograms) + ' kg';
      view['cifra-etiqueta'].textContent = 'de café al mes';
      appendResult('Tazas al día', decimal.format(daily));
      if (perPerson) appendResult('Costo de café mensual por persona', clp.format(coffeePerCup * days * value('porPersona')));
      view['resultado-nota'].textContent = 'Estimación neta, sin IVA. Para comprar bolsas completas, considera el café que ya tienes y confirma formato, disponibilidad y condiciones.';
      view.formula.textContent = decimal.format(daily) + ' tazas × ' + days + ' días × ' + decimal.format(dose) + ' g por taza ÷ 1.000 = ' + decimal.format(kilograms) + ' kg.';
    }
    appendResult('Tazas en el mes', decimal.format(monthly));
    appendResult('Bolsas equivalentes (' + decimal.format(bagGrams) + ' g)', decimal.format(bags));
    appendResult('Costo estimado del café del mes', clp.format(bags * bagPrice));
    view.resultado.hidden = false;
    view['resultado-vacio'].hidden = true;
    view['nota-ejemplo'].hidden = !beforeExample;
    view.continuar.hidden = Boolean(beforeExample);
    view['continuar-nota'].hidden = Boolean(beforeExample);
    view.calcular.classList.add('is-secondary');
    view['resultado-titulo'].focus();
    view['estado-calculo'].textContent = view.cifra.textContent + ' ' + view['cifra-etiqueta'].textContent;
    saveDraft();
    if (event && !beforeExample) track('calculator_use');
  }

  view.volver.href = withOrigin(origin[source]?.[0] || 'index.html#C02');
  if (origin[source]) {
    view.volver.textContent = origin[source][1];
  }
  view.continuar.href = withOrigin(fromPortal ? origin.portal[0] : 'index.html?origen=calculadora#C04');
  if (fromPortal) {
    view.continuar.firstChild.textContent = 'Volver a mi pedido de reposición ';
    view['continuar-nota'].textContent = 'Puedes ajustar las cantidades en tu pedido antes de confirmarlo.';
  }

  if (offices && !selling && !fromPortal) fields.metodo.value = 'personas';
  restoreDraft();
  setupMode();
  for (const radio of modes) {
    radio.addEventListener('change', () => {
      leaveExample();
      selling = radio.value === 'venta';
      setupMode();
      saveDraft();
    });
  }
  fields.metodo.addEventListener('change', () => {
    leaveExample();
    setupMode();
    saveDraft();
  });
  form.addEventListener('input', () => {
    leaveExample();
    clearError();
    clearResult();
    saveDraft();
  });
  form.addEventListener('submit', calculate);
  function toggleExample() {
    if (beforeExample) {
      const previous = beforeExample;
      leaveExample();
      selling = previous.mode === 'venta';
      fields.metodo.value = previous.method;
      for (const field of numericFields) field.value = previous.values[field.name];
      setupMode();
      if (previous.calculated) calculate();
      return;
    }
    beforeExample = { ...snapshot(), calculated: Boolean(estimate) };
    view.ejemplo.textContent = 'Restaurar mis datos';
    view['ejemplo-guia'].textContent = 'Restaurar mis datos';
    fields.metodo.value = 'tazas';
    fields.tazas.value = selling ? 45 : 40;
    fields.dias.value = selling ? 26 : 22;
    fields.gramos.value = 8;
    fields.precio.value = 2000;
    fields.extras.value = selling ? 188 : 0;
    fields.costoBolsa.value = 55990;
    fields.pesoBolsa.value = 907;
    setupMode();
    calculate();
  }
  view.ejemplo.addEventListener('click', toggleExample);
  view['ejemplo-guia'].addEventListener('click', toggleExample);
  view.continuar.addEventListener('click', () => {
    if (beforeExample) return;
    if (estimate && fromPortal) remember('marley_calculadora_reposicion_v1', { ...estimate, created: Date.now() });
    if (estimate && !fromPortal) remember(handoffKey, { daily: estimate.daily, created: Date.now() });
    track(fromPortal ? 'calculator_reorder' : 'calculator_to_quote');
  });
})();
