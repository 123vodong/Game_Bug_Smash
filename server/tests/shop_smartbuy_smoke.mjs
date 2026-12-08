// server/tests/shop_smartbuy_smoke.mjs -- smoke tests for LoL/AoV smart-buy, item filters, and situational counters.
// Run: node server/tests/shop_smartbuy_smoke.mjs
// Author: Duke Nguyen
import assert from 'node:assert/strict';
import {
  ITEMS,
  ITEM_IDS,
  SHOP_ORDER,
  recipePlan,
  buyBlocker,
  applyBuy,
  applySmartBuy,
  missingComponents,
  smartBuyPlan,
  itemMatchesFilter,
  situationalCountersFor,
} from '../../shared/moba/items.js';
import { CHAMPIONS } from '../../shared/moba/champions.js';
import { FOUNTAIN } from '../../shared/moba/map.js';
import { OfflineSim } from '../../src/entities/moba/OfflineSim.js';
import { TeamRoom } from '../rooms/TeamRoom.js';

const emptyInv = () => ['', '', '', '', '', ''];

// 1. Catalog integrity: every item id in ITEMS appears exactly once in SHOP_ORDER.
{
  const orderSet = new Set(SHOP_ORDER);
  assert.equal(orderSet.size, SHOP_ORDER.length, 'SHOP_ORDER has no duplicates');
  for (const id of ITEM_IDS) {
    assert.ok(orderSet.has(id), `ITEM_IDS entry "${id}" appears in SHOP_ORDER`);
  }
  for (const id of SHOP_ORDER) {
    assert.ok(ITEMS[id], `SHOP_ORDER entry "${id}" exists in ITEMS`);
  }
}

// 2. Unknown item returns blocked.
{
  const p = smartBuyPlan(emptyInv(), 9999, 'not_a_real_item');
  assert.equal(p.mode, 'blocked');
  assert.equal(p.reason, 'unknown item');
  assert.equal(p.cost, 0);
  assert.deepEqual(p.missing, []);
}

// 3. Full purchases when gold is sufficient (basic, consumable, core combine).
{
  const inv = emptyInv();
  const basic = smartBuyPlan(inv, 400, 'mouse');
  assert.equal(basic.mode, 'full');
  assert.equal(basic.buyId, 'mouse');
  assert.equal(basic.cost, 350);
  assert.equal(basic.fullCost, 350);

  const coffee = smartBuyPlan(['mouse', 'chair', 'hoodie', 'pomodoro', 'power_bank', 'sneakers'], 50, 'coffee');
  assert.equal(coffee.mode, 'full', 'consumable coffee succeeds even at 6/6 slots');
  assert.equal(coffee.buyId, 'coffee');
  assert.equal(coffee.cost, 50);

  const coffeePoor = smartBuyPlan(emptyInv(), 20, 'coffee');
  assert.equal(coffeePoor.mode, 'need_gold');
  assert.equal(coffeePoor.goldShort, 30);
  assert.equal(coffeePoor.nextComponentId, '');
  assert.equal(coffeePoor.nextComponentCost, 0);

  const combine = smartBuyPlan(['mouse', 'red_pen', '', '', '', ''], 700, 'gauntlet');
  assert.equal(combine.mode, 'full');
  assert.equal(combine.buyId, 'gauntlet');
  assert.equal(combine.cost, 700);
  assert.deepEqual(combine.missing, []);
}

