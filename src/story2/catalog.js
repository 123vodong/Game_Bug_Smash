// src/story2/catalog.js — the Story Mode 2.0 floor list. Tiny and import-free on purpose: the main
// menu's STORY card reads it without loading the story engine (src/story2/launch.js stays lazy).
// The full floor data lives in floors/<id>.js; `ready` floors have one.
export const STORY_FLOORS = [
  { id: 'f1', n: 1, name: 'Basement', sub: 'Legacy Server Room', clock: '8:00 PM', ready: true,
    pitch: 'Smash the bug nest, find the blue keycard, take the stairs up. Someone is still at work down here.' },
  { id: 'f2', n: 2, name: '1F', sub: 'Open Office', clock: '9:00 PM', ready: true,
    pitch: 'Brave the Cubicle Maze, clear the QA Lab nest for the red keycard, and defeat THE ARCHITECT in the War Room.' },
  { id: 'f3', n: 3, name: '2F', sub: 'Meeting Room Maze', clock: '10:00 PM', ready: true,
    pitch: 'Survive the Meeting Room Maze, smash the Staging Sandbox nest for the gold keycard, and defeat THE BROKEN PIPELINE.' },
  { id: 'f4', n: 4, name: '3F', sub: 'QA Lab', clock: '11:00 PM', ready: true,
    pitch: 'Breach the Fuzzing Chamber, clear Quarantine Vault for the purple keycard, and defeat ZERO-DAY AUDITOR.' },
  { id: 'f5', n: 5, name: 'Rooftop', sub: 'Data Center', clock: '11:59 PM', ready: true, finale: true,
    pitch: 'Purge Cluster Core for the cyan root key, survive THE DEADLINE PRIME across three phases, and ship AURORA v1.0.' },
];

export const STORY_DEFAULT_CHAMP = 'dev';
/** Summoner spells that do something on a story floor (no enemy champions or jungle camps yet). */
export const STORY_SPELLS = ['flash', 'heal', 'ghost', 'barrier'];

/** The floor to play next: the first ready floor not cleared yet, else the last ready one. */
export function nextStoryFloor(floors = {}) {
  const ready = STORY_FLOORS.filter((f) => f.ready);
  return ready.find((f) => !(floors[f.id]?.clears > 0)) || ready[ready.length - 1];
}

/** Next playable (`ready: true`) floor id immediately following `id`, or `null` if none. */
export function nextStoryFloorAfter(id) {
  const idx = STORY_FLOORS.findIndex((f) => f.id === id);
  if (idx < 0) return null;
  for (let i = idx + 1; i < STORY_FLOORS.length; i++) {
    if (STORY_FLOORS[i].ready) return STORY_FLOORS[i].id;
  }
  return null;
}

/** 4:05 from milliseconds. */
export function fmtRunTime(ms) {
  const s = Math.max(0, Math.round((ms || 0) / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
