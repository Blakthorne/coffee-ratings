// design/contrast.mjs — asserts the WCAG 2.2 AA ratios the spec claims.
//
// Reads tokens.json directly, so a palette edit that breaks a documented ratio
// fails here instead of shipping. Run it alongside render.mjs; wire it into CI
// next to `node design/render.mjs --check`.
//
//   node design/contrast.mjs          the canonical values
//   node design/contrast.mjs --dark   the dark overrides
//   node design/contrast.mjs --quiet  print only failures and the summary (for the gate)
//
// Dialed is dark-only: tokens carry one value and no dark override, so both runs
// measure the same palette. Both stay in the gate so a light theme added later is
// checked from its first commit.
//
// Pairs are declared, not discovered: each one names a real place two tokens
// meet in the product. Adding a component means adding its pairs here.
//
// STATE LAYERS are the one thing checked by DISCOVERY instead (see the block after
// PAIRS): every wash is measured against every surface it can cover, because the
// failure this catches is precisely a pairing nobody thought to declare.

import { readFileSync } from 'node:fs';
import { join, dirname, basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cwd, argv, exit } from 'node:process';
import { walkTokens, resolveValue, cssVarName } from './lib/tokens.mjs';

const DARK = argv.includes('--dark');
const QUIET = argv.includes('--quiet');
const here = dirname(fileURLToPath(import.meta.url));
const designDir = basename(cwd()) === 'design' ? cwd() : here;
const root = JSON.parse(readFileSync(join(designDir, 'tokens.json'), 'utf8'));

// ---- colour maths (WCAG 2.x relative luminance) ----------------------------
const srgb = (h) => {
  const s = h.replace('#', '').trim();
  const full = s.length === 3 ? [...s].map((c) => c + c).join('') : s;
  return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16) / 255);
};
const linear = (c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const lum = (hex) => {
  const [r, g, b] = srgb(hex).map(linear);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a, b) => {
  const [x, y] = [lum(a), lum(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};

// Flattens rgba(r,g,b,a) over an opaque backdrop so translucent tokens are
// measured as they actually appear rather than skipped.
const RGBA = /^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,\s/]+([\d.]+))?\s*\)$/i;
const hx = (n) => Math.round(n).toString(16).padStart(2, '0');
function flatten(value, backdrop) {
  const m = RGBA.exec(value);
  if (!m) return value;
  const [r, g, b] = [+m[1], +m[2], +m[3]];
  const a = m[4] === undefined ? 1 : +m[4];
  const bg = srgb(backdrop).map((c) => c * 255);
  return '#' + [r, g, b].map((c, i) => hx(c * a + bg[i] * (1 - a))).join('');
}

// ---- resolve every semantic token for the active theme ---------------------
const tok = {};
walkTokens(root, (t) => {
  const key = t.path.join('.');
  const raw = DARK && t.dark !== undefined ? t.dark : t.token.$value;
  const val = resolveValue(root, raw);
  if (typeof val === 'string' && (val.startsWith('#') || RGBA.test(val))) {
    tok[key] = { value: val, cssVar: cssVarName(t.path) };
  }
});

const get = (path) => {
  const t = tok[path];
  if (!t) throw new Error(`No colour token at "${path}" (theme: ${DARK ? 'dark' : 'light'})`);
  return t.value;
};

// A translucent SURFACE (the dark theme states several as rgba over the page) must be
// flattened over the ground it actually sits on, not over an assumed white. Getting this
// wrong reports a dark theme's washes as near-1:1 and hides the failures that are real.
const GROUND = () => {
  const page = get('color.surface.page');
  if (RGBA.test(page)) throw new Error('color.surface.page must be opaque — it is the ground everything else flattens onto.');
  return page;
};
const opaque = (path) => flatten(get(path), GROUND());

