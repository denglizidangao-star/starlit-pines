const paths: Record<string, string> = {
  brand:
    '<path d="m12 1 1.9 7.2 6.3-3.3-4.3 6.2 6.7 2-7.1 1.1 2.4 6.6-5.3-4.7-3 6.4.1-7.2-7.2 1.2 5.9-4.5-5.3-4.7 6.9 1.9Z"/><path d="m12 5 .5 7.4 4.7-1.7-4.7 1.7-3.2 3.9 3.2-3.9Z"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.7 9.2a2.4 2.4 0 1 1 4.1 1.7c-1.4 1-1.8 1.2-1.8 2.8m0 2.9h.01"/>',
  expand: '<path d="M8 4H4v4m12-4h4v4M4 16v4h4m12-4v4h-4"/>',
  sliders:
    '<path d="M3 6h5m4 0h9M3 12h10m4 0h4M3 18h3m4 0h11"/><circle cx="10" cy="6" r="2"/><circle cx="15" cy="12" r="2"/><circle cx="8" cy="18" r="2"/>',
  tree: '<path d="m12 2-5 7h3l-5 6h3l-4 4h16l-4-4h3l-5-6h3Zm0 17v3"/>',
  nebula:
    '<path d="m9 4 1.5 4.5L15 10l-4.5 1.5L9 16l-1.5-4.5L3 10l4.5-1.5ZM18 12l1.2 3.8L23 17l-3.8 1.2L18 22l-1.2-3.8L13 17l3.8-1.2Z"/>',
  imageplus:
    '<path d="M14 4H5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h13a2 2 0 0 0 2-2v-7M3 17l5-5 4 4 3-3 5 5M19 2v7m-3.5-3.5h7"/><circle cx="8" cy="8.5" r="1.3"/>',
  hand: '<path d="M8 12V6a1.35 1.35 0 0 1 2.7 0v5-7a1.35 1.35 0 0 1 2.7 0v7-6a1.35 1.35 0 0 1 2.7 0v7-4a1.35 1.35 0 0 1 2.7 0v6c0 4.5-2.1 7.4-6.5 7.4-2.3 0-3.8-1-5.3-3.1l-3.5-5a1.5 1.5 0 0 1 2.2-1.9L8 14Z"/>',
  lock: '<rect x="5" y="10" width="14" height="11" rx="2.5"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
  drag: '<path d="M3 12h18M6 9l-3 3 3 3m12-6 3 3-3 3M12 3v18m-3-15 3-3 3 3m-6 12 3 3 3-3"/>',
  mouse: '<rect x="6" y="2" width="12" height="20" rx="6"/><path d="M12 6v4"/>',
  pointer: '<path d="m5 3 14 10-7 1-3 7Z"/>',
  minus: '<path d="M6 12h12"/>',
  plus: '<path d="M5 12h14m-7-7v14"/>',
  trash: '<path d="M3 6h18m-16 0 1 15h12l1-15M9 6V3h6v3m-5 4v7m4-7v7"/>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>',
}
export function installIcons() {
  for (const el of document.querySelectorAll<HTMLElement>('[data-icon]')) {
    el.innerHTML =
      '<svg viewBox="0 0 24 24" aria-hidden="true">' +
      paths[el.dataset.icon!] +
      '</svg>'
  }
}
