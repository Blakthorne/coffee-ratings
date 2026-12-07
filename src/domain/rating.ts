// A rating is 1 to 10 in half points, stored as whole half-points: 2 (1.0) to 20 (10.0).
// The meaning of each number is fixed in docs/domain.md and never shown in the app.

export const MIN_RATING = 2;
export const MAX_RATING = 20;

export function isRating(n: unknown): n is number {
  return typeof n === 'number' && Number.isInteger(n) && n >= MIN_RATING && n <= MAX_RATING;
}

/** The form sends a whole number (1–10) and a half checkbox. 10 has no half. */
export function ratingFromParts(whole: number, half: boolean): number | null {
  if (!Number.isInteger(whole) || whole < 1 || whole > 10) return null;
  if (whole === 10 && half) return null;
  return whole * 2 + (half ? 1 : 0);
}

export function ratingParts(rating: number): { whole: number; half: boolean } {
  return { whole: Math.floor(rating / 2), half: rating % 2 === 1 };
}

/** One decimal, always: 17 → "8.5", 18 → "9.0". */
export function showRating(rating: number): string {
  return `${Math.floor(rating / 2)}.${rating % 2 === 1 ? '5' : '0'}`;
}

/** An average of half-points, shown on the same scale to one decimal: 16.6 → "8.3". */
export function showAverage(halfPoints: number): string {
  return (Math.round(halfPoints * 5) / 10).toFixed(1);
}
