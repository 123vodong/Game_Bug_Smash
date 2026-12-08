// src/core/I18n.js — Live runtime language switcher (zero game reset).
// Switch language in ESC menu via setLang('en' | 'vi'); subscribers update in place.
// Optional external locale packs (e.g., assets/locales/vi.json) are loaded on demand.

const LANG_KEY = 'bugsmash.lang';
const listeners = new Set();

const EN = {
  'menu.title': 'Match Menu',
  'menu.body': 'Adjust display, camera, or language, or leave the match.',
  'menu.resume': 'RESUME',
  'menu.leave': 'LEAVE MATCH',
  'menu.fx': 'FX',
  'menu.cam.locked': 'CAM: LOCKED',
  'menu.cam.free': 'CAM: FREE',
  'menu.lang': 'LANG',
  'ping.attack': 'ATTACK!',
  'ping.omw': 'ON MY WAY',
  'skill.unlearned': 'Upgrade this skill first (Shift + Q/W/E/R)',
  'skill.upgraded': 'Skill upgraded to Lv',
  // ShopPanel
  'shop.title': 'OFFICE SUPPLY STORE',
  'shop.inBase': 'In base - L-click to inspect, R-click to buy/sell',
  'shop.outBase': 'Return to base to shop - or shop while respawning (B = recall)',
  'shop.buildsInto': 'BUILDS INTO',
  'shop.requires': 'REQUIRES',
  'shop.reqHint': 'L-click: view · R-click: buy',
  'shop.finalTier': 'Final tier item',
  'shop.baseItem': 'Base component · no recipe',
  'shop.consumable': 'Consumable · used instantly',
  'shop.pickItem': 'Pick an item',
  'shop.pickHint': 'Left-click any item to inspect its recipe and stats.',
  'shop.inventory': 'INVENTORY',
  'shop.recommended': 'RECOMMENDED',
  'shop.hint': 'L-click: select · R-click: buy / sell · P / ESC close',
  'shop.buy': 'BUY',
  'shop.upgrade': 'UPGRADE',
  'shop.sell': 'SELL',
  'shop.undo': 'UNDO',
  'shop.ready': 'Ready to buy',
  'shop.combines': 'Combines owned components',
  'shop.instant': 'Used instantly on purchase',
  'shop.needGold': 'Need {gold} more gold',
  'shop.returnShop': 'Return to base to shop',
  'shop.returnSell': 'Return to base to sell',
  'shop.undoHint': 'Just bought - full refund',
  'shop.sellHint': 'Sells for 75% · right-click to sell',
  'shop.owned': 'OWNED',
  'shop.complete': 'Build complete - go push!',
  'shop.tab.rec': 'RECOMMENDED',
  'shop.tab.all': 'ALL ITEMS',
  'shop.tab.consumable': 'SNACKS',
  'shop.tab.basic': 'BASIC',
  'shop.tab.core': 'CORE',
  'shop.flt.all': 'ALL',
  'shop.flt.ad': 'AD',
  'shop.flt.ap': 'AP',
  'shop.flt.as': 'AS/CRIT',
  'shop.flt.tank': 'TANK',
  'shop.flt.util': 'CDR/MANA',
  'shop.flt.boots': 'BOOTS',
  'shop.flt.active': 'ACTIVE',
  'shop.searchPlaceholder': 'Search item, stat, passive...',
  'shop.close': 'CLOSE',
  'shop.baseTag': 'IN BASE',
  'shop.awayTag': 'AWAY',
  'shop.sec.starter': 'STARTER & BOOTS',
  'shop.sec.core': 'CORE BUILD',
  'shop.sec.counters': 'SITUATIONAL COUNTERS',
  'shop.sec.snacks': 'SNACKS',
  'shop.sec.basic': 'BASIC COMPONENTS',
  'shop.sec.bootsActive': 'BOOTS & ACTIVE GEAR',
  'shop.sec.coreGear': 'CORE GEAR',
  'shop.recTip': 'R-click / Dbl-click to smart-buy parts',
  'shop.coreSub': 'Auto-buys missing components on R-click',
  'shop.counterSub': 'Adapt to enemy team',
  'shop.buildTree': 'BUILD TREE',
  'shop.treeHint': 'L-click inspect | R-click buy',
  'shop.pin': 'PIN TARGET',
  'shop.pinned': 'PINNED',
  'shop.pinToast': 'Pinned {item} for Quick-Buy',
  'shop.unpinToast': 'Unpinned {item}',
  'shop.queue': 'QUEUE ITEM',
  'shop.queued': 'QUEUED',
  'shop.queuedToast': 'Queued {item} (R-click HUD icon to clear)',
  'shop.unqueueToast': 'Cleared queued item: {item}',
  'shop.queueReady': 'READY',
  'shop.buyParts': 'BUY {n} PARTS',
  'shop.undoAction': 'UNDO (100%)',
  'shop.undoDone': 'Undid last shop action (100% refund)',
  'shop.queueHudTip': '{item} - L-click: open build tree | R-click: clear',
  'shop.buyPart': 'BUY PART: {item}',
  'shop.buyPartShort': 'PART',
  'shop.boughtItem': 'Bought {item} (-{cost}g)',
  'shop.boughtPart': 'Bought {part} (-{cost}g) for {target}',
  'shop.needShort': 'NEED +{gold}g',
  'shop.needPartToast': 'Need +{partGold}g for {part} (+{fullGold}g full)',
  'shop.returnBtn': 'RETURN TO BASE TO SHOP',
  'shop.returnHint': 'Press B to Recall, or shop while respawning. Right-click any item to smart-buy.',
  'shop.fullCombineHint': 'Full combine: {cost}g | Right-click any item to auto-buy parts',
  'shop.savedHint': 'Combines owned parts (-{discount}g saved)',
  'shop.smartHint': 'Right-click or double-click any item to smart-buy',
  'shop.sellFreeHint': 'Right-click any inventory slot to sell and free a slot.',
  'shop.sellNowHint': 'Right-click any inventory slot to sell immediately.',
  'shop.rClickSells': '(R-click sells)',
  'shop.quickBuy': 'QUICK BUY',
  'shop.forItem': 'For {item}',
  'shop.noMatches': 'No matching office gear found',
  'shop.noMatchesSub': 'Try clearing your search term or switching stat filters.',
  'shop.resetFilters': 'RESET FILTERS',
  'shop.cannotBuy': 'CANNOT BUY',
  'shop.activeTag': 'ACTIVE [1]',
  'shop.quickPartLabel': 'PART: {item}',
  'shop.tier.consumable': 'CONSUMABLE',
  'shop.useEffect': 'Restores {heal} HP and {mana} mana over {sec}s.',
  'shop.clearSearch': 'Clear search',
  'shop.pinShort': 'PIN',
  'shop.actShort': 'ACT',
  'shop.pinTitle': 'Pin item to In-HUD Quick-Buy Bar',
  'shop.inspectPin': 'Inspect pinned target',
  'shop.unpinTitle': 'Unpin target',
  'shop.quickBuyTitle': 'Click to buy {item} immediately',
  'shop.combineCost': 'COMBINE {cost}g',
  'shop.goldLeft': '{cost}g left',
  'shop.combineFee': '+{cost}g combine',
  'shop.nextPartHint': 'Next part: {item} ({cost}g, need +{gold}g) | Right-click to smart-buy',
  'shop.slotTitle': '{item} - L-click inspect, R-click sell (+{gold}g)',
  'shop.block.full': 'Inventory full',
  'shop.block.boots': 'Already own boots',
  'shop.block.active': 'Already own active item',
  'shop.stat.ad': 'AD',
  'shop.stat.ap': 'AP',
  'shop.stat.hp': 'HP',
  'shop.stat.mana': 'Mana',
  'shop.stat.manaRegen': 'Mana/s',
  'shop.stat.armor': 'Armor',
  'shop.stat.armorPen': 'Armor Pen',
  'shop.stat.mr': 'MR',
  'shop.stat.mrPen': 'MR Pen',
  'shop.stat.ms': 'Move Speed',
  'shop.stat.as': 'Atk Speed',
  'shop.stat.haste': 'CDR',
  'shop.stat.lifesteal': 'Lifesteal',
  'shop.stat.apPct': 'Total AP',
  'shop.ctag.antiHeal': 'ANTI-HEAL',
  'shop.ctag.armorPen': 'ARMOR PEN',
  'shop.ctag.antiShield': 'ANTI-SHIELD',
  'shop.ctag.stasis': 'STASIS',
  'shop.ctag.cleanse': 'CLEANSE',
  'shop.ctag.stealth': 'STEALTH',
  'shop.ctag.antiCrit': 'ANTI-CRIT',
  'shop.ctag.magicDef': 'MAGIC DEF',
  'shop.ctag.lifeline': 'LIFELINE',
  'shop.ctag.slowField': 'SLOW FIELD',
  'shop.ctag.mrPen': 'MR PEN',
  'shop.ctag.hybridDef': 'HYBRID DEF',
  'shop.ctag.dmgCut': 'DAMAGE CUT',
  'shop.ctag.dualResist': 'DUAL RESIST',
  'shop.ctag.execute': 'EXECUTE',
  'shop.ctag.counter': 'COUNTER',
  // AugmentPanel
  'aug.title': 'CODE AUGMENT - LEVEL {lv}',
  'aug.sub': 'Choose 1 permanent upgrade for the rest of the match',
  'aug.pickHint': '[{n}] CLICK OR PRESS {n}',
  'aug.reroll': 'REROLL',
  'aug.rerolled': 'REROLLED',
  'aug.rerollFree': 'REROLL ({n} FREE)',
  'aug.readyOnDeath': 'Augment Lv {lv} ready — opens on next death',
  'aug.synergy': 'SYNERGY: {name}',
  // HUD & Scoreboard
  'hud.base': 'BASE',
  'hud.shop': 'SHOP',
  'hud.info': 'INFO',
  'sb.yourTeam': 'YOUR TEAM',
  'sb.kills': 'kills',
  'sb.towers': 'towers',
  // Practice & Swap Champ
  'prac.swap': 'SWAP CHAMP',
  'prac.swapTitle': 'SWAP CHAMPION (PRACTICE)',
  'prac.swapBody': 'Pick any champion to switch immediately mid-match:',
  'prac.noCd': '0s CD',
  'prac.noMana': 'NO MANA',
  'prac.noDmg': 'NO DMG',
  'prac.lvUp': '+LV',
  'prac.gold': '+5000g',
  'prac.dummy': '+DUMMY',
  'prac.clearDummy': 'CLEAR',
  'prac.status': 'PRACTICE MODE · sandbox controls top-left / ESC',
  // Main Menu & Settings
  'main.play': 'PLAY',
  'main.multiplayer': 'TEAM & ONLINE',
  'main.personal': 'PERSONAL',
  'main.team': 'TEAM 5v5',
  'main.practice': 'TEST CHAMPS',
  'main.settings': 'SETTINGS',
  'main.career': 'CAREER',
  'main.levels': 'LEVELS',
  'main.about': 'ⓘ about · credits',
  'main.story': '📖 STORY MODE',
  'main.daily': 'DAILY MISSIONS',
  'main.devTip': 'DEV TIP',
  'set.title': '⚙ SETTINGS',
  'set.tab.settings': 'AUDIO & FX',
  'set.tab.controls': 'CONTROLS',
  'set.tab.about': 'ABOUT',
  'set.volume': 'Volume',
  'set.sound': 'Sound',
  'set.soundSub': 'M key mutes in every mode',
  'set.shake': 'Screen shake',
  'set.shakeSub': 'Slams, explosions, boss hits',
  'set.flashes': 'Flashes',
  'set.flashesSub': 'Full-screen flashes (turn off if they bother your eyes)',
  'set.fx': 'Team 5v5 effects',
  'set.fxSub': 'Low = smoother on old laptops / phones',
  'set.lang': 'Language',
  'set.langSub': 'English / Tiếng Việt (applies immediately)',
  'set.replay': '↺ REPLAY TUTORIALS',
  'set.replaySub': 'Campaign coach, arena tips and siege tips',
  'set.replayToast': 'Tutorials reset — the coach and tips will show again.',
  // Team Lobby / Select / Custom
  'ui.back': '◀ BACK',
  'ui.backLobby': '◀ BACK TO LOBBY',
  'ui.cancel': '✕ CANCEL',
  'ui.leave': '✕ LEAVE',
  'ui.join': 'JOIN',
  'ui.start': '▶ START',
  'ui.startNow': '▶ START NOW',
  'lobby.quickMatch': 'QUICK MATCH',
  'lobby.practice': '🤖 PRACTICE',
  'lobby.custom': '🏠 CUSTOM ROOMS',
  'lobby.ranks': '🏆 RANKS',
  'select.lockIn': 'LOCK IN',
  'custom.title': 'CUSTOM ROOMS',
  'custom.refresh': '⟳ REFRESH',
  'custom.code': '🔑 JOIN BY CODE',
  'custom.create': '＋ CREATE ROOM',
};

