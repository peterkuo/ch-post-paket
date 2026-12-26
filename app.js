'use strict';

const el = id => document.getElementById(id);
const storageKey = 'ch-post-paket.language';
const stateKey = 'ch-post-paket.state.v1';
const language = el('language');
const dialog = document.querySelector('dialog');
const toast = el('toast');
const toastText = el('toastText');
const undoBtn = el('undoBtn');

const { LIMITS, PRESETS, normalizeInput, evaluateShipment } = SwissPostCalc;

const DEFAULT_STATE = Object.freeze({
  schemaVersion: 1,
  lengthCm: 22,
  widthCm: 16,
  heightCm: 1.0,
  weightG: 80,
  weightUnit: 'g',
  speed: 'economy',
  onlineLabel: false,
  irregular: false
});

let state = loadState();
let lastUndoSnapshot = null;
let toastTimer = 0;

function showToast(message, options = {}) {
  if (!toast || !toastText) return;
  const durationMs = options.durationMs ?? 1800;
  clearTimeout(toastTimer);
  toastText.textContent = String(message ?? '');
  if (options.canUndo && undoBtn) {
    undoBtn.hidden = false;
    toast.classList.add('has-action');
  } else if (undoBtn) {
    undoBtn.hidden = true;
    toast.classList.remove('has-action');
  }
  if (typeof toast.showPopover === 'function') {
    try { if (toast.matches(':popover-open')) toast.hidePopover(); } catch {}
    try { toast.showPopover(); } catch {}
  }
  toast.classList.add('show');
  toastTimer = setTimeout(() => {
    toast.classList.remove('show', 'has-action');
    if (undoBtn) undoBtn.hidden = true;
    if (typeof toast.hidePopover === 'function') {
      try { if (toast.matches(':popover-open')) toast.hidePopover(); } catch {}
    }
  }, durationMs);
}

function normalizeState(raw) {
  const norm = normalizeInput(raw);
  const weightUnit = raw && raw.weightUnit === 'kg' ? 'kg' : 'g';
  return { schemaVersion: 1, ...norm, weightUnit };
}

function loadState() {
  try {
    const raw = localStorage.getItem(stateKey);
    if (!raw) return normalizeState(DEFAULT_STATE);
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return normalizeState(DEFAULT_STATE);
    return normalizeState(parsed);
  } catch {
    return normalizeState(DEFAULT_STATE);
  }
}

function saveState() {
  try {
    localStorage.setItem(stateKey, JSON.stringify({ ...state, schemaVersion: 1 }));
  } catch {
    // Ignore storage quota or private mode restrictions cleanly.
  }
}

let choice = matchLanguage(new URLSearchParams(location.search).get('lang'));
try { choice ||= matchLanguage(localStorage.getItem(storageKey)); } catch {}
el('version').textContent = RELEASE;
language.add(new Option('', 'auto'));
for (const [code, text] of Object.entries(messages)) language.add(new Option(text.name, code));

function currentLang() {
  return choice || detectLanguage(navigator.languages, navigator.language);
}

function formatCHF(val) {
  if (val === null || val === undefined) return '—';
  return 'CHF ' + val.toFixed(2);
}

function formatWeight(grams) {
  if (grams >= 1000) return (grams / 1000).toFixed(grams % 1000 === 0 ? 1 : 2) + ' kg';
  return Math.round(grams) + ' g';
}

