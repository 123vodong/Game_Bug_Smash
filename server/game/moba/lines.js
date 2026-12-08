// server/game/moba/lines.js - Team Mode copy: kill feed, announcements, bot
// chat. Pure data. Placeholders: {a} killer, {b} victim, {team}/{enemy} team
// labels, {n} numbers. Champion-specific lines (pick/kill/death) live in
// shared/moba/champions.js -> `lines`.
// Author: Duke Nguyen (duc.nguyen@onethesis.com)

/** Champion kill lines (breakdown section 5 humor pass). */
export const KILL_LINES = [
  '{a} pushed {b} to production',
  '{a} code-reviewed {b} into oblivion',
  '{a} force-merged over {b}',
  "{a} closed {b} as Won't Fix",
  "{a} reverted {b}'s last commit",
  '{a} moved {b} to the backlog',
  '{a} rebased {b} out of existence',
  '{a} deprecated {b}',
  '{a} found a race condition in {b}',
  '{a} git-blamed {b}',
];

/** Deaths without a champion to credit ("executed"). */
export const EXECUTE_LINES = {
  tower:    ['{b} got blocked by the Firewall', '{b} failed the security audit'],
  minion:   ['{b} got swarmed by a bug wave', '{b} drowned in tickets'],
  super:    ['{b} got steamrolled by a Production Mech', '{b} was deprecated by Production Mechs'],
  monster:  ['{b} touched legacy code and regretted it', '{b} got eaten by legacy code'],
  epic:     ['{b} was crushed by THE DEADLINE', "{b} got distracted by the CEO's bug"],
  fountain: ["{b} tried to deploy straight to the enemy's prod"],
  other:    ['{b} crashed'],
};

/** Kill streak banners (killer's streak after the kill). */
export const STREAKS = {
  3: { icon: '', label: 'is on a hot streak' },
  5: { icon: '', label: 'is SHIPPING NONSTOP' },
  7: { icon: '', label: 'is a 10x ENGINEER' },
  10: { icon: '', label: 'replaced the whole team with AI' },
};
export const SHUTDOWN_MIN_STREAK = 3;
export const SHUTDOWN_BOUNTY_TAG = '[SHUTDOWN +{n}g]';

/** Structure display names. */
export const TOWER_NAMES = { 1: 'outer Firewall', 2: 'inner Firewall', 3: 'Core Firewall' };
export const INHIBITOR_NAME = 'Deploy Gate';
export const SUPER_MINION_NAME = 'Production Mech';
export const CORE_NAME = 'Production Server';

/** Deploy Gate Inhibitor announcer and feed copy templates. */
export const INHIBITOR_COPY = {
  downTitle: 'DEPLOY GATE DESTROYED',
  downSub: "{owner}'s {lane} Deploy Gate is down - Production Mechs deploying (rebuilds in {s}s)",
  soonTitle: 'DEPLOY GATE REBOOTING SOON',
  soonSub: "{owner}'s {lane} Deploy Gate restores in {s} seconds",
  respawnTitle: 'DEPLOY GATE RESTORED',
  respawnSub: "{owner}'s {lane} Deploy Gate is back online - Production Mech waves halted",
};

