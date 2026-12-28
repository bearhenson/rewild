const paths = [
'<path fill="#4696b0" d="M32 5C25 17 12 30 12 41a20 20 0 0 0 40 0C52 30 39 17 32 5Z"/><path fill="#a8dbe3" stroke="none" d="M27 25c-3 7-8 11-8 17a9 9 0 0 0 9 9c-6-7-2-17-1-26Z"/>',
'<path fill="#dc9e48" d="M13 29c0 15 7 25 19 30 12-5 19-15 19-30Z"/><path fill="#8c5936" d="M10 31c0-15 9-22 22-22s22 7 22 22Z"/><path fill="none" stroke="#c18a58" d="m17 18 13 12m0-17 15 17m-25 0 16-15m-5 15 16-12"/><path fill="none" stroke-width="5" d="m33 10 5-7"/>',
'<path fill="#dc8fa8" d="M32 20C18-5 4 12 16 28-10 32 6 51 23 43c-1 26 24 22 23 3 23 9 27-16 8-20C67 6 40-1 32 20Z" transform="translate(0 2) scale(.93)"/><circle cx="32" cy="33" r="8" fill="#edc367"/><path fill="none" stroke="#74414e" stroke-width="2" d="m32 21 0 24m-11-16 22 8m-19 5 16-18"/>',
'<path fill="#e8b844" stroke="#987220" d="m32 4 5 13 12-8-3 15 14 1-11 10 10 10-15 1 2 15-12-9-6 12-5-14-13 7 4-14-14-3 12-8-9-12 15 1Z"/><circle cx="32" cy="33" r="13" fill="#f5cf66" stroke="#987220"/>',
'<path fill="#ac7a50" d="m8 24 48 0-3 28H11Z"/><path fill="#76513a" d="m10 36 44 0-1 8H11Z"/><path fill="#cfaa74" d="M8 24q6-5 12-1t12-1q7-4 12 0t12 2l-1 7H9Z"/><path fill="none" stroke="#45633a" stroke-width="3" d="M33 24V12"/><path fill="#87a54e" d="M33 17Q20 17 21 7q11 0 12 10m0-3Q34 4 45 6q-1 10-12 10Z"/><circle cx="20" cy="46" r="2" fill="#d1a47d" stroke="none"/><circle cx="44" cy="33" r="2" fill="#76513a" stroke="none"/>',
'<path fill="#7d9b42" d="M29 52C5 47 8 23 28 7c15 16 20 37 1 45Z"/><path fill="#a4b55c" d="M23 54C21 33 35 21 59 19c1 23-12 39-36 35Z"/><path fill="none" stroke="#3f5e32" d="m17 60 30-29m-24 8 4-22"/>'
];
export function token(type) {
  return '<svg class="token" viewBox="0 0 64 64" aria-hidden="true" focusable="false"><g stroke="#483c2c" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + paths[type] + '</g></svg>';
}

export function visitors(water, seeds) {
  const names = [];
  if (seeds >= 4) names.push('songbirds');
  if (water >= 4 && seeds >= 4) names.push('a bee');
  if (seeds >= 8) names.push('a butterfly');
  if (water >= 8) names.push('a frog');
  if (water >= 12) names.push('a fish');
  if (water >= 12 && seeds >= 12) names.push('an otter', 'a dragonfly');
  return names;
}

export function terrainToken(kind) {
  const shapes = {
    dry: '<path d="m8 38 12-6 10 10 9-15 17 8m-27 7-6 16m16-31-4-15" fill="none" stroke="#7e5f3e" stroke-width="4" stroke-linecap="round"/>',
    debris: '<path d="m12 20 13-9 8 5 16-3 6 20-8 22-28-5-8-17Z" fill="#d6d2bd" stroke="#5c6256" stroke-width="3"/><path d="m18 25 28 17m-27 0 27-17m-21-13 8 4-3 13" fill="none" stroke="#5c6256" stroke-width="3"/>',
    channel: '<path d="M13 13h8v43h-8m30-43h8v43h-8" fill="#71959b" stroke="#365c65" stroke-width="3"/><path d="M7 22h50v10H7Zm0 17h50v10H7Z" fill="#b4ccce" stroke="#365c65" stroke-width="3"/>'
  };
  return `<svg class="token" viewBox="0 0 64 64" aria-hidden="true" focusable="false">${shapes[kind] ?? ''}</svg>`;
}