function buildReasonText(res, t) {
  let msg = '';
  if (res.productId === 'standard_b5') msg = t.reason_b5_fit;
  else if (res.productId === 'midi_b5') msg = t.reason_midi_fit;
  else if (res.productId === 'gross_b4') msg = t.reason_b4_fit;
  else if (res.category === 'letter_surcharge') msg = t.reason_b5_thickness;
  else if (res.category === 'over_limit') {
    const parts = res.overReasons.map(k => t['reason_' + k] || k);
    return t.reason_over_prefix + parts.join(' · ') + '.';
  } else if (res.category === 'bulky') {
    const parts = res.bulkyReasons.map(k => t['reason_' + k] || k);
    msg = t.reason_bulky_prefix + parts.join(' + ');
    if (res.equivalentParcelDiff !== null) {
      const tierTag = res.input.weightG <= 2000 ? '2 kg' : res.input.weightG <= 10000 ? '10 kg' : '30 kg';
      msg += t.reason_bulky_extra.replace('{diff}', res.equivalentParcelDiff.toFixed(2)).replace('{tier}', tierTag);
    } else {
      msg += '.';
    }
  } else {
    if (res.jumpReason && t['reason_' + res.jumpReason]) msg = t['reason_' + res.jumpReason];
    else msg = t.reason_parcel_fit;
  }
  if (res.onlineEligible && res.onlineDiscountApplied > 0) {
    msg += t.reason_online_saved;
  }
  return msg;
}

function svgEl(tag, attrs = {}, text = '') {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
  if (text) node.textContent = text;
  return node;
}

function renderGauge(res, t) {
  const svg = el('sizeSvg');
  if (!svg) return;
  const W = 640;
  const [d1, d2, d3] = res.sortedDims;

  // Pick visual reference frame based on current tier
  let refL = LIMITS.parcel.length;
  let refW = LIMITS.parcel.width;
  let refH = LIMITS.parcel.height;
  let refTitle = 'PostPac max (100 × 60 × 60 cm)';
  if (res.category === 'letter' || res.category === 'letter_surcharge') {
    const isB4 = res.productId === 'gross_b4';
    refL = isB4 ? LIMITS.b4.length : LIMITS.b5.length;
    refW = isB4 ? LIMITS.b4.width : LIMITS.b5.width;
    refH = res.category === 'letter_surcharge' ? LIMITS.b5.thickMax : LIMITS.b5.thickStd;
    refTitle = isB4 ? 'B4 max (35.3 × 25 × 2 cm)' : `B5 max (25 × 17.6 × ${refH} cm)`;
  } else if (res.category === 'bulky' || res.category === 'over_limit') {
    refL = LIMITS.sperrgut.length;
    refW = 100;
    refH = 60;
    refTitle = 'Sperrgut max (250 cm · Gurt 400 cm)';
  }

  const nodes = [];

  // Left half: footprint box comparison (L x W scaled into 220x120 box)
  const boxX = 24;
  const boxY = 28;
  const maxBoxW = 230;
  const maxBoxH = 116;
  const scale = Math.min(maxBoxW / Math.max(refL, d1), maxBoxH / Math.max(refW, d2));

  const rw = Math.max(12, refL * scale);
  const rh = Math.max(12, refW * scale);
  const pw = Math.max(6, d1 * scale);
  const ph = Math.max(6, d2 * scale);

  nodes.push(svgEl('text', {
    x: boxX, y: 18, fill: '#555c60', 'font-size': 11, 'font-weight': 600
  }, refTitle));

  nodes.push(svgEl('rect', {
    x: boxX, y: boxY, width: rw.toFixed(1), height: rh.toFixed(1),
    rx: 4, fill: '#fffef9', stroke: '#b8b5a6', 'stroke-width': 1.4, 'stroke-dasharray': '4 3'
  }));

  const overFoot = d1 > refL + 1e-6 || d2 > refW + 1e-6;
  nodes.push(svgEl('rect', {
    x: boxX, y: boxY, width: pw.toFixed(1), height: ph.toFixed(1),
    rx: 3,
    fill: overFoot ? '#b82925' : '#2c4239',
    'fill-opacity': overFoot ? 0.18 : 0.22,
    stroke: overFoot ? '#b82925' : '#2c4239',
    'stroke-width': 2
  }));

  // Right half: 3 axis threshold bars (Longest, Second, Thickness)
  const barX = 290;
  const barW = 326;
  const axes = [
    { label: 'L (≤' + refL + ')', val: d1, cap: refL, y: 40 },
    { label: 'W (≤' + refW + ')', val: d2, cap: refW, y: 82 },
    { label: 'H (≤' + refH + ')', val: d3, cap: refH, y: 124 }
  ];

  for (const ax of axes) {
    const ratio = Math.min(1, ax.val / ax.cap);
    const over = ax.val > ax.cap + 1e-6;
    nodes.push(svgEl('text', {
      x: barX, y: ax.y - 6, fill: '#555c60', 'font-size': 11, 'font-weight': 600
    }, ax.label));
    nodes.push(svgEl('text', {
      x: barX + barW, y: ax.y - 6, 'text-anchor': 'end',
      fill: over ? '#b82925' : '#222629', 'font-size': 11, 'font-weight': 700
    }, ax.val.toFixed(1) + ' cm'));
    nodes.push(svgEl('rect', {
      x: barX, y: ax.y, width: barW, height: 10, rx: 5, fill: '#e5e2d7'
    }));
    nodes.push(svgEl('rect', {
      x: barX, y: ax.y, width: Math.max(4, ratio * barW).toFixed(1), height: 10, rx: 5,
      fill: over ? '#b82925' : '#2c4239'
    }));
  }

  svg.setAttribute('aria-label', `${t.gaugeTitle}: ${d1.toFixed(1)} × ${d2.toFixed(1)} × ${d3.toFixed(1)} cm`);
  svg.replaceChildren(...nodes);
}

