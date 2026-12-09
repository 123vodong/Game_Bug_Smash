// units/icons.js - floating 3D billboard champion crest & world glyph atlas.
// ONE instanced billboard draw call, one shared high-DPI procedural vector CanvasTexture
// (built once), fixed instance buffers: zero per-frame allocations, zero raw emojis.
// Author: Duke Nguyen <duc.nguyen@onethesis.com>
import * as THREE from 'three';
import { CHAMPIONS } from '../../../shared/moba/champions.js';

const COLS = 6;
const CELL = 128;

// Unique 2-letter geometric monograms synced 1:1 with hud/select-icons.js.
const CHAMP_MONOGRAMS = {
  pixel: 'PI', stack: 'ST', ops: 'OP', tester: 'TE', zero: 'ZE', model: 'MD',
  guard: 'BK', cleaner: 'MP', courier: 'RU', embedded: 'VO', dev: 'PT', appdev: 'SW',
  sprint: 'SP', cache: 'CH', hr: 'HI', lint: 'LI', barista: 'BW', oncall: 'PG',
  lex: 'LX', closer: 'CS', growth: 'GR', wire: 'WI', indie: 'IN', mod: 'MO',
  ledger: 'LG', roadmap: 'RM', recruiter: 'RE', arch: 'AR', cloudy: 'CD', router: 'RT',
  em: 'EM', cabler: 'CB', viral: 'VI', clip: 'CP', ticket: 'TI', aide: 'AI',
};

// Procedural world/objective/status glyph keys appended after champion crests in the shared atlas.
const WORLD_GLYPHS = [
  'server', 'shield', 'bug', 'coffee', 'duck', 'hazard', 'deadline', 'target',
];

function toHexColor(num, fallback = '#0ac8b9') {
  if (!Number.isFinite(num)) return fallback;
  return '#' + ((num >>> 0) & 0xffffff).toString(16).padStart(6, '0');
}

function mixHex(hexA, hexB, t) {
  const a = parseInt(hexA.slice(1), 16);
  const b = parseInt(hexB.slice(1), 16);
  const r = Math.round(((a >> 16) & 255) * (1 - t) + ((b >> 16) & 255) * t);
  const g = Math.round(((a >> 8) & 255) * (1 - t) + ((b >> 8) & 255) * t);
  const bl = Math.round((a & 255) * (1 - t) + (b & 255) * t);
  return '#' + ((r << 16) | (g << 8) | bl).toString(16).padStart(6, '0');
}

function traceHex(g, cx, cy, r) {
  g.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 3;
    const px = cx + Math.cos(a) * r;
    const py = cy + Math.sin(a) * r;
    if (i === 0) g.moveTo(px, py);
    else g.lineTo(px, py);
  }
  g.closePath();
}

function drawLaneMark(g, lane, cx, cy, s) {
  g.save();
  g.translate(cx, cy);
  g.fillStyle = '#060c14';
  if (lane === 'top') {
    g.beginPath();
    g.moveTo(-s, s); g.lineTo(-s, -s); g.lineTo(s, -s);
    g.lineTo(s * 0.45, -s * 0.45); g.lineTo(-s * 0.45, -s * 0.45); g.lineTo(-s * 0.45, s * 0.45);
    g.closePath(); g.fill();
  } else if (lane === 'bot') {
    g.beginPath();
    g.moveTo(s, -s); g.lineTo(s, s); g.lineTo(-s, s);
    g.lineTo(-s * 0.45, s * 0.45); g.lineTo(s * 0.45, s * 0.45); g.lineTo(s * 0.45, -s * 0.45);
    g.closePath(); g.fill();
  } else if (lane === 'jungle') {
    g.beginPath();
    g.moveTo(0, -s); g.lineTo(s * 0.52, 0.15 * s); g.lineTo(0, s); g.lineTo(-s * 0.52, 0.15 * s);
    g.closePath(); g.fill();
    g.beginPath();
    g.moveTo(-s * 0.9, -s * 0.2); g.lineTo(-s * 0.2, s * 0.9); g.lineTo(-s * 0.55, s * 0.35);
    g.closePath(); g.fill();
    g.beginPath();
    g.moveTo(s * 0.9, -s * 0.2); g.lineTo(s * 0.2, s * 0.9); g.lineTo(s * 0.55, s * 0.35);
    g.closePath(); g.fill();
  } else if (lane === 'support') {
    g.beginPath();
    g.moveTo(0, -s); g.lineTo(s * 0.82, -s * 0.48); g.lineTo(s * 0.82, s * 0.18);
    g.lineTo(0, s); g.lineTo(-s * 0.82, s * 0.18); g.lineTo(-s * 0.82, -s * 0.48);
    g.closePath(); g.fill();
  } else {
    g.beginPath();
    g.moveTo(-s * 0.85, s * 0.85); g.lineTo(s * 0.35, -s * 0.85);
    g.lineTo(s * 0.85, -s * 0.85); g.lineTo(-s * 0.35, s * 0.85);
    g.closePath(); g.fill();
  }
  g.restore();
}

