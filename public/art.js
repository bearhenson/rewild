export function token(critter) {
  return `<img class="token" src="./assets/art/${critter.art}.webp" alt="" decoding="sync" width="320" height="320" draggable="false">`;
}

export function terrainToken(kind) {
  const shapes = {
    dry: '<path d="m8 38 12-6 10 10 9-15 17 8m-27 7-6 16m16-31-4-15" fill="none" stroke="#7e5f3e" stroke-width="4" stroke-linecap="round"/>',
    debris: '<path d="m12 20 13-9 8 5 16-3 6 20-8 22-28-5-8-17Z" fill="#d6d2bd" stroke="#5c6256" stroke-width="3"/><path d="m18 25 28 17m-27 0 27-17m-21-13 8 4-3 13" fill="none" stroke="#5c6256" stroke-width="3"/>',
    channel: '<path d="M13 13h8v43h-8m30-43h8v43h-8" fill="#71959b" stroke="#365c65" stroke-width="3"/><path d="M7 22h50v10H7Zm0 17h50v10H7Z" fill="#b4ccce" stroke="#365c65" stroke-width="3"/>'
  };
  return `<svg class="token" viewBox="0 0 64 64" aria-hidden="true" focusable="false">${shapes[kind] ?? ''}</svg>`;
}