// 4. Smart component auto-buy progression (gauntlet: mouse 350 + red_pen 450 = 1500 total).
{
  const inv = emptyInv();

  // 500g -> buys highest-cost affordable component (red_pen 450 over mouse 350).
  const step1 = smartBuyPlan(inv, 500, 'gauntlet');
  assert.equal(step1.mode, 'component');
  assert.equal(step1.buyId, 'red_pen');
  assert.equal(step1.cost, 450);
  assert.equal(step1.fullCost, 1500);
  assert.deepEqual(step1.missing, ['mouse', 'red_pen']);

  // 380g (from empty) -> can only afford mouse 350.
  const alt1 = smartBuyPlan(inv, 380, 'gauntlet');
  assert.equal(alt1.mode, 'component');
  assert.equal(alt1.buyId, 'mouse');
  assert.equal(alt1.cost, 350);

  // 200g (from empty) -> need_gold, cheapest next component is mouse 350.
  const poor = smartBuyPlan(inv, 200, 'gauntlet');
  assert.equal(poor.mode, 'need_gold');
  assert.equal(poor.buyId, '');
  assert.equal(poor.goldShort, 1300);
  assert.equal(poor.nextComponentId, 'mouse');
  assert.equal(poor.nextComponentCost, 350);

  // Execute step1 (buy red_pen), then with 380g buy mouse, then with 750g combine gauntlet for 700g.
  assert.ok(applyBuy(inv, null, step1.buyId, 1000).ok);
  const step2 = smartBuyPlan(inv, 380, 'gauntlet');
  assert.equal(step2.mode, 'component');
  assert.equal(step2.buyId, 'mouse');
  assert.equal(step2.cost, 350);
  assert.equal(step2.fullCost, 1050);

  assert.ok(applyBuy(inv, null, step2.buyId, 2000).ok);
  const step3 = smartBuyPlan(inv, 750, 'gauntlet');
  assert.equal(step3.mode, 'full');
  assert.equal(step3.buyId, 'gauntlet');
  assert.equal(step3.cost, 700);

  const res = applyBuy(inv, null, step3.buyId, 3000);
  assert.ok(res.ok);
  assert.equal(res.cost, 700);
  assert.equal(inv.filter(Boolean).length, 1);
  assert.equal(inv[res.slot], 'gauntlet');
}

// 5. Tie-break by recipe order when missing components have equal cost (rgb_keyboard: mouse 350, caffeine 350).
{
  const p = smartBuyPlan(emptyInv(), 400, 'rgb_keyboard');
  assert.equal(p.mode, 'component');
  assert.equal(p.buyId, 'mouse', 'equal-cost components tie-break by recipe order');
  assert.equal(p.cost, 350);
}

// 6. Duplicate components (armor_shredder: ['mouse','mouse'], energy_crate: ['caffeine','caffeine']).
{
  const inv1 = ['mouse', '', '', '', '', ''];
  const mc1 = missingComponents(inv1, 'armor_shredder');
  assert.deepEqual(mc1.ownedFlags, [true, false]);
  assert.deepEqual(mc1.missingIds, ['mouse']);
  assert.deepEqual(mc1.consumedSlots, [0]);
  assert.deepEqual(mc1.consumedSlots, recipePlan(inv1, 'armor_shredder').consumedSlots);

  const p1 = smartBuyPlan(inv1, 400, 'armor_shredder');
  assert.equal(p1.mode, 'component');
  assert.equal(p1.buyId, 'mouse');
  assert.equal(p1.cost, 350);
  assert.equal(p1.fullCost, 2050);

  const inv2 = ['mouse', 'chair', 'mouse', '', '', ''];
  const mc2 = missingComponents(inv2, 'armor_shredder');
  assert.deepEqual(mc2.ownedFlags, [true, true]);
  assert.deepEqual(mc2.missingIds, []);
  assert.deepEqual(mc2.consumedSlots, [0, 2]);
  assert.equal(smartBuyPlan(inv2, 1700, 'armor_shredder').mode, 'full');

  const invC = ['caffeine', '', '', '', '', ''];
  const mcC = missingComponents(invC, 'energy_crate');
  assert.deepEqual(mcC.ownedFlags, [true, false]);
  assert.deepEqual(mcC.missingIds, ['caffeine']);
  const pC = smartBuyPlan(invC, 400, 'energy_crate');
  assert.equal(pC.mode, 'component');
  assert.equal(pC.buyId, 'caffeine');
  assert.equal(pC.cost, 350);
  assert.equal(pC.fullCost, 900);
}

