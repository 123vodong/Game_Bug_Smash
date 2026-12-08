// Story Mode 2.0, floor 3: "2F - Meeting Room Maze / CI-CD Pipeline Deck" (10:00 PM).
// Author: Duke Nguyen (duc.nguyen@onethesis.com)
// Coordinates in world px (7200 x 4800).
//
//   +------------------+------------------+------------------+  y 150
//   | MEETING MAZE     | STAGING SANDBOX  | PROD PIPELINE    |  infested + Legacy | lock-in nest (Gold Key) | Boss CI + Stairs 3F
//   |  (infested)      |  (nest, lock-in) |  (gold keycard)  |
//   +-----[open]-------+----[lock-in]-----+--[keycard:gold]--+  y 1850
//   |                    CI RUNNER CORRIDOR                  |
//   +-----[open]-------+-----[open]-------+-----[auto]-------+  y 2950
//   | BUILD QUEUE      | STANDUP PIT      | CODE REVIEW BAY  |  spawn | fountain + shop | Tester NPC (joins)
//   +------------------+------------------+------------------+  y 4650
const W = 60;
const seg = (look, x1, y1, x2, y2, w = W) => ({ kind: 'seg', look, x1, y1, x2, y2, w });
const rect = (look, x, y, w, h) => ({ kind: 'rect', look, x, y, w, h });
const plant = (x, y, r = 60) => ({ kind: 'circle', look: 'plant', x, y, r });