// ---- the declared pairs ----------------------------------------------------
// kind: 'text' >= 4.5 | 'large' >= 3 (>=18.66px bold / 24px) | 'nontext' >= 3
// | 'exempt' reported only. `on` is the backdrop, also used to flatten alpha.
// An optional fifth entry names the surface a TRANSLUCENT backdrop lies on. A wash is
// measured where it is used: rows sit on cards, so "text on the pressed wash" means the
// wash over the card, which is lighter than the wash over the page and so the harder case.
const PAIRS = [
  // text on the three stacked surfaces (page < card < raised) and in wells
  ['Coffee name / value',          'color.text.primary',    'color.surface.page',   'text'],
  ['Value on card',                'color.text.primary',    'color.surface.card',   'text'],
  ['Value on raised (sheet, tabs)','color.text.primary',    'color.surface.raised', 'text'],
  ['Label / meta',                 'color.text.secondary',  'color.surface.page',   'text'],
  ['Label on card',                'color.text.secondary',  'color.surface.card',   'text'],
  ['Label on raised',              'color.text.secondary',  'color.surface.raised', 'text'],
  ['Hint / caption',               'color.text.subtle',     'color.surface.page',   'text'],
  ['Hint on card',                 'color.text.subtle',     'color.surface.card',   'text'],
  ['Inactive tab label',           'color.text.secondary',  'color.surface.raised', 'text'],
  ['Body on subtle fill',          'color.text.primary',    'color.surface.subtle', 'text'],
  ['Value in a well',              'color.text.primary',    'color.surface.sunken', 'text'],
  ['Unit in a well',               'color.text.subtle',     'color.surface.sunken', 'text'],
  ['Text on stage',                'color.text.primary',    'color.surface.stage',  'text'],
  ['Label on stage',               'color.text.secondary',  'color.surface.stage',  'text'],
  ['Wordmark',                     'color.text.brand',      'color.surface.page',   'text'],
  // the header's veil, measured over the lightest thing that scrolls under it: a card
  ['Header title on the veil',     'color.text.primary',    'color.surface.veil',   'text', 'color.surface.card'],
  ['Wordmark on the veil',         'color.text.brand',      'color.surface.veil',   'text', 'color.surface.card'],

  // the accent as text
  ['Inline link',                  'color.text.action',     'color.surface.page',   'text'],
  ['Inline link on card',          'color.text.action',     'color.surface.card',   'text'],
  ['Inline link on raised',        'color.text.action',     'color.surface.raised', 'text'],
  ['Rating figure on card',        'color.text.accent',     'color.surface.card',   'text'],
  ['Rating figure on page',        'color.text.accent',     'color.surface.page',   'text'],
  ['Active tab label',             'color.text.accent',     'color.surface.raised', 'text'],

  // buttons
  ['Primary button label',         'color.action.primary-text', 'color.action.primary',         'text'],
  ['Primary button hover label',   'color.action.primary-text', 'color.action.primary-hover',   'text'],
  ['Primary button pressed label', 'color.action.primary-text', 'color.action.primary-pressed', 'text'],
  ['Inverse text on accent fill',  'color.text.inverse',        'color.action.primary',         'text'],
  ['Quiet button label',           'color.action.secondary-text', 'color.action.secondary',     'text'],
  ['Destructive button label',     'color.action.destructive-text', 'color.action.destructive', 'text'],
  ['Destructive label, hover',     'color.action.destructive-text', 'color.action.destructive-hover',   'text'],
  ['Destructive label, pressed',   'color.action.destructive-text', 'color.action.destructive-pressed', 'text'],
  ['Text button on hover wash',    'color.text.action',     'color.action.hover-wash',   'text'],
  ['Text button on pressed wash',  'color.text.action',     'color.action.pressed-wash', 'text'],

  // tiles, chips, switch
  ['Tile label on hover wash',     'color.text.secondary',  'color.action.hover-wash',   'text'],
  ['Tile label on pressed wash',   'color.text.secondary',  'color.action.pressed-wash', 'text'],

  // states and feedback
  ['Selected tile label',          'color.state.selected-text', 'color.state.selected-bg', 'text'],
  ['Changed chip text',            'color.state.modified-text', 'color.state.modified-bg', 'text'],
  ['Error text',                   'color.feedback.error',   'color.surface.page',  'text'],
  ['Error text on card',           'color.feedback.error',   'color.surface.card',  'text'],
  ['Error text on its wash',       'color.feedback.error',   'color.feedback.error-bg',   'text'],
  ['Warning text on its wash',     'color.feedback.warning', 'color.feedback.warning-bg', 'text'],
  ['Success text on its wash',     'color.feedback.success', 'color.feedback.success-bg', 'text'],
  ['Success text on raised (toast)','color.feedback.success','color.surface.raised', 'text'],
  ['Toast action on raised',       'color.text.action',     'color.surface.raised', 'text'],

  // banners: the sentence is primary text on the message's wash; the icon is the message's color
  ['Banner text on a note',        'color.text.primary',    'color.feedback.note-bg',    'text'],
  ['Banner text on a warning',     'color.text.primary',    'color.feedback.warning-bg', 'text'],
  ['Banner text on an error',      'color.text.primary',    'color.feedback.error-bg',   'text'],
  ['Banner text on a success',     'color.text.primary',    'color.feedback.success-bg', 'text'],
  ['Banner second part on a note', 'color.text.secondary',  'color.feedback.note-bg',    'text'],
  ['Note icon on its wash',        'color.feedback.note',   'color.feedback.note-bg',    'nontext'],
  ['Banner text on a card',        'color.text.primary',    'color.feedback.error-bg',   'text', 'color.surface.card'],
  ['Buy-again mark on the label',  'color.feedback.success', 'color.surface.card',  'text'],

  // rows that take a wash: nothing quieter than text.secondary may sit on one
  ['Row second line, hover, on card',    'color.text.secondary', 'color.action.hover-wash',   'text', 'color.surface.card'],
  ['Row second line, pressed, on card',  'color.text.secondary', 'color.action.pressed-wash', 'text', 'color.surface.card'],
  ['Row second line, pressed, on raised','color.text.secondary', 'color.action.pressed-wash', 'text', 'color.surface.raised'],
  ['Rating figure, pressed, on card',    'color.text.accent',    'color.action.pressed-wash', 'text', 'color.surface.card'],
  ['Text button, pressed, on card',      'color.text.action',    'color.action.pressed-wash', 'text', 'color.surface.card'],
  ['Destructive label, pressed, on card','color.action.destructive-text', 'color.action.destructive-pressed', 'text', 'color.surface.card'],
  ['Lit row title, on card',             'color.text.primary',   'color.state.modified-bg',   'text', 'color.surface.card'],
  ['Lit row second line, on card',       'color.text.secondary', 'color.state.modified-bg',   'text', 'color.surface.card'],
  ['Lit row rating figure, on card',     'color.text.accent',    'color.state.modified-bg',   'text', 'color.surface.card'],
  ['Inactive tab, pressed',              'color.text.secondary', 'color.action.pressed-wash', 'text', 'color.surface.raised'],
  ['Current tab, pressed',               'color.text.accent',    'color.action.pressed-wash', 'text', 'color.surface.raised'],

  // non-text: edges, rings and fills you must perceive to operate (SC 1.4.11)
  ['Control border',               'color.border.control',  'color.surface.page',   'nontext'],
  ['Control border on card',       'color.border.control',  'color.surface.card',   'nontext'],
  ['Control border on raised',     'color.border.control',  'color.surface.raised', 'nontext'],
  ['Focus ring',                   'color.border.focus',    'color.surface.page',   'nontext'],
  ['Focus ring on card',           'color.border.focus',    'color.surface.card',   'nontext'],
  ['Focus ring on raised',         'color.border.focus',    'color.surface.raised', 'nontext'],
  ['Focus ring on stage',          'color.border.focus',    'color.surface.stage',  'nontext'],
  ['Focus ring in a well',         'color.border.focus',    'color.surface.sunken', 'nontext'],
  ['Selection ring',               'color.state.selected-border', 'color.surface.card', 'nontext'],
  ['Selection ring on page',       'color.state.selected-border', 'color.surface.page', 'nontext'],
  ['Changed bar',                  'color.state.modified',  'color.surface.page',   'nontext'],
  ['Changed bar on card',          'color.state.modified',  'color.surface.card',   'nontext'],
  ['Chosen fill on page',          'color.state.selected-bg', 'color.surface.page',   'nontext'],
  ['Chosen fill on card',          'color.state.selected-bg', 'color.surface.card',   'nontext'],
  ['Chosen fill on raised',        'color.state.selected-bg', 'color.surface.raised', 'nontext'],
  ['Switch thumb, off',            'color.action.handle',   'color.surface.sunken', 'nontext'],
  ['Switch thumb, on',             'color.state.selected-text', 'color.state.selected-bg', 'nontext'],
  ['Error edge on a well',         'color.feedback.error',  'color.surface.sunken', 'nontext'],
  ['Insights bar on its track',    'color.data.bar',        'color.surface.sunken', 'nontext'],
  ['Best-cup marker on card',      'color.state.highlight', 'color.surface.card',   'nontext'],
  ['Current-tab marker on the bar','color.state.highlight', 'color.surface.raised', 'nontext'],
  ['Blank label frame on page',    'color.border.control',  'color.surface.page',   'nontext'],
  ['Destructive row in a sheet',   'color.action.destructive-text', 'color.surface.raised', 'text'],
  ['Destructive row, hover, in a sheet',   'color.action.destructive-text', 'color.action.destructive-hover',   'text', 'color.surface.raised'],
  ['Destructive row, pressed, in a sheet', 'color.action.destructive-text', 'color.action.destructive-pressed', 'text', 'color.surface.raised'],
  ['Destructive edge on card',     'color.action.destructive-text', 'color.surface.card', 'nontext'],
  ['Log-a-cup button on tab bar',  'color.action.primary',  'color.surface.raised', 'nontext'],
  ['Quiet button hover edge',      'color.action.secondary-hover', 'color.action.secondary', 'nontext'],
  ['Destructive edge',             'color.action.destructive-text', 'color.action.destructive', 'nontext'],

  // Reported, not enforced. Dividers carry no information (SC 1.4.11 applies to
  // components you must perceive to operate), and WCAG exempts inactive controls.
  ['Hairline (decorative)',        'color.border.subtle',   'color.surface.page',   'exempt'],
  ['Hairline on card',             'color.border.subtle',   'color.surface.card',   'exempt'],
  ['Disabled text (exempt)',       'color.text.disabled',   'color.surface.page',   'exempt'],
  ['Disabled switch thumb',        'color.action.handle-disabled', 'color.surface.sunken', 'exempt'],
  ['Chosen and disabled',          'color.state.selected-text', 'color.state.selected-bg-disabled', 'exempt'],
  // The surface steps are deliberately small; a hairline always accompanies them.
  ['Card vs page (step)',          'color.surface.card',    'color.surface.page',   'exempt'],
  ['Raised vs card (step)',        'color.surface.raised',  'color.surface.card',   'exempt'],
  ['Page vs stage (step)',         'color.surface.page',    'color.surface.stage',  'exempt'],
];

