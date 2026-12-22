// Only one dock panel can be active, including in a downloaded canvas.
function setupDock(onChange = () => {}) {
  let active = null;
  function setOpen(button, panel, open) {
    active = open ? {button, panel} : null;
    button.setAttribute('aria-expanded', String(open));
    button.classList.toggle('is-open', open);
    panel.classList.toggle('is-open', open);
    panel.inert = !open;
    onChange();
  }
  function closeAllPopovers() {
    if (active) setOpen(active.button, active.panel, false);
  }
  for (const button of document.querySelectorAll('.floating-dock button[aria-controls]')) {
    const panel = document.getElementById(button.getAttribute('aria-controls'));
    button.setAttribute('aria-expanded', 'false');
    panel.inert = true;
    button.addEventListener('click', event => {
      const wasOpen = active?.button === button;
      closeAllPopovers();
      if (wasOpen) return;
      setOpen(button, panel, true);
      if (event.detail === 0) panel.querySelector('button:enabled, a[href]')?.focus();
    });
  }
  document.addEventListener('click', event => {
    if (!active || active.button.contains(event.target)) return;
    if (!active.panel.contains(event.target) || event.target.closest('a')) closeAllPopovers();
  });
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || !active) return;
    const {button} = active;
    closeAllPopovers();
    button.focus();
    if (button.id === 'btnAuthor') event.stopPropagation();
  });
  return closeAllPopovers;
}
