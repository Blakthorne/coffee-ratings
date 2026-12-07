// What the toast says after a form is saved. The redirect carries a short key
// (?done=cup-saved) and the page it lands on shows the toast; app.js then drops the key
// from the address so a reload does not repeat it.
const TOASTS: Record<string, string> = {
  'cup-saved': 'Saved. Enjoy the cup!',
  'cup-updated': 'Cup updated.',
  'cup-deleted': 'Cup deleted.',
  'coffee-added': 'Coffee added.',
  'coffee-updated': 'Coffee updated.',
  'coffee-deleted': 'Coffee deleted.',
  'bag-added': 'Bag added.',
  'bag-updated': 'Bag updated.',
  'bag-finished': 'Bag finished.',
  'bag-deleted': 'Bag deleted.',
  'verdict-saved': 'Verdict saved.',
  'brewer-saved': 'Brewer saved.',
  'grinder-saved': 'Grinder saved.',
  'roaster-saved': 'Roaster saved.',
  'place-saved': 'Place saved.',
  'place-deleted': 'Place deleted.',
  'recipe-saved': 'Recipe saved.',
  'recipe-deleted': 'Recipe deleted.',
  'settings-saved': 'Settings saved.',
  'password-changed': 'Password changed.',
  'signed-out-others': 'Signed out everywhere else.',
  'photo-removed': 'Photo removed.',
};

export function toastFor(key: string | undefined): string | null {
  return key ? (TOASTS[key] ?? null) : null;
}

export function withToast(url: string, key: keyof typeof TOASTS | string): string {
  return `${url}${url.includes('?') ? '&' : '?'}done=${encodeURIComponent(key)}`;
}
