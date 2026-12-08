// Story Mode 2.0, floor 2: "1F - Open Office" (9:00 PM).
// Author: Duke Nguyen (duc.nguyen@onethesis.com)
// Coordinates in world px (7200 x 4800).
//
//   +------------------+------------------+------------------+  y 150
//   | CUBICLE MAZE     | QA LAB           | WAR ROOM         |  infested | lock-in nest (Red Key) | Boss Architect + Stairs Up
//   |  (infested)      |  (nest, lock-in) |  (red keycard)   |
//   +-----[open]-------+----[lock-in]-----+--[keycard:red]---+  y 1850
//   |                    SPRINT CORRIDOR                     |
//   +-----[open]-------+-----[open]-------+-----[auto]-------+  y 2950
//   | ELEVATOR LOBBY   | COFFEE BAR       | DESIGN STUDIO    |  spawn | fountain + shop | Barista NPC (joins)
//   +------------------+------------------+------------------+  y 4650
const W = 60;
const seg = (look, x1, y1, x2, y2, w = W) => ({ kind: 'seg', look, x1, y1, x2, y2, w });
const rect = (look, x, y, w, h) => ({ kind: 'rect', look, x, y, w, h });
const plant = (x, y, r = 60) => ({ kind: 'circle', look: 'plant', x, y, r });

