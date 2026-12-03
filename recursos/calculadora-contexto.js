/* Mantiene el origen al entrar a la calculadora y al volver al recorrido. */
(() => {
  'use strict';
  const allowed = ['landing', 'utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_id', 'utm_term', 'gclid', 'fbclid', 'li_fat_id',
    'mc_source', 'mc_session', 'mc_phase', 'mc_variant', 'mc_assignment', 'mc_order', 'mc_query_id', 'mc_surface', 'mc_entry_surface',
    'mc_first_click_ms', 'mc_first_click_surface', 'test', 'qa', 'journey', 'journey_started_at'];
  const entry = new URLSearchParams(location.search);

  function link(href, { office = false } = {}) {
    const next = new URL(href, location.href);
    if (next.origin !== location.origin) return href;
    for (const key of allowed) {
      const value = entry.get(key);
      if (value && /^[\p{L}\p{N} ._~:-]{1,160}$/u.test(value) && !next.searchParams.has(key)) next.searchParams.set(key, value);
    }
    if (office) next.searchParams.set('contexto', 'oficina');
    return next.pathname + next.search + next.hash;
  }

  window.MarleyCalculadoraContexto = { link };
})();
