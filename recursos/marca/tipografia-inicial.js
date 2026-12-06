(() => {
  const root = document.documentElement;
  if (/^#R[01]\d(?:\?|$)/.test(location.hash)) {
    root.dataset.mcEntry = 'crm';
    root.dataset.mcCrmPending = '';
    setTimeout(() => { delete root.dataset.mcCrmPending; }, 1400);
  }
  if (!document.fonts?.load) return;

  root.dataset.mcTypePending = '';
  let settled = false;
  const reveal = () => {
    if (settled) return;
    settled = true;
    delete root.dataset.mcTypePending;
  };
  const deadline = setTimeout(reveal, 1500);
  const waitFonts = async () => {
    if (document.readyState === 'loading') {
      await new Promise(resolve => document.addEventListener('DOMContentLoaded', resolve, { once: true }));
    }
    await document.fonts.load('500 24px "Festivo"').catch(() => []);
    await document.fonts.ready;
  };
  window.marleyTypographyReady = Promise.race([
    waitFonts(),
    new Promise(resolve => setTimeout(resolve, 1500)),
  ]).then(() => {
    clearTimeout(deadline);
    reveal();
  });
})();