function render() {
  const t = messages[currentLang()];
  const res = evaluateShipment(state);

  el('productName').textContent = t['prod_' + res.productId];
  const pill = el('statusPill');
  pill.dataset.status = res.status;
  pill.textContent = t['status_' + res.status];

  const isLetter = res.category === 'letter' || res.category === 'letter_surcharge';
  el('ecoTitle').textContent = isLetter ? t.ecoLabelLetter : t.ecoLabelParcel;
  el('priTitle').textContent = isLetter ? t.priLabelLetter : t.priLabelParcel;
  el('ecoMeta').textContent = res.category === 'bulky' ? t.ecoSpeedBulky : t.ecoSpeed;
  el('priMeta').textContent = res.category === 'bulky' ? t.priSpeedBulky : t.priSpeed;

  el('ecoPrice').textContent = res.economyFinal === null ? t.unavailableRate : formatCHF(res.economyFinal);
  el('priPrice').textContent = res.priorityFinal === null ? t.unavailableRate : formatCHF(res.priorityFinal);

  el('speedEco').setAttribute('aria-pressed', String(state.speed === 'economy'));
  el('speedPri').setAttribute('aria-pressed', String(state.speed === 'priority'));

  el('reasonLine').textContent = buildReasonText(res, t);

  // Sync inputs if not actively focused
  if (document.activeElement !== el('lenInput')) el('lenInput').value = String(state.lengthCm);
  if (document.activeElement !== el('widInput')) el('widInput').value = String(state.widthCm);
  if (document.activeElement !== el('heiInput')) el('heiInput').value = String(state.heightCm);
  if (document.activeElement !== el('weightInput')) {
    el('weightInput').value = state.weightUnit === 'kg'
      ? String(Number((state.weightG / 1000).toFixed(3)))
      : String(state.weightG);
  }
  el('weightInput').step = state.weightUnit === 'kg' ? '0.1' : '10';
  el('weightInput').min = state.weightUnit === 'kg' ? '0.01' : '1';
  el('weightInput').max = state.weightUnit === 'kg' ? '100' : '100000';

  el('unitG').setAttribute('aria-pressed', String(state.weightUnit === 'g'));
  el('unitKg').setAttribute('aria-pressed', String(state.weightUnit === 'kg'));

  const onlineBtn = el('onlineToggle');
  onlineBtn.setAttribute('aria-pressed', String(state.onlineLabel));
  onlineBtn.disabled = isLetter || res.category === 'over_limit';
  el('irregularToggle').setAttribute('aria-pressed', String(state.irregular));

  for (const btn of document.querySelectorAll('.preset-btn')) {
    const p = PRESETS[btn.dataset.preset];
    const active = p &&
      Math.abs(state.lengthCm - p.lengthCm) < 0.05 &&
      Math.abs(state.widthCm - p.widthCm) < 0.05 &&
      Math.abs(state.heightCm - p.heightCm) < 0.05 &&
      Math.abs(state.weightG - p.weightG) <= 1 &&
      state.irregular === p.irregular;
    btn.setAttribute('aria-pressed', String(Boolean(active)));
  }

  const [d1, d2, d3] = res.sortedDims;
  el('sortedDimsText').textContent = `${d1.toFixed(1)} × ${d2.toFixed(1)} × ${d3.toFixed(1)} cm`;
  el('gurtmassVal').textContent = `${res.gurtmassCm.toFixed(1)} / 400 cm`;
  el('headroomVal').textContent = res.weightHeadroomG >= 0
    ? formatWeight(res.weightHeadroomG)
    : '−' + formatWeight(-res.weightHeadroomG);
  el('tierCapVal').textContent = formatWeight(res.tierWeightCapG);

  renderGauge(res, t);
  saveState();
}