// ---- state layers must be VISIBLE on every surface they can cover ----------
// A wash IS the whole signal for hover and press — no border moves, no label changes —
// so it has to differ from its backdrop everywhere it can land. An OPAQUE wash cannot:
// it is invisible on whichever surface happens to share its value. That is not a
// hypothetical. This template shipped `hover-wash` as stone.2, which is exactly
// `surface.subtle`, and `pressed-wash` as stone.3, which is exactly `surface.sunken`,
// so in light mode hovering anything inside a grouped/inset body did NOTHING, and a
// press on a sunken track did nothing either. Contrast pairs never caught it: they ask
// "is the text legible", not "is this state distinguishable from no state".
//
// Cross product, not a hand-listed pair set — the whole failure was a combination
// nobody thought to list. A surface a project does not define is skipped.
const WASHES = [
  ['Hover wash', 'color.action.hover-wash'],
  ['Pressed wash', 'color.action.pressed-wash'],
];
const WASH_OVER = [
  'color.surface.page',
  'color.surface.card',
  'color.surface.raised',
  'color.surface.subtle',
  'color.surface.sunken',
];
// 1.00 is the bug (identical). 1.03 is about the faintest step that still reads as a
// deliberate state on a large fill; anything under it is a wash nobody can see.
const WASH_MIN = 1.03;