// 7. Full 6/6 inventory rules.
{
  // Combining into core succeeds when components are in the 6/6 inventory.
  const fullWithParts = ['mouse', 'red_pen', 'chair', 'hoodie', 'sneakers', 'pomodoro'];
  const combine = smartBuyPlan(fullWithParts, 700, 'gauntlet');
  assert.equal(combine.mode, 'full');
  assert.equal(combine.buyId, 'gauntlet');
  assert.equal(combine.cost, 700);

  // Buying a brand-new core (or basic) with 0 owned components when 6/6 full is blocked.
  const fullNoParts = ['chair', 'hoodie', 'sneakers', 'pomodoro', 'power_bank', 'tech_book'];
  const blockedCore = smartBuyPlan(fullNoParts, 3000, 'gauntlet');
  assert.equal(blockedCore.mode, 'blocked');
  assert.equal(blockedCore.reason, 'inventory full');

  const blockedBasic = smartBuyPlan(fullNoParts, 500, 'mouse');
  assert.equal(blockedBasic.mode, 'blocked');
  assert.equal(blockedBasic.reason, 'inventory full');

  // 6/6 full with 1 owned component and insufficient gold to combine directly: cannot buy 2nd component.
  const fullOnePart = ['mouse', 'chair', 'hoodie', 'sneakers', 'pomodoro', 'power_bank'];
  const needDirect = smartBuyPlan(fullOnePart, 500, 'gauntlet');
  assert.equal(needDirect.mode, 'need_gold');
  assert.equal(needDirect.cost, 1150);
  assert.equal(needDirect.goldShort, 650);
  assert.equal(needDirect.nextComponentId, '');
  assert.equal(needDirect.nextComponentCost, 0);
  assert.equal(smartBuyPlan(fullOnePart, 1150, 'gauntlet').mode, 'full');
}

// 8. Group rules (boots upgrade vs duplicate boots; active items exclusivity).
{
  // Upgrading sneakers -> jetpack succeeds (both full combine and component smart-buy).
  const hasSneakers = ['sneakers', '', '', '', '', ''];
  const upComp = smartBuyPlan(hasSneakers, 400, 'jetpack');
  assert.equal(upComp.mode, 'component');
  assert.equal(upComp.buyId, 'caffeine');
  assert.equal(upComp.cost, 350);

  const upFull = smartBuyPlan(hasSneakers, 800, 'jetpack');
  assert.equal(upFull.mode, 'full');
  assert.equal(upFull.buyId, 'jetpack');
  assert.equal(upFull.cost, 800);

  // Already owning jetpack -> buying slippers is blocked ('already own boots') and never buys hoodie.
  const hasJetpack = ['jetpack', '', '', '', '', ''];
  const dupBootsLow = smartBuyPlan(hasJetpack, 500, 'slippers');
  assert.equal(dupBootsLow.mode, 'blocked');
  assert.equal(dupBootsLow.reason, 'already own boots');

  const dupBootsRich = smartBuyPlan(hasJetpack, 5000, 'slippers');
  assert.equal(dupBootsRich.mode, 'blocked');
  assert.equal(dupBootsRich.reason, 'already own boots');

  // Already owning freeze_frame -> buying git_revert is blocked ('already own active') and never buys chair/hoodie.
  const hasFreeze = ['freeze_frame', '', '', '', '', ''];
  const dupActiveLow = smartBuyPlan(hasFreeze, 500, 'git_revert');
  assert.equal(dupActiveLow.mode, 'blocked');
  assert.equal(dupActiveLow.reason, 'already own active');

  const dupActiveRich = smartBuyPlan(hasFreeze, 5000, 'git_revert');
  assert.equal(dupActiveRich.mode, 'blocked');
  assert.equal(dupActiveRich.reason, 'already own active');
  assert.equal(buyBlocker(hasFreeze, 'git_revert'), 'already own active');
}

