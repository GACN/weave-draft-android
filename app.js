const $ = (id) => document.getElementById(id);

const state = {
  pattern: null,
  view: 'fabric',
  showOneRepeat: false,
  canvasZoom: 1,
  floats: [],
  history: [],
  future: [],
  animation: {
    playing: false,
    pick: 0,
    progress: 0,
    lastTime: 0,
    wovenRows: []
  },
  yarnColors: { warp: '#24322c', weft: '#e7e0d0' },
  loomView: { yaw: -0.62, pitch: 0.18 }
};

const palette = {
  warp: ['#24322c', '#24322c', '#24322c', '#24322c'],
  weft: ['#e7e0d0', '#e7e0d0', '#e7e0d0', '#e7e0d0']
};

const termHelp = {
  template: ['基础模板', '预设的基础组织结构，例如平纹、斜纹、缎纹。套用后会自动生成穿综、踏纬和 tie-up。'],
  shafts: ['综框 shafts', '织机上带综丝的一片框。经纱穿在不同综框上，综框升降就会形成开口。'],
  treadles: ['踏板 treadles', '脚踩的踏板。一个踏板通过 tie-up 连接若干综框，决定这一纬提起哪些综框。'],
  ends: ['经纱 ends', '经向纱线根数，也就是从布的一边到另一边一共有多少根经纱。'],
  picks: ['纬纱 picks', '纬向投梭次数。一 pick 就是一纬。'],
  threading: ['穿综 threading', '每一根经纱穿在哪一片综框上的计划。'],
  treadling: ['踏纬 treadling', '每一纬踩哪个踏板，或按什么顺序提综。'],
  tieup: ['纹板 tie-up', '踏板和综框之间的连接关系。传统踏板织机用它把 treadling 转成综框升降。'],
  drawdown: ['drawdown 组织效果图', '根据 threading、tie-up、treadling 计算出的最终经纬交织点图。黑/深色通常表示经纱在上。'],
  tromp: ['Tromp as Writ', '照穿综踏纬：把穿综顺序复制成踏纬顺序，常用于快速生成斜纹、overshot 等设计。'],
  turn: ['Turn Draft', '转置组织：把 threading 和 treadling 互换，用来比较“穿综复杂/踏纬复杂”的不同上机方式。'],
  tabby: ['Tabby 平纹固结纬', '在图案纬之间插入平纹纬，让织物更稳定，overshot 等组织常用。'],
  floats: ['Float 浮长', '经纱或纬纱连续跨过多根对方纱线而没有交织的长度。太长容易勾丝或结构不稳。'],
  wif: ['WIF 文件', 'Weaving Information File，织物组织软件之间交换 draft 的常见格式。'],
  warp: ['经纱 warp', '沿布长方向、先上机张紧的一组纱线。综框升降时，经纱被分成上下两层形成梭口。'],
  weft: ['纬纱 weft', '沿布宽方向穿入的纱线。梭子或引纬机构把纬纱送过梭口，然后由筘打到布边。']
};

function clamp(n, min, max) { return Math.max(min, Math.min(max, n)); }
function mod(n, m) { return ((n % m) + m) % m; }
function deepCopy(value) { return JSON.parse(JSON.stringify(value)); }

function makePattern({ shafts = 4, treadles = 4, ends = 32, picks = 32 } = {}) {
  return {
    name: 'Untitled draft',
    shafts,
    treadles,
    ends,
    picks,
    threading: Array.from({ length: ends }, (_, i) => i % shafts),
    treadling: Array.from({ length: picks }, (_, i) => i % treadles),
    tieUp: Array.from({ length: treadles }, (_, t) =>
      Array.from({ length: shafts }, (_, s) => s === t % shafts || s === mod(t + 1, shafts))
    ),
    warpColors: Array.from({ length: ends }, () => state?.yarnColors?.warp || '#24322c'),
    weftColors: Array.from({ length: picks }, () => state?.yarnColors?.weft || '#e7e0d0'),
    notes: 'Android prototype draft',
    drawOverride: null,
    photoColors: null
  };
}

function resizePattern(pattern, shafts, treadles, ends, picks) {
  pattern.shafts = shafts;
  pattern.treadles = treadles;
  pattern.ends = ends;
  pattern.picks = picks;
  pattern.threading = Array.from({ length: ends }, (_, i) => pattern.threading[i] != null ? clamp(pattern.threading[i], 0, shafts - 1) : i % shafts);
  pattern.treadling = Array.from({ length: picks }, (_, i) => pattern.treadling[i] != null ? clamp(pattern.treadling[i], 0, treadles - 1) : i % treadles);
  pattern.tieUp = Array.from({ length: treadles }, (_, t) =>
    Array.from({ length: shafts }, (_, s) => pattern.tieUp?.[t]?.[s] ?? false)
  );
  pattern.warpColors = Array.from({ length: ends }, (_, i) => pattern.warpColors[i] || palette.warp[i % palette.warp.length]);
  pattern.weftColors = Array.from({ length: picks }, (_, i) => pattern.weftColors[i] || palette.weft[i % palette.weft.length]);
  if (pattern.drawOverride && (pattern.drawOverride.length !== picks || pattern.drawOverride[0]?.length !== ends)) {
    pattern.drawOverride = null;
    pattern.photoColors = null;
  }
}


function applyTemplate(kind) {
  const p = state.pattern;
  p.drawOverride = null;
  p.photoColors = null;
  if (kind === 'plain') resizePattern(p, 2, 2, p.ends, p.picks);
  if (kind === 'twill22' || kind === 'twill31') resizePattern(p, 4, 4, p.ends, p.picks);
  if (kind === 'satin5') resizePattern(p, 5, 5, p.ends, p.picks);
  if (kind === 'herringbone' || kind === 'broken') resizePattern(p, 8, 8, p.ends, p.picks);

  if (kind === 'plain') {
    p.name = 'Plain weave';
    p.threading = Array.from({ length: p.ends }, (_, i) => i % 2);
    p.treadling = Array.from({ length: p.picks }, (_, i) => i % 2);
    p.tieUp = [[true, false], [false, true]];
  }

  if (kind === 'twill22') {
    p.name = '2/2 Twill';
    p.threading = Array.from({ length: p.ends }, (_, i) => i % 4);
    p.treadling = Array.from({ length: p.picks }, (_, i) => i % 4);
    p.tieUp = Array.from({ length: 4 }, (_, t) => Array.from({ length: 4 }, (_, s) => s === t || s === mod(t + 1, 4)));
  }

  if (kind === 'twill31') {
    p.name = '3/1 Twill';
    p.threading = Array.from({ length: p.ends }, (_, i) => i % 4);
    p.treadling = Array.from({ length: p.picks }, (_, i) => i % 4);
    p.tieUp = Array.from({ length: 4 }, (_, t) => Array.from({ length: 4 }, (_, s) => [0, 1, 2].includes(mod(s - t, 4))));
  }

  if (kind === 'satin5') {
    p.name = '5-end Satin';
    const order = [0, 2, 4, 1, 3];
    p.threading = Array.from({ length: p.ends }, (_, i) => i % 5);
    p.treadling = Array.from({ length: p.picks }, (_, i) => i % 5);
    p.tieUp = Array.from({ length: 5 }, (_, t) => Array.from({ length: 5 }, (_, s) => s !== order[t]));
  }

  if (kind === 'herringbone') {
    p.name = 'Herringbone Twill';
    const seq = [0, 1, 2, 3, 4, 5, 6, 7, 6, 5, 4, 3, 2, 1];
    p.threading = Array.from({ length: p.ends }, (_, i) => seq[i % seq.length]);
    p.treadling = Array.from({ length: p.picks }, (_, i) => seq[i % seq.length] % p.treadles);
    p.tieUp = Array.from({ length: 8 }, (_, t) => Array.from({ length: 8 }, (_, s) => s === t || s === mod(t + 1, 8)));
  }

  if (kind === 'broken') {
    p.name = 'Broken Twill';
    const threadSeq = [0, 1, 2, 3, 3, 2, 1, 0];
    const treadSeq = [0, 1, 3, 2, 2, 3, 1, 0];
    p.threading = Array.from({ length: p.ends }, (_, i) => threadSeq[i % threadSeq.length]);
    p.treadling = Array.from({ length: p.picks }, (_, i) => treadSeq[i % treadSeq.length]);
    p.tieUp = Array.from({ length: 8 }, (_, t) => Array.from({ length: 8 }, (_, s) => s === t || s === mod(t + 1, 8)));
  }

  p.warpColors = Array.from({ length: p.ends }, () => state.yarnColors.warp);
  p.weftColors = Array.from({ length: p.picks }, () => state.yarnColors.weft);
  syncInputs();
  resetAnimation();
  afterChange('套用模板');
}

