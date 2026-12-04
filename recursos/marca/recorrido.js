(() => {
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const mobile = matchMedia('(max-width: 1100px)');
  const initialized = new WeakSet();
  const sections = new Set(['condiciones', 'negocios', 'insumos', 'servicios']);
  let activeSection = '';
  let sectionFromURL = new URLSearchParams(location.search).get('seccion');
  let processStep = 0;
  let scheduleProcessScroll;
  let introPlayed = false;
  let endIntro;
  try { if (sessionStorage.getItem('marley.movimiento') === 'off') document.documentElement.dataset.motion = 'off'; } catch (_) { /* preferencia del sistema disponible */ }

  const canAnimate = () => !motion.matches && document.documentElement.dataset.motion !== 'off';
  const replay = (node, name, frames, duration) => {
    if (!canAnimate() || !node?.animate) return;
    node.getAnimations().filter(animation => animation.id === name).forEach(animation => animation.cancel());
    node.animate(frames, { id: name, duration, easing: 'cubic-bezier(.2,.7,.2,1)' });
  };
  const reveal = node => replay(node, 'marley-paso', [
    { opacity: .65, transform: 'translateY(8px)' },
    { opacity: 1, transform: 'translateY(0)' }
  ], 240);
  const confirmChange = node => replay(node, 'marley-cambio', [
    { backgroundColor: '#fff3bf' }, { backgroundColor: 'transparent' }
  ], 420);

  function writeIntro(root) {
    const plot = root.querySelector('#ux-hero-title');
    if (introPlayed || !canAnimate() || !plot || plot.children.length) return;
    const full = plot.textContent.trim();
    if (!full) return;
    introPlayed = true;

    const spoken = document.createElement('span');
    spoken.className = 'mc-solo-lectura';
    spoken.textContent = full;
    const visual = document.createElement('span');
    visual.setAttribute('aria-hidden', 'true');
    let index = 0;
    const duration = 720;
    const gap = duration / Math.max(1, Array.from(full).length);
    for (const word of full.split(/(\s+)/)) {
      if (!word.trim()) {
        visual.append(word);
        continue;
      }
      const line = document.createElement('span');
      line.className = 'mc-escritura-palabra';
      for (const letter of word) {
        const cell = document.createElement('span');
        cell.className = 'mc-escritura-letra';
        cell.style.setProperty('--mc-letra', Math.round(index++ * gap) + 'ms');
        cell.textContent = letter;
        line.append(cell);
      }
      visual.append(line);
    }
    plot.replaceChildren(spoken, visual);
    plot.dataset.mcEscritura = 'true';
    const finish = () => {
      if (plot.contains(visual)) plot.textContent = full;
      delete plot.dataset.mcEscritura;
      if (endIntro === finish) endIntro = undefined;
    };
    endIntro = finish;
    setTimeout(finish, duration + 120);
  }

  function mountProcess(process) {
    if (initialized.has(process)) return;
    initialized.add(process);
    const group = process.querySelector('.mc-proceso-opciones');
    const buttons = [...group.querySelectorAll('[data-mc-paso]')];
    const cards = [...process.querySelectorAll('[data-mc-ficha]')];
    const controls = process.querySelector('.mc-proceso-controles');
    const previous = controls.querySelector('[data-mc-anterior]');
    const next = controls.querySelector('[data-mc-siguiente]');
    const status = controls.querySelector('[data-mc-estado]');
    const last = buttons.length - 1;
    let frame = 0;
    let jumpTarget = null;
    let jumpTimeout;

    function select(index) {
      if (index === processStep && process.dataset.mcListo) return;
      processStep = index;
      cards.forEach((card, i) => { card.classList.toggle('is-current', i === index); });
      buttons.forEach((button, i) => button.setAttribute('aria-pressed', i === index ? 'true' : 'false'));
      previous.setAttribute('aria-disabled', String(index === 0));
      next.setAttribute('aria-disabled', String(index === last));
      status.textContent = 'Paso ' + (index + 1) + ' de ' + cards.length;
    }

    function followScroll() {
      frame = 0;
      if (!process.isConnected) return;
      const readingLine = innerHeight * .55;
      const index = cards.findIndex(card => {
        const box = card.getBoundingClientRect();
        return box.top <= readingLine && box.bottom > readingLine;
      });
      if (index < 0 || (jumpTarget !== null && jumpTarget !== index)) return;
      jumpTarget = null;
      select(index);
    }
    scheduleProcessScroll = (manual = false) => {
      if (manual) jumpTarget = null;
      if (!frame && process.isConnected) frame = requestAnimationFrame(followScroll);
    };
    const jump = index => {
      const target = cards[index];
      if (!target) return;
      jumpTarget = index;
      select(index);
      target.scrollIntoView({ block: 'start', behavior: canAnimate() ? 'smooth' : 'instant' });
      clearTimeout(jumpTimeout);
      jumpTimeout = setTimeout(() => {
        jumpTarget = null;
        if (process.isConnected) scheduleProcessScroll();
      }, 700);
    };

    group.hidden = false;
    controls.hidden = false;
    select(processStep);
    process.dataset.mcListo = 'true';
    process.addEventListener('click', event => {
      const control = event.target.closest('button');
      if (!control || !process.contains(control)) return;
      if (control === previous && processStep > 0) jump(processStep - 1);
      if (control === next && processStep < last) jump(processStep + 1);
      if (control.hasAttribute('data-mc-paso')) jump(Number(control.dataset.mcPaso));
    });
    group.addEventListener('keydown', event => {
      const current = buttons.indexOf(event.target);
      if (current < 0) return;
      const index = { ArrowRight: Math.min(current + 1, last), ArrowLeft: Math.max(0, current - 1), Home: 0, End: last }[event.key];
      if (index == null) return;
      event.preventDefault();
      buttons[index].focus({ preventScroll: true });
      jump(index);
    });
    scheduleProcessScroll();
  }

  function selectSection(id) {
    activeSection = sections.has(id) ? id : '';
    document.querySelectorAll('.m5-top nav a[data-a="anchor"]').forEach(link => {
      if (link.dataset.v === activeSection) link.setAttribute('aria-current', 'location');
      else if (link.getAttribute('aria-current') === 'location') link.removeAttribute('aria-current');
    });
  }

  function mountRail(track, controls, itemName) {
    if (!track || initialized.has(track)) return;
    const cards = [...track.children];
    if (!cards.length || !controls) return;
    initialized.add(track);
    const previous = controls.querySelector('[data-mc-maquina-anterior]');
    const next = controls.querySelector('[data-mc-maquina-siguiente]');
    const status = controls.querySelector('[data-mc-maquina-estado]');
    let active = 0;
    let pending = 0;
    const offset = card => Math.min(track.scrollWidth - track.clientWidth, card.offsetLeft - cards[0].offsetLeft);
    function sync() {
      const max = track.scrollWidth - track.clientWidth;
      controls.hidden = max <= 2;
      if (controls.hidden) return;
      const left = track.scrollLeft;
      active = cards.reduce((best, card, index) =>
        Math.abs(offset(card) - left) < Math.abs(offset(cards[best]) - left) ? index : best, 0);
      previous.disabled = active === 0;
      next.disabled = left >= max - 2;
      const message = (itemName === 'Producto' && next.disabled ? 'Fin de los productos' : itemName + ' ' + (active + 1) + ' de ' + cards.length);
      if (status.textContent !== message) status.textContent = message;
    }
    const move = direction => {
      const nextIndex = Math.min(cards.length - 1, Math.max(0, active + direction));
      const control = direction > 0 ? next : previous;
      if ((nextIndex === 0 || nextIndex === cards.length - 1) && document.activeElement === control) track.focus({ preventScroll: true });
      track.scrollTo({ left: offset(cards[nextIndex]), behavior: canAnimate() ? 'smooth' : 'instant' });
    };
    previous.addEventListener('click', () => move(-1));
    next.addEventListener('click', () => move(1));
    track.addEventListener('scroll', () => {
      if (!pending) pending = requestAnimationFrame(() => { pending = 0; sync(); });
    }, { passive: true });
    if ('ResizeObserver' in window) {
      const resize = new ResizeObserver(() => {
        if (track.isConnected) sync();
        else resize.disconnect();
      });
      resize.observe(track);
    }
    sync();
  }

  function mountEntries(root) {
    if (!('IntersectionObserver' in window)) return;
    const entries = [...root.querySelectorAll('[data-mc-entrada]')].filter(node => !initialized.has(node));
    if (!entries.length) return;
    const observer = new IntersectionObserver(items => {
      items.forEach(({target, isIntersecting}) => {
        if (!target.isConnected || isIntersecting) observer.unobserve(target);
        if (!isIntersecting) return;
        replay(target, 'marley-entrada', [
          { opacity: .55, transform: `translateX(${target.closest('#mc-paso-carga') ? '15px' : '-15px'})` },
          { opacity: 1, transform: 'translateX(0)' }
        ], 420);
      });
    }, { threshold: .23 });
    entries.forEach(node => { initialized.add(node); observer.observe(node); });
  }

  function mountMachineDetails(root) {
    const region = root.querySelector('#mc-compara-lista');
    if (!region || region.dataset.mcDetalle) return;
    region.dataset.mcDetalle = 'true';
    const D = window.M4D;
    const esc = window.M4UI.esc;
    const dialog = document.createElement('dialog');
    const motionControl = '<button type="button" class="mc-motion-choice" data-mc-motion>Reducir movimiento</button>';
    dialog.className = 'mc-maquina-detalle';
    dialog.setAttribute('aria-labelledby', 'mc-maquina-titulo');
    region.closest('.mc-compare-media').after(dialog);
    let opener;
    let machine;
    let business;

    function showScene() {
      const offer = D.BUSINESS[business];
      const label = business === 'OCS' ? 'tu oficina' : business === 'Conveniencia' ? 'tu tienda' : business === 'Eventos o catering' ? 'tu evento' : 'tu ' + business.toLowerCase();
      const shot = D.SCENES[offer.scene];
      const featuredHotel = business === 'Hotel' && machine === 'pods';
      const title = dialog.querySelector('#mc-maquina-escena');
      title.textContent = 'Así se vería en ' + label;
      const zone = dialog.querySelector('.mc-maquina-pantalla');
      zone.querySelector('video')?.pause();
      const still = shot.stillOnly || !canAnimate();
      const scene = featuredHotel
        ? '<img src="recursos/fondos/hotel_pods_960.webp" alt="Máquina Pods en una habitación de hotel" loading="lazy">'
        : '';
      zone.innerHTML = scene + window.M5UI.film(offer.scene, {mode: 'loop', eager: true, widePoster: true, label: 'Escena referencial para ' + label});
      dialog.querySelector('.mc-maquina-contexto').textContent = shot.stillOnly ? 'Imagen referencial del rubro' : still ? 'Vista estática de la escena referencial' : 'Escena referencial del rubro';
      dialog.querySelectorAll('[data-mc-business]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.mcBusiness === business)));
      window.M5UI.mount(zone);
    }

    region.addEventListener('click', event => {
      const control = event.target.closest('[data-mc-machine-open]');
      if (!control) return;
      machine = control.dataset.mcMachineOpen;
      const model = D.MACHINES[machine];
      if (!model) return;
      opener = control;
      const options = D.BUSINESS_ORDER.filter(key => {
        const offer = D.BUSINESS[key];
        return offer.machine === machine || offer.alt.includes(machine) || model.fit.includes(key);
      });
      business = options[0];
      const cotizar = window.M4.get().proposal?.status === 'aceptada' ? '' : `<button type="button" class="m5-btn" data-mc-machine-select>Cotizar con ${esc(model.name)}</button>`;
      dialog.innerHTML = `<div class="mc-maquina-marco"><header><div><h2 id="mc-maquina-titulo" tabindex="-1">${esc(model.name)}</h2><p>${esc(model.kind)}</p></div><button type="button" data-mc-machine-close>Cerrar</button></header>
        <div class="mc-maquina-columnas"><div class="mc-maquina-resumen"><figure><img src="${esc(model.photo)}" alt="Máquina ${esc(model.name)}" width="640" height="480" decoding="async"></figure><div class="mc-maquina-descripcion"><p>${esc(model.line)}</p><dl><div><dt>Capacidad referencial</dt><dd>${esc(model.cupsTxt)}</dd></div><div><dt>Formato</dt><dd>${esc(model.format)}</dd></div><div><dt>Atención</dt><dd>${esc(model.staff)}</dd></div></dl></div></div>
        <section class="mc-maquina-ambiente" aria-labelledby="mc-maquina-escena"><h3 id="mc-maquina-escena"></h3><div class="mc-maquina-negocios" role="group" aria-label="Tipo de negocio">${options.map(key => `<button type="button" data-mc-business="${esc(key)}">${esc(key === 'OCS' ? 'Oficinas' : key)}</button>`).join('')}</div><div class="mc-maquina-pantalla"></div><p class="mc-maquina-contexto"></p></section></div>
        <footer>${cotizar}<button type="button" class="mc-btn mc-btn--sec" data-mc-machine-products>Ver el café y los insumos</button>${motionControl}</footer></div>`;
      syncMotionButtons(dialog);
      dialog.showModal();
      showScene();
      dialog.querySelector('#mc-maquina-titulo').focus({ preventScroll: true });
    });
    dialog.addEventListener('click', event => {
      if (event.target === dialog || event.target.closest('[data-mc-machine-close]')) dialog.close();
      const button = event.target.closest('[data-mc-business]');
      if (button && button.dataset.mcBusiness !== business) {
        business = button.dataset.mcBusiness;
        showScene();
        reveal(dialog.querySelector('.mc-maquina-pantalla'));
      }
      if (event.target.closest('[data-mc-machine-select]')) {
        const M = window.M4;
        if (M.get().proposal?.status === 'aceptada') return;
        opener = null;
        dialog.close();
        M.prepareMachineQuote(machine, business);
        window.M9Catalog.finishExploration({ skipProducts: true, target: 'C05' });
        return;
      }
      if (event.target.closest('[data-mc-machine-products]')) {
        opener = null;
        dialog.close();
        root.querySelector('#mc-pack-heading')?.setAttribute('tabindex', '-1');
        root.querySelector('#mc-pack-heading')?.focus({ preventScroll: true });
        root.querySelector('#insumos')?.scrollIntoView({ block: 'start', behavior: canAnimate() ? 'smooth' : 'instant' });
        selectSection('insumos');
      }
    });
    dialog.addEventListener('close', () => {
      dialog.querySelector('video')?.pause();
      dialog.querySelector('.mc-maquina-pantalla')?.replaceChildren();
      window.M5UI.mount(root);
      opener?.focus({ preventScroll: true });
    });
    dialog.addEventListener('marley:motion', () => { if (dialog.open) showScene(); });
    if (!root.querySelector('.mc-home-recursos [data-mc-motion]')) root.querySelector('.mc-home-recursos')?.insertAdjacentHTML('beforeend', motionControl);
    syncMotionButtons(root);
  }

  function syncMotionButtons(root = document) {
    root.querySelectorAll('[data-mc-motion]').forEach(button => {
      button.setAttribute('aria-pressed', String(!canAnimate()));
      button.hidden = motion.matches;
    });
  }

  function mount(root) {
    if (root && window.MarleyCalculadoraContexto) {
      const office = window.M4?.get()?.answers?.negocio === 'OCS';
      root.querySelectorAll('a[href*="calculadora.html"]').forEach(anchor => {
        const href = anchor.getAttribute('href');
        const next = window.MarleyCalculadoraContexto.link(href, { office });
        if (next !== href) anchor.setAttribute('href', next);
      });
    }
    if (root && document.body.dataset.current === 'C05' && !window.M4?.STATIC) {
      mountRail(root.querySelector('#cmp-deck'), root.querySelector('.cmp-deck-controls'), 'Producto');
      syncMotionButtons(root);
    }
    if (!root || document.body.dataset.current !== 'C02' || window.M4?.STATIC) {
      activeSection = '';
      return;
    }
    const process = root.querySelector('[data-mc-proceso]');
    if (process) mountProcess(process);
    mountRail(root.querySelector('#mc-compara-lista'), root.querySelector('.mc-compara-controles'), 'Máquina');
    mountRail(root.querySelector('#mc-pack-lista'), root.querySelector('.mc-pack-controles'), 'Producto');
    mountMachineDetails(root);
    mountEntries(root);
    selectSection(activeSection);
    if (!root.querySelector('.mc-pack-showcase')) return;
    const id = sectionFromURL;
    sectionFromURL = null;
    if (sections.has(id)) {
      introPlayed = true;
      requestAnimationFrame(() => {
        const section = document.getElementById(id);
        if (!section || document.body.dataset.current !== 'C02') return;
        for (let panel = section.closest('details'); panel; panel = panel.parentElement?.closest('details')) panel.open = true;
        const heading = section.querySelector('h2,summary') || section;
        heading.tabIndex = -1;
        heading.focus({ preventScroll: true });
        selectSection(id);
        section.scrollIntoView({ behavior: 'instant', block: 'start' });
      });
    } else if (!id) writeIntro(root);
  }

  function refreshMotion() {
    if (!canAnimate()) endIntro?.();
    syncMotionButtons();
    document.querySelector('.mc-maquina-detalle[open]')?.dispatchEvent(new Event('marley:motion'));
    window.M5UI?.mount(document.getElementById('app'));
  }
  motion.addEventListener('change', refreshMotion);
  mobile.addEventListener('change', () => {
    if (!mobile.matches) document.querySelectorAll('.ux-mobile-nav[open]').forEach(menu => { menu.open = false; });
  });
  document.addEventListener('click', event => {
    if (event.target.closest('[data-mc-motion]') && !motion.matches) {
      document.documentElement.dataset.motion = canAnimate() ? 'off' : 'on';
      try { sessionStorage.setItem('marley.movimiento', document.documentElement.dataset.motion); } catch (_) { /* solo aplica a esta página */ }
      refreshMotion();
    }
    const menu = document.querySelector('.r7-aire-secondary[open]');
    if (menu && (!menu.contains(event.target) || event.target.closest('a'))) menu.open = false;
    if (!event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey &&
        event.target.closest('.m5-brand[data-go="C02"]') && document.body.dataset.current === 'C02') {
      selectSection('');
      const heading = document.getElementById('ux-hero-title');
      if (heading) {
        heading.tabIndex = -1;
        heading.focus({ preventScroll: true });
      }
      window.scrollTo({ top: 0, behavior: canAnimate() ? 'smooth' : 'instant' });
    }
  });
  document.addEventListener('keydown', event => {
    const menu = document.querySelector('.r7-aire-secondary[open]');
    if (menu && event.key === 'Escape') {
      event.preventDefault();
      menu.open = false;
      menu.querySelector('summary')?.focus();
    }
  });

  window.MarleyRecorrido = { mount, selectSection, reveal, confirmChange };
  window.addEventListener('scroll', () => scheduleProcessScroll?.(), { passive: true });
  window.addEventListener('resize', () => scheduleProcessScroll?.());
  window.addEventListener('wheel', () => scheduleProcessScroll?.(true), { passive: true });
  window.addEventListener('touchmove', () => scheduleProcessScroll?.(true), { passive: true });
  mount(document.getElementById('app'));
})();
