import { describe, expect, it } from 'vitest';
import { pickGrind, pickRecipe, type RecipeBlock } from '../../src/domain/prefill.ts';

const block = (doseDg: number, waterDg: number): RecipeBlock => ({
  doseDg,
  waterDg,
  yieldDg: null,
  timeS: 165,
  tempDc: 940,
  technique: null,
  drink: null,
  drinkOther: null,
  milk: null,
  milkOther: null,
  isIced: 0,
});

describe('recipe prefill', () => {
  it('prefers a chosen recipe, then this bag on this brewer, then this brewer, then defaults', () => {
    const chosen = { block: block(150, 2500), label: 'Hoffmann 1-cup V60' };
    const bag = { ...block(180, 2900), drankOn: '2026-12-04' };
    const brewer = { ...block(200, 3200), drankOn: '2026-12-01' };
    expect(
      pickRecipe({ family: 'pour_over', chosen, lastOnBagBrewer: bag, lastOnBrewer: brewer }).block.doseDg,
    ).toBe(150);
    expect(pickRecipe({ family: 'pour_over', lastOnBagBrewer: bag, lastOnBrewer: brewer }).source).toEqual({
      kind: 'bag',
      drankOn: '2026-12-04',
    });
    expect(pickRecipe({ family: 'pour_over', lastOnBrewer: brewer }).block.waterDg).toBe(3200);
    const d = pickRecipe({ family: 'espresso' });
    expect(d.source.kind).toBe('defaults');
    expect(d.block).toMatchObject({ doseDg: 180, yieldDg: 360, drink: 'espresso' });
  });

  it('takes the whole block from one source, so the ratio was really brewed', () => {
    const bag = { ...block(180, 2900), drankOn: '2026-12-04' };
    const brewer = { ...block(200, 3200), drankOn: '2026-12-05' };
    const r = pickRecipe({ family: 'pour_over', lastOnBagBrewer: bag, lastOnBrewer: brewer });
    expect([r.block.doseDg, r.block.waterDg]).toEqual([180, 2900]);
  });

  it('labels a grind that came from another coffee', () => {
    expect(pickGrind({ grindText: '0.8.1', coffeeId: 2, coffeeName: 'Kiamabara AA' }, 1)).toEqual({
      text: '0.8.1',
      fromOther: 'Kiamabara AA',
    });
    expect(pickGrind({ grindText: '0.8.1', coffeeId: 1, coffeeName: 'Hambela' }, 1)?.fromOther).toBeNull();
    expect(pickGrind(null, 1)).toBeNull();
  });
});