function computeDraftDrawdown(pattern = state.pattern) {
  return Array.from({ length: pattern.picks }, (_, y) => {
    const treadle = pattern.treadling[y] ?? 0;
    const lifted = pattern.tieUp[treadle] || [];
    return Array.from({ length: pattern.ends }, (_, x) => !!lifted[pattern.threading[x]]);
  });
}

function computeDrawdown(pattern = state.pattern) {
  if (Array.isArray(pattern.drawOverride) && pattern.drawOverride.length) {
    return Array.from({ length: pattern.picks }, (_, y) =>
      Array.from({ length: pattern.ends }, (_, x) => !!pattern.drawOverride[y % pattern.drawOverride.length]?.[x % (pattern.drawOverride[0]?.length || 1)])
    );
  }
  return computeDraftDrawdown(pattern);
}

function findFloats(limit = Number($('floatLimit').value || 5)) {
  const p = state.pattern;
  const draw = computeDrawdown(p);
  const floats = [];

  for (let y = 0; y < p.picks; y++) {
    let runStart = 0;
    let runValue = draw[y][0];
    for (let x = 1; x <= p.ends; x++) {
      if (x < p.ends && draw[y][x] === runValue) continue;
      const len = x - runStart;
      if (len > limit) floats.push({ type: runValue ? 'warp-over row' : 'weft-float', x: runStart, y, len, horizontal: true });
      runStart = x;
      runValue = draw[y]?.[x];
    }
  }

  for (let x = 0; x < p.ends; x++) {
    let runStart = 0;
    let runValue = draw[0][x];
    for (let y = 1; y <= p.picks; y++) {
      if (y < p.picks && draw[y][x] === runValue) continue;
      const len = y - runStart;
      if (len > limit) floats.push({ type: runValue ? 'warp-float' : 'weft-over column', x, y: runStart, len, horizontal: false });
      runStart = y;
      runValue = draw[y]?.[x];
    }
  }

  state.floats = floats;
  $('floatCount').textContent = String(floats.length);
  $('maxFloat').textContent = String(floats.reduce((m, f) => Math.max(m, f.len), 0));
  return floats;
}

function pushHistory() {
  state.history.push(deepCopy(state.pattern));
  if (state.history.length > 60) state.history.shift();
  state.future.length = 0;
}

function afterChange(label = '已修改') {
  findFloats();
  renderAll();
  localStorage.setItem('weave-md3-pattern', JSON.stringify(state.pattern));
  $('statusText').textContent = label + ' · 已自动保存';
}

function syncInputs() {
  const p = state.pattern;
  $('shaftInput').value = p.shafts;
  $('treadleInput').value = p.treadles;
  $('endsInput').value = p.ends;
  $('picksInput').value = p.picks;
}

function renderAll() {
  renderFabric();
  renderDraft();
  renderLoom(0);
}

function getCanvasScale(canvas) {
  const rect = canvas.getBoundingClientRect();
  return { sx: canvas.width / rect.width, sy: canvas.height / rect.height, rect };
}

function clearCanvas(ctx, canvas) {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#fffdf8';
  roundRect(ctx, 0, 0, canvas.width, canvas.height, 28);
  ctx.fill();
}

function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function renderFabric() {
  const canvas = $('fabricCanvas');
  const ctx = canvas.getContext('2d');
  const p = state.pattern;
  const draw = computeDrawdown(p);
  clearCanvas(ctx, canvas);

  const margin = 58;
  const gridW = canvas.width - margin * 2;
  const gridH = canvas.height - margin * 2;
  const cols = state.showOneRepeat ? Math.min(p.ends, p.shafts * 4) : p.ends;
  const rows = state.showOneRepeat ? Math.min(p.picks, p.treadles * 4) : p.picks;
  const cell = Math.floor(Math.min(gridW / cols, gridH / rows));
  const ox = Math.floor((canvas.width - cell * cols) / 2);
  const oy = Math.floor((canvas.height - cell * rows) / 2);

  ctx.save();
  ctx.shadowColor = 'rgba(38,42,31,.12)';
  ctx.shadowBlur = 20;
  ctx.shadowOffsetY = 10;
  roundRect(ctx, ox - 16, oy - 16, cell * cols + 32, cell * rows + 32, 26);
  ctx.fillStyle = '#faf7ed';
  ctx.fill();
  ctx.restore();

  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const realX = x % p.ends;
      const realY = y % p.picks;
      const warpUp = draw[realY][realX];
      const photoColor = p.photoColors?.[realY]?.[realX];
      const color = photoColor || (warpUp ? p.warpColors[realX] : p.weftColors[realY]);
      const px = ox + x * cell;
      const py = oy + y * cell;
      drawYarnCell(ctx, px, py, cell, color, warpUp);
    }
  }

  state.floats.forEach((f) => {
    if (f.x >= cols || f.y >= rows) return;
    ctx.strokeStyle = 'rgba(186, 26, 26, .9)';
    ctx.lineWidth = Math.max(2, cell * .14);
    ctx.lineCap = 'round';
    ctx.beginPath();
    if (f.horizontal) {
      const len = Math.min(f.len, cols - f.x);
      ctx.moveTo(ox + f.x * cell + cell * .2, oy + f.y * cell + cell * .5);
      ctx.lineTo(ox + (f.x + len) * cell - cell * .2, oy + f.y * cell + cell * .5);
    } else {
      const len = Math.min(f.len, rows - f.y);
      ctx.moveTo(ox + f.x * cell + cell * .5, oy + f.y * cell + cell * .2);
      ctx.lineTo(ox + f.x * cell + cell * .5, oy + (f.y + len) * cell - cell * .2);
    }
    ctx.stroke();
  });

  ctx.fillStyle = '#59604f';
  ctx.font = '700 24px sans-serif';
  ctx.fillText(p.name, 30, 38);
  ctx.font = '600 16px sans-serif';
  ctx.fillText(`${p.drawOverride ? 'photo abstract · ' : ''}${p.shafts} shafts · ${p.treadles} treadles · ${p.ends} ends × ${p.picks} picks`, 30, canvas.height - 24);
}

