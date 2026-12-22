// Rules every migration in db/migrations and db/accounts must follow. See docs/schema/README.md.
//  - Every table is STRICT, and its columns use only integer, text or blob: no real (no
//    floating point is ever stored), no any.
//  - No connection settings (pragma) and no views in a migration.
//  - A statement that loses data (drop, delete, a table rebuild) needs a line
//    `-- destructive-ok: <reason>` in the same file, and David's approval.
import { readMigrations } from './lib/databases.ts';

const problems: string[] = [];
const TYPES = new Set(['integer', 'text', 'blob']);

for (const m of [...readMigrations('diary'), ...readMigrations('accounts')]) {
  const sql = m.up
    .split('\n')
    .map((l) => l.replace(/--.*$/, ''))
    .join('\n');
  const full = m.up;

  for (const t of sql.matchAll(/create\s+table\s+(\w+)\s*\(([\s\S]*?)\)\s*(strict[^;]*)?;/gi)) {
    const [, name, body = '', tail] = t;
    if (!tail || !/strict/i.test(tail)) problems.push(`${m.name}: table ${name} is not STRICT`);
    // Column lines start with a name then a type; constraints start with a keyword.
    let depth = 0;
    let current = '';
    const parts: string[] = [];
    for (const ch of body) {
      if (ch === '(') depth += 1;
      if (ch === ')') depth -= 1;
      if (ch === ',' && depth === 0) {
        parts.push(current);
        current = '';
      } else current += ch;
    }
    parts.push(current);
    for (const part of parts) {
      const p = part.trim();
      if (!p || /^(check|foreign|unique|primary|constraint)\b/i.test(p)) continue;
      const type = p.split(/\s+/)[1]?.toLowerCase();
      if (!type || !TYPES.has(type))
        problems.push(`${m.name}: ${name}.${p.split(/\s+/)[0]} has type "${type}"`);
    }
  }
  if (/\bpragma\b/i.test(sql)) problems.push(`${m.name}: no pragmas in a migration`);
  if (/create\s+view/i.test(sql))
    problems.push(`${m.name}: no views (aggregates live in typed query functions)`);
  const destructive =
    /\bdrop\s+(table|index|trigger|column)\b|\bdelete\s+from\b|\balter\s+table\s+\w+\s+drop\b/i;
  if (destructive.test(sql) && !/--\s*destructive-ok:\s*\S/.test(full)) {
    problems.push(`${m.name}: loses data without a "-- destructive-ok: <reason>" line`);
  }
}

if (problems.length) {
  console.error(problems.join('\n'));
  process.exit(1);
}
console.log('Schema lint passed.');