function translate() {
  const code = currentLang();
  const t = messages[code];
  document.documentElement.lang = code;
  document.documentElement.dir = 'ltr';
  document.title = t.appTitle;
  el('appTitle').textContent = t.appTitle;
  language.options[0].textContent = t.auto;
  language.value = choice || 'auto';
  for (const id of ['language', 'help', 'close']) {
    const node = el(id);
    if (node) node.setAttribute('aria-label', t[id]);
  }
  for (const node of document.querySelectorAll('[data-text]')) {
    const key = node.dataset.text;
    if (Object.hasOwn(t, key)) node.textContent = t[key];
  }
  const moreApps = el('moreApps');
  if (moreApps) moreApps.setAttribute('aria-label', t.moreAppsAria);
  const fb = el('feedback');
  if (fb) {
    const ver = typeof RELEASE === 'string' ? RELEASE : '';
    const params = new URLSearchParams({ app: 'ch-post-paket', v: ver, lang: code });
    fb.setAttribute('href', 'https://peterkuo.github.io/webApps/feedback/?' + params.toString());
  }
  render();
}

language.onchange = () => {
  choice = matchLanguage(language.value);
  try {
    if (choice) localStorage.setItem(storageKey, choice);
    else localStorage.removeItem(storageKey);
  } catch {}
  if (location.protocol !== 'file:') {
    const url = new URL(location.href);
    url.searchParams.delete('lang');
    history.replaceState(null, '', url);
  }
  translate();
};

window.addEventListener('languagechange', () => { if (!choice) translate(); });
el('help').onclick = () => dialog.showModal();

// Speed selector
el('speedEco').onclick = () => { state = normalizeState({ ...state, speed: 'economy' }); render(); };
el('speedPri').onclick = () => { state = normalizeState({ ...state, speed: 'priority' }); render(); };

// Presets
for (const btn of document.querySelectorAll('.preset-btn')) {
  btn.onclick = () => {
    const p = PRESETS[btn.dataset.preset];
    if (!p) return;
    const weightUnit = p.weightG >= 1000 ? 'kg' : 'g';
    state = normalizeState({ ...state, ...p, weightUnit });
    render();
  };
}

// Dimension inputs & steppers
function stepDim(field, delta) {
  state = normalizeState({ ...state, [field]: Number(state[field]) + delta });
  render();
}

el('lenDown').onclick = () => stepDim('lengthCm', -1);
el('lenUp').onclick = () => stepDim('lengthCm', 1);
el('widDown').onclick = () => stepDim('widthCm', -1);
el('widUp').onclick = () => stepDim('widthCm', 1);
el('heiDown').onclick = () => stepDim('heightCm', -0.5);
el('heiUp').onclick = () => stepDim('heightCm', 0.5);

