/* Registro de ayuda compartido por portal y CRM. Los casos y sus respuestas son locales. */
(() => {
  'use strict';

  const cuenta = s => s.customerCycle?.accountId || s.lead?.id || null;
  const lista = s => s.postventa?.ayudas || [];
  const porId = (s, id) => lista(s).find(caso => caso.id === id);
  const porPedido = (s, pedido) => lista(s).find(caso => caso.cuentaId === cuenta(s) && (caso.pedidoId || null) === (pedido || null));
  const ultimo = s => lista(s).filter(caso => caso.cuentaId === cuenta(s)).at(-1);
  const etiqueta = estado => ({ abierta: 'Recibida', tomada: 'En revisión', respondida: 'Respondida', resuelta: 'Resuelta' })[estado] || 'Recibida';

  function registrar(s, { pedido = null, motivo, detalle, entrada }, at) {
    const cuentaId = cuenta(s);
    if (!cuentaId) return null;
    let caso = porPedido(s, pedido);
    const antiguo = s.customerCycle?.supportCase;
    const vinculaAnterior = antiguo?.id && (antiguo.pedidoId === undefined || antiguo.pedidoId === pedido);
    const yaMigrado = antiguo?.id && porId(s, antiguo.id);
    const nuevo = !caso;
    if (!caso) {
      const clave = `CAS-${s.lead?.id || cuentaId}-${at.toString(36).toUpperCase()}-${lista(s).length + 1}`;
      const id = vinculaAnterior && !yaMigrado ? antiguo.id : clave;
      caso = { id, cuentaId, pedidoId: pedido, estado: 'abierta', motivo, resumen: detalle, ts: at, mensajes: [] };
      if (vinculaAnterior && !yaMigrado && antiguo.detail && antiguo.detail !== detalle) {
        caso.mensajes.push({ tipo: 'cliente', texto: antiguo.detail, entrada: 'portal', at: antiguo.at || at });
      }
      ((s.postventa ||= {}).ayudas ||= []).push(caso);
    }
    caso.id ||= `CAS-${s.lead?.id || cuentaId}-${(caso.ts || at).toString(36).toUpperCase()}-${lista(s).indexOf(caso) + 1}`;
    caso.mensajes ||= [];
    if (!nuevo && !caso.mensajes.length && caso.resumen && caso.resumen !== detalle) {
      caso.mensajes.push({ tipo: 'cliente', texto: caso.resumen, entrada: 'portal', at: caso.ts || at });
    }
    const anterior = caso.mensajes.at(-1);
    if (anterior?.tipo === 'cliente' && anterior.texto === detalle) return { caso, nuevo, repetido: true };
    Object.assign(caso, { motivo, resumen: detalle, estado: 'abierta', actualizadoAt: at });
    caso.mensajes.push({ tipo: 'cliente', texto: detalle, entrada, at });
    if (s.customerCycle) {
      const c = s.customerCycle;
      c.supportCase = { id: caso.id, type: motivo, detail: detalle, pedidoId: pedido, at: caso.ts || at };
      c.supportMensajes = caso.mensajes.filter(m => m.tipo === 'cliente').slice(1).map(m => ({ type: motivo, detail: m.texto, at: m.at }));
    }
    return { caso, nuevo, repetido: false };
  }

  function responder(s, id, texto, autor, at) {
    const caso = porId(s, id);
    if (!caso || !['abierta', 'tomada'].includes(caso.estado) || !texto.trim()) return false;
    caso.mensajes ||= [];
    caso.mensajes.push({ tipo: 'equipo', texto, autor, at });
    Object.assign(caso, { estado: 'respondida', respuesta: texto, actualizadoAt: at, responsable: autor });
    return true;
  }

  window.MarleyCasos = { registrar, responder, porId, porPedido, ultimo, etiqueta, cuenta };
})();