// 9. itemMatchesFilter checks.
{
  assert.ok(itemMatchesFilter(ITEMS.coffee, 'all'));
  assert.ok(itemMatchesFilter(ITEMS.coffee, 'consumable'));
  assert.ok(!itemMatchesFilter(ITEMS.coffee, 'basic'));
  assert.ok(itemMatchesFilter(ITEMS.mouse, 'basic'));
  assert.ok(itemMatchesFilter(ITEMS.mouse, 'ad'));
  assert.ok(!itemMatchesFilter(ITEMS.mouse, 'ap'));
  assert.ok(itemMatchesFilter(ITEMS.ultrawide, 'core'));
  assert.ok(itemMatchesFilter(ITEMS.ultrawide, 'ad'));
  assert.ok(itemMatchesFilter(ITEMS.ultrawide, 'as'));
  assert.ok(itemMatchesFilter(ITEMS.shield_breaker, 'ad'));
  assert.ok(itemMatchesFilter(ITEMS.armor_shredder, 'ad'));
  assert.ok(itemMatchesFilter(ITEMS.stackoverflow, 'ap'));
  assert.ok(itemMatchesFilter(ITEMS.midnight_oil, 'ap'));
  assert.ok(itemMatchesFilter(ITEMS.standing_desk, 'tank'));
  assert.ok(itemMatchesFilter(ITEMS.vpn_hoodie, 'tank'));
  assert.ok(itemMatchesFilter(ITEMS.vpn_hoodie, 'util'));
  assert.ok(itemMatchesFilter(ITEMS.rubber_duck, 'util'));
  assert.ok(itemMatchesFilter(ITEMS.sneakers, 'boots'));
  assert.ok(itemMatchesFilter(ITEMS.jetpack, 'boots'));
  assert.ok(!itemMatchesFilter(ITEMS.mouse, 'boots'));
  assert.ok(itemMatchesFilter(ITEMS.freeze_frame, 'active'));
  assert.ok(itemMatchesFilter(ITEMS.git_revert, 'active'));
  assert.ok(itemMatchesFilter(ITEMS.shadow_proxy, 'active'));
  assert.ok(!itemMatchesFilter(ITEMS.gauntlet, 'active'));
  assert.ok(!itemMatchesFilter(null, 'all'));
}

// 10. situationalCountersFor checks across all champions + role-only fallbacks.
{
  for (const [key, champ] of Object.entries(CHAMPIONS)) {
    const rec = situationalCountersFor(champ);
    assert.equal(rec.length, 6, `${key}: returns 6 situational counters`);
    const unique = new Set(rec);
    assert.equal(unique.size, 6, `${key}: situational counters are unique`);
    const buildSet = new Set(champ.build || []);
    for (const id of rec) {
      assert.ok(ITEMS[id], `${key}: counter "${id}" exists in ITEMS`);
      assert.equal(ITEMS[id].tier, 'core', `${key}: counter "${id}" is core tier`);
      assert.ok(!buildSet.has(id), `${key}: counter "${id}" is not already in champ.build`);
    }
  }

  const mageRec = situationalCountersFor({ role: 'Mage' });
  assert.equal(mageRec.length, 6);
  assert.ok(mageRec.includes('freeze_frame'), 'AP role recommends stasis');
  assert.ok(mageRec.includes('frost_cache'), 'AP role recommends slow');

  const adcRec = situationalCountersFor({ role: 'Marksman' });
  assert.equal(adcRec.length, 6);
  assert.ok(adcRec.includes('grievous_linter'), 'AD role recommends anti-heal');
  assert.ok(adcRec.includes('armor_shredder'), 'AD role recommends armor pen');
  assert.ok(adcRec.includes('shield_breaker'), 'AD role recommends anti-shield');

  const fallbackRec = situationalCountersFor(null);
  assert.equal(fallbackRec.length, 6);
}