export default {
  id: 'f2',
  name: '1F \u00b7 Open Office',
  clock: '9:00 PM',
  w: 7200,
  h: 4800,
  spawn: { x: 900, y: 3900 },
  breakRoom: { x: 3600, y: 3850 },
  startLevel: 5,
  startGold: 1100,

  rooms: [
    { id: 'cubicles',  name: 'Cubicle Maze',    rect: [150, 150, 2300, 1700],  kind: 'infested', sign: ['cubicle_maze/', '(memory_leak.dmp)', '#ffb08a'] },
    { id: 'qalab',     name: 'QA Lab',          rect: [2450, 150, 2300, 1700], kind: 'nest',     sign: ['/var/qa_lab', '[ LOCK-IN NEST ]', '#d9a8ff'] },
    { id: 'warroom',   name: 'War Room',        rect: [4750, 150, 2300, 1700], kind: 'keycard',  sign: ['war_room/', 'needs: red keycard', '#ff6b6b'] },
    { id: 'corridor',  name: 'Sprint Corridor', rect: [150, 1850, 6900, 1100], kind: 'calm',     sign: ['sprint_corridor', '--deadline=9pm', '#9fb4d8'] },
    { id: 'elevlobby', name: 'Elevator Lobby',  rect: [150, 2950, 2300, 1700], kind: 'calm',     sign: ['elevator_lobby/', '$ git checkout 1F', '#9fb4d8'] },
    { id: 'coffeebar', name: 'Coffee Bar',      rect: [2450, 2950, 2300, 1700], kind: 'break',   sign: ['coffee_bar/', 'heal + shop (P)', '#a8f08a'] },
    { id: 'design',    name: 'Design Studio',   rect: [4750, 2950, 2300, 1700], kind: 'calm',    sign: ['design_studio/', '(figma_v99_final)', '#c4a8ff'] },
  ],

  walls: [
    // perimeter
    seg('partition', 150, 150, 7050, 150),
    seg('partition', 150, 4650, 7050, 4650),
    seg('partition', 150, 150, 150, 4650),
    seg('partition', 7050, 150, 7050, 4650),
    // sprint corridor north wall (gaps: cubicles 1050-1450, qalab 3450-3750, warroom 5800-6100)
    seg('cubicles', 150, 1850, 1050, 1850),
    seg('cubicles', 1450, 1850, 3450, 1850),
    seg('glass', 3750, 1850, 5800, 1850),
    seg('partition', 6100, 1850, 7050, 1850),
    // sprint corridor south wall (gaps: elevlobby 1000-1400, coffeebar 3400-3800, design 5800-6100)
    seg('partition', 150, 2950, 1000, 2950),
    seg('partition', 1400, 2950, 3400, 2950),
    seg('partition', 3800, 2950, 5800, 2950),
    seg('glass', 6100, 2950, 7050, 2950),
    // room dividers
    seg('partition', 2450, 150, 2450, 1850),
    seg('glass', 4750, 150, 4750, 1850),
    seg('partition', 2450, 2950, 2450, 4650),
    seg('glass', 4750, 2950, 4750, 4650),
    // cubicle maze: open-plan desks with wide central aisles
    rect('cubicle', 420, 400, 360, 220),
    rect('cubicle', 1760, 400, 360, 220),
    rect('cubicle', 420, 1160, 360, 220),
    rect('cubicle', 1760, 1160, 360, 220),
    rect('desk', 1090, 440, 340, 140),
    // qa lab: server test racks + staging benches
    rect('rack', 2700, 380, 130, 360),
    rect('rack', 4370, 380, 130, 360),
    rect('desk', 2720, 1200, 320, 140),
    rect('desk', 4160, 1200, 320, 140),
    // war room: perimeter server monoliths + briefing desk (clear boss arena center)
    rect('rack', 5020, 420, 130, 340),
    rect('rack', 5020, 1180, 130, 340),
    rect('desk', 6540, 1220, 280, 130),
    // sprint corridor props (clear of all door gaps)
    rect('copier', 2020, 2040, 170, 110),
    plant(2920, 2760),
    plant(4560, 2060),
    rect('copier', 6540, 2700, 170, 110),
    // elevator lobby
    rect('sofa', 380, 3360, 260, 110),
    rect('desk', 1620, 3420, 320, 140),
    plant(400, 4420),
    plant(2220, 4420),
    // coffee bar (break room fountain)
    { kind: 'circle', look: 'cooler', x: 2720, y: 3200, r: 45 },
    rect('desk', 4120, 4280, 340, 120),
    plant(4520, 3200),
    // design studio
    rect('desk', 5720, 3400, 320, 140),
    rect('sofa', 6420, 4260, 280, 110),
    plant(4980, 3180),
    plant(6820, 4420),
  ],

  doors: [
    { id: 'd_qalab',   kind: 'lockin',  room: 'qalab', x1: 3450, y1: 1850, x2: 3750, y2: 1850 },
    { id: 'd_warroom', kind: 'keycard', key: 'red',    x1: 5800, y1: 1850, x2: 6100, y2: 1850 },
    { id: 'd_design',  kind: 'auto',                   x1: 5800, y1: 2950, x2: 6100, y2: 2950 },
  ],

  bushes: [
    { kind: 'circle', x: 1300, y: 1480, r: 115 },
    { kind: 'seg', x1: 420, y1: 880, x2: 760, y2: 880, w: 130 },
    { kind: 'seg', x1: 4280, y1: 2140, x2: 4280, y2: 2660, w: 140 },
    { kind: 'circle', x: 2860, y: 4320, r: 110 },
  ],

  packs: [
    { room: 'corridor', kind: 'bug_heisen', at: { x: 2200, y: 2460 }, n: 2 },
    { room: 'corridor', kind: 'bug_race',   at: { x: 5050, y: 2400 }, n: 2 },
    { room: 'cubicles', kind: 'bug_memory', at: { x: 780,  y: 780 },  n: 2 },
    { room: 'cubicles', kind: 'bug_heisen', at: { x: 1760, y: 860 },  n: 3 },
    { room: 'cubicles', kind: 'bug_null',   at: { x: 960,  y: 1340 }, n: 3 },
    { room: 'qalab',    kind: 'bug_memory', at: { x: 3250, y: 1280 }, n: 2 },
    { room: 'qalab',    kind: 'bug_heisen', at: { x: 3950, y: 1280 }, n: 2 },
    { room: 'warroom',  kind: 'bug_memory', at: { x: 5420, y: 1200 }, n: 2 },
  ],

  nests: [
    {
      id: 'n_qalab',
      room: 'qalab',
      at: { x: 3600, y: 680 },
      spawns: ['bug_memory', 'bug_heisen', 'bug_race'],
      everyMs: 4800,
      cap: 5,
      drops: [{ kind: 'keycard', key: 'red' }, { kind: 'gold', amount: 150 }],
    },
  ],

  bosses: [
    {
      kind: 'boss_pm',
      room: 'cubicles',
      at: { x: 1300, y: 920 },
      drops: [{ kind: 'gold', amount: 180 }, { kind: 'coffee' }],
    },
    {
      kind: 'boss_architect',
      room: 'warroom',
      at: { x: 5900, y: 840 },
      drops: [{ kind: 'gold', amount: 300 }],
    },
  ],

  npcs: [
    {
      id: 'npc_barista',
      champ: 'barista',
      alt: 'pixel',
      name: 'Barista',
      at: { x: 5900, y: 3920 },
      joins: true,
      script: [
        { who: 'barista', line: 'Double espresso on the house! 1F went sideways the second THE ARCHITECT pushed 47 microservices to prod.' },
        { who: 'barista', line: 'He sealed the War Room stairs behind a RED keycard door and dumped the badge inside the QA Lab nest.' },
        { who: 'barista', line: 'Watch for Memory Leaks and glitching Heisenbugs in the cubicles. Grab a mug -- I am coming with you!' },
      ],
    },
  ],

  pickups: [
    { kind: 'coffee', at: { x: 600, y: 3650 } },
    { kind: 'note', at: { x: 1860, y: 4280 }, text: 'Architecture RFC #404: "Split the monolith into 128 services by 9 PM. Red Keycard required for War Room sign-off." -- THE ARCHITECT' },
    { kind: 'gold', at: { x: 5150, y: 4250 }, amount: 100 },
    { kind: 'gold', at: { x: 360, y: 320 }, amount: 110 },
    { kind: 'coffee', at: { x: 2200, y: 320 } },
    { kind: 'coffee', at: { x: 4500, y: 1550 } },
    { kind: 'coffee', at: { x: 5180, y: 1620 } },
    { kind: 'note', at: { x: 6780, y: 1580 }, text: 'Sprint Board Memo: "If 1F falls, retreat to 2F Meeting Room Maze and schedule a 4-hour standup." -- 0xDEAD' },
  ],

  exit: { x: 6680, y: 480, r: 150, label: 'STAIRS UP \u00b7 2F', guardRoom: 'warroom' },

  script: {
    intro: [
      { who: 'duck', line: 'QUACK! Welcome to 1F -- the Open Office. It is 9 PM and the sprint board is on fire.' },
      { who: 'duck', line: 'THE ARCHITECT locked the War Room stairs behind a RED keycard door. Check the QA Lab and Design Studio.' },
    ],
    rooms: {
      coffeebar: [{ who: 'duck', line: 'Coffee Bar! Heal up, spend your gold (P), and catch your breath.' }],
      design: [{ who: 'duck', line: 'Someone is brewing behind the Figma boards. Walk over and talk to them.' }],
      cubicles: [{ who: 'duck', line: 'Cubicle Maze -- Memory Leaks hit hard and Heisenbugs flicker out of phase. Use the plants!' }],
      qalab: [{ who: 'duck', line: 'QA Lab lock-in! Smash the bug nest to recover the RED keycard and reopen the door.' }],
      warroom: [{ who: 'duck', line: 'THE ARCHITECT is waiting in the War Room! Dodge the Dependency Graph beams and Circular Imports!' }],
    },
    nestDown: [{ who: 'duck', line: 'QA Lab nest destroyed! It dropped the RED keycard -- grab it and head to the War Room!' }],
    keycard: [{ who: 'duck', line: 'RED keycard acquired! That unlocks the War Room on the east side of Sprint Corridor.' }],
    doorOpen: [{ who: 'duck', line: 'War Room unlocked. Bring down THE ARCHITECT to open the stairs to 2F!' }],
    locked: [{ who: 'duck', line: 'Locked. The War Room requires the RED keycard from the QA Lab.' }],
    cleared: [{ who: 'duck', line: '1F Open Office cleared! THE ARCHITECT is deprecated. Next stop: 2F Meeting Room Maze!' }],
  },
};
