// Story Mode 2.0, floor 5 (GRAND FINALE): "Rooftop - Data Center / Production Mainframe" (11:59 PM).
// Author: Duke Nguyen (duc.nguyen@onethesis.com)
// Coordinates in world px (7200 x 4800).
//
//   +------------------+------------------+------------------+  y 150
//   | LOAD BALANCER    | CLUSTER CORE     | PROD MAINFRAME   |  infested + Boss CI | lock-in nest (Cyan Root Key) | Boss Deadline Prime + SHIP AURORA v1.0
//   |  (infested)      |  (nest, lock-in) | (cyan root key)  |
//   +-----[open]-------+----[lock-in]-----+--[keycard:cyan]--+  y 1850
//   |                    FIBER BACKBONE                      |
//   +-----[open]-------+-----[open]-------+-----[auto]-------+  y 2950
//   | ROOFTOP HELIPAD  | UPS BACKUP BAY   | LIQUID COOLING   |  spawn | fountain + shop | Cloudy NPC (joins)
//   +------------------+------------------+------------------+  y 4650
const W = 60;
const seg = (look, x1, y1, x2, y2, w = W) => ({ kind: 'seg', look, x1, y1, x2, y2, w });
const rect = (look, x, y, w, h) => ({ kind: 'rect', look, x, y, w, h });
const plant = (x, y, r = 60) => ({ kind: 'circle', look: 'plant', x, y, r });

