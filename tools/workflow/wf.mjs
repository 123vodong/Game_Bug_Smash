// tools/workflow/wf.mjs — live board for the orchestrator workflow (who is doing what, which step).
//   node tools/workflow/wf.mjs serve [port]        board at http://localhost:2799 (reads .claude/workflow/*)
//   node tools/workflow/wf.mjs hook                Claude Code hook: stdin JSON -> events.jsonl
//   node tools/workflow/wf.mjs step <id> <todo|doing|done|blocked> "<title>" [owner] [model]
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';

const root = process.env.CLAUDE_PROJECT_DIR || process.cwd();
const dir = path.join(root, '.claude', 'workflow');
const EV = path.join(dir, 'events.jsonl'), PLAN = path.join(dir, 'plan.json');
const [cmd, ...args] = process.argv.slice(2);
fs.mkdirSync(dir, { recursive: true });

if (cmd === 'hook') {
  let raw = '';
  process.stdin.on('data', (d) => { raw += d; });
  process.stdin.on('end', () => {
    try {
      const j = JSON.parse(raw), ti = j.tool_input || {};
      const detail = ti.file_path || ti.command || ti.pattern || ti.description || ti.path || '';
      const e = { t: Date.now(), ev: j.hook_event_name, agent: j.agent_id || 'main', type: j.agent_type || 'orchestrator', tool: j.tool_name || '', detail: String(detail).slice(0, 140), desc: ti.description || '', model: ti.model || '' };
      if (j.hook_event_name === 'SubagentStop') e.detail = String(j.last_assistant_message || '').slice(0, 200);
      fs.appendFileSync(EV, JSON.stringify(e) + '\n');
    } catch (_) { /* a logging hook must never break the session */ }
  });
} else if (cmd === 'step') {
  const [id, status, title, owner = '', model = ''] = args;
  const plan = fs.existsSync(PLAN) ? JSON.parse(fs.readFileSync(PLAN, 'utf8')) : {};
  plan[id] = { ...(plan[id] || {}), status, title: title || (plan[id] || {}).title || id, owner: owner || (plan[id] || {}).owner || '', model: model || (plan[id] || {}).model || '', t: Date.now() };
  fs.writeFileSync(PLAN, JSON.stringify(plan, null, 1));
} else if (cmd === 'serve') {
  const port = Number(args[0]) || 2799;
  const read = (f, d) => { try { return fs.readFileSync(f, 'utf8'); } catch (_) { return d; } };
  http.createServer((req, res) => {
    if (req.url.startsWith('/data')) {
      const events = read(EV, '').trim().split('\n').filter(Boolean).slice(-600).map((l) => { try { return JSON.parse(l); } catch (_) { return null; } }).filter(Boolean);
      res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' });
      res.end(JSON.stringify({ now: Date.now(), plan: JSON.parse(read(PLAN, '{}')), events }));
    } else { res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); res.end(PAGE.replace('__MODELS__', JSON.stringify(agentModels()))); }
  }).listen(port, () => console.log(`workflow board: http://localhost:${port}`));
} else console.log('usage: wf.mjs serve|hook|step');

// agent name -> model tier, read from the `model:` line of each .claude/agents/*.md
function agentModels() {
  const out = { orchestrator: 'orchestrator' }, ad = path.join(root, '.claude', 'agents');
  try { for (const f of fs.readdirSync(ad)) { const m = /^model:\s*(\S+)/m.exec(fs.readFileSync(path.join(ad, f), 'utf8')); if (m) out[f.replace(/\.md$/, '')] = m[1]; } } catch (_) { /* no agents dir */ }
  return out;
}

const PAGE = `<!doctype html><meta charset=utf-8><title>Workflow board</title><style>
:root{color-scheme:dark}body{margin:0;font:14px system-ui;background:#0e1116;color:#e6edf3;padding:16px}
h1{font-size:18px;margin:0 0 12px}h2{font-size:13px;color:#8b98a9;margin:16px 0 6px;letter-spacing:.06em;text-transform:uppercase}
.cols{display:grid;grid-template-columns:repeat(4,1fr);gap:10px}.col{background:#161b22;border-radius:8px;padding:8px;min-height:60px}
.card{background:#1f2630;border-left:4px solid #556;border-radius:6px;padding:7px 9px;margin:6px 0}
.badge{font-size:11px;padding:1px 6px;border-radius:9px;margin-left:6px;background:#2d3748}
.opus{border-color:#c084fc}.sonnet{border-color:#60a5fa}.haiku{border-color:#34d399}.orchestrator{border-color:#fbbf24}
.run{box-shadow:0 0 0 1px #34d39966}.dim{color:#8b98a9;font-size:12px}.agents{display:grid;grid-template-columns:repeat(auto-fill,minmax(320px,1fr));gap:10px}
.dot{display:inline-block;width:8px;height:8px;border-radius:50%;margin-right:6px;background:#556}.on .dot{background:#34d399;animation:p 1s infinite}@keyframes p{50%{opacity:.3}}
code{color:#a5b4fc}
</style><h1>Workflow board <span class=dim id=clock></span></h1><h2>Plan</h2><div class=cols id=plan></div><h2>Agents</h2><div class=agents id=agents></div>
<script>
const MODEL=__MODELS__;
const esc=s=>String(s).replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c])),ago=ms=>ms<90e3?Math.round(ms/1e3)+'s':Math.round(ms/6e4)+'m';
async function tick(){const d=await (await fetch('/data')).json();clock.textContent=new Date(d.now).toLocaleTimeString();
const col={todo:'To do',doing:'Doing',blocked:'Blocked',done:'Done'};
plan.innerHTML=Object.keys(col).map(k=>'<div class=col><b>'+col[k]+'</b>'+Object.entries(d.plan).filter(([,v])=>v.status===k).map(([id,v])=>'<div class="card '+(v.model||'')+'"><b>'+esc(id)+'</b> '+esc(v.title)+'<div class=dim>'+esc(v.owner)+(v.model?'<span class=badge>'+esc(v.model)+'</span>':'')+'</div></div>').join('')+'</div>').join('');
const ag={};for(const e of d.events){const k=e.agent;const a=ag[k]=ag[k]||{type:e.type,start:e.t,last:e.t,n:0,done:false,tool:'',detail:'',tools:{}};
 if(e.ev==='SubagentStop'){a.done=true;a.summary=e.detail}else if(e.tool){a.n++;a.tool=e.tool;a.detail=e.detail;a.tools[e.tool]=(a.tools[e.tool]||0)+1}a.last=e.t}
agents.innerHTML=Object.entries(ag).reverse().slice(0,14).map(([id,a])=>{const live=!a.done&&d.now-a.last<120e3&&a.type!=='orchestrator'||(a.type==='orchestrator'&&d.now-a.last<30e3);const m=MODEL[a.type]||'';
return '<div class="card '+(m)+(live?' run on':'')+'"><span class=dot></span><b>'+esc(a.type)+'</b><span class=badge>'+esc(m||'?')+'</span><span class=badge>'+a.n+' tool calls</span>'
+'<div class=dim>'+(a.done?'finished':live?'working':'idle')+' · '+ago(d.now-a.start)+' since start</div>'
+(a.tool?'<div>'+esc(a.tool)+' <code>'+esc(a.detail)+'</code></div>':'')+(a.summary?'<div class=dim>'+esc(a.summary.slice(0,160))+'</div>':'')+'</div>'}).join('')||'<div class=dim>no events yet</div>'}
tick();setInterval(tick,1500);
</script>`;