// 11. Multi-component atomic smartBuyPlan & applySmartBuy (LoL Patch 14.19+ behavior).
{
  // 800g + empty inventory + gauntlet (mouse 350 + red_pen 450) -> buys BOTH in cost-descending order.
  const inv1 = emptyInv();
  const bt1 = [0, 0, 0, 0, 0, 0];
  const p1 = smartBuyPlan(inv1, 800, 'gauntlet');
  assert.equal(p1.mode, 'component');
  assert.deepEqual(p1.buyIds, ['red_pen', 'mouse']);
  assert.equal(p1.cost, 800);

  const r1 = applySmartBuy(inv1, bt1, 800, 'gauntlet', 5000);
  assert.equal(r1.ok, true);
  assert.equal(r1.mode, 'component');
  assert.deepEqual(r1.bought, ['red_pen', 'mouse']);
  assert.equal(r1.totalCost, 800);
  assert.deepEqual(inv1.slice(0, 2), ['red_pen', 'mouse']);
  assert.equal(bt1[0], 5000);
  assert.equal(bt1[1], 5000);

  // 750g + empty inventory + rgb_keyboard (mouse 350 + caffeine 350) -> buys BOTH for 700g.
  const inv2 = emptyInv();
  const p2 = smartBuyPlan(inv2, 750, 'rgb_keyboard');
  assert.equal(p2.mode, 'component');
  assert.deepEqual(p2.buyIds, ['mouse', 'caffeine']);
  assert.equal(p2.cost, 700);
  const r2 = applySmartBuy(inv2, [0, 0, 0, 0, 0, 0], 750, 'rgb_keyboard', 6000);
  assert.equal(r2.ok, true);
  assert.deepEqual(r2.bought, ['mouse', 'caffeine']);
  assert.equal(r2.totalCost, 700);

  // 5/6 inventory (only 1 empty slot) + 800g + gauntlet -> respects slot cap, buys only red_pen (450g).
  const inv3 = ['chair', 'hoodie', 'sneakers', 'pomodoro', 'power_bank', ''];
  const p3 = smartBuyPlan(inv3, 800, 'gauntlet');
  assert.equal(p3.mode, 'component');
  assert.deepEqual(p3.buyIds, ['red_pen']);
  assert.equal(p3.cost, 450);
  const r3 = applySmartBuy(inv3, [0, 0, 0, 0, 0, 0], 800, 'gauntlet', 7000);
  assert.equal(r3.ok, true);
  assert.deepEqual(r3.bought, ['red_pen']);
  assert.equal(r3.totalCost, 450);
  assert.equal(inv3[5], 'red_pen');
}

