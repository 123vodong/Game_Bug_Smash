// Story Mode 2.0, floor 4: "3F - QA Lab / Zero-Day Audit Vault" (11:00 PM).
// Author: Duke Nguyen (duc.nguyen@onethesis.com)
// Coordinates in world px (7200 x 4800).
//
//   +------------------+------------------+------------------+  y 150
//   | FUZZING CHAMBER  | QUARANTINE VAULT | AUDIT VAULT      |  infested + Architect | lock-in nest (Purple Key) | Boss Zero-Day + Rooftop Stairs
//   |  (infested)      |  (nest, lock-in) | (purple keycard) |
//   +-----[open]-------+----[lock-in]-----+-[keycard:purple]-+  y 1850
//   |                 STRESS-TEST CORRIDOR                   |
//   +-----[open]-------+-----[open]-------+-----[auto]-------+  y 2950
//   | QA RECEPTION     | TELEMETRY LOUNGE | SECOPS BUNKER    |  spawn | fountain + shop | Guard NPC (joins)
//   +------------------+------------------+------------------+  y 4650
const W = 60;
const seg = (look, x1, y1, x2, y2, w = W) => ({ kind: 'seg', look, x1, y1, x2, y2, w });
const rect = (look, x, y, w, h) => ({ kind: 'rect', look, x, y, w, h });
const plant = (x, y, r = 60) => ({ kind: 'circle', look: 'plant', x, y, r });