function drawYarnCell(ctx, x, y, size, color, warpUp) {
  const radius = Math.max(3, size * .22);
  ctx.fillStyle = color;
  if (warpUp) {
    roundRect(ctx, x + size * .18, y + size * .02, size * .64, size * .96, radius);
    ctx.fill();
    const grad = ctx.createLinearGradient(x, y, x + size, y);
    grad.addColorStop(0, 'rgba(255,255,255,.28)');
    grad.addColorStop(.5, 'rgba(255,255,255,.03)');
    grad.addColorStop(1, 'rgba(0,0,0,.18)');
    ctx.fillStyle = grad;
    roundRect(ctx, x + size * .18, y + size * .02, size * .64, size * .96, radius);
    ctx.fill();
  } else {
    roundRect(ctx, x + size * .02, y + size * .18, size * .96, size * .64, radius);
    ctx.fill();
    const grad = ctx.createLinearGradient(x, y, x, y + size);
    grad.addColorStop(0, 'rgba(255,255,255,.32)');
    grad.addColorStop(.55, 'rgba(255,255,255,.02)');
    grad.addColorStop(1, 'rgba(0,0,0,.16)');
    ctx.fillStyle = grad;
    roundRect(ctx, x + size * .02, y + size * .18, size * .96, size * .64, radius);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(24,28,20,.08)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x, y, size, size);
}

function renderDraft() {
  const canvas = $('draftCanvas');
  const ctx = canvas.getContext('2d');
  const p = state.pattern;
  const draw = computeDrawdown(p);
  clearCanvas(ctx, canvas);

  const left = 170;
  const top = 150;
  const rightPad = 34;
  const bottomPad = 34;
  const drawW = canvas.width - left - rightPad;
  const drawH = canvas.height - top - bottomPad;
  const cell = Math.floor(Math.min(drawW / p.ends, drawH / p.picks, left / (p.treadles + 1), top / (p.shafts + 1)));
  const tieX = left - p.treadles * cell - 14;
  const tieY = top - p.shafts * cell - 14;

  ctx.font = '800 20px sans-serif';
  ctx.fillStyle = '#20231a';
  ctx.fillText('Draft Editor：点击格子可修改 threading / treadling / tie-up', 28, 36);
  ctx.font = '700 14px sans-serif';
  ctx.fillStyle = '#666b5b';
  ctx.fillText('上方=穿综，左上=tie-up，左侧=踏纬，右下=drawdown', 28, 60);

  // Drawdown
  for (let y = 0; y < p.picks; y++) {
    for (let x = 0; x < p.ends; x++) {
      ctx.fillStyle = draw[y][x] ? '#28342c' : '#fffaf0';
      ctx.fillRect(left + x * cell, top + y * cell, cell, cell);
      ctx.strokeStyle = 'rgba(48,52,42,.16)';
      ctx.strokeRect(left + x * cell, top + y * cell, cell, cell);
    }
  }

  // Threading
  for (let x = 0; x < p.ends; x++) {
    for (let s = 0; s < p.shafts; s++) {
      const px = left + x * cell;
      const py = top - (p.shafts - s) * cell - 14;
      ctx.fillStyle = p.threading[x] === s ? p.warpColors[x] : '#f4f0e6';
      ctx.fillRect(px, py, cell, cell);
      ctx.strokeStyle = 'rgba(48,52,42,.22)';
      ctx.strokeRect(px, py, cell, cell);
    }
  }

  // Treadling
  for (let y = 0; y < p.picks; y++) {
    for (let t = 0; t < p.treadles; t++) {
      const px = left - (p.treadles - t) * cell - 14;
      const py = top + y * cell;
      ctx.fillStyle = p.treadling[y] === t ? p.weftColors[y] : '#f4f0e6';
      ctx.fillRect(px, py, cell, cell);
      ctx.strokeStyle = 'rgba(48,52,42,.22)';
      ctx.strokeRect(px, py, cell, cell);
    }
  }

  // Tie-up
  for (let t = 0; t < p.treadles; t++) {
    for (let s = 0; s < p.shafts; s++) {
      const px = tieX + t * cell;
      const py = tieY + (p.shafts - s - 1) * cell;
      ctx.fillStyle = p.tieUp[t][s] ? '#56624a' : '#f4f0e6';
      ctx.fillRect(px, py, cell, cell);
      ctx.strokeStyle = 'rgba(48,52,42,.25)';
      ctx.strokeRect(px, py, cell, cell);
    }
  }

  ctx.fillStyle = '#59604f';
  ctx.font = '800 14px sans-serif';
  ctx.fillText('threading', left, top - p.shafts * cell - 28);
  ctx.fillText('tie-up', tieX, tieY - 10);
  ctx.save();
  ctx.translate(left - p.treadles * cell - 34, top + 80);
  ctx.rotate(-Math.PI / 2);
  ctx.fillText('treadling', 0, 0);
  ctx.restore();

  canvas._draftLayout = { left, top, cell, tieX, tieY };
}

