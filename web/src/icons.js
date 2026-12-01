const paths = {
  book: '<path d="M3 5c3-1 6-.7 9 1.8C15 4.3 18 4 21 5v14c-3-1-6-.7-9 1.5C9 18.3 6 18 3 19zM12 7v13"/>',
  pin: '<path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0z"/><circle cx="12" cy="10" r="2.2"/>',
  users: '<circle cx="9" cy="8" r="3"/><path d="M2 20c.4-4 2.9-6.2 7-6.2s6.5 2.2 7 6.2m-.5-14.5a3 3 0 0 1 0 5.8m2 2.8c2.7.7 4 2.7 4.2 5.4"/>',
  person: '<circle cx="12" cy="8" r="3.4"/><path d="M4.5 20c.5-4.2 3.3-6.1 7.5-6.1s7 1.9 7.5 6.1"/>',
  play: '<path fill="currentColor" stroke="none" d="M6 3.7c0-.6.7-1 1.2-.7l13 8.3c.5.3.5 1.1 0 1.4l-13 8.2c-.5.4-1.2 0-1.2-.7z"/>',
  left: '<path d="M20 12H4m7-7-7 7 7 7"/>', right: '<path d="M4 12h16m-7-7 7 7-7 7"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>', check: '<path d="m4 12 5 5L20 6"/>',
  menu: '<path d="M3 7h18M3 12h18M3 17h18"/>', flag: '<path d="M5 21V3c5-3 9 4 14 0v10c-6 3-9-3-14 0"/>',
  camera: '<path d="M3 7h4l1.5-3h7L17 7h4v13H3z"/><circle cx="12" cy="13" r="3.8"/>',
  home: '<path d="m2 11 10-8 10 8M5 9v12h14V9"/>',
  turnLeft: '<path d="M5 10a8 8 0 1 1 .8 7M5 4v6h6"/>',
  turnRight: '<path d="M19 10a8 8 0 1 0-.8 7M19 4v6h-6"/>',
  layers: '<path d="m3 9 9-5 9 5-9 5-9-5Zm0 6 9 5 9-5"/>',
};
export function paintIcons(root = document) {
  for (const el of root.querySelectorAll('[data-icon]')) {
    el.innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' + paths[el.dataset.icon] + '</svg>';
  }
}
