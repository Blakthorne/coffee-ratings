// What the toast says after a form is saved. The redirect carries a short key
// (?done=cup-saved) and the page it lands on shows the toast; app.js then drops the key
// from the address so a reload does not repeat it. It may also carry the address of what
// was saved (&saved=/cups/42): if that thing has a row on the page, the row is lit while
// the toast shows.
const TOASTS: Record<string, string> = {
  'cup-saved': 'Saved. Enjoy the cup!',
  'cup-updated': 'Cup updated.',
  'cup-deleted': 'Cup deleted.',
  'coffee-added': 'Coffee added.',
  'coffee-again': "You've had this one before. New bag added.",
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
  'password-saved': 'Password saved. Your other devices are signed out.',
  'passkey-added': 'Passkey added.',
  'passkey-removed': 'Passkey removed.',
  'invitation-sent': 'Invitation sent.',
  'person-removed': 'Signed out and off the list.',
  'signed-out-others': 'Signed out everywhere else.',
  'photo-removed': 'Photo removed.',
  'name-saved': 'Name saved.',
  'coffee-sent': 'On its way. Hope they like it!',
  'coffee-wanted': "On your list. Hope it's a good one!",
  'both-wanted': 'Both are on your lists. Enjoy!',
  'coffee-kept': 'Kept with your own.',
  'put-away': 'Put away.',
  told: "Sent back. They'll be glad to hear it!",
};

export function toastFor(key: string | undefined): string | null {
  return key ? (TOASTS[key] ?? null) : null;
}

export function withToast(url: string, key: keyof typeof TOASTS | string, saved?: string): string {
  const done = `${url}${url.includes('?') ? '&' : '?'}done=${encodeURIComponent(key)}`;
  return saved ? `${done}&saved=${encodeURIComponent(saved)}` : done;
}

/** The saved thing's address from ?saved=, only in the one shape a row links to: /cups/42. */
export function savedPath(raw: string | undefined): string | undefined {
  return raw && /^\/[a-z]+\/\d{1,12}$/.test(raw) ? raw : undefined;
}
