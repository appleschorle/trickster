const VARIANTS = {
  place: 4,
  slide: 4,
  shove: 3,
  stack: 3,
  chip: 3,
  handle: 1,
};

export type Sfx = keyof typeof VARIANTS;

export function sfxFile(name: Sfx, random = Math.random): string {
  return `${name}-${1 + Math.floor(random() * VARIANTS[name])}.mp3`;
}