export default {
  id: 'f3',
  name: '2F \u00b7 Meeting Room Maze',
  clock: '10:00 PM',
  w: 7200,
  h: 4800,
  spawn: { x: 900, y: 3900 },
  breakRoom: { x: 3600, y: 3850 },
  startLevel: 7,
  startGold: 1600,

  rooms: [
    { id: 'meetings',   name: 'Meeting Room Maze',        rect: [150, 150, 2300, 1700],  kind: 'infested', sign: ['meeting_maze/', '(4hr_standup.ics)', '#ffb08a'] },
    { id: 'staging',    name: 'Staging Sandbox',          rect: [2450, 150, 2300, 1700], kind: 'nest',     sign: ['/opt/staging', '[ LOCK-IN NEST ]', '#d9a8ff'] },
    { id: 'pipeline',   name: 'Production Pipeline Deck', rect: [4750, 150, 2300, 1700], kind: 'keycard',  sign: ['prod_pipeline/', 'needs: gold keycard', '#ffd23f'] },
    { id: 'cicorridor', name: 'CI Runner Corridor',       rect: [150, 1850, 6900, 1100], kind: 'calm',     sign: ['ci_runner/', '--jobs=16 --no-cache', '#9fb4d8'] },
    { id: 'buildqueue', name: 'Build Queue Lobby',        rect: [150, 2950, 2300, 1700], kind: 'calm',     sign: ['build_queue/', '$ npm run deploy', '#9fb4d8'] },
    { id: 'standup',    name: 'Standup Pit',              rect: [2450, 2950, 2300, 1700], kind: 'break',   sign: ['standup_pit/', 'heal + shop (P)', '#a8f08a'] },
    { id: 'codereview', name: 'Code Review Bay',          rect: [4750, 2950, 2300, 1700], kind: 'calm',    sign: ['code_review/', '(LGTM_pending)', '#7ed957'] },
  ],

  walls: [
    // perimeter
    seg('partition', 150, 150, 7050, 150),
    seg('partition', 150, 4650, 7050, 4650),
    seg('partition', 150, 150, 150, 4650),
    seg('partition', 7050, 150, 7050, 4650),
    // ci runner corridor north wall (gaps: meetings 1050-1450, staging 3450-3750, pipeline 5800-6100)
    seg('glass', 150, 1850, 1050, 1850),
    seg('glass', 1450, 1850, 3450, 1850),
    seg('partition', 3750, 1850, 5800, 1850),
    seg('partition', 6100, 1850, 7050, 1850),
    // ci runner corridor south wall (gaps: buildqueue 1000-1400, standup 3400-3800, codereview 5800-6100)
    seg('partition', 150, 2950, 1000, 2950),
    seg('partition', 1400, 2950, 3400, 2950),
    seg('partition', 3800, 2950, 5800, 2950),
    seg('glass', 6100, 2950, 7050, 2950),
    // room dividers
    seg('glass', 2450, 150, 2450, 1850),
    seg('partition', 4750, 150, 4750, 1850),
    seg('partition', 2450, 2950, 2450, 4650),
    seg('glass', 4750, 2950, 4750, 4650),
    // meeting room maze: conference tables + glass meeting divider (center 1300,1000 wide open)
    rect('desk', 420, 400, 380, 180),
    rect('desk', 1740, 400, 380, 180),
    rect('cubicle', 420, 1180, 360, 220),
    rect('cubicle', 1760, 1180, 360, 220),
    seg('glass', 960, 520, 1640, 520),
    // staging sandbox: runner racks + test benches
    rect('rack', 2700, 380, 130, 360),
    rect('rack', 4370, 380, 130, 360),
    rect('desk', 2720, 1220, 320, 140),
    rect('desk', 4160, 1220, 320, 140),
    // production pipeline deck: CI gantry racks + deploy console (clear boss arena center)
    rect('rack', 5020, 420, 130, 340),
    rect('rack', 5020, 1180, 130, 340),
    rect('desk', 6540, 1240, 280, 130),
    // ci runner corridor props (clear of all door gaps)
    rect('copier', 2020, 2040, 170, 110),
    plant(2920, 2760),
    plant(4560, 2060),
    rect('copier', 6540, 2700, 170, 110),
    // build queue lobby
    rect('sofa', 380, 3360, 260, 110),
    rect('desk', 1620, 3420, 320, 140),
    plant(400, 4420),
    plant(2220, 4420),
    // standup pit (break room fountain)
    { kind: 'circle', look: 'cooler', x: 2720, y: 3200, r: 45 },
    rect('sofa', 4120, 4280, 340, 120),
    plant(4520, 3200),
    // code review bay
    rect('desk', 5720, 3400, 320, 140),
    rect('sofa', 6420, 4260, 280, 110),
    plant(4980, 3180),
    plant(6820, 4420),
  ],

  doors: [
    { id: 'd_staging',    kind: 'lockin',  room: 'staging', x1: 3450, y1: 1850, x2: 3750, y2: 1850 },
    { id: 'd_pipeline',   kind: 'keycard', key: 'gold',     x1: 5800, y1: 1850, x2: 6100, y2: 1850 },
    { id: 'd_codereview', kind: 'auto',                     x1: 5800, y1: 2950, x2: 6100, y2: 2950 },
  ],

  bushes: [
    { kind: 'circle', x: 1300, y: 1500, r: 115 },
    { kind: 'seg', x1: 420, y1: 880, x2: 760, y2: 880, w: 130 },
    { kind: 'seg', x1: 4280, y1: 2140, x2: 4280, y2: 2660, w: 140 },
    { kind: 'circle', x: 2860, y: 4320, r: 110 },
  ],

  packs: [
    { room: 'cicorridor', kind: 'bug_race',   at: { x: 2200, y: 2460 }, n: 2 },
    { room: 'cicorridor', kind: 'bug_heisen', at: { x: 5050, y: 2400 }, n: 2 },
    { room: 'meetings',   kind: 'bug_memory', at: { x: 780,  y: 820 },  n: 2 },
    { room: 'meetings',   kind: 'bug_race',   at: { x: 1800, y: 860 },  n: 3 },
    { room: 'meetings',   kind: 'bug_heisen', at: { x: 960,  y: 1440 }, n: 2 },
    { room: 'staging',    kind: 'bug_race',   at: { x: 3240, y: 1280 }, n: 2 },
    { room: 'staging',    kind: 'bug_memory', at: { x: 3960, y: 1280 }, n: 2 },
    { room: 'pipeline',   kind: 'bug_race',   at: { x: 5420, y: 1220 }, n: 2 },
  ],

  nests: [
    {
      id: 'n_staging',
      room: 'staging',
      at: { x: 3600, y: 680 },
      spawns: ['bug_race', 'bug_memory', 'bug_heisen'],
      everyMs: 4500,
      cap: 5,
      drops: [{ kind: 'keycard', key: 'gold' }, { kind: 'gold', amount: 200 }],
    },
  ],

  bosses: [
    {
      kind: 'boss_legacy',
      room: 'meetings',
      at: { x: 1300, y: 920 },
      drops: [{ kind: 'gold', amount: 220 }, { kind: 'coffee' }],
    },
    {
      kind: 'boss_ci',
      room: 'pipeline',
      at: { x: 5900, y: 840 },
      drops: [{ kind: 'gold', amount: 400 }],
    },
  ],

  npcs: [
    {
      id: 'npc_tester',
      champ: 'tester',
      alt: 'lint',
      name: 'Tester',
      at: { x: 5900, y: 3920 },
      joins: true,
      script: [
        { who: 'tester', line: 'All 412 integration tests went red at 10 PM! THE BROKEN PIPELINE hijacked the Production Pipeline Deck.' },
        { who: 'tester', line: 'It locked the stairs to 3F behind a GOLD keycard door and stuffed the badge inside the Staging Sandbox nest.' },
        { who: 'tester', line: 'Watch for sweeping BUILD FAILURE lasers and its DEPLOY ROLLBACK burst. Filing a P0 -- I am rolling with you!' },
      ],
    },
  ],

  pickups: [
    { kind: 'coffee', at: { x: 600, y: 3650 } },
    { kind: 'note', at: { x: 1860, y: 4280 }, text: 'CI Runner Log #991: "Stage 3 DEPLOY failed with exit code 137. Gold Keycard quarantined in Staging Sandbox." -- Build Daemon' },
    { kind: 'gold', at: { x: 5150, y: 4250 }, amount: 140 },
    { kind: 'gold', at: { x: 360, y: 320 }, amount: 150 },
    { kind: 'coffee', at: { x: 2200, y: 320 } },
    { kind: 'coffee', at: { x: 4500, y: 1550 } },
    { kind: 'coffee', at: { x: 5180, y: 1620 } },
    { kind: 'note', at: { x: 6780, y: 1580 }, text: 'Incident Runbook: "3F QA Lab is next. 0xDEAD moved AURORA v1.0 toward the rooftop data center." -- SRE On-Call' },
  ],

  exit: { x: 6680, y: 480, r: 150, label: 'STAIRS UP \u00b7 3F', guardRoom: 'pipeline' },

  script: {
    intro: [
      { who: 'duck', line: 'QUACK! Welcome to 2F -- the Meeting Room Maze and CI-CD Pipeline Deck. It is 10 PM and every build is red.' },
      { who: 'duck', line: 'THE BROKEN PIPELINE sealed the Production Pipeline Deck behind a GOLD keycard door. Check Staging Sandbox and Code Review Bay!' },
    ],
    rooms: {
      standup: [{ who: 'duck', line: 'Standup Pit! Heal up, spend gold (P), and gear up before hitting the pipeline.' }],
      codereview: [{ who: 'duck', line: 'Someone is auditing pull requests in Code Review Bay. Walk over and talk to them.' }],
      meetings: [{ who: 'duck', line: 'Meeting Room Maze -- Legacy Boss is holding an endless sync in here. Watch the flanks!' }],
      staging: [{ who: 'duck', line: 'Staging Sandbox lock-in! Smash the bug nest to grab the GOLD keycard and reopen the door.' }],
      pipeline: [{ who: 'duck', line: 'THE BROKEN PIPELINE owns this deck! Dodge BUILD FAILURE beams and DEPLOY ROLLBACK rings!' }],
    },
    nestDown: [{ who: 'duck', line: 'Staging Sandbox nest destroyed! It dropped the GOLD keycard -- pick it up and unlock the Production Pipeline Deck!' }],
    keycard: [{ who: 'duck', line: 'GOLD keycard acquired! That opens the Production Pipeline Deck on the east side of CI Runner Corridor.' }],
    doorOpen: [{ who: 'duck', line: 'Production Pipeline Deck unlocked! Take down THE BROKEN PIPELINE to open the stairs to 3F!' }],
    locked: [{ who: 'duck', line: 'Locked. The Production Pipeline Deck needs the GOLD keycard from the Staging Sandbox.' }],
    cleared: [{ who: 'duck', line: '2F cleared and CI is green! Next stop: 3F QA Lab!' }],
  },
};