// 12. End-to-end OfflineSim: atomic smart-buy, 100% shop undo, accidental sell undo, and invalidation rules.
{
  const events = [];
  const sim = new OfflineSim({
    champ: 'pixel',
    name: 'Tester',
    emit: (type, payload) => events.push({ type, payload }),
    lobbyMs: 0,
    sandbox: false,
  });
  sim.receive('startNow');
  const me = sim.state.champions.get(sim.localId);
  const undoEvents = () => events.filter((e) => e.type === 'shopUndo').map((e) => e.payload);

  // Start in own fountain with 800g and empty inventory.
  me.x = FOUNTAIN.blue.x;
  me.y = FOUNTAIN.blue.y;
  me.gold = 800;
  me.items.fill('');
  events.length = 0;

  // Atomic smart-buy of rgb_keyboard (mouse 350 + caffeine 350 = 700g).
  sim.receive('buy', { item: 'rgb_keyboard', smart: true });
  assert.ok(me.items.includes('mouse'), 'OfflineSim smart-buy grants mouse');
  assert.ok(me.items.includes('caffeine'), 'OfflineSim smart-buy grants caffeine');
  assert.equal(me.gold, 100, 'OfflineSim smart-buy deducts exact 700g');
  assert.deepEqual(undoEvents(), [{ count: 1 }], 'OfflineSim emits shopUndo count=1 after smart-buy');

  // Undo restores empty inventory and exact 800g (100% refund).
  events.length = 0;
  sim.receive('undo', {});
  assert.deepEqual(me.items, emptyInv(), 'OfflineSim undo restores empty inventory');
  assert.equal(me.gold, 800, 'OfflineSim undo restores exact 800g');
  assert.deepEqual(undoEvents(), [{ count: 0 }], 'OfflineSim emits shopUndo count=0 after undo');

  // Buy mouse (350g -> 450g), sell slot 0 (+262g -> 712g), undo restores mouse AND exact 450g.
  events.length = 0;
  sim.receive('buy', { item: 'mouse' });
  assert.equal(me.items[0], 'mouse');
  assert.equal(me.gold, 450);
  sim.receive('sell', { slot: 0 });
  assert.equal(me.items[0], '');
  assert.equal(me.gold, 450 + 262);
  assert.deepEqual(undoEvents(), [{ count: 1 }, { count: 2 }]);

  events.length = 0;
  sim.receive('undo', {});
  assert.equal(me.items[0], 'mouse', 'OfflineSim undo reverses accidental sell');
  assert.equal(me.gold, 450, 'OfflineSim undo restores exact pre-sell gold');
  assert.deepEqual(undoEvents(), [{ count: 1 }]);

  // Moving outside fountain alive clears undo stack and rejects subsequent undo.
  events.length = 0;
  me.x = FOUNTAIN.blue.x + 1200;
  me.y = FOUNTAIN.blue.y + 1200;
  sim._champTick(me, 0.05);
  assert.deepEqual(undoEvents(), [{ count: 0 }], 'OfflineSim leaving fountain clears undo stack');
  sim.receive('undo', {});
  assert.equal(me.items[0], 'mouse', 'OfflineSim rejects undo after leaving fountain');
  assert.equal(me.gold, 450);

  // Drinking coffee clears undo stack.
  me.x = FOUNTAIN.blue.x;
  me.y = FOUNTAIN.blue.y;
  me.gold = 500;
  events.length = 0;
  sim.receive('buy', { item: 'caffeine' });
  assert.deepEqual(undoEvents(), [{ count: 1 }]);
  events.length = 0;
  sim.receive('buy', { item: 'coffee' });
  assert.deepEqual(undoEvents(), [{ count: 0 }], 'OfflineSim consuming coffee clears undo stack');

  // Casting a skill clears undo stack.
  me.gold = 500;
  sim.receive('buy', { item: 'chair' });
  assert.equal(me._undoStack.length, 1);
  events.length = 0;
  sim.receive('cast', { slot: 'q', x: me.x + 200, y: me.y });
  assert.deepEqual(undoEvents(), [{ count: 0 }], 'OfflineSim casting skill clears undo stack');

  // Dealing/taking damage clears undo stack.
  me.gold = 500;
  sim.receive('buy', { item: 'hoodie' });
  assert.equal(me._undoStack.length, 1);
  events.length = 0;
  const foe = [...sim.state.champions.values()].find((c) => c.team === 'red');
  sim._damage(foe, 50, me, false, true, 'true');
  assert.deepEqual(undoEvents(), [{ count: 0 }], 'OfflineSim dealing damage clears undo stack');
}