function renderLoom(progress = state.animation.progress) {
  const canvas = $('loomCanvas');
  const ctx = canvas.getContext('2d');
  const p = state.pattern;
  const draw = computeDrawdown(p);
  clearCanvas(ctx, canvas);

  const pick = mod(state.animation.pick, p.picks);
  const treadle = p.treadling[pick] ?? 0;
  const lifted = p.tieUp[treadle] || [];
  const jacquardMode = Array.isArray(p.drawOverride);
  const shedEase = clamp(progress / .25, 0, 1);
  const shuttleEase = clamp((progress - .25) / .38, 0, 1);
  const beatEase = clamp((progress - .66) / .22, 0, 1);
  const relaxEase = clamp((progress - .88) / .12, 0, 1);
  const phase = progress < .25 ? '1 综框升降形成梭口' : progress < .66 ? '2 梭子在筘前穿过梭口' : progress < .88 ? '3 筘向织口打纬' : '4 纬纱压实成布';

  ctx.fillStyle = '#20231a';
  ctx.font = '900 26px sans-serif';
  ctx.fillText('三维侧向织机运动', 32, 42);
  ctx.font = '700 15px sans-serif';
  ctx.fillStyle = '#666b5b';
  const liftedText = jacquardMode ? '照片/提花矩阵控制单根经纱' : `踏板 ${treadle + 1} → 提综 ${lifted.map((v, i) => v ? i + 1 : null).filter(Boolean).join(', ') || '无'}`;
  ctx.fillText(`Pick ${pick + 1} · ${phase} · ${liftedText}`, 32, 70);

  // Progress rail.
  roundRect(ctx, 32, 84, 560, 12, 6);
  ctx.fillStyle = '#e1e7d4';
  ctx.fill();
  roundRect(ctx, 32, 84, 560 * progress, 12, 6);
  ctx.fillStyle = '#56624a';
  ctx.fill();
  ['升综/开口', '引纬', '筘打纬', '成布'].forEach((label, i) => {
    ctx.fillStyle = i / 4 <= progress + .03 ? '#20231a' : '#77786d';
    ctx.font = '800 12px sans-serif';
    ctx.fillText(label, 36 + i * 138, 115);
  });

  // Coordinate model: x = warp direction, z = machine front/back, y = height.
  // Heddle shaft frames are rotated 90 degrees so their openings face the front of the machine.
  const backX = 90;
  const shaftX = 330;
  const reedRestX = 620;     // reed behind fell line before beat-up
  const fellX = 705;         // cloth fell, where new weft is packed
  const clothX = 830;
  const midY = 388;
  const topY = 190;
  const botY = 560;

  function point3(x, y, z = 0) {
    const cx = 535, cy = 410;
    const X = x - cx;
    const Y = y - cy;
    const Z = (z - 0.5) * 260;
    const yaw = state.loomView.yaw;
    const pitch = state.loomView.pitch;
    const cosY = Math.cos(yaw), sinY = Math.sin(yaw);
    const cosP = Math.cos(pitch), sinP = Math.sin(pitch);
    const rx = X * cosY - Z * sinY;
    const rz = X * sinY + Z * cosY;
    const ry = Y * cosP - rz * sinP;
    const rz2 = Y * sinP + rz * cosP;
    const persp = 900 / (900 + rz2);
    return [cx + rx * persp, cy + ry * persp];
  }
  function line3(a, b, color, width = 2, alpha = 1) {
    ctx.save(); ctx.globalAlpha = alpha; ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); ctx.restore();
  }
  function poly(points, fill, stroke, width = 2, alpha = 1) {
    ctx.save(); ctx.globalAlpha = alpha; ctx.fillStyle = fill; ctx.strokeStyle = stroke; ctx.lineWidth = width;
    ctx.beginPath(); points.forEach((pt, i) => i ? ctx.lineTo(pt[0], pt[1]) : ctx.moveTo(pt[0], pt[1])); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
  }
  function label3(text, x, y, z, color = '#405040') {
    const pt = point3(x, y, z); ctx.fillStyle = color; ctx.font = '900 12px sans-serif'; ctx.fillText(text, pt[0], pt[1]);
  }

  // Loom frame.
  line3(point3(55, topY, 0), point3(875, topY, 0), '#7b6941', 7, .78);
  line3(point3(55, botY, 0), point3(875, botY, 0), '#7b6941', 7, .78);
  line3(point3(55, topY, 1), point3(875, topY, 1), '#a77b50', 5, .46);
  line3(point3(55, botY, 1), point3(875, botY, 1), '#a77b50', 5, .46);
  for (const z of [0, 1]) {
    line3(point3(55, topY, z), point3(55, botY, z), '#7b6941', 6, z ? .5 : .85);
    line3(point3(875, topY, z), point3(875, botY, z), '#7b6941', 6, z ? .5 : .85);
  }

  // Beams and fell line.
  line3(point3(backX - 35, midY - 138, .05), point3(backX - 35, midY + 138, .05), '#5b3d2d', 26, .9);
  line3(point3(clothX + 70, midY - 148, .95), point3(clothX + 70, midY + 148, .95), '#5b3d2d', 30, .9);
  line3(point3(fellX, midY - 150, 0), point3(fellX, midY + 150, 1), '#9f543f', 4, .85);
  label3('经轴', backX - 60, midY - 165, .05);
  label3('织口/布边', fellX - 28, midY - 172, .55, '#9f543f');
  label3('卷布轴', clothX + 48, midY - 178, .92);

  // Four/eight real-looking shaft frames arranged front-to-back.
  const shaftCount = p.shafts;
  const frameH = 250;
  const frameTop = midY - frameH / 2;
  const frameZ = .50;
  const shaftXStep = Math.min(26, 150 / Math.max(1, shaftCount));
  const shaftData = [];
  for (let s = 0; s < shaftCount; s++) {
    const active = jacquardMode ? false : !!lifted[s];
    const z = frameZ;
    const x = shaftX + s * shaftXStep;
    const lift = (active ? -62 : 46) * shedEase * (1 - relaxEase * .35);
    shaftData[s] = { x, z, y: midY + lift, active };

    const y0 = frameTop + lift;
    const y1 = frameTop + frameH + lift;
    const z0 = .18;
    const z1 = .82;
    const c = active ? '#56624a' : '#8c8f80';
    const fill = active ? 'rgba(217,231,199,.18)' : 'rgba(232,227,214,.10)';
    // full rectangular shaft frame rotated 90 degrees: width opens toward machine front/back (z direction)
    poly([point3(x, y0, z0), point3(x, y0, z1), point3(x, y1, z1), point3(x, y1, z0)], fill, c, active ? 4 : 3, active ? .92 : .58);
    line3(point3(x, y0, z0), point3(x, y0, z1), c, active ? 6 : 4, active ? .96 : .62);
    line3(point3(x, y1, z0), point3(x, y1, z1), c, active ? 6 : 4, active ? .96 : .62);
    line3(point3(x, y0, z0), point3(x, y1, z0), c, active ? 5 : 3, active ? .96 : .62);
    line3(point3(x, y0, z1), point3(x, y1, z1), c, active ? 5 : 3, active ? .96 : .62);
    label3(`综框${s + 1}`, x - 18, y0 - 14, z1, active ? '#20231a' : '#666b5b');
  }

  // Warp threads pass through heddle eyes on their assigned shaft.
  const shownEnds = Math.min(p.ends, 36);
  const heddleEyePositions = [];
  for (let i = 0; i < shownEnds; i++) {
    const xIndex = Math.floor(i * p.ends / shownEnds);
    const shaft = p.threading[xIndex];
    const up = jacquardMode ? !!draw[pick][xIndex] : !!lifted[shaft];
    const z = .10 + .80 * i / Math.max(1, shownEnds - 1);
    const sd = shaftData[shaft] || shaftData[0];
    const shedY = midY + (up ? -70 : 70) * shedEase * (1 - relaxEase * .4);
    const eyeY = sd ? sd.y + (z - sd.z) * 24 : shedY;
    const eyeX = sd ? sd.x : shaftX;
    const color = p.warpColors[xIndex] || '#24322c';

    const a = point3(backX, midY + (z - .5) * 20, z);
    const b = point3(eyeX, eyeY, z);
    const c = point3(reedRestX, shedY * .72 + midY * .28, z);
    const d = point3(fellX, midY + (z - .5) * 14, z);
    const e = point3(clothX + 60, midY + (z - .5) * 12, z);
    ctx.save();
    ctx.strokeStyle = color;
    ctx.globalAlpha = up ? .96 : .62;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(a[0], a[1]);
    ctx.lineTo(b[0], b[1]);
    ctx.lineTo(c[0], c[1]);
    ctx.lineTo(d[0], d[1]);
    ctx.lineTo(e[0], e[1]);
    ctx.stroke();
    ctx.restore();

    // heddle and eye: simplified one heddle per visible warp on its frame
    if (sd) {
      const hy0 = sd.y - 92;
      const hy1 = sd.y + 92;
      line3(point3(sd.x, hy0, z), point3(sd.x, eyeY - 9, z), '#5f6658', 1.1, .48);
      line3(point3(sd.x, eyeY + 9, z), point3(sd.x, hy1, z), '#5f6658', 1.1, .48);
      const eye = point3(sd.x, eyeY, z);
      ctx.save();
      ctx.strokeStyle = '#20231a'; ctx.fillStyle = '#fffdf6'; ctx.globalAlpha = .78; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.ellipse(eye[0], eye[1], 4.8, 3.1, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.restore();
      heddleEyePositions.push(eye);
    }
  }
  label3('经纱穿过综丝眼', shaftX + 120, midY - 150, .90, '#405040');

  // Reed sits behind the shuttle race in this front-facing view; shuttle runs in front of reed.
  const reedX = reedRestX + (fellX - reedRestX - 8) * beatEase;
  const reedZ0 = .05, reedZ1 = .95;
  line3(point3(reedX, midY - 148, reedZ0), point3(reedX, midY - 148, reedZ1), '#405040', 5, .82);
  line3(point3(reedX, midY + 148, reedZ0), point3(reedX, midY + 148, reedZ1), '#405040', 5, .82);
  for (let z = reedZ0; z <= reedZ1 + .001; z += .055) {
    line3(point3(reedX, midY - 142, z), point3(reedX, midY + 142, z), '#56624a', 1.4, .45);
  }
  label3('筘 beat-up', reedX - 20, midY - 168, .16);

  // Shuttle runs in front of the reed, through the shed. New weft is then pushed by reed to the fell line.
  const shuttleX = reedRestX + 36;
  const shuttleZ = shuttleEase;
  const shuttleY = midY;
  const weftX = reedRestX + 34 + (fellX - reedRestX - 18) * beatEase;
  if (shuttleEase > 0 || progress > .25) {
    line3(point3(weftX, shuttleY, 0), point3(weftX, shuttleY, shuttleZ), p.weftColors[pick] || '#e7e0d0', 8, .96);
  }
  const sh = point3(shuttleX, shuttleY, shuttleZ);
  if (progress > .25 && progress < .72) {
    ctx.save();
    ctx.translate(sh[0], sh[1]);
    ctx.rotate(-0.28 + state.loomView.yaw * .1);
    ctx.fillStyle = '#7b4c2f'; roundRect(ctx, -36, -13, 72, 26, 13); ctx.fill();
    ctx.fillStyle = '#f7d99a'; roundRect(ctx, -21, -4, 42, 8, 4); ctx.fill();
    ctx.restore();
    label3('梭子在筘前方穿过梭口', shuttleX - 55, shuttleY - 58, Math.min(.92, shuttleZ + .08), '#7b4c2f');
  }

  // Treadles.
  const treadleBaseY = 642;
  for (let t = 0; t < p.treadles; t++) {
    const active = !jacquardMode && t === treadle;
    const x = 95 + t * 58;
    ctx.fillStyle = active ? '#56624a' : '#d6d0c2';
    ctx.save(); ctx.translate(x, treadleBaseY + (active ? 16 : 0)); ctx.rotate(active ? .08 : 0);
    roundRect(ctx, 0, 0, 50, 24, 8); ctx.fill(); ctx.restore();
    ctx.fillStyle = active ? '#20231a' : '#666b5b'; ctx.font = '900 11px sans-serif'; ctx.fillText(String(t + 1), x + 20, treadleBaseY + 42);
  }

  // Woven swatch panel.
  const swX = 850, swY = 178, swW = 205, swH = 370;
  ctx.fillStyle = '#f5f1e7'; roundRect(ctx, swX - 14, swY - 42, swW + 28, swH + 62, 26); ctx.fill();
  ctx.fillStyle = '#20231a'; ctx.font = '900 16px sans-serif'; ctx.fillText('同步布面', swX, swY - 18);
  const rows = Math.min(p.picks, Math.max(1, state.animation.wovenRows.length + 1));
  const cell = Math.min(swW / p.ends, swH / Math.max(18, rows));
  const displayRows = Math.min(p.picks, Math.floor(swH / cell));
  const rowStart = Math.max(0, state.animation.wovenRows.length - displayRows + 1);
  const rowsToDraw = state.animation.wovenRows.slice(rowStart);
  if (progress > .25) rowsToDraw.push(pick);
  rowsToDraw.forEach((rowPick, yy) => {
    for (let x = 0; x < p.ends; x++) {
      const warpUp = draw[rowPick][x];
      const color = p.photoColors?.[rowPick]?.[x] || (warpUp ? p.warpColors[x] : p.weftColors[rowPick]);
      drawYarnCell(ctx, swX + x * cell, swY + yy * cell, cell, color, warpUp);
    }
  });
}