export default {
  id: 'f4',
  name: '3F \u00b7 QA Lab',
  clock: '11:00 PM',
  w: 7200,
  h: 4800,
  spawn: { x: 900, y: 3900 },
  breakRoom: { x: 3600, y: 3850 },
  startLevel: 9,
  startGold: 2200,

  rooms: [
    { id: 'fuzzing',    name: 'Fuzzing Chamber',      rect: [150, 150, 2300, 1700],  kind: 'infested', sign: ['fuzzing_chamber/', '(0xDEADBEEF)', '#ffb08a'] },
    { id: 'quarantine', name: 'Quarantine Vault',     rect: [2450, 150, 2300, 1700], kind: 'nest',     sign: ['/sec/quarantine', '[ LOCK-IN NEST ]', '#d9a8ff'] },
    { id: 'auditvault', name: 'Zero-Day Audit Vault', rect: [4750, 150, 2300, 1700], kind: 'keycard',  sign: ['audit_vault/', 'needs: purple keycard', '#c084fc'] },
    { id: 'stresshall', name: 'Stress-Test Corridor', rect: [150, 1850, 6900, 1100], kind: 'calm',     sign: ['stress_corridor/', '--load=100k_rps', '#9fb4d8'] },
    { id: 'qarecep',    name: 'QA Reception',         rect: [150, 2950, 2300, 1700], kind: 'calm',     sign: ['qa_reception/', '$ sudo audit --all', '#9fb4d8'] },
    { id: 'telemetry',  name: 'Telemetry Lounge',     rect: [2450, 2950, 2300, 1700], kind: 'break',   sign: ['telemetry_lounge/', 'heal + shop (P)', '#a8f08a'] },
    { id: 'secops',     name: 'SecOps Bunker',        rect: [4750, 2950, 2300, 1700], kind: 'calm',    sign: ['secops_bunker/', '(CVE-2026-0001)', '#c084fc'] },
  ],

  walls: [
    // perimeter
    seg('partition', 150, 150, 7050, 150),
    seg('partition', 150, 4650, 7050, 4650),
    seg('partition', 150, 150, 150, 4650),
    seg('partition', 7050, 150, 7050, 4650),
    // stress-test corridor north wall (gaps: fuzzing 1050-1450, quarantine 3450-3750, auditvault 5800-6100)
    seg('glass', 150, 1850, 1050, 1850),
    seg('partition', 1450, 1850, 3450, 1850),
    seg('partition', 3750, 1850, 5800, 1850),
    seg('partition', 6100, 1850, 7050, 1850),
    // stress-test corridor south wall (gaps: qarecep 1000-1400, telemetry 3400-3800, secops 5800-6100)
    seg('partition', 150, 2950, 1000, 2950),
    seg('partition', 1400, 2950, 3400, 2950),
    seg('partition', 3800, 2950, 5800, 2950),
    seg('glass', 6100, 2950, 7050, 2950),
    // room dividers
    seg('partition', 2450, 150, 2450, 1850),
    seg('partition', 4750, 150, 4750, 1850),
    seg('partition', 2450, 2950, 2450, 4650),
    seg('glass', 4750, 2950, 4750, 4650),
    // fuzzing chamber: test harnesses + glass baffle (center 1300,1000 wide open)
    rect('rack', 420, 400, 140, 340),
    rect('rack', 2020, 400, 140, 340),
    rect('desk', 420, 1200, 340, 150),
    rect('desk', 1800, 1200, 340, 150),
    seg('glass', 980, 500, 1620, 500),
    // quarantine vault: armored server cages + containment desks
    rect('rack', 2700, 380, 130, 360),
    rect('rack', 4370, 380, 130, 360),
    rect('desk', 2720, 1220, 320, 140),
    rect('desk', 4160, 1220, 320, 140),
    // zero-day audit vault: perimeter security racks + audit console (clear boss arena center)
    rect('rack', 5020, 420, 130, 340),
    rect('rack', 5020, 1180, 130, 340),
    rect('desk', 6540, 1240, 280, 130),
    // stress-test corridor props (clear of every door gap)
    rect('copier', 2020, 2040, 170, 110),
    plant(2920, 2760),
    plant(4560, 2060),
    rect('copier', 6540, 2700, 170, 110),
    // qa reception
    rect('sofa', 380, 3360, 260, 110),
    rect('desk', 1620, 3420, 320, 140),
    plant(400, 4420),
    plant(2220, 4420),
    // telemetry lounge (break room fountain)
    { kind: 'circle', look: 'cooler', x: 2720, y: 3200, r: 45 },
    rect('sofa', 4120, 4280, 340, 120),
    plant(4520, 3200),
    // secops bunker
    rect('desk', 5720, 3400, 320, 140),
    rect('sofa', 6420, 4260, 280, 110),
    plant(4980, 3180),
    plant(6820, 4420),
  ],

  doors: [
    { id: 'd_quarantine', kind: 'lockin',  room: 'quarantine', x1: 3450, y1: 1850, x2: 3750, y2: 1850 },
    { id: 'd_auditvault', kind: 'keycard', key: 'purple',      x1: 5800, y1: 1850, x2: 6100, y2: 1850 },
    { id: 'd_secops',     kind: 'auto',                        x1: 5800, y1: 2950, x2: 6100, y2: 2950 },
  ],

  bushes: [
    { kind: 'circle', x: 1300, y: 1500, r: 115 },
    { kind: 'seg', x1: 420, y1: 880, x2: 760, y2: 880, w: 130 },
    { kind: 'seg', x1: 4280, y1: 2140, x2: 4280, y2: 2660, w: 140 },
    { kind: 'circle', x: 2860, y: 4320, r: 110 },
  ],

  packs: [
    { room: 'stresshall', kind: 'bug_heisen', at: { x: 2200, y: 2460 }, n: 2 },
    { room: 'stresshall', kind: 'bug_memory', at: { x: 5050, y: 2400 }, n: 2 },
    { room: 'fuzzing',    kind: 'bug_memory', at: { x: 780,  y: 820 },  n: 2 },
    { room: 'fuzzing',    kind: 'bug_heisen', at: { x: 1800, y: 860 },  n: 3 },
    { room: 'fuzzing',    kind: 'bug_race',   at: { x: 960,  y: 1440 }, n: 2 },
    { room: 'quarantine', kind: 'bug_heisen', at: { x: 3240, y: 1280 }, n: 2 },
    { room: 'quarantine', kind: 'bug_memory', at: { x: 3960, y: 1280 }, n: 2 },
    { room: 'auditvault', kind: 'bug_heisen', at: { x: 5420, y: 1220 }, n: 2 },
  ],

  nests: [
    {
      id: 'n_quarantine',
      room: 'quarantine',
      at: { x: 3600, y: 680 },
      spawns: ['bug_heisen', 'bug_memory', 'bug_race'],
      everyMs: 4200,
      cap: 5,
      drops: [{ kind: 'keycard', key: 'purple' }, { kind: 'gold', amount: 250 }],
    },
  ],

  bosses: [
    {
      kind: 'boss_architect',
      room: 'fuzzing',
      at: { x: 1300, y: 920 },
      drops: [{ kind: 'gold', amount: 260 }, { kind: 'coffee' }],
    },
    {
      kind: 'boss_zero_day',
      room: 'auditvault',
      at: { x: 5900, y: 840 },
      drops: [{ kind: 'gold', amount: 500 }],
    },
  ],

  npcs: [
    {
      id: 'npc_guard',
      champ: 'guard',
      alt: 'zero',
      name: 'Guard',
      at: { x: 5900, y: 3920 },
      joins: true,
      script: [
        { who: 'guard', line: 'Perimeter breached at 11 PM! A rogue ZERO-DAY AUDITOR locked down the Audit Vault ahead of the rooftop stairs.' },
        { who: 'guard', line: 'Only the PURPLE root keycard clears that bulkhead, and the exploit swarm dragged it into the Quarantine Vault nest.' },
        { who: 'guard', line: 'Watch its SQL INJECTION beam fans and KERNEL PANIC rings. Shield wall up -- I am escorting you to the roof!' },
      ],
    },
  ],

  pickups: [
    { kind: 'coffee', at: { x: 600, y: 3650 } },
    { kind: 'note', at: { x: 1860, y: 4280 }, text: 'SecOps Bulletin CVE-2026-0001: "Zero-Day Auditor gained root on 3F. Purple Keycard locked inside Quarantine Vault." -- CISO' },
    { kind: 'gold', at: { x: 5150, y: 4250 }, amount: 180 },
    { kind: 'gold', at: { x: 360, y: 320 }, amount: 200 },
    { kind: 'coffee', at: { x: 2200, y: 320 } },
    { kind: 'coffee', at: { x: 4500, y: 1550 } },
    { kind: 'coffee', at: { x: 5180, y: 1620 } },
    { kind: 'note', at: { x: 6780, y: 1580 }, text: 'Root Terminal Trace: "Final upload scheduled 11:59 PM on Rooftop Data Center. 0xDEAD awaits." -- Audit Log' },
  ],

  exit: { x: 6680, y: 480, r: 150, label: 'STAIRS UP \u00b7 ROOFTOP', guardRoom: 'auditvault' },

  script: {
    intro: [
      { who: 'duck', line: 'QUACK! 3F QA Lab -- it is 11 PM, one hour to midnight. Every security sensor on this floor is screaming.' },
      { who: 'duck', line: 'ZERO-DAY AUDITOR sealed the Audit Vault behind a PURPLE keycard bulkhead. Check Quarantine Vault and SecOps Bunker!' },
    ],
    rooms: {
      telemetry: [{ who: 'duck', line: 'Telemetry Lounge! Top off your health, upgrade your build (P), and get ready for root-level threats.' }],
      secops: [{ who: 'duck', line: 'SecOps Bunker is holding the line. Walk up and talk to Guard.' }],
      fuzzing: [{ who: 'duck', line: 'Fuzzing Chamber -- a rogue Architect instance is spamming exploits in here!' }],
      quarantine: [{ who: 'duck', line: 'Quarantine Vault lock-in! Smash the nest to recover the PURPLE root keycard.' }],
      auditvault: [{ who: 'duck', line: 'ZERO-DAY AUDITOR guards the rooftop stairs! Sidestep SQL INJECTION fans and KERNEL PANIC rings!' }],
    },
    nestDown: [{ who: 'duck', line: 'Quarantine Vault nest cleared! It dropped the PURPLE keycard -- grab it and breach the Audit Vault!' }],
    keycard: [{ who: 'duck', line: 'PURPLE root keycard acquired! That opens the Zero-Day Audit Vault on the east end of Stress-Test Corridor.' }],
    doorOpen: [{ who: 'duck', line: 'Audit Vault open! Neutralize ZERO-DAY AUDITOR to unlock the stairs to the Rooftop!' }],
    locked: [{ who: 'duck', line: 'Locked. The Audit Vault requires the PURPLE keycard from Quarantine Vault.' }],
    cleared: [{ who: 'duck', line: '3F QA Lab secured and zero-day patched! Only the Rooftop Data Center stands between us and AURORA v1.0!' }],
  },
};