// 13. End-to-end TeamRoom parity: atomic smart-buy, 100% undo, invalidation, and hello reconnect sync.
{
  const REAL_NOW = Date.now;
  let fakeNow = 1_760_100_000_000;
  Date.now = () => fakeNow;
  const advance = (ms) => { fakeNow += ms; return fakeNow; };
  const origLog = console.log;
  console.log = (...args) => {
    if (typeof args[0] === 'string' && args[0].startsWith('[TeamRoom]')) return;
    origLog(...args);
  };
  try {
    const room = new TeamRoom();
    const handlers = {};
    room.roomId = 'shop_smoke_room';
    room.clients = [];
    room.broadcast = () => {};
    room.setSimulationInterval = () => {};
    room.lock = async () => {};
    room.unlock = async () => {};
    room.disconnect = async () => {};
    room.setMetadata = async () => {};
    room.onMessage = (type, cb) => { handlers[type] = cb; return () => {}; };
    room.allowReconnection = () => ({ then() { return this; }, catch() { return this; }, reject() {} });
    room.onCreate({ custom: true });

    const sent = [];
    const client = {
      sessionId: 'p1',
      auth: room.onAuth(null, { name: 'Dev', champ: 'pixel', side: 'blue' }),
      userData: {},
      view: null,
      send(type, payload) { sent.push({ type, payload }); },
    };
    room.clients.push(client);
    room.onJoin(client, { name: 'Dev', champ: 'pixel', side: 'blue' });
    room._startSelect();
    room._startLoading(fakeNow);
    room._startPlaying();
    room.bots.paused = true;

    const ch = room.champs.get('p1');
    const undoMsgs = () => sent.filter((m) => m.type === 'shopUndo').map((m) => m.payload);
    ch.x = FOUNTAIN.blue.x;
    ch.y = FOUNTAIN.blue.y;
    ch.gold = 800;
    ch.items.fill('');
    ch.boughtAt.fill(0);
    ch.undoStack.length = 0;
    sent.length = 0;

    // Atomic smart-buy in TeamRoom.
    advance(200);
    handlers.buy(client, { item: 'rgb_keyboard', smart: true });
    assert.ok(ch.items.includes('mouse') && ch.items.includes('caffeine'), 'TeamRoom smart-buy grants both components');
    assert.equal(ch.gold, 100, 'TeamRoom smart-buy deducts 700g');
    assert.deepEqual(undoMsgs(), [{ count: 1 }]);

    // Reconnect hello syncs shopUndo count.
    const reconnectClient = { sessionId: 'p1', userData: {}, send(type, payload) { sent.push({ type, payload }); } };
    sent.length = 0;
    handlers.hello(reconnectClient);
    assert.deepEqual(undoMsgs(), [{ count: 1 }], 'TeamRoom hello syncs current shopUndo count');

    // 100% Undo restores empty inventory and 800g.
    sent.length = 0;
    advance(200);
    handlers.undo(client);
    assert.deepEqual(Array.from(ch.items), emptyInv());
    assert.equal(ch.gold, 800);
    assert.deepEqual(undoMsgs(), [{ count: 0 }]);

    // Buy mouse, sell slot 0 (+262g), undo restores mouse & 450g.
    advance(200);
    handlers.buy(client, { item: 'mouse' });
    advance(200);
    handlers.sell(client, { slot: 0 });
    assert.equal(ch.gold, 450 + 262);
    sent.length = 0;
    advance(200);
    handlers.undo(client);
    assert.equal(ch.items[0], 'mouse');
    assert.equal(ch.gold, 450);
    assert.deepEqual(undoMsgs(), [{ count: 1 }]);

    // Leaving fountain alive clears undo stack & rejects undo.
    sent.length = 0;
    ch.x = FOUNTAIN.blue.x + 1200;
    ch.y = FOUNTAIN.blue.y + 1200;
    room._tickFountains(50, advance(50));
    assert.deepEqual(undoMsgs(), [{ count: 0 }], 'TeamRoom leaving fountain clears undo stack');
    advance(200);
    assert.equal(room._doUndo('p1'), false, 'TeamRoom rejects undo after leaving fountain');

    // Coffee clears undo stack.
    ch.x = FOUNTAIN.blue.x;
    ch.y = FOUNTAIN.blue.y;
    ch.gold = 500;
    advance(200);
    handlers.buy(client, { item: 'caffeine' });
    sent.length = 0;
    advance(200);
    handlers.buy(client, { item: 'coffee' });
    assert.deepEqual(undoMsgs(), [{ count: 0 }], 'TeamRoom coffee clears undo stack');

    // Damage clears undo stack.
    ch.gold = 500;
    advance(200);
    handlers.buy(client, { item: 'chair' });
    sent.length = 0;
    const enemy = [...room.champs.values()].find((c) => c.team === 'red');
    room._dealDamage(ch, enemy, 50, { kind: 'spell', trueDmg: true });
    assert.deepEqual(undoMsgs(), [{ count: 0 }], 'TeamRoom dealing damage clears undo stack');

    room.onDispose();
  } finally {
    Date.now = REAL_NOW;
    console.log = origLog;
  }
}

console.log('shop_smartbuy_smoke: all checks passed');