function animate(time) {
  if (!state.animation.playing) return;
  const speed = Number($('speedInput').value || 1.2);
  if (!state.animation.lastTime) state.animation.lastTime = time;
  const dt = Math.min(80, time - state.animation.lastTime);
  state.animation.lastTime = time;
  state.animation.progress += dt / 1200 * speed;
  if (state.animation.progress >= 1) {
    state.animation.wovenRows.push(mod(state.animation.pick, state.pattern.picks));
    if (state.animation.wovenRows.length > state.pattern.picks) state.animation.wovenRows.shift();
    state.animation.pick = mod(state.animation.pick + 1, state.pattern.picks);
    state.animation.progress = 0;
  }
  const phaseText = state.animation.progress < .24 ? '综框升降' : state.animation.progress < .68 ? '引纬穿梭' : state.animation.progress < .86 ? '打纬' : '成布';
  $('pickReadout').textContent = `Pick ${mod(state.animation.pick, state.pattern.picks) + 1} · ${phaseText}`;
  renderLoom(state.animation.progress);
  requestAnimationFrame(animate);
}

function resetAnimation() {
  state.animation.pick = 0;
  state.animation.progress = 0;
  state.animation.lastTime = 0;
  state.animation.wovenRows = [];
  $('pickReadout').textContent = 'Pick 1';
}

function stepAnimation() {
  state.animation.progress = 1;
  state.animation.wovenRows.push(mod(state.animation.pick, state.pattern.picks));
  if (state.animation.wovenRows.length > state.pattern.picks) state.animation.wovenRows.shift();
  state.animation.pick = mod(state.animation.pick + 1, state.pattern.picks);
  state.animation.progress = 0;
  $('pickReadout').textContent = `Pick ${state.animation.pick + 1} · 待升综`;
  renderLoom(0);
}

function setView(view) {
  state.view = view;
  document.querySelectorAll('.segmented button').forEach((button) => button.classList.toggle('active', button.dataset.view === view));
  $('fabricCanvas').hidden = view !== 'fabric';
  $('draftCanvas').hidden = view !== 'draft';
  $('loomStage').hidden = view !== 'loom';
  const titles = { fabric: '彩色布面预览', draft: '组织结构编辑', loom: '经纬纱与综框动画' };
  const hints = {
    fabric: '经纱在上显示经纱色，纬纱在上显示纬纱色；红色标记为超长浮线。',
    draft: '点击上方穿综、左侧踏纬、左上 tie-up 格子，右下 drawdown 会实时重算。',
    loom: '三维侧向展示：综框上下运动、经纱开口、纬纱穿梭、筘打纬和右侧布面同步。'
  };
  $('viewTitle').textContent = titles[view];
  $('viewHint').textContent = hints[view];
  if (view === 'loom') renderLoom(0);
}


