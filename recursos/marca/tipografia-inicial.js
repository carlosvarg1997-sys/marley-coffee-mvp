(() => {
  const root = document.documentElement;
  if (/^#R[01]\d(?:\?|$)/.test(location.hash)) {
    root.dataset.mcEntry = 'crm';
    root.dataset.mcCrmPending = '';
    setTimeout(() => { delete root.dataset.mcCrmPending; }, 1400);
  }
  root.dataset.mcCopy = 'system';
  root.dataset.mcTitle = 'system';
  if (!document.fonts?.load) return;

  root.dataset.mcTypePending = '';
  const families = [
    { property: 'mcTitle', face: '500 24px Festivo', loaded: false },
    { property: 'mcCopy', face: '400 16px Fabriga', loaded: false },
  ];
  let deadline;
  const timeout = new Promise(resolve => { deadline = setTimeout(resolve, 400); });
  const fonts = Promise.allSettled(families.map(async family => {
    const faces = await document.fonts.load(family.face);
    family.loaded = faces.some(face => face.status === 'loaded');
  }));

  // Pick once before revealing text. A late download only helps a future visit.
  window.marleyTypographyReady = Promise.race([fonts, timeout]).then(() => {
    clearTimeout(deadline);
    families.forEach(({ property, loaded }) => {
      root.dataset[property] = loaded ? 'brand' : 'system';
    });
    delete root.dataset.mcTypePending;
  });
})();