/**
 * Renders a crisp Cyber-IDE hexagonal champion crest onto a 2D canvas context.
 */
export function drawChampCrestOnCanvas(g, id, cx, cy, radius, champDef) {
  const def = champDef || CHAMPIONS[id] || null;
  const accent = def ? toHexColor(def.color) : '#0ac8b9';
  const hi = mixHex(accent, '#ffffff', 0.38);
  const deep = mixHex('#071018', accent, 0.24);
  const rimDark = mixHex('#04080e', accent, 0.44);
  const mono = CHAMP_MONOGRAMS[id]
    || String(def?.name || id || '??').replace(/[^a-zA-Z0-9]/g, '').slice(0, 2).toUpperCase()
    || '??';

  g.save();
  // Outer obsidian bevel hex
  traceHex(g, cx, cy, radius);
  g.fillStyle = '#060c14';
  g.fill();
  g.lineWidth = Math.max(2, radius * 0.085);
  g.strokeStyle = rimDark;
  g.stroke();

  // Inner chamfered panel
  traceHex(g, cx, cy, radius * 0.87);
  g.fillStyle = deep;
  g.fill();
  g.lineWidth = Math.max(1.5, radius * 0.058);
  g.strokeStyle = accent;
  g.stroke();

  // Top glossy facet
  g.beginPath();
  g.moveTo(cx, cy - radius * 0.83);
  g.lineTo(cx + radius * 0.72, cy - radius * 0.41);
  g.lineTo(cx, cy + radius * 0.05);
  g.lineTo(cx - radius * 0.72, cy - radius * 0.41);
  g.closePath();
  g.fillStyle = accent;
  g.globalAlpha = 0.16;
  g.fill();
  g.globalAlpha = 1;

  // Corner specular micro-ticks
  g.strokeStyle = hi;
  g.lineWidth = Math.max(1.2, radius * 0.042);
  g.lineCap = 'round';
  g.globalAlpha = 0.65;
  const tx = radius * 0.62, ty = radius * 0.34, tx2 = radius * 0.42, ty2 = radius * 0.46;
  g.beginPath();
  g.moveTo(cx - tx, cy - ty); g.lineTo(cx - tx2, cy - ty2);
  g.moveTo(cx + tx, cy - ty); g.lineTo(cx + tx2, cy - ty2);
  g.moveTo(cx - tx, cy + ty); g.lineTo(cx - tx2, cy + ty2);
  g.moveTo(cx + tx, cy + ty); g.lineTo(cx + tx2, cy + ty2);
  g.stroke();
  g.globalAlpha = 1;

  // Crisp bold 2-letter monogram
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `800 ${Math.round(radius * 0.72)}px "Segoe UI", system-ui, sans-serif`;
  g.fillStyle = 'rgba(0,0,0,0.65)';
  g.fillText(mono, cx, cy + radius * 0.05);
  g.fillStyle = '#f3f7fa';
  g.fillText(mono, cx, cy - radius * 0.01);

  // Miniature bottom hex lane badge
  const by = cy + radius * 0.64;
  const br = radius * 0.30;
  traceHex(g, cx, by, br);
  g.fillStyle = accent;
  g.fill();
  g.lineWidth = Math.max(1.4, radius * 0.052);
  g.strokeStyle = '#060c14';
  g.stroke();
  drawLaneMark(g, def?.lane || 'mid', cx, by, br * 0.48);

  g.restore();
}

