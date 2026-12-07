import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  formatGrind,
  type GrindNotation,
  parseBases,
  parseGrind,
  parseStep,
  stepText,
} from '../../src/domain/grind.ts';
import { isRating, ratingFromParts, ratingParts, showAverage, showRating } from '../../src/domain/rating.ts';
import {
  parseDecimal,
  parseDuration,
  parseGrams,
  parseMoney,
  parseTemperature,
  parseWater,
  showDose,
  showDuration,
  showMoney,
  showTemperature,
  showWater,
} from '../../src/domain/units.ts';

const dotted: GrindNotation = { kind: 'dotted', bases: [10, 10] };
const halfSteps: GrindNotation = { kind: 'number', stepMilli: 500 };
const wholeSteps: GrindNotation = { kind: 'number', stepMilli: 1000 };

describe('grind notation', () => {
  it('reads a dotted setting as a step count and back', () => {
    expect(parseGrind('0.8.1', dotted)).toBe(81);
    expect(formatGrind(81, dotted)).toBe('0.8.1');
    expect(formatGrind(100, dotted)).toBe('1.0.0');
  });

  it('steps 0.9.9 up to 1.0.0', () => {
    const v = parseGrind('0.9.9', dotted);
    expect(v).toBe(99);
    expect(formatGrind((v ?? 0) + 1, dotted)).toBe('1.0.0');
  });

  it('refuses a setting the grinder does not have', () => {
    expect(parseGrind('0.84', dotted)).toBeNull();
    expect(parseGrind('0.8.10', dotted)).toBeNull();
    expect(parseGrind('5.25', halfSteps)).toBeNull();
    expect(parseGrind('21.5', wholeSteps)).toBeNull();
    expect(parseGrind('', wholeSteps)).toBeNull();
  });

  it('reads plain numbers on their step', () => {
    expect(parseGrind('5.5', halfSteps)).toBe(11);
    expect(parseGrind('5,5', halfSteps)).toBe(11);
    expect(formatGrind(11, halfSteps)).toBe('5.5');
    expect(parseGrind('21', wholeSteps)).toBe(21);
    expect(formatGrind(21, wholeSteps)).toBe('21');
  });

  it('round-trips every step count in every notation', () => {
    const notation = fc.oneof(
      fc.record({
        kind: fc.constant('number' as const),
        stepMilli: fc.constantFrom(100, 250, 500, 1000, 2000),
      }),
      fc.record({
        kind: fc.constant('dotted' as const),
        bases: fc.array(fc.integer({ min: 2, max: 40 }), { minLength: 1, maxLength: 3 }),
      }),
    );
    fc.assert(
      fc.property(notation, fc.integer({ min: 0, max: 50000 }), (n, value) => {
        expect(parseGrind(formatGrind(value, n), n)).toBe(value);
      }),
    );
  });

  it('parses bases and steps', () => {
    expect(parseBases('10,10')).toEqual([10, 10]);
    expect(parseBases('10, 3')).toEqual([10, 3]);
    expect(parseBases('1')).toBeNull();
    expect(parseBases('a')).toBeNull();
    expect(parseStep('0.5')).toBe(500);
    expect(parseStep('1')).toBe(1000);
    expect(parseStep('0')).toBeNull();
    expect(stepText(500)).toBe('0.5');
    expect(stepText(250)).toBe('0.25');
    expect(stepText(1000)).toBe('1');
  });
});

describe('rating', () => {
  it('combines a whole number and a half', () => {
    expect(ratingFromParts(8, true)).toBe(17);
    expect(ratingFromParts(10, false)).toBe(20);
    expect(ratingFromParts(10, true)).toBeNull();
    expect(ratingFromParts(0, false)).toBeNull();
    expect(ratingParts(17)).toEqual({ whole: 8, half: true });
  });

  it('shows one decimal', () => {
    expect(showRating(17)).toBe('8.5');
    expect(showRating(18)).toBe('9.0');
    expect(showAverage(16.6)).toBe('8.3');
    expect(isRating(21)).toBe(false);
    expect(isRating(2)).toBe(true);
  });
});

describe('units', () => {
  it('reads decimals the way a phone types them', () => {
    expect(parseDecimal('18.5', 1)).toBe(185);
    expect(parseDecimal('18,5', 1)).toBe(185);
    expect(parseDecimal('18', 1)).toBe(180);
    expect(parseDecimal('.5', 1)).toBe(5);
    expect(parseDecimal('18.55', 1)).toBe(186);
    expect(parseDecimal('abc', 1)).toBeNull();
    expect(parseDecimal('', 1)).toBeNull();
  });

  it('shows weights', () => {
    expect(parseGrams('18')).toBe(180);
    expect(showDose(180)).toBe('18.0');
    expect(parseWater('290')).toBe(2900);
    expect(showWater(2900)).toBe('290');
  });

  it('reads brew times with or without a colon', () => {
    expect(parseDuration('2:45')).toBe(165);
    expect(parseDuration('245')).toBe(165);
    expect(parseDuration('28')).toBe(28);
    expect(parseDuration('1:02:30')).toBe(3750);
    expect(parseDuration('2:75')).toBeNull();
    expect(showDuration(165)).toBe('2:45');
    expect(showDuration(3750)).toBe('1:02:30');
  });

  it('round-trips every whole Fahrenheit degree', () => {
    for (let f = 33; f <= 212; f += 1) {
      const dc = parseTemperature(String(f), 'F');
      expect(dc).not.toBeNull();
      expect(showTemperature(dc ?? 0, 'F')).toBe(String(f));
    }
    expect(parseTemperature('93.5', 'C')).toBe(935);
    expect(showTemperature(940, 'C')).toBe('94');
    expect(showTemperature(935, 'C')).toBe('93.5');
  });

  it('reads and shows money', () => {
    expect(parseMoney('21.50')).toBe(2150);
    expect(parseMoney('$21,5')).toBe(2150);
    expect(showMoney(2150, 'USD')).toBe('$21.50');
  });
});