function resetDraftToDefault() {
  pushHistory();
  state.pattern = makePattern({ shafts: 4, treadles: 4, ends: 32, picks: 32 });
  $('templateSelect').value = 'twill22';
  applyTemplate('twill22');
  state.canvasZoom = 1;
  applyCanvasZoom();
  setView('fabric');
  localStorage.removeItem('weave-md3-pattern');
  $('statusText').textContent = '已重置到 2/2 斜纹';
}

function applyCanvasZoom() {
  const viewport = $('canvasViewport');
  if (!viewport) return;
  viewport.style.setProperty('--canvas-zoom', String(state.canvasZoom));
  ['fabricCanvas', 'draftCanvas'].forEach((id) => {
    const el = $(id);
    if (el) el.style.width = `${100 * state.canvasZoom}%`;
  });
  const loomStage = $('loomStage');
  if (loomStage) loomStage.style.width = `${100 * state.canvasZoom}%`;
  $('zoomResetBtn').textContent = `${Math.round(state.canvasZoom * 100)}%`;
}

function changeCanvasZoom(delta) {
  state.canvasZoom = clamp(Math.round((state.canvasZoom + delta) * 10) / 10, 0.6, 3);
  applyCanvasZoom();
}

function panCanvas(dx, dy) {
  const viewport = $('canvasViewport');
  if (!viewport) return;
  viewport.scrollBy({ left: dx, top: dy, behavior: 'smooth' });
}

function applyYarnColors() {
  pushHistory();
  state.yarnColors.warp = $('warpColorInput').value || '#24322c';
  state.yarnColors.weft = $('weftColorInput').value || '#e7e0d0';
  state.pattern.warpColors = Array.from({ length: state.pattern.ends }, () => state.yarnColors.warp);
  state.pattern.weftColors = Array.from({ length: state.pattern.picks }, () => state.yarnColors.weft);
  state.pattern.photoColors = null;
  afterChange('已应用两色纱线');
}

function initCanvasGestures() {
  const viewport = $('canvasViewport');
  if (!viewport) return;
  let pointers = new Map();
  let startDistance = 0;
  let startZoom = 1;
  let panStart = null;
  const distance = () => {
    const pts = Array.from(pointers.values());
    if (pts.length < 2) return 0;
    return Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
  };
  viewport.addEventListener('pointerdown', (event) => {
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.size === 2) {
      startDistance = distance();
      startZoom = state.canvasZoom;
      panStart = null;
    } else if (state.canvasZoom > 1 && state.view === 'fabric') {
      panStart = { x: event.clientX, y: event.clientY, left: viewport.scrollLeft, top: viewport.scrollTop };
      viewport.setPointerCapture?.(event.pointerId);
    }
  });
  viewport.addEventListener('pointermove', (event) => {
    if (!pointers.has(event.pointerId)) return;
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.size === 2 && startDistance > 20) {
      event.preventDefault();
      state.canvasZoom = clamp(startZoom * distance() / startDistance, 0.6, 3);
      applyCanvasZoom();
    } else if (panStart && state.canvasZoom > 1) {
      event.preventDefault();
      viewport.scrollLeft = panStart.left - (event.clientX - panStart.x);
      viewport.scrollTop = panStart.top - (event.clientY - panStart.y);
    }
  });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach((name) => {
    viewport.addEventListener(name, (event) => { pointers.delete(event.pointerId); panStart = null; });
  });
  viewport.addEventListener('wheel', (event) => {
    if (!event.ctrlKey && Math.abs(event.deltaY) < 40) return;
    event.preventDefault();
    changeCanvasZoom(event.deltaY > 0 ? -0.1 : 0.1);
  }, { passive: false });
}

function initLoomOrbit() {
  const canvas = $('loomCanvas');
  if (!canvas) return;
  let drag = null;
  canvas.addEventListener('pointerdown', (event) => {
    if (state.view !== 'loom') return;
    drag = { x: event.clientX, y: event.clientY, yaw: state.loomView.yaw, pitch: state.loomView.pitch };
    canvas.setPointerCapture?.(event.pointerId);
  });
  canvas.addEventListener('pointermove', (event) => {
    if (!drag || state.view !== 'loom') return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    state.loomView.yaw = drag.yaw + dx * 0.012;
    state.loomView.pitch = clamp(drag.pitch + dy * 0.008, -0.85, 0.85);
    renderLoom(state.animation.progress);
  });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach((name) => canvas.addEventListener(name, () => { drag = null; }));
}

function showTermTip(key, target) {
  const data = termHelp[key];
  if (!data) return;
  const tip = $('termTip');
  tip.innerHTML = `<b>${data[0]}</b>${data[1]}`;
  tip.hidden = false;
  clearTimeout(showTermTip.timer);
  showTermTip.timer = setTimeout(() => tip.hidden = true, 5200);
}

function initTermTips() {
  let timer = null;
  document.querySelectorAll('[data-term]').forEach((el) => {
    const show = () => {
      showTermTip(el.dataset.term, el);
    };
    el.addEventListener('click', show);
    el.addEventListener('pointerdown', () => {
      clearTimeout(timer);
      timer = setTimeout(() => showTermTip(el.dataset.term, el), 420);
    });
    el.addEventListener('pointerup', () => clearTimeout(timer));
    el.addEventListener('pointercancel', () => clearTimeout(timer));
  });
  document.addEventListener('click', (event) => {
    if (!event.target.closest('[data-term]') && !event.target.closest('#termTip')) $('termTip').hidden = true;
  });
}