/**
 * Renders crisp procedural vector world/objective/buff/bug glyphs on transparent Canvas2D.
 * Kinds: server | shield | bug | coffee | duck | hazard | deadline | target
 */
export function drawWorldGlyphOnCanvas(g, kind, cx, cy, r) {
  const palette = {
    server: '#39c2ff',
    shield: '#dce8f5',
    bug: '#f0d58a',
    coffee: '#50e88a',
    duck: '#ffd23f',
    hazard: '#f59e0b',
    deadline: '#ff5e5e',
    target: '#ff5e5e',
  };
  const col = palette[kind] || '#0ac8b9';
  g.save();
  // Translucent dark obsidian medallion backing
  traceHex(g, cx, cy, r);
  g.fillStyle = 'rgba(6, 12, 20, 0.90)';
  g.fill();
  g.lineWidth = Math.max(2, r * 0.07);
  g.strokeStyle = col;
  g.stroke();

  g.strokeStyle = col;
  g.fillStyle = col;
  g.lineWidth = Math.max(2.2, r * 0.075);
  g.lineCap = 'round';
  g.lineJoin = 'round';
  const s = r * 0.48;

  if (kind === 'server') {
    for (const oy of [-s * 0.62, 0, s * 0.62]) {
      g.strokeRect(cx - s * 0.85, cy + oy - s * 0.24, s * 1.7, s * 0.48);
      g.beginPath(); g.arc(cx - s * 0.48, cy + oy, s * 0.1, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.moveTo(cx - s * 0.1, cy + oy); g.lineTo(cx + s * 0.56, cy + oy); g.stroke();
    }
  } else if (kind === 'shield') {
    g.beginPath();
    g.moveTo(cx, cy - s); g.lineTo(cx + s * 0.82, cy - s * 0.55); g.lineTo(cx + s * 0.82, cy + s * 0.15);
    g.quadraticCurveTo(cx + s * 0.65, cy + s * 0.78, cx, cy + s);
    g.quadraticCurveTo(cx - s * 0.65, cy + s * 0.78, cx - s * 0.82, cy + s * 0.15);
    g.lineTo(cx - s * 0.82, cy - s * 0.55); g.closePath();
    g.globalAlpha = 0.22; g.fill(); g.globalAlpha = 1; g.stroke();
    g.beginPath(); g.moveTo(cx, cy - s * 0.55); g.lineTo(cx, cy + s * 0.6); g.stroke();
  } else if (kind === 'bug') {
    g.beginPath(); g.ellipse(cx, cy + s * 0.12, s * 0.58, s * 0.72, 0, 0, Math.PI * 2);
    g.globalAlpha = 0.22; g.fill(); g.globalAlpha = 1; g.stroke();
    g.beginPath(); g.moveTo(cx, cy - s * 0.6); g.lineTo(cx, cy + s * 0.84); g.stroke();
    for (const side of [-1, 1]) {
      g.beginPath(); g.moveTo(cx + side * s * 0.22, cy - s * 0.58); g.lineTo(cx + side * s * 0.48, cy - s * 0.96); g.stroke();
      for (const oy of [-0.18, 0.15, 0.48]) {
        g.beginPath(); g.moveTo(cx + side * s * 0.56, cy + oy * s); g.lineTo(cx + side * s * 0.98, cy + (oy - 0.1) * s); g.stroke();
      }
    }
  } else if (kind === 'coffee') {
    g.beginPath();
    g.roundRect(cx - s * 0.72, cy - s * 0.22, s * 1.12, s * 1.06, s * 0.2);
    g.globalAlpha = 0.2; g.fill(); g.globalAlpha = 1; g.stroke();
    g.beginPath(); g.arc(cx + s * 0.42, cy + s * 0.28, s * 0.34, -Math.PI / 2, Math.PI / 2); g.stroke();
    g.beginPath();
    g.moveTo(cx - s * 0.36, cy - s * 0.48); g.lineTo(cx - s * 0.24, cy - s * 0.88);
    g.moveTo(cx + s * 0.08, cy - s * 0.48); g.lineTo(cx + s * 0.2, cy - s * 0.88);
    g.stroke();
  } else if (kind === 'duck') {
    g.beginPath();
    g.arc(cx - s * 0.18, cy - s * 0.35, s * 0.34, 0, Math.PI * 2);
    g.stroke();
    g.beginPath();
    g.ellipse(cx + s * 0.06, cy + s * 0.38, s * 0.76, s * 0.44, 0, 0, Math.PI * 2);
    g.globalAlpha = 0.22; g.fill(); g.globalAlpha = 1; g.stroke();
    g.beginPath(); g.moveTo(cx - s * 0.52, cy - s * 0.38); g.lineTo(cx - s * 0.95, cy - s * 0.26); g.lineTo(cx - s * 0.5, cy - s * 0.18); g.closePath(); g.fill();
    g.beginPath(); g.arc(cx - s * 0.26, cy - s * 0.42, s * 0.09, 0, Math.PI * 2); g.fill();
  } else if (kind === 'hazard') {
    g.beginPath();
    g.moveTo(cx, cy - s * 0.92); g.lineTo(cx + s * 0.95, cy + s * 0.78); g.lineTo(cx - s * 0.95, cy + s * 0.78);
    g.closePath();
    g.globalAlpha = 0.2; g.fill(); g.globalAlpha = 1; g.stroke();
    g.beginPath(); g.moveTo(cx, cy - s * 0.32); g.lineTo(cx, cy + s * 0.24); g.stroke();
    g.beginPath(); g.arc(cx, cy + s * 0.52, s * 0.11, 0, Math.PI * 2); g.fill();
  } else if (kind === 'deadline') {
    g.beginPath(); g.arc(cx, cy + s * 0.1, s * 0.72, 0, Math.PI * 2);
    g.globalAlpha = 0.18; g.fill(); g.globalAlpha = 1; g.stroke();
    g.beginPath();
    g.moveTo(cx - s * 0.85, cy - s * 0.56); g.lineTo(cx - s * 0.42, cy - s * 0.86);
    g.moveTo(cx + s * 0.85, cy - s * 0.56); g.lineTo(cx + s * 0.42, cy - s * 0.86);
    g.moveTo(cx, cy + s * 0.1); g.lineTo(cx, cy - s * 0.36);
    g.moveTo(cx, cy + s * 0.1); g.lineTo(cx + s * 0.38, cy + s * 0.26);
    g.stroke();
  } else {
    // target crosshair
    g.beginPath(); g.arc(cx, cy, s * 0.68, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.arc(cx, cy, s * 0.16, 0, Math.PI * 2); g.fill();
    g.beginPath();
    g.moveTo(cx, cy - s); g.lineTo(cx, cy - s * 0.42);
    g.moveTo(cx, cy + s * 0.42); g.lineTo(cx, cy + s);
    g.moveTo(cx - s, cy); g.lineTo(cx - s * 0.42, cy);
    g.moveTo(cx + s * 0.42, cy); g.lineTo(cx + s, cy);
    g.stroke();
  }
  g.restore();
}

export class ChampIcons {
  constructor(scene, max = 24) {
    this.ids = Object.keys(CHAMPIONS);
    this.glyphIds = WORLD_GLYPHS.slice();
    this.max = max;
    this.n = 0;

    const totalCells = this.ids.length + this.glyphIds.length;
    const rows = Math.ceil(totalCells / COLS);
    const cv = document.createElement('canvas');
    cv.width = COLS * CELL;
    cv.height = rows * CELL;
    const g = cv.getContext('2d');

    this.idx = new Map();
    this.ids.forEach((id, i) => {
      const c = CHAMPIONS[id];
      const cx = (i % COLS) * CELL + CELL / 2;
      const cy = Math.floor(i / COLS) * CELL + CELL / 2;
      drawChampCrestOnCanvas(g, id, cx, cy, CELL * 0.45, c);
      this.idx.set(id, i);
    });

    this.glyphIdx = new Map();
    this.glyphIds.forEach((kind, j) => {
      const cell = this.ids.length + j;
      const cx = (cell % COLS) * CELL + CELL / 2;
      const cy = Math.floor(cell / COLS) * CELL + CELL / 2;
      drawWorldGlyphOnCanvas(g, kind, cx, cy, CELL * 0.44);
      this.glyphIdx.set(kind, cell);
    });

    this.tex = new THREE.CanvasTexture(cv);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.tex.minFilter = THREE.LinearMipmapLinearFilter;
    this.tex.magFilter = THREE.LinearFilter;
    this.tex.generateMipmaps = true;

    const geo = new THREE.PlaneGeometry(1, 1);
    this.aCell = new THREE.InstancedBufferAttribute(new Float32Array(max), 1).setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('aCell', this.aCell);

    this.mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      depthTest: false,
      toneMapped: false,
      uniforms: { uTex: { value: this.tex }, uRows: { value: rows } },
      vertexShader: `attribute float aCell; varying vec2 vUv; uniform float uRows;
        void main(){
          float cx = mod(aCell, ${COLS}.0);
          float cy = floor(aCell / ${COLS}.0);
          vUv = vec2((cx + uv.x) / ${COLS}.0, 1.0 - (cy + 1.0 - uv.y) / uRows);
          vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
          vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
          vec3 c = instanceMatrix[3].xyz;
          float s = instanceMatrix[0][0];
          gl_Position = projectionMatrix * viewMatrix * vec4(c + right * position.x * s + up * position.y * s, 1.0);
        }`,
      fragmentShader: `varying vec2 vUv; uniform sampler2D uTex;
        void main(){
          vec4 t = texture2D(uTex, vUv);
          if (t.a < 0.04) discard;
          gl_FragColor = t;
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });

    this.inst = new THREE.InstancedMesh(geo, this.mat, max);
    this.inst.frustumCulled = false;
    this.inst.renderOrder = 51;
    this.inst.count = 0;
    this.inst.visible = false;
    this.inst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    scene.add(this.inst);
    this._m = new THREE.Matrix4();
  }

  begin() { this.n = 0; }

  add(champId, x, y, z, size = 0.42) {
    if (this.n >= this.max) return;
    const i = this.n++;
    this._m.makeScale(size, size, 1);
    this._m.setPosition(x, y, z);
    this.inst.setMatrixAt(i, this._m);
    const cell = this.idx.has(champId) ? this.idx.get(champId) : (this.glyphIdx.get(champId) || 0);
    this.aCell.array[i] = cell;
  }

  addGlyph(kind, x, y, z, size = 0.42) {
    if (this.n >= this.max || !this.glyphIdx.has(kind)) return;
    const i = this.n++;
    this._m.makeScale(size, size, 1);
    this._m.setPosition(x, y, z);
    this.inst.setMatrixAt(i, this._m);
    this.aCell.array[i] = this.glyphIdx.get(kind);
  }

  end() {
    const count = this.n;
    this.inst.count = count;
    this.inst.visible = count > 0;
    if (count > 0) {
      this.inst.instanceMatrix.needsUpdate = true;
      this.aCell.needsUpdate = true;
    }
  }

  dispose() {
    if (this.inst.parent) this.inst.parent.remove(this.inst);
    this.inst.geometry.dispose();
    this.mat.dispose();
    this.tex.dispose();
    this.inst.dispose();
  }
}
