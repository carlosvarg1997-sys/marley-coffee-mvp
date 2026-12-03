(() => {
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const mobile = matchMedia('(max-width: 1100px)');
  const initialized = new WeakSet();
  const sections = new Set(['condiciones', 'negocios', 'servicios']);
  let activeSection = '';
  let sectionFromURL = new URLSearchParams(location.search).get('seccion');
  let processStep = 0;
  let introPlayed = false;
  let endIntro;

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
    const plot = root.querySelector('.ux-hero-copy > p');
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

    function select(index, animate) {
      processStep = index;
      cards.forEach((card, i) => { card.hidden = i !== index; });
      buttons.forEach((button, i) => button.setAttribute('aria-pressed', i === index ? 'true' : 'false'));
      const moveFocus = (index === 0 && document.activeElement === previous) || (index === last && document.activeElement === next);
      previous.disabled = index === 0;
      next.disabled = index === last;
      status.textContent = 'Paso ' + (index + 1) + ' de ' + cards.length;
      if (moveFocus) buttons[index].focus({ preventScroll: true });
      if (animate) reveal(cards[index]);
    }

    group.hidden = false;
    controls.hidden = false;
    process.dataset.mcListo = 'true';
    select(processStep, false);
    process.addEventListener('click', event => {
      const control = event.target.closest('button');
      if (!control || !process.contains(control)) return;
      if (control === previous) select(Math.max(0, processStep - 1), true);
      if (control === next) select(Math.min(last, processStep + 1), true);
      if (control.hasAttribute('data-mc-paso') && Number(control.dataset.mcPaso) !== processStep) select(Number(control.dataset.mcPaso), true);
    });
    group.addEventListener('keydown', event => {
      const current = buttons.indexOf(event.target);
      if (current < 0) return;
      const index = { ArrowRight: Math.min(current + 1, last), ArrowLeft: Math.max(0, current - 1), Home: 0, End: last }[event.key];
      if (index == null) return;
      event.preventDefault();
      buttons[index].focus({ preventScroll: true });
      select(index, true);
    });
    if ('IntersectionObserver' in window && canAnimate()) {
      const observer = new IntersectionObserver(entries => {
        if (!entries.some(entry => entry.isIntersecting)) return;
        observer.disconnect();
        reveal(cards[processStep]);
      }, { threshold: .18 });
      observer.observe(process.querySelector('.mc-proceso-escenario'));
    }
  }

  function selectSection(id) {
    activeSection = sections.has(id) ? id : '';
    document.querySelectorAll('.m5-top nav a[data-a="anchor"]').forEach(link => {
      if (link.dataset.v === activeSection) link.setAttribute('aria-current', 'location');
      else if (link.getAttribute('aria-current') === 'location') link.removeAttribute('aria-current');
    });
  }

  function mountMachines(root) {
    const track = root.querySelector('#mc-compara-lista');
    if (!track || initialized.has(track)) return;
    const cards = [...track.querySelectorAll('.cmp-home-maquina')];
    const controls = root.querySelector('.mc-compara-controles');
    if (!cards.length || !controls) return;
    initialized.add(track);
    const previous = controls.querySelector('[data-mc-maquina-anterior]');
    const next = controls.querySelector('[data-mc-maquina-siguiente]');
    const status = controls.querySelector('[data-mc-maquina-estado]');
    let active = 0;
    let pending = 0;
    const offset = card => Math.min(track.scrollWidth - track.clientWidth, card.offsetLeft - cards[0].offsetLeft);
    function sync() {
      controls.hidden = track.scrollWidth - track.clientWidth <= 2;
      if (controls.hidden) return;
      const left = track.scrollLeft;
      active = cards.reduce((best, card, index) =>
        Math.abs(offset(card) - left) < Math.abs(offset(cards[best]) - left) ? index : best, 0);
      previous.disabled = active === 0;
      next.disabled = active === cards.length - 1;
      const message = 'Máquina ' + (active + 1) + ' de ' + cards.length;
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

  function mount(root) {
    if (!root || document.body.dataset.current !== 'C02' || window.M4?.STATIC) {
      activeSection = '';
      return;
    }
    const process = root.querySelector('[data-mc-proceso]');
    if (process) mountProcess(process);
    mountMachines(root);
    selectSection(activeSection);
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

  motion.addEventListener('change', () => { if (motion.matches) endIntro?.(); });
  mobile.addEventListener('change', () => {
    if (!mobile.matches) document.querySelectorAll('.ux-mobile-nav[open]').forEach(menu => { menu.open = false; });
  });
  document.addEventListener('click', event => {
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
  mount(document.getElementById('app'));
})();