for (const [id, field] of [['lenInput', 'lengthCm'], ['widInput', 'widthCm'], ['heiInput', 'heightCm']]) {
  el(id).oninput = e => {
    const val = Number(e.target.value);
    if (Number.isFinite(val) && val > 0) {
      state = normalizeState({ ...state, [field]: val });
      render();
    }
  };
  el(id).onblur = () => render();
}

// Weight unit & input & steppers
el('unitG').onclick = () => { state = normalizeState({ ...state, weightUnit: 'g' }); render(); };
el('unitKg').onclick = () => { state = normalizeState({ ...state, weightUnit: 'kg' }); render(); };

function stepWeight(sign) {
  const delta = state.weightUnit === 'kg' ? sign * 500 : sign * 50;
  state = normalizeState({ ...state, weightG: state.weightG + delta });
  render();
}
el('weightDown').onclick = () => stepWeight(-1);
el('weightUp').onclick = () => stepWeight(1);

el('weightInput').oninput = e => {
  const raw = Number(e.target.value);
  if (Number.isFinite(raw) && raw > 0) {
    const grams = state.weightUnit === 'kg' ? raw * 1000 : raw;
    state = normalizeState({ ...state, weightG: grams });
    render();
  }
};
el('weightInput').onblur = () => render();

// Toggles
el('onlineToggle').onclick = () => {
  state = normalizeState({ ...state, onlineLabel: !state.onlineLabel });
  render();
};
el('irregularToggle').onclick = () => {
  state = normalizeState({ ...state, irregular: !state.irregular });
  render();
};

// Copy summary
async function copyTextWithFallback(text) {
  if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {}
  }
  try {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.append(area);
    area.select();
    const ok = document.execCommand('copy');
    area.remove();
    return ok;
  } catch {
    return false;
  }
}

el('copySummary').onclick = async () => {
  const t = messages[currentLang()];
  const res = evaluateShipment(state);
  const [d1, d2, d3] = res.sortedDims;
  const line = [
    `${t.appTitle} (${t.regionBadge})`,
    `${t['prod_' + res.productId]} · ${d1.toFixed(1)}×${d2.toFixed(1)}×${d3.toFixed(1)} cm · ${formatWeight(res.input.weightG)}`,
    `Economy/B-Post: ${formatCHF(res.economyFinal)} | Priority/A-Post: ${formatCHF(res.priorityFinal)}`
  ].join('\n');
  const ok = await copyTextWithFallback(line);
  showToast(ok ? t.copied : t.shareFailed);
};

// Reset + Undo
el('resetBtn').onclick = () => {
  const t = messages[currentLang()];
  lastUndoSnapshot = { ...state };
  state = normalizeState(DEFAULT_STATE);
  render();
  showToast(t.resetDone, { canUndo: true, durationMs: 4200 });
};

undoBtn.onclick = () => {
  if (!lastUndoSnapshot) return;
  state = normalizeState(lastUndoSnapshot);
  lastUndoSnapshot = null;
  clearTimeout(toastTimer);
  toast.classList.remove('show', 'has-action');
  undoBtn.hidden = true;
  if (typeof toast.hidePopover === 'function') {
    try { if (toast.matches(':popover-open')) toast.hidePopover(); } catch {}
  }
  render();
};

// Share button inside Help dialog (R053 personal utility tool)
const shareBtn = el('share');
if (shareBtn) {
  shareBtn.onclick = async () => {
    const t = messages[currentLang()];
    const url = /^https?:$/.test(location.protocol) ? location.origin + location.pathname : '';
    const title = document.title;
    const summary = url ? `${title} — ${url}` : title;
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share(url ? { title, text: title, url } : { title, text: title });
        return;
      } catch (err) {
        if (err && err.name === 'AbortError') return;
      }
    }
    const ok = await copyTextWithFallback(summary);
    showToast(ok ? t.shareCopied : t.shareFailed);
  };
}

translate();
