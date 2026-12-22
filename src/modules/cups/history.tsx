// The Cup history (design/components/24-cup-history.md): on a coffee's page, one table
// per brew family answering "what did I use last time, and what worked best?" When the
// coffee has been bought more than once, a line names the bag each run of cups came from.
import { type Family, isFamily } from '../../domain/families.ts';
import {
  DRINK_LABELS,
  EXTRACTION_LABELS,
  FAMILY_LABELS,
  labelOrOther,
  MILK_LABELS,
} from '../../domain/labels.ts';
import { showRating } from '../../domain/rating.ts';
import { showDose, showDuration, showWater } from '../../domain/units.ts';
import { formatDate } from '../../time/time.ts';
import { Figure, Group, Tag } from '../../ui/kit.tsx';
import type { HistoryCup } from './queries.ts';

type Column = { head: string; value: (c: HistoryCup) => string };

const grind: Column = { head: 'Grind', value: (c) => c.grindText ?? '–' };
const dose: Column = { head: 'Dose', value: (c) => (c.doseDg === null ? '–' : showDose(c.doseDg)) };
const water: Column = { head: 'Water', value: (c) => (c.waterDg === null ? '–' : showWater(c.waterDg)) };
const yieldCol: Column = { head: 'Yield', value: (c) => (c.yieldDg === null ? '–' : showDose(c.yieldDg)) };
const time: Column = { head: 'Time', value: (c) => (c.timeS === null ? '–' : showDuration(c.timeS)) };
const drink: Column = {
  head: 'Drink',
  value: (c) => labelOrOther(DRINK_LABELS, c.drink, c.drinkOther) ?? '–',
};

const milk: Column = { head: 'Milk', value: (c) => labelOrOther(MILK_LABELS, c.milk, c.milkOther) ?? '–' };
const brewer: Column = { head: 'Brewer', value: (c) => c.brewerName };

const COLUMNS: Record<Family, Column[]> = {
  drip: [dose, water, milk],
  pour_over: [grind, dose, water, time],
  immersion: [grind, dose, water, time],
  espresso: [grind, dose, yieldCol, time],
  capsule: [drink, water],
  other: [grind, dose, water, time],
};

/**
 * The columns a history shows. With Weights and times off, one that would be nothing but
 * dashes is left out; when that is all of them, the brewer stands beside the rating.
 */
function columnsFor(family: Family, cups: HistoryCup[], numbers: boolean): Column[] {
  if (numbers) return COLUMNS[family];
  const filled = COLUMNS[family].filter((col) => cups.some((c) => col.value(c) !== '–'));
  return filled.length > 0 ? filled : [brewer];
}

/** The best cup: the highest rating, the most recent of any tie. */
function bestId(cups: HistoryCup[]): number | null {
  let best: HistoryCup | null = null;
  for (const c of cups) if (c.rating !== null && (best === null || c.rating > (best.rating ?? 0))) best = c;
  return best?.id ?? null;
}

/** What a bag is called in a history, and its verdict as shown (null until it has one). */
export type BagMark = { title: string; verdict: string | null };

export function CupHistories(props: {
  cups: HistoryCup[];
  today: string;
  bags?: Map<number, BagMark>;
  /** Whether weights and times are asked for (Settings). */
  numbers: boolean;
}) {
  // Bags are only named when there is more than one to tell apart.
  const severalBags = new Set(props.cups.map((c) => c.bagId)).size > 1;
  const families = new Map<Family, HistoryCup[]>();
  for (const c of props.cups) {
    const f: Family = isFamily(c.family) ? c.family : 'other';
    families.set(f, [...(families.get(f) ?? []), c]);
  }
  return (
    <>
      {[...families.entries()].map(([family, cups]) => {
        const brewers = new Set(cups.map((c) => c.brewerName));
        const title = brewers.size === 1 ? `${[...brewers][0]} cups` : `${FAMILY_LABELS[family]} cups`;
        const cols = columnsFor(family, cups, props.numbers);
        const best = cups.length > 1 ? bestId(cups) : null;
        return (
          <Group title={title}>
            <div class="kx-card kx-history" style={`--kx-history-cols: ${cols.length}`}>
              <div class="kx-history__head" aria-hidden="true">
                {cols.map((col) => (
                  <span>{col.head}</span>
                ))}
                <span>Rating</span>
              </div>
              <ul class="kx-history__list">
                {cups.map((c, i) => {
                  const mark =
                    severalBags && c.bagId !== null && c.bagId !== cups[i - 1]?.bagId
                      ? props.bags?.get(c.bagId)
                      : undefined;
                  const cap = [
                    formatDate(c.drankOn, props.today),
                    brewers.size === 1 || cols.includes(brewer) ? null : c.brewerName,
                    c.extraction ? EXTRACTION_LABELS[c.extraction]?.toLowerCase() : null,
                  ]
                    .filter(Boolean)
                    .join(' · ');
                  return (
                    <li>
                      {mark && (
                        <div class="kx-history__bag">
                          <span>{mark.title}</span>
                          <span>{mark.verdict === null ? 'No verdict yet' : `Verdict ${mark.verdict}`}</span>
                        </div>
                      )}
                      <a
                        class={c.id === best ? 'kx-history__row kx-history__row--best' : 'kx-history__row'}
                        href={`/cups/${c.id}`}
                      >
                        <span class="kx-history__cap">
                          {cap}
                          {c.id === best && <Tag strong>Best</Tag>}
                        </span>
                        {cols.map((col) => (
                          <span>
                            <span class="kx-vh">{col.head} </span>
                            {col.value(c)}
                          </span>
                        ))}
                        <Figure value={c.rating === null ? null : showRating(c.rating)} />
                        {c.nextTime && <span class="kx-history__note">Next time: {c.nextTime}</span>}
                      </a>
                    </li>
                  );
                })}
              </ul>
            </div>
          </Group>
        );
      })}
    </>
  );
}
