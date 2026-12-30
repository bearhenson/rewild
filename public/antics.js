// How each kind of critter plays when tickled. Every antic ends back at home.
// x: how far there is room to go sideways (negative is left); up: how far up; both in pixels.
const go = (x, y, rest = '') => ({ transform: `translate(${Math.round(x)}px,${Math.round(-y)}px) ${rest}` });
const ANTICS = {
  // Up and over in a loop-the-loop.
  fly: (x, up) => [go(0, 0), go(x * .35, up * .45, 'rotate(-14deg)'), go(x * .8, up * .3, 'rotate(12deg)'), go(x, up * .75, 'rotate(-120deg)'), go(x * .7, up, 'rotate(-220deg)'), go(x * .45, up * .6, 'rotate(-330deg)'), go(x * .2, up * .35, 'rotate(-372deg)'), go(0, 0, 'rotate(-360deg)')],
  // Two hops out, a somersault home.
  hop: (x, up) => [go(0, 0, 'scale(1.12,.8)'), go(x * .25, up * .6, 'scale(.92,1.12)'), go(x * .5, 0, 'scale(1.15,.78)'), go(x * .75, up * .6, 'scale(.92,1.12)'), go(x, 0, 'scale(1.18,.75)'), go(x * .5, up, `rotate(${x < 0 ? 180 : -180}deg)`), go(0, 0, `rotate(${x < 0 ? 360 : -360}deg) scale(1.16,.78)`), go(0, 0, `rotate(${x < 0 ? 360 : -360}deg)`)],
  // A wavy swim with a leap in the middle.
  swim: (x, up) => [go(0, 0), go(x * .3, up * .18, 'rotate(-12deg)'), go(x * .6, 0, 'rotate(12deg)'), go(x, up * .7, 'rotate(-24deg)'), go(x * .8, up * .1, 'rotate(20deg)'), go(x * .5, up * .2, 'rotate(-12deg)'), go(x * .2, 0, 'rotate(10deg)'), go(0, 0)],
  // Rolls away like a ball of wool, wobbles, rolls back.
  roll: x => [go(0, 0), go(x, 0, `rotate(${x < 0 ? -360 : 360}deg)`), go(x, 0, `rotate(${x < 0 ? -384 : 384}deg)`), go(x, 0, `rotate(${x < 0 ? -345 : 345}deg)`), go(0, 0)],
  // Stretches and bunches along like an inchworm.
  slink: x => [go(0, 0), go(x * .18, 0, 'scale(1.3,.78)'), go(x * .3, 0, 'scale(.82,1.16)'), go(x * .48, 0, 'scale(1.3,.78)'), go(x * .6, 0, 'scale(.82,1.16)'), go(x * .3, 0, 'scale(1.3,.78)'), go(0, 0, 'scale(.86,1.14)'), go(0, 0)],
  // Drifts up in pulses, then sinks.
  float: (x, up) => [go(0, 0, 'scale(1.16,.8)'), go(x * .15, up * .4, 'scale(.86,1.16)'), go(x * .2, up * .45, 'scale(1.14,.86)'), go(x * .3, up, 'scale(.86,1.16)'), go(x * .15, up * .9, 'rotate(10deg)'), go(-x * .1, up * .45, 'rotate(-10deg)'), go(0, 0)]
};

export function antic(kind, x, up) { return ANTICS[kind](x, up); }

// How far a critter may wander, staying on the screen: up to about two of its own widths, on whichever side has room.
export function roam(box, width, chance = Math.random()) {
  const left = Math.max(0, box.left - 8), right = Math.max(0, width - box.right - 8), far = box.width * 1.9;
  const leftward = Math.min(left, right) < box.width * .8 ? left > right : chance < .5;
  return { x: leftward ? -Math.min(left, far) : Math.min(right, far), up: Math.max(0, Math.min(box.top - 8, box.width * .8)) };
}