function attachEvents() {
  $('applyTemplateBtn').addEventListener('click', () => { pushHistory(); applyTemplate($('templateSelect').value); });
  $('resetBtn').addEventListener('click', resetDraftToDefault);
  $('resetBtnTop').addEventListener('click', resetDraftToDefault);
  $('templateSelect').addEventListener('change', () => { pushHistory(); applyTemplate($('templateSelect').value); });

  ['shaftInput', 'treadleInput', 'endsInput', 'picksInput'].forEach((id) => {
    $(id).addEventListener('change', () => {
      pushHistory();
      resizePattern(
        state.pattern,
        clamp(Number($('shaftInput').value), 2, 12),
        clamp(Number($('treadleInput').value), 2, 12),
        clamp(Number($('endsInput').value), 8, 96),
        clamp(Number($('picksInput').value), 8, 96)
      );
      syncInputs();
      resetAnimation();
      afterChange('调整尺寸');
    });
  });

  document.querySelectorAll('.segmented button').forEach((button) => button.addEventListener('click', () => setView(button.dataset.view)));
  $('floatLimit').addEventListener('change', () => afterChange('更新浮长阈值'));
  $('floatBtn').addEventListener('click', () => { findFloats(); renderAll(); $('statusText').textContent = '已重新检查浮长'; });

  $('trompBtn').addEventListener('click', () => {
    pushHistory();
    const p = state.pattern;
    p.treadling = Array.from({ length: p.picks }, (_, i) => p.threading[i % p.threading.length] % p.treadles);
    resetAnimation();
    afterChange('已照穿综踏纬');
  });

  $('turnBtn').addEventListener('click', () => {
    pushHistory();
    const p = state.pattern;
    const oldThreading = p.threading.slice();
    const oldTreadling = p.treadling.slice();
    const oldEnds = p.ends;
    p.ends = oldTreadling.length;
    p.picks = oldThreading.length;
    p.threading = oldTreadling.map((v) => v % p.shafts);
    p.treadling = oldThreading.map((v) => v % p.treadles);
    p.warpColors = Array.from({ length: p.ends }, () => state.yarnColors.warp);
    p.weftColors = Array.from({ length: p.picks }, () => state.yarnColors.weft);
    syncInputs();
    resetAnimation();
    afterChange(`已转置 ${oldEnds} ends draft`);
  });

  $('tabbyBtn').addEventListener('click', () => {
    pushHistory();
    const p = state.pattern;
    if (p.treadles < 2) return;
    const newTreadling = [];
    const newColors = [];
    p.treadling.forEach((t, i) => {
      newTreadling.push(i % 2);
      newColors.push('#e7e0d0');
      newTreadling.push(t);
      newColors.push(p.weftColors[i]);
    });
    p.treadling = newTreadling.slice(0, 96);
    p.weftColors = newColors.slice(0, 96);
    p.picks = p.treadling.length;
    syncInputs();
    resetAnimation();
    afterChange('已加入 tabby');
  });

  $('undoBtn').addEventListener('click', () => {
    if (!state.history.length) return;
    state.future.push(deepCopy(state.pattern));
    state.pattern = state.history.pop();
    syncInputs(); resetAnimation(); afterChange('已撤销');
  });
  $('redoBtn').addEventListener('click', () => {
    if (!state.future.length) return;
    state.history.push(deepCopy(state.pattern));
    state.pattern = state.future.pop();
    syncInputs(); resetAnimation(); afterChange('已重做');
  });

  $('repeatBtn').addEventListener('click', () => {
    state.showOneRepeat = !state.showOneRepeat;
    $('repeatBtn').textContent = state.showOneRepeat ? '满屏重复' : '单循环';
    renderFabric();
  });
  $('zoomInBtn').addEventListener('click', () => changeCanvasZoom(0.2));
  $('zoomOutBtn').addEventListener('click', () => changeCanvasZoom(-0.2));
  $('zoomResetBtn').addEventListener('click', () => { state.canvasZoom = 1; applyCanvasZoom(); });
  $('panLeftBtn').addEventListener('click', () => panCanvas(-220, 0));
  $('panRightBtn').addEventListener('click', () => panCanvas(220, 0));
  $('panUpBtn').addEventListener('click', () => panCanvas(0, -180));
  $('panDownBtn').addEventListener('click', () => panCanvas(0, 180));
  $('applyColorBtn').addEventListener('click', applyYarnColors);

  $('playBtn').addEventListener('click', () => {
    state.animation.playing = !state.animation.playing;
    $('playBtn').textContent = state.animation.playing ? '暂停动画' : '播放动画';
    state.animation.lastTime = 0;
    if (state.animation.playing) requestAnimationFrame(animate);
  });
  $('stepBtn').addEventListener('click', stepAnimation);
  $('viewResetBtn').addEventListener('click', () => { state.loomView = { yaw: -0.62, pitch: 0.18 }; renderLoom(state.animation.progress); });

  $('draftCanvas').addEventListener('pointerdown', handleDraftPointer);
  $('exportPngBtn').addEventListener('click', exportPng);
  $('saveJsonBtn').addEventListener('click', saveJson);
  $('loadJsonInput').addEventListener('change', loadJson);
  $('exportWifBtn').addEventListener('click', exportWif);
  $('loadWifInput').addEventListener('change', loadWif);
  $('photoInput').addEventListener('change', importPhotoAsWeave);
  initCanvasGestures();
  initLoomOrbit();
  initTermTips();
  applyCanvasZoom();
}


function handleDraftPointer(event) {
  const canvas = $('draftCanvas');
  if (state.view !== 'draft' || !canvas._draftLayout) return;
  const { sx, sy, rect } = getCanvasScale(canvas);
  const x = (event.clientX - rect.left) * sx;
  const y = (event.clientY - rect.top) * sy;
  const { left, top, cell, tieX, tieY } = canvas._draftLayout;
  const p = state.pattern;
  pushHistory();

  // Threading region.
  if (x >= left && x < left + p.ends * cell && y >= top - p.shafts * cell - 14 && y < top - 14) {
    const end = Math.floor((x - left) / cell);
    const shaft = Math.floor((y - (top - p.shafts * cell - 14)) / cell);
    p.threading[end] = clamp(shaft, 0, p.shafts - 1);
    afterChange('已编辑穿综');
    return;
  }

  // Treadling region.
  const treadX0 = left - p.treadles * cell - 14;
  if (x >= treadX0 && x < left - 14 && y >= top && y < top + p.picks * cell) {
    const pick = Math.floor((y - top) / cell);
    const treadle = Math.floor((x - treadX0) / cell);
    p.treadling[pick] = clamp(treadle, 0, p.treadles - 1);
    afterChange('已编辑踏纬');
    return;
  }

  // Tie-up region.
  if (x >= tieX && x < tieX + p.treadles * cell && y >= tieY && y < tieY + p.shafts * cell) {
    const treadle = Math.floor((x - tieX) / cell);
    const shaft = p.shafts - 1 - Math.floor((y - tieY) / cell);
    p.tieUp[treadle][shaft] = !p.tieUp[treadle][shaft];
    afterChange('已编辑 tie-up');
    return;
  }

  state.history.pop();
}

function exportPng() {
  const source = state.view === 'draft' ? $('draftCanvas') : state.view === 'loom' ? $('loomCanvas') : $('fabricCanvas');
  const link = document.createElement('a');
  link.download = filename;
  link.href = source.toDataURL('image/png');
  link.click();
}

function saveJson() {
  const text = JSON.stringify(state.pattern, null, 2);
  const filename = `${state.pattern.name.replace(/\s+/g, '-')}.json`;
  if (window.AndroidBridge?.saveText) {
    window.AndroidBridge.saveText(filename, text);
    alert('JSON 已保存到 Music 目录');
    return;
  }
  const blob = new Blob([text], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.download = filename;
  link.href = url;
  link.click();
  URL.revokeObjectURL(url);
}

function loadJson(event) {
  const file = event.target.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      pushHistory();
      state.pattern = JSON.parse(reader.result);
      resizePattern(state.pattern, state.pattern.shafts, state.pattern.treadles, state.pattern.ends, state.pattern.picks);
      syncInputs(); resetAnimation(); afterChange('已导入 JSON');
    } catch (error) {
      alert('JSON 文件无法读取：' + error.message);
    }
  };
  reader.readAsText(file);
  event.target.value = '';
}


function downloadText(filename, text, mime = 'text/plain') {
  if (window.AndroidBridge?.saveText) {
    window.AndroidBridge.saveText(filename, text);
    alert(filename + ' 已保存到 Music 目录');
    return;
  }
  const blob = new Blob([text], { type: mime });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.download = filename;
  link.href = url;
  link.click();
  URL.revokeObjectURL(url);
}