const DICTS = { en: EN, vi: { ...EN } };
let current = 'en';
let viLoaded = false;

try {
  const saved = window.localStorage?.getItem(LANG_KEY);
  if (saved === 'en' || saved === 'vi') current = saved;
} catch (_) { /* default en */ }

async function loadExternalLocale(code) {
  if (code !== 'vi' || viLoaded) return;
  viLoaded = true;
  try {
    const res = await fetch('assets/locales/vi.json', { cache: 'no-store' });
    if (res.ok) {
      const json = await res.json();
      if (json && typeof json === 'object') Object.assign(DICTS.vi, json);
      notify();
    }
  } catch (_) { /* optional external locale file */ }
}

function notify() {
  for (const fn of listeners) {
    try { fn(current); } catch (_) { /* ignore */ }
  }
}

export function getLang() { return current; }

export function setLang(code) {
  const next = code === 'vi' ? 'vi' : 'en';
  current = next;
  try { window.localStorage?.setItem(LANG_KEY, next); } catch (_) { /* ignore */ }
  if (next === 'vi') loadExternalLocale('vi');
  notify();
  return current;
}

export function toggleLang() {
  return setLang(current === 'en' ? 'vi' : 'en');
}

export function registerLocale(code, map) {
  if (!DICTS[code]) DICTS[code] = { ...EN };
  Object.assign(DICTS[code], map || {});
  if (code === current) notify();
}

export function onLangChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function t(key, vars = null) {
  let s = DICTS[current]?.[key] ?? DICTS.en[key] ?? key;
  if (vars && typeof vars === 'object') {
    for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, String(v));
  }
  return s;
}

/** Look up a localized content string (skill/item/spell/augment desc), falling back to English data. */
export function tText(key, fallback = '') {
  return current === 'en' ? fallback : (DICTS[current]?.[key] || fallback);
}

if (current === 'vi') loadExternalLocale('vi');
