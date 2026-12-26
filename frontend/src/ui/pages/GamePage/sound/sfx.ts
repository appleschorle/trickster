export const VARIANTS = {
  place: 4,
  slide: 4,
  shove: 3,
  stack: 3,
  pop: 3,
  handle: 1,
  turn: 3,
  leadMine: 2,
  leadOther: 2,
  round: 1,
  won: 1,
  lost: 1,
};

export type Sfx = keyof typeof VARIANTS;

export function sfxFile(name: Sfx, random = Math.random): string {
  return `${name}-${1 + Math.floor(random() * VARIANTS[name])}.mp3`;
}
