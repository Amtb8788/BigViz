// Line icons (24 x 24, stroke = currentColor). icon('home') -> <svg>.

const P = {
  home: 'M3 11.5 12 4l9 7.5M5.5 9.8V20h13V9.8M10 20v-5.5h4V20',
  camera: 'M3 8h11v8.5H3zM14 11l6.5-3.4v9.3L14 13.6M6 5.2h5',
  device: 'M5 5h14v10H5zM9 19h6M12 15v4M8.5 9.8h2l1.3-2 1.6 4 1.1-2h1',
  floors: 'm12 3 9 4.6-9 4.6-9-4.6zM3 12l9 4.6 9-4.6M3 16.3 12 21l9-4.7',
  walk: 'M12.6 5.2a1.6 1.6 0 1 0 0-.1M9 21l2.4-6.4L8.8 12l1.5-4 3.4.6 1.5 2.9 2.8.9M7 12.4l1.2-3.1 2.1-1.2M12.3 13.8 15 16.6l.9 4.4',
  auto: 'M12 7.4a4.6 4.6 0 1 0 .1 0M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M12 10.6v1.6l1.2.8',
  film: 'M4 5h16v14H4zM8 5v14M16 5v14M4 9.6h4M4 14.4h4M16 9.6h4M16 14.4h4',
  sun: 'M12 8a4 4 0 1 0 .1 0M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M18.7 5.3l-1.4 1.4M6.7 17.3l-1.4 1.4',
  moon: 'M19.5 14.2A8 8 0 0 1 9.8 4.5a8 8 0 1 0 9.7 9.7z',
  sliders: 'M4 7h9M17 7h3M15 4.8v4.4M4 12h3M11 12h9M9 9.8v4.4M4 17h8M16 17h4M14 14.8v4.4',
  panels: 'M3.5 4.5h17v15h-17zM9 4.5v15M15 4.5v15M3.5 11H9M15 13h5.5',
  full: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5',
  help: 'M12 3.2a8.8 8.8 0 1 0 .1 0M9.6 9.5a2.5 2.5 0 1 1 3.6 2.4c-.8.4-1.2.9-1.2 1.9M12 16.6v.3',
  hide: 'M3 12s3.4-6 9-6 9 6 9 6-3.4 6-9 6-9-6-9-6zM12 9.4a2.6 2.6 0 1 0 .1 0M4.5 4l15 16',
  header: 'M3.5 4.5h17v15h-17zM3.5 9h17M10 6.8h4',
  alert: 'M12 4 21 19.5H3zM12 10v4.4M12 16.8v.3',
  people: 'M9 11.2a3.2 3.2 0 1 0-.1 0M3.2 19.5c.4-3.6 2.7-5.4 5.8-5.4s5.4 1.8 5.8 5.4M15.6 11a2.7 2.7 0 1 0-1-5.2M17 14.2c2.1.5 3.4 2.2 3.8 5.3',
  truck: 'M2.8 6.5h11v10h-11zM13.8 10h4l3 3.2v3.3h-7M7 19a1.9 1.9 0 1 0-.1 0M17 19a1.9 1.9 0 1 0-.1 0',
  wifi: 'M3.5 9.4c5-4.4 12-4.4 17 0M6.6 12.9c3.2-2.7 7.6-2.7 10.8 0M9.6 16.2c1.5-1.1 3.3-1.1 4.8 0M12 19.3v.2',
  play: 'M7 4.8 19 12 7 19.2z',
  pause: 'M8 5v14M16 5v14',
  stop: 'M6 6h12v12H6z',
  close: 'm6 6 12 12M18 6 6 18',
  down: 'm6 9.5 6 6 6-6',
  target: 'M12 5a7 7 0 1 0 .1 0M12 2.5v5M12 16.5v5M2.5 12h5M16.5 12h5',
  follow: 'M12 9.4a2.6 2.6 0 1 0 .1 0M4 9V5h4M16 5h4v4M20 15v4h-4M8 19H4v-4',
  left: 'm15 5-7 7 7 7',
  right: 'm9 5 7 7-7 7'
}

/** @param {keyof typeof P} name */
export function icon(name) {
  const t = document.createElement('template')
  t.innerHTML = `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${P[name] || P.device}"/></svg>`
  return t.content.firstChild
}
