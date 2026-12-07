// A grinder's own notation. Grind is stored twice on a cup: as typed ("0.8.1") and as a
// whole number of steps, so a stepper can move it and "what did I use last time" can be
// compared per grinder. Integer arithmetic only; the browser's stepper does the same.

export type GrindNotation = { kind: 'number'; stepMilli: number } | { kind: 'dotted'; bases: number[] };

export type GrinderLike = {
  grindKind: string;
  grindStepMilli: number | null;
  grindBases: string | null;
};

export function notationOf(g: GrinderLike): GrindNotation {
  if (g.grindKind === 'dotted') return { kind: 'dotted', bases: parseBases(g.grindBases ?? '10') ?? [10] };
  return { kind: 'number', stepMilli: g.grindStepMilli ?? 1000 };
}

/** "10,10" → [10, 10]. Every base is a whole number from 2 to 1000. */
export function parseBases(text: string): number[] | null {
  const parts = text.trim().split(/\s*,\s*/);
  if (parts.length < 1 || parts.length > 4) return null;
  const bases = parts.map(Number);
  return bases.every((b, i) => /^\d+$/.test(parts[i] ?? '') && b >= 2 && b <= 1000) ? bases : null;
}

/** Decimals shown for a step: 1000 → 0, 500 → 1, 250 → 2. */
export function stepDecimals(stepMilli: number): number {
  if (stepMilli % 1000 === 0) return 0;
  if (stepMilli % 100 === 0) return 1;
  if (stepMilli % 10 === 0) return 2;
  return 3;
}

/** A step as the stepper's data-step attribute: 500 → "0.5". */
export function stepText(stepMilli: number): string {
  const d = stepDecimals(stepMilli);
  const whole = Math.floor(stepMilli / 1000);
  if (d === 0) return String(whole);
  return `${whole}.${String(stepMilli % 1000)
    .padStart(3, '0')
    .slice(0, d)}`;
}

/** Parses a typed step such as "0.5" into thousandths: 500. */
export function parseStep(text: string): number | null {
  const m = /^\s*(\d*)(?:[.,](\d{0,3}))?\s*$/.exec(text);
  if (!m || (m[1] === '' && !m[2])) return null;
  const n = Number(m[1] || '0') * 1000 + Number((m[2] ?? '').padEnd(3, '0'));
  return n > 0 && n <= 100000 ? n : null;
}

/** The typed setting as a step count, or null when it is not a setting this grinder has. */
export function parseGrind(text: string, notation: GrindNotation): number | null {
  const t = text.trim();
  if (notation.kind === 'number') {
    const m = /^(\d+)(?:[.,](\d{1,3}))?$/.exec(t);
    if (!m) return null;
    const milli = Number(m[1]) * 1000 + Number((m[2] ?? '').padEnd(3, '0'));
    if (milli % notation.stepMilli !== 0) return null;
    return milli / notation.stepMilli;
  }
  const parts = t.split(/[.,]/);
  if (parts.length !== notation.bases.length + 1 || !parts.every((p) => /^\d+$/.test(p))) return null;
  let n = Number(parts[0]);
  for (let i = 0; i < notation.bases.length; i += 1) {
    const digit = Number(parts[i + 1]);
    const base = notation.bases[i] ?? 10;
    if (digit >= base) return null;
    n = n * base + digit;
  }
  return n;
}

export function formatGrind(value: number, notation: GrindNotation): string {
  if (notation.kind === 'number') {
    const milli = value * notation.stepMilli;
    const d = stepDecimals(notation.stepMilli);
    const whole = Math.floor(milli / 1000);
    return d === 0
      ? String(whole)
      : `${whole}.${String(milli % 1000)
          .padStart(3, '0')
          .slice(0, d)}`;
  }
  const out: number[] = [];
  let rest = value;
  for (let i = notation.bases.length - 1; i >= 0; i -= 1) {
    const base = notation.bases[i] ?? 10;
    out.unshift(rest % base);
    rest = Math.floor(rest / base);
  }
  return [rest, ...out].join('.');
}

/** An example setting to show in a message: the middle of the dial, or a typical value. */
export function exampleGrind(notation: GrindNotation): string {
  if (notation.kind === 'number') return formatGrind(Math.round(20000 / notation.stepMilli), notation);
  const base = notation.bases.reduce((a, b) => a * b, 1);
  return formatGrind(Math.round(base * 0.84), notation);
}

/** The data-* attributes the browser's stepper reads for this notation. */
export function stepperAttrs(notation: GrindNotation): Record<string, string> {
  if (notation.kind === 'number') {
    return {
      'data-format': 'number',
      'data-step': stepText(notation.stepMilli),
      'data-min': '0',
      'data-default': exampleGrind(notation),
    };
  }
  return {
    'data-format': 'dotted',
    'data-bases': notation.bases.join(','),
    'data-min': formatGrind(0, notation),
    // An empty field starts mid-dial on the first press, not at zero.
    'data-default': exampleGrind(notation),
  };
}