/** Bot chat by trigger (kept short - chat is a sidebar). */
export const BOT_TEAM_LINES = {
  start: ['gl hf', 'standup is over, lets ship', 'who has the jira ticket for this?', 'good luck team, clean builds only', 'remember: no deploys on friday'],
  recall: ['b', 'brb coffee run', 'going back to buy a keyboard', 'recalling, cover me'],
  kill: ['ez', 'merged', 'LGTM', 'ship it', 'closed as fixed'],
  death: ['lag', 'who put a firewall there', 'my bad', 'it works on my machine!!', 'the unit tests passed locally!'],
  towerWon: ['firewall down!', 'push push push', 'their prod is next', 'deploying to their server rn'],
  towerLost: ['they took our firewall', 'defend!!', 'who was on call??'],
  inhibWon: ['deploy gate down! production mechs rolling in', 'super wave unlocked, group and end', 'their deploy gate is offline - push!', 'deploy gate breached, prod server is exposed'],
  inhibLost: ['our deploy gate is down, clear the super wave!', 'defend base! production mechs incoming', 'hold the line until deploy gate reboots', 'clear supers before they reach prod server'],
  shutdown: ['huge shutdown bonus secured', 'bounty collected, back to the sprint', 'that streak is finally closed as resolved'],
  epicWon: ['CEO bug fixed', 'deadline met. barely.', 'gg objective', 'bonus secured'],
  epicSpawn: ['group for the objective!', 'river, now', 'who wants overtime?'],
  win: ['gg ez', 'gg wp', 'shipped', 'GG', 'prod is down, not our problem anymore'],
  lose: ['gg', 'post-mortem at 9am...', 'ff... jk gg', 'gg, who wrote the rollback plan?'],
  idle: ['farm farm farm', "who's doing the code review after?", 'mid missing', 'my keyboard is clicky', 'anyone else hungry?', 'where is the office coffee?'],
  takeover: ['{b} disconnected, I got this', 'covering for {b} until they reboot'],
  // Experience Pass 1: rollback vote
  voteYes: ['ok rollback it, I want to go home', 'yes. revert everything.', 'rollback, I have a dentist appointment'],
  voteNo: ['I voted no, I have stock options', 'no. we can still hotfix this', 'no rollback, I believe in this sprint'],
  handback: ['welcome back {b}, I only pushed to main twice', '{b} is back, returning the laptop'],
};

/** Experience Pass 1: reconnect / disconnect feed lines ({a} = the human). */
export const DISCONNECT_LINE = '{a} lost Wi-Fi - a bot holds their laptop until they are back';
export const RECONNECT_LINES = [
  "{a} is back - 'just restarting my router'",
  '{a} returned. The bot already pushed to main.',
];
export const RECONNECT_TIMEOUT_LINE = '{a} did not come back - the bot keeps their laptop';

/** Experience Pass 1: rollback (concede) vote copy. */
export const ROLLBACK_PASS_TITLE = '{team} rolled back. {other} ships unopposed.';
export const ROLLBACK_PASS_SUB = 'Rollback vote passed {yes}/{need} after {t}';
export const ROLLBACK_FAIL_LINE = 'Rollback rejected. The sprint continues';
export const ROLLBACK_START_LINE = "{by} wants last Friday's build back - rollback vote ({yes}/{need})";

/** Bots answer humans in chat when a message matches (first match wins). */
export const BOT_TEAM_REPLIES = [
  { re: /\bbots?\b|\bai\b|robot/i,
    lines: ["I'm not a bot, I'm a contractor", 'beep boop... I mean, hello fellow dev', 'bot? I have feelings. and deadlines.'] },
  { re: /\b(help|how|what do i do)\b/i,
    lines: ['last-hit the bugs for gold', 'B to recall, shop in the fountain', 'stay behind your minions near towers',
      'R unlocks at level 6', 'kill the Firewalls, then their Production Server'] },
  { re: /\b(gank|mid|top|bot lane)\b/i, lines: ['omw', 'on my way', 'give me 10 sec', 'ping me when they push'] },
  { re: /\bgg\b/i, lines: ['gg', 'gg wp', 'gg, ship it'] },
  { re: /\b(lol|lmao|haha|hihi|kkk)\b|=\)\)/i, lines: ['haha', 'lmao', 'this codebase is the real joke'] },
  { re: /\b(noob|ez|trash|bad)\b/i, lines: ['skill issue tbh', "that's going in your perf review", "calm down, it's just a sprint"] },
  { re: /\b(coffee|cafe)\b/i, lines: ['fresh espresso coming up', 'coffee is a dependency', 'buy a coffee in the shop, it heals'] },
  { re: /\b(hi|hello|hey|yo|sup)\b/i, lines: ['hey there', 'morning', 'ready for standup', 'welcome to the sprint'] },
  { re: /\b(inhib|inhibitor|deploy gate|super|mech)\b/i, lines: ['break a Deploy Gate to spawn Production Mechs in that lane', 'Deploy Gates reboot after 5 minutes - defend base until it comes back online'] },
];

