const paths = {
  book: '<path d="M12 6c-3-2-7-2-10-1v14c3-1 7-1 10 1 3-2 7-2 10-1V5c-3-1-7-1-10 1Zm0 0v14"/>',
  download: '<path d="M12 3v12m-5-5 5 5 5-5M3 15v4q0 2 2 2h14q2 0 2-2v-4"/>',
  timer: '<circle cx="12" cy="14" r="8"/><path d="M10 2h4m-2 4V2m6 6 1.5-1.5M12 14l2.5-3.5"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 6v6l3 2"/>',
  play: '<path d="M6 4v16l13-8Z" fill="currentColor"/>',
  pause: '<path d="M6 5h3v14H6zm9 0h3v14h-3z" fill="currentColor"/>',
  step: '<path d="M5 5v14l10-7Z" fill="currentColor"/><path d="M19 5v14" stroke-width="2.5"/>',
  reset: '<path d="M3 4v6h6m-6 0a9 9 0 1 1 1.9 8"/>',
  expand: '<path d="M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6"/>',
  shrink: '<path d="M9 3v6H3m18 0h-6V3m0 18v-6h6M3 15h6v6"/>',
  sliders: '<path d="M3 6h3m4 0h11M3 12h11m4 0h3M3 18h5m4 0h9"/><circle cx="8" cy="6" r="2"/><circle cx="16" cy="12" r="2"/><circle cx="10" cy="18" r="2"/>',
  shield: '<path d="M12 2c3 2 6 3 8 3v6c0 6-4 9-8 11-4-2-8-5-8-11V5c2 0 5-1 8-3Z"/><path d="m8.5 12 2.4 2.4 4.8-5"/>',
  demon: '<path d="M3 3q3 3 6 2a10 10 0 0 1 6 0q3 1 6-2 0 4-1.8 6a8 8 0 1 1-14.4 0Q3 7 3 3Z"/><path d="m8.5 11 1.2 1m5.8-1-1.2 1m-4.8 3q2.5 2.3 5 0"/>',
  lock: '<rect x="4" y="10" width="16" height="11" rx="2.5"/><path d="M7 10V7a5 5 0 0 1 10 0v3"/>',
  unlock: '<rect x="4" y="10" width="16" height="11" rx="2.5"/><path d="M7 10V7a5 5 0 0 1 10-1"/>',
  right: '<path d="m9 6 6 6-6 6"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  pass: '<circle cx="12" cy="12" r="9"/><path d="m8 12 2.7 2.7L16 9"/>',
  review: '<circle cx="12" cy="12" r="9"/><path d="M12 7v6m0 3v.1"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  grow: '<path d="M14 4h6v6m0-6-6.5 6.5M10 20H4v-6m0 6 6.5-6.5"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-9v.3"/>'
}

export function icon(name) {
  return `<svg class="icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${paths[name]}</svg>`
}