export default {
  id: 'f5',
  finale: true,
  name: 'Rooftop \u00b7 Data Center',
  clock: '11:59 PM',
  w: 7200,
  h: 4800,
  spawn: { x: 900, y: 3900 },
  breakRoom: { x: 3600, y: 3850 },
  startLevel: 11,
  startGold: 3000,

  rooms: [
    { id: 'loadbal',  name: 'Load Balancer Array',  rect: [150, 150, 2300, 1700],  kind: 'infested', sign: ['load_balancer/', '(502 BAD GATEWAY)', '#ffb08a'] },
    { id: 'cluster',  name: 'Cluster Core',         rect: [2450, 150, 2300, 1700], kind: 'nest',     sign: ['/root/cluster_core', '[ LOCK-IN NEST ]', '#d9a8ff'] },
    { id: 'prodcore', name: 'Production Mainframe', rect: [4750, 150, 2300, 1700], kind: 'keycard',  sign: ['prod_mainframe/', 'needs: cyan root key', '#00f5d4'] },
    { id: 'backbone', name: 'Fiber Backbone',       rect: [150, 1850, 6900, 1100], kind: 'calm',     sign: ['fiber_backbone/', '--uplink=100Gbps', '#9fb4d8'] },
    { id: 'helipad',  name: 'Rooftop Helipad',      rect: [150, 2950, 2300, 1700], kind: 'calm',     sign: ['rooftop_helipad/', '11:59 PM \u00b7 T-00:01', '#9fb4d8'] },
    { id: 'upsbay',   name: 'UPS Backup Bay',       rect: [2450, 2950, 2300, 1700], kind: 'break',   sign: ['ups_backup_bay/', 'heal + shop (P)', '#a8f08a'] },
    { id: 'cooling',  name: 'Liquid Cooling Deck',  rect: [4750, 2950, 2300, 1700], kind: 'calm',    sign: ['liquid_cooling/', '(TEMP: 99C WARN)', '#00f5d4'] },
  ],

  walls: [
    // perimeter
    seg('partition', 150, 150, 7050, 150),
    seg('partition', 150, 4650, 7050, 4650),
    seg('partition', 150, 150, 150, 4650),
    seg('partition', 7050, 150, 7050, 4650),
    // fiber backbone north wall (gaps: loadbal 1050-1450, cluster 3450-3750, prodcore 5800-6100)
    seg('glass', 150, 1850, 1050, 1850),
    seg('partition', 1450, 1850, 3450, 1850),
    seg('partition', 3750, 1850, 5800, 1850),
    seg('partition', 6100, 1850, 7050, 1850),
    // fiber backbone south wall (gaps: helipad 1000-1400, upsbay 3400-3800, cooling 5800-6100)
    seg('partition', 150, 2950, 1000, 2950),
    seg('partition', 1400, 2950, 3400, 2950),
    seg('partition', 3800, 2950, 5800, 2950),
    seg('glass', 6100, 2950, 7050, 2950),
    // room dividers
    seg('partition', 2450, 150, 2450, 1850),
    seg('partition', 4750, 150, 4750, 1850),
    seg('partition', 2450, 2950, 2450, 4650),
    seg('glass', 4750, 2950, 4750, 4650),
    // load balancer array: twin proxy racks + router desks (center 1300,1000 clear)
    rect('rack', 420, 380, 140, 360),
    rect('rack', 2020, 380, 140, 360),
    rect('desk', 440, 1220, 320, 140),
    rect('desk', 1800, 1220, 320, 140),
    seg('glass', 980, 480, 1620, 480),
    // cluster core: containerized server stacks (center 3600,1000 clear)
    rect('rack', 2700, 380, 130, 360),
    rect('rack', 4370, 380, 130, 360),
    rect('rack', 2700, 1180, 130, 340),
    rect('rack', 4370, 1180, 130, 340),
    // production mainframe: perimeter quantum racks (wide clear 3-phase boss arena)
    rect('rack', 5000, 400, 130, 340),
    rect('rack', 5000, 1200, 130, 340),
    rect('desk', 6540, 1240, 280, 130),
    // fiber backbone corridor props (clear of all doors & center 3600,2400)
    rect('rack', 2040, 2040, 150, 130),
    plant(2920, 2760),
    plant(4560, 2060),
    rect('rack', 6540, 2680, 150, 130),
    // rooftop helipad (spawn at 900,3900; center 1300,3800 clear)
    rect('rack', 380, 3300, 180, 130),
    rect('desk', 1640, 3420, 320, 140),
    plant(400, 4420),
    plant(2220, 4420),
    // ups backup bay (fountain at 3600,3850; center 3600,3800 clear)
    { kind: 'circle', look: 'cooler', x: 2720, y: 3200, r: 45 },
    rect('rack', 4160, 4260, 320, 140),
    plant(4520, 3200),
    // liquid cooling deck (cloudy NPC at 5900,3920; center 5900,3800 clear)
    rect('desk', 5720, 3360, 320, 140),
    rect('rack', 6440, 4220, 280, 140),
    plant(4980, 3180),
    plant(6820, 4420),
  ],

  doors: [
    { id: 'd_cluster',  kind: 'lockin',  room: 'cluster', x1: 3450, y1: 1850, x2: 3750, y2: 1850 },
    { id: 'd_prodcore', kind: 'keycard', key: 'cyan',     x1: 5800, y1: 1850, x2: 6100, y2: 1850 },
    { id: 'd_cooling',  kind: 'auto',                     x1: 5800, y1: 2950, x2: 6100, y2: 2950 },
  ],

  bushes: [
    { kind: 'circle', x: 1300, y: 1500, r: 115 },
    { kind: 'seg', x1: 420, y1: 880, x2: 760, y2: 880, w: 130 },
    { kind: 'seg', x1: 4280, y1: 2140, x2: 4280, y2: 2660, w: 140 },
    { kind: 'circle', x: 2860, y: 4320, r: 110 },
  ],

  packs: [
    { room: 'backbone', kind: 'bug_heisen', at: { x: 2200, y: 2460 }, n: 2 },
    { room: 'backbone', kind: 'bug_memory', at: { x: 5050, y: 2400 }, n: 3 },
    { room: 'loadbal',  kind: 'bug_memory', at: { x: 780,  y: 820 },  n: 2 },
    { room: 'loadbal',  kind: 'bug_heisen', at: { x: 1800, y: 860 },  n: 3 },
    { room: 'loadbal',  kind: 'bug_race',   at: { x: 960,  y: 1440 }, n: 3 },
    { room: 'cluster',  kind: 'bug_heisen', at: { x: 3240, y: 1280 }, n: 3 },
    { room: 'cluster',  kind: 'bug_memory', at: { x: 3960, y: 1280 }, n: 2 },
    { room: 'prodcore', kind: 'bug_heisen', at: { x: 5420, y: 1220 }, n: 2 },
  ],

  nests: [
    {
      id: 'n_cluster',
      room: 'cluster',
      at: { x: 3600, y: 680 },
      spawns: ['bug_heisen', 'bug_memory', 'bug_race', 'bug_legacy'],
      everyMs: 4000,
      cap: 6,
      drops: [{ kind: 'keycard', key: 'cyan' }, { kind: 'gold', amount: 300 }],
    },
  ],

  bosses: [
    {
      kind: 'boss_ci',
      room: 'loadbal',
      at: { x: 1300, y: 920 },
      drops: [{ kind: 'gold', amount: 300 }, { kind: 'coffee' }],
    },
    {
      kind: 'boss_deadline_prime',
      room: 'prodcore',
      at: { x: 5900, y: 840 },
      drops: [{ kind: 'gold', amount: 800 }],
    },
  ],

  npcs: [
    {
      id: 'npc_cloudy',
      champ: 'cloudy',
      alt: 'arch',
      name: 'Cloudy',
      at: { x: 5900, y: 3920 },
      joins: true,
      script: [
        { who: 'cloudy', line: '11:59 PM on the Rooftop Data Center! THE DEADLINE PRIME has hijacked the Production Mainframe.' },
        { who: 'cloudy', line: 'The CYAN ROOT KEY fell into the Cluster Core nest when the autoscaler crashed. Smash that nest to unlock prod.' },
        { who: 'cloudy', line: 'Watch for three escalation phases: MIDNIGHT COUNTDOWN, ZERO-HOUR MERGE, and PROD MELTDOWN. Let us ship AURORA v1.0!' },
      ],
    },
  ],

  pickups: [
    { kind: 'coffee', at: { x: 600, y: 3650 } },
    { kind: 'note', at: { x: 1860, y: 4280 }, text: 'Cutover Runbook T-00:01: "Production Mainframe locked with CYAN ROOT KEY. Cluster Core nest must be purged before final deploy." -- SRE Lead' },
    { kind: 'gold', at: { x: 5150, y: 4250 }, amount: 220 },
    { kind: 'gold', at: { x: 360, y: 320 }, amount: 240 },
    { kind: 'coffee', at: { x: 2200, y: 320 } },
    { kind: 'coffee', at: { x: 4500, y: 1550 } },
    { kind: 'coffee', at: { x: 5180, y: 1620 } },
    { kind: 'note', at: { x: 6780, y: 1580 }, text: 'Deployment Terminal: "All tests green. Defeat THE DEADLINE PRIME and step onto the launch pad to SHIP AURORA v1.0." -- Release Bot' },
  ],

  exit: { x: 6680, y: 480, r: 150, label: 'SHIP AURORA v1.0', guardRoom: 'prodcore' },

  script: {
    intro: [
      { who: 'duck', line: 'QUACK! 11:59 PM -- Rooftop Data Center! This is the final cutover before midnight.' },
      { who: 'duck', line: 'THE DEADLINE PRIME sealed the Production Mainframe behind a CYAN ROOT KEY bulkhead. Raid Cluster Core and find Cloudy!' },
    ],
    rooms: {
      upsbay: [{ who: 'duck', line: 'UPS Backup Bay! Full heal and final shop stop (P) before facing THE DEADLINE PRIME.' }],
      cooling: [{ who: 'duck', line: 'Liquid Cooling Deck is running hot at 99C. Talk to Cloudy by the coolant manifold!' }],
      loadbal: [{ who: 'duck', line: 'Load Balancer Array -- a rogue Broken Pipeline is jamming traffic in here!' }],
      cluster: [{ who: 'duck', line: 'Cluster Core lock-in! Smash the nest to recover the CYAN ROOT KEY.' }],
      prodcore: [{ who: 'duck', line: 'THE DEADLINE PRIME! Survive MIDNIGHT COUNTDOWN, ZERO-HOUR MERGE, and PROD MELTDOWN to ship AURORA v1.0!' }],
    },
    nestDown: [{ who: 'duck', line: 'Cluster Core purged! Grab the CYAN ROOT KEY and breach the Production Mainframe!' }],
    keycard: [{ who: 'duck', line: 'CYAN ROOT KEY acquired! Head east down Fiber Backbone to unlock Production Mainframe.' }],
    doorOpen: [{ who: 'duck', line: 'Production Mainframe breached! Defeat THE DEADLINE PRIME to unlock the SHIP AURORA v1.0 pad!' }],
    locked: [{ who: 'duck', line: 'Root bulkhead locked. Recover the CYAN ROOT KEY from Cluster Core first.' }],
    cleared: [{ who: 'duck', line: 'QUACK!! PRODUCTION SHIPPED! AURORA v1.0 IS LIVE WITH ZERO SEV-0 BUGS!' }],
  },
};