const MIN = { text: 4.5, large: 3, nontext: 3, exempt: 0 };

let failed = 0;
const rows = PAIRS.map(([label, fg, bg, kind, base]) => {
  const back = flatten(get(bg), base ? opaque(base) : GROUND());
  const front = flatten(get(fg), back);
  const r = ratio(front, back);
  const need = MIN[kind];
  const ok = r + 1e-9 >= need;
  if (!ok && kind !== 'exempt') failed += 1;
  return { label, front, back, r, kind, ok };
});

const w = Math.max(...rows.map((x) => x.label.length));
if (!QUIET) console.log(`\n  Contrast — ${DARK ? 'DARK (overrides)' : 'CANONICAL'}\n`);
for (const x of rows) {
  if (QUIET && (x.ok || x.kind === 'exempt')) continue;
  const mark = x.kind === 'exempt' ? '·' : x.ok ? '✓' : '✗';
  const need = x.kind === 'exempt' ? 'reported' : `need ${MIN[x.kind]}`;
  console.log(
    `  ${mark} ${x.label.padEnd(w)}  ${x.front} on ${x.back}  ${x.r.toFixed(2).padStart(6)}:1  (${need})`,
  );
}

// ---- run the state-layer cross product -------------------------------------
const washRows = [];
for (const [label, path] of WASHES) {
  if (!tok[path]) continue;                       // a project need not define both
  for (const surf of WASH_OVER) {
    if (!tok[surf]) continue;
    const back = opaque(surf);
    const front = flatten(get(path), back);
    const r = ratio(front, back);
    const ok = r + 1e-9 >= WASH_MIN;
    if (!ok) failed += 1;
    washRows.push({ label: `${label} on ${surf.split('.').pop()}`, front, back, r, ok });
  }
}
// A press that reads no stronger than a hover is a state the user cannot confirm.
const strongest = (path, surf) => {
  const back = opaque(surf);
  return ratio(flatten(get(path), back), back);
};
const ORDER_ON = tok['color.surface.card'] ? 'color.surface.card' : 'color.surface.page';
if (tok['color.action.hover-wash'] && tok['color.action.pressed-wash'] && tok[ORDER_ON]) {
  const h = strongest('color.action.hover-wash', ORDER_ON);
  const pr = strongest('color.action.pressed-wash', ORDER_ON);
  const ok = pr > h + 1e-9;
  if (!ok) failed += 1;
  washRows.push({
    label: 'Pressed reads stronger than hover',
    front: pr.toFixed(3), back: h.toFixed(3), r: pr, ok, order: true,
  });
}

if (washRows.length) {
  const ww = Math.max(...washRows.map((x) => x.label.length));
  if (!QUIET) console.log(`  State layers — a wash must be visible on every surface it covers\n`);
  for (const x of washRows) {
    if (QUIET && x.ok) continue;
    const detail = x.order
      ? `pressed ${x.front} vs hover ${x.back}`.padEnd(34)
      : `${x.front} on ${x.back}`.padEnd(34);
    console.log(
      `  ${x.ok ? '✓' : '✗'} ${x.label.padEnd(ww)}  ${detail}  ${x.order ? '' : x.r.toFixed(3).padStart(6) + ':1  '}(${x.order ? 'stronger' : `need ${WASH_MIN}`})`,
    );
  }
  if (!QUIET) console.log('');
}

if (failed) {
  console.error(`\n  ${failed} check(s) failed.\n`);
  exit(1);
}
console.log(
  `  All ${rows.filter((x) => x.kind !== 'exempt').length} enforced pairs and ` +
    `${washRows.length} state-layer checks pass.\n`,
);