function exportWif() {
  const p = state.pattern;
  const lines = [];
  lines.push('[WIF]', 'Version=1.1', 'Source=WeaveDraft Android Prototype', '');
  lines.push('[WEAVING]', `Shafts=${p.shafts}`, `Treadles=${p.treadles}`, 'Rising Shed=true', '');
  lines.push('[WARP]', `Threads=${p.ends}`, '');
  lines.push('[WEFT]', `Threads=${p.picks}`, '');
  lines.push('[THREADING]');
  p.threading.forEach((shaft, i) => lines.push(`${i + 1}=${shaft + 1}`));
  lines.push('', '[TREADLING]');
  p.treadling.forEach((treadle, i) => lines.push(`${i + 1}=${treadle + 1}`));
  lines.push('', '[TIEUP]');
  p.tieUp.forEach((row, t) => {
    const shafts = row.map((on, s) => on ? s + 1 : null).filter(Boolean).join(',');
    lines.push(`${t + 1}=${shafts}`);
  });
  if (p.drawOverride) {
    lines.push('', '[DRAWDOWN]');
    p.drawOverride.forEach((row, i) => lines.push(`${i + 1}=${row.map(Boolean).map(v => v ? '1' : '0').join('')}`));
    lines.push('# DRAWDOWN is an extension used for photo-abstract/jacquard-style previews.');
  }
  lines.push('', '[WARP COLORS]');
  p.warpColors.forEach((color, i) => lines.push(`${i + 1}=${color}`));
  lines.push('', '[WEFT COLORS]');
  p.weftColors.forEach((color, i) => lines.push(`${i + 1}=${color}`));
  downloadText(`${p.name.replace(/\s+/g, '-')}.wif`, lines.join('\n'), 'text/plain');
}

function parseWif(text) {
  const sections = {};
  let current = 'ROOT';
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#') || line.startsWith(';')) continue;
    const sec = line.match(/^\[(.+)]$/);
    if (sec) { current = sec[1].toUpperCase(); sections[current] = sections[current] || {}; continue; }
    const idx = line.indexOf('=');
    if (idx > -1) sections[current][line.slice(0, idx).trim()] = line.slice(idx + 1).trim();
  }
  const weaving = sections.WEAVING || {};
  const warp = sections.WARP || {};
  const weft = sections.WEFT || {};
  const threadingSection = sections.THREADING || {};
  const treadlingSection = sections.TREADLING || {};
  const tieupSection = sections.TIEUP || {};
  const drawSection = sections.DRAWDOWN || null;
  const shafts = Number(weaving.Shafts || weaving.shafts || 4);
  const treadles = Number(weaving.Treadles || weaving.treadles || 4);
  const threadingKeys = Object.keys(threadingSection).filter(k => /^\d+$/.test(k)).map(Number).sort((a, b) => a - b);
  const treadlingKeys = Object.keys(treadlingSection).filter(k => /^\d+$/.test(k)).map(Number).sort((a, b) => a - b);
  const ends = Number(warp.Threads || threadingKeys.length || 32);
  const picks = Number(weft.Threads || treadlingKeys.length || 32);
  const pattern = makePattern({ shafts, treadles, ends, picks });
  pattern.name = 'Imported WIF';
  pattern.threading = Array.from({ length: ends }, (_, i) => clamp(Number(threadingSection[String(i + 1)] || (i % shafts) + 1) - 1, 0, shafts - 1));
  pattern.treadling = Array.from({ length: picks }, (_, i) => clamp(Number(treadlingSection[String(i + 1)] || (i % treadles) + 1) - 1, 0, treadles - 1));
  pattern.tieUp = Array.from({ length: treadles }, (_, t) => {
    const raw = tieupSection[String(t + 1)] || '';
    const set = new Set(raw.split(/[,\s]+/).map(Number).filter(Boolean).map(n => n - 1));
    return Array.from({ length: shafts }, (_, s) => set.has(s));
  });
  if (drawSection) {
    pattern.drawOverride = Array.from({ length: picks }, (_, y) => {
      const row = drawSection[String(y + 1)] || '';
      return Array.from({ length: ends }, (_, x) => row[x] === '1');
    });
  }
  return pattern;
}

function loadWif(event) {
  const file = event.target.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      pushHistory();
      state.pattern = parseWif(String(reader.result));
      syncInputs(); resetAnimation(); afterChange('已导入 WIF'); setView('draft');
    } catch (error) { alert('WIF 文件无法读取：' + error.message); }
  };
  reader.readAsText(file);
  event.target.value = '';
}

function importPhotoAsWeave(event) {
  const file = event.target.files?.[0];
  if (!file) return;
  const img = new Image();
  img.onload = () => {
    pushHistory();
    const p = state.pattern;
    const ends = clamp(Number($('endsInput').value || p.ends), 16, 96);
    const picks = clamp(Number($('picksInput').value || p.picks), 16, 96);
    resizePattern(p, Math.max(4, Math.min(8, p.shafts)), Math.max(4, Math.min(8, p.treadles)), ends, picks);
    const c = document.createElement('canvas');
    c.width = ends; c.height = picks;
    const cx = c.getContext('2d', { willReadFrequently: true });
    const scale = Math.max(ends / img.width, picks / img.height);
    const w = img.width * scale, h = img.height * scale;
    cx.drawImage(img, (ends - w) / 2, (picks - h) / 2, w, h);
    const data = cx.getImageData(0, 0, ends, picks).data;
    p.drawOverride = [];
    p.photoColors = [];
    for (let y = 0; y < picks; y++) {
      const row = [];
      const colors = [];
      for (let x = 0; x < ends; x++) {
        const i = (y * ends + x) * 4;
        const r = data[i], g = data[i + 1], b = data[i + 2];
        const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
        let warpUp;
        if (luma > 172) warpUp = ((x * 2 + y) % 5) !== 0;       // 亮部：经面缎纹感
        else if (luma < 82) warpUp = ((x + y * 2) % 5) === 0;   // 暗部：纬面缎纹感
        else warpUp = mod(x - y, 4) < 2;                        // 中间调：2/2 斜纹感
        row.push(warpUp);
        const qr = Math.round(r / 32) * 32, qg = Math.round(g / 32) * 32, qb = Math.round(b / 32) * 32;
        colors.push(`rgb(${qr},${qg},${qb})`);
      }
      p.drawOverride.push(row);
      p.photoColors.push(colors);
    }
    p.name = 'Photo Abstract Weave';
    syncInputs(); resetAnimation(); afterChange('照片已抽象成组织'); setView('fabric');
  };
  img.onerror = () => alert('照片无法读取');
  img.src = URL.createObjectURL(file);
  event.target.value = '';
}

function init() {
  const saved = localStorage.getItem('weave-md3-pattern');
  state.pattern = saved ? JSON.parse(saved) : makePattern();
  state.yarnColors.warp = state.pattern.warpColors?.[0] || state.yarnColors.warp;
  state.yarnColors.weft = state.pattern.weftColors?.[0] || state.yarnColors.weft;
  $('warpColorInput').value = state.yarnColors.warp;
  $('weftColorInput').value = state.yarnColors.weft;
  resizePattern(state.pattern, state.pattern.shafts, state.pattern.treadles, state.pattern.ends, state.pattern.picks);
  syncInputs();
  attachEvents();
  if (!saved) applyTemplate('twill22');
  findFloats();
  renderAll();
  setView('fabric');
}

init();
