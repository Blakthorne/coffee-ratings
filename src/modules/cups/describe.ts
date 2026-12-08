// How a cup is named in a list: what was in the cup, then when and which coffee.
import { DRINK_LABELS, labelOrOther } from '../../domain/labels.ts';
import { showRating } from '../../domain/rating.ts';
import { showDose, showWater } from '../../domain/units.ts';
import { formatDay } from '../../time/time.ts';
import type { CupListItem } from './queries.ts';

/**
 * "V60 · 18 g to 290 g", "Cortado", or "Espresso · 18 g to 36 g". A drink on Other reads
 * as the name typed for it: "Cortadito".
 */
export function cupTitle(
  cup: Pick<
    CupListItem,
    'kind' | 'drink' | 'drinkOther' | 'brewerName' | 'doseDg' | 'waterDg' | 'yieldDg' | 'family'
  >,
): string {
  const drink =
    cup.drink && cup.drink !== 'filter' && cup.drink !== 'espresso'
      ? labelOrOther(DRINK_LABELS, cup.drink, cup.drinkOther)
      : null;
  if (cup.kind === 'cafe') return labelOrOther(DRINK_LABELS, cup.drink ?? 'other', cup.drinkOther) ?? 'A cup';
  if (drink) return drink;
  const out = cup.yieldDg ?? cup.waterDg;
  const ratio =
    cup.doseDg && out
      ? `${trimDose(cup.doseDg)} g to ${cup.yieldDg ? trimDose(cup.yieldDg) : showWater(out)} g`
      : cup.waterDg && cup.family === 'capsule'
        ? `${showWater(cup.waterDg)} g`
        : null;
  const name = cup.brewerName ?? 'A cup';
  return ratio ? `${name} · ${ratio}` : name;
}

/** A dose in a title drops a trailing .0: 18 g, 18.5 g. */
function trimDose(dg: number): string {
  return dg % 10 === 0 ? String(dg / 10) : showDose(dg);
}

/** "Yesterday · Hambela Natural" or "Friday · Corner Counter". */
export function cupSub(
  cup: Pick<CupListItem, 'kind' | 'drankOn' | 'coffeeName' | 'coffeeText' | 'placeName'>,
  today: string,
): string {
  const day = formatDay(cup.drankOn, today);
  const what = cup.kind === 'cafe' ? cup.placeName : (cup.coffeeName ?? cup.coffeeText);
  return what ? `${day} · ${what}` : day;
}

export const cupRating = (rating: number | null): string | null =>
  rating === null ? null : showRating(rating);
