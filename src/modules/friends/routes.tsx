// Sending a coffee to a friend, answering one that came, and telling them what you made of
// it. A coffee is sent from its own page, or from a cup had at a café, which sends the café
// too. What happens on the way is in delivery.ts.
import { randomBytes } from 'node:crypto';
import { type Context, Hono } from 'hono';
import { z } from 'zod';
import type { Friend } from '../../accounts/types.ts';
import { showRating } from '../../domain/rating.ts';
import type { AppEnv } from '../../env.ts';
import { photosOf } from '../../photos/store.ts';
import { nowString } from '../../time/time.ts';
import {
  ErrorSummary,
  emptyForm,
  type FormState,
  many,
  one,
  PhotoInput,
  SelectField,
  TextArea,
  TextField,
  Tiles,
} from '../../ui/fields.tsx';
import { check, readForm, text } from '../../ui/form.ts';
import { backTo, isUniqueError, paramId } from '../../ui/http.ts';
import { BlankLabel, ButtonLink, Group, Header } from '../../ui/kit.tsx';
import { renderPage } from '../../ui/layout.tsx';
import { notFoundPage } from '../../ui/pages.tsx';
import { goTo, safeNext, siteOf } from '../../ui/requests.ts';
import { withToast } from '../../ui/toasts.ts';
import { bagsOfCoffee, coffeeById } from '../catalog/queries.ts';
import { CompactLabel, originLine } from '../catalog/views.tsx';
import { cafeCupOf, cupById } from '../cups/queries.ts';
import { sendWaiting } from './delivery.ts';
import { copyCafe, copyCoffee, copyPhotos, LONGEST_NOTE, MOST_PHOTOS, type Parcel } from './parcel.ts';
import { myRating, type Received, receivedById, sayYes, toTell } from './queries.ts';
import { cafeLine } from './views.tsx';

export const friendRoutes = new Hono<AppEnv>();

/** What is being sent, and the page it is sent from. */
type Subject = {
  source: { coffeeId: number } | { cupId: number };
  /** The page it is sent from, which the form closes to. */
  home: string;
  label: { roasterName: string; name: string; line: string };
  photos: string[];
  parcel: Pick<Parcel, 'rating' | 'rated' | 'coffee' | 'cafe'>;
};

async function coffeeSubject(c: Context<AppEnv>): Promise<Subject | null> {
  const { db } = c.var;
  const id = paramId(c);
  const coffee = id ? await coffeeById(db, id) : undefined;
  if (!coffee) return null;
  // One never brought home was had at a café, and that is where to find it.
  const cup = (await bagsOfCoffee(db, coffee.id)).length === 0 ? await cafeCupOf(db, coffee.id) : undefined;
  const cafe = cup ? await copyCafe(db, cup) : null;
  const rating = coffee.verdictRating;
  return {
    source: { coffeeId: coffee.id },
    home: `/coffees/${coffee.id}`,
    label: {
      roasterName: coffee.roasterName,
      name: coffee.name,
      line:
        [rating !== null && `Your verdict ${showRating(rating)}`, cafe && cafeLine(cafe)]
          .filter(Boolean)
          .join(' · ') || originLine(coffee),
    },
    photos: await photosOf(db, { coffeeId: coffee.id }),
    parcel: { rating, rated: 'verdict', coffee: await copyCoffee(db, coffee.id), cafe },
  };
}

async function cupSubject(c: Context<AppEnv>): Promise<Subject | null> {
  const { db } = c.var;
  const id = paramId(c);
  const cup = id ? await cupById(db, id) : undefined;
  const cafe = cup?.kind === 'cafe' ? await copyCafe(db, cup) : null;
  if (!cup || !cafe) return null;
  return {
    source: { cupId: cup.id },
    home: `/cups/${cup.id}`,
    label: {
      roasterName: cafe.drink ?? 'A cup',
      name: cafe.name,
      line: [cup.coffeeName ?? cup.coffeeText, cup.rating !== null && `Your rating ${showRating(cup.rating)}`]
        .filter(Boolean)
        .join(' · '),
    },
    photos: await photosOf(db, { cupId: cup.id }),
    parcel: {
      rating: cup.rating,
      rated: 'cup',
      coffee: cup.coffeeId ? await copyCoffee(db, cup.coffeeId) : null,
      cafe,
    },
  };
}

// ---------- sending ----------

/** Few enough friends to show side by side; more make a list (design/components/15-choice-tiles.md). */
const MOST_TILES = 6;

function nobodyPage(c: Context<AppEnv>, back: string) {
  const { isOwner } = c.var.who;
  return renderPage(
    c,
    { title: 'Send to a friend', bar: 'tabs' },
    <>
      <Header title="Send to a friend" back={{ href: back, label: 'Back' }} />
      <main class="kx-page__body">
        <BlankLabel
          caps="Nobody here yet"
          line="Your friends go here"
          help={
            isOwner
              ? 'Once someone you invited has signed in, you can send them a coffee.'
              : 'Once a friend is on Dialed too, you can send them a coffee.'
          }
          action={isOwner ? <ButtonLink href="/settings/people">Who can sign in</ButtonLink> : undefined}
        />
      </main>
    </>,
  );
}

async function sendPage(c: Context<AppEnv>, s: Subject, friends: Friend[], form: FormState, status = 200) {
  const chosen = friends.find((f) => String(f.id) === one(form.values, 'to'));
  const options = friends.map((f) => ({ value: String(f.id), label: f.name }));
  const only = friends.length === 1 ? friends[0] : undefined;
  return renderPage(
    c,
    {
      title: 'Send to a friend',
      bar: 'save',
      form: {
        action: `${s.home}/send`,
        save: chosen ? `Send to ${chosen.name}` : 'Send it',
        namesFriend: true,
      },
    },
    <>
      <Header title="Send to a friend" back={{ href: s.home, label: 'Back' }} />
      <main class="kx-page__body">
        <ErrorSummary form={form} what="this" done="sent" />
        <CompactLabel {...s.label} />
        <Group>
          <div class="kx-card kx-rows">
            {friends.length <= MOST_TILES ? (
              <Tiles form={form} name="to" label="Who's it for?" options={options} />
            ) : (
              <SelectField
                form={form}
                name="to"
                label="Who's it for?"
                options={options}
                blank="Pick a friend"
              />
            )}
            <TextArea
              form={form}
              name="note"
              label="Why this one?"
              placeholder="What made you think of them?"
              maxlength={LONGEST_NOTE}
            />
          </div>
        </Group>
        <Group
          title="Photos"
          note={`${only ? `${only.name} gets` : 'They get'} a copy of what's on this page. The rest of your diary stays yours.`}
        >
          <PhotoInput form={form} alt={s.label.name} />
        </Group>
      </main>
    </>,
    status,
  );
}

const sendSchema = z.object({
  to: text({ max: 12, needed: 'Pick a friend to send it to.' }),
  note: text({ max: LONGEST_NOTE }),
});

/** Line breaks arrive as two characters, which would count against the note's length. */
const oneLineBreaks = (v: string) => v.replace(/\r\n?/g, '\n');

/** The way in to both send pages. Friends have to know who it is from, so a name comes first. */
async function sending(
  c: Context<AppEnv>,
  subject: (c: Context<AppEnv>) => Promise<Subject | null>,
  then: (s: Subject, friends: Friend[], fromName: string) => Promise<Response>,
): Promise<Response> {
  const s = await subject(c);
  if (!s) return notFoundPage(c);
  const { who, accounts } = c.var;
  if (!who.name) return goTo(c, `/settings/name?next=${encodeURIComponent(`${s.home}/send`)}`);
  const friends = await accounts.friendsOf(who.personId);
  if (friends.length === 0) return nobodyPage(c, s.home);
  return then(s, friends, who.name);
}

const askWho = (c: Context<AppEnv>, subject: (c: Context<AppEnv>) => Promise<Subject | null>) =>
  sending(c, subject, async (s, friends) =>
    sendPage(
      c,
      s,
      friends,
      emptyForm({
        // With one friend there is nothing to choose.
        to: friends.length === 1 ? String(friends[0]?.id) : '',
        photo: s.photos.slice(0, MOST_PHOTOS),
      }),
    ),
  );

const send = (c: Context<AppEnv>, subject: (c: Context<AppEnv>) => Promise<Subject | null>) =>
  sending(c, subject, async (s, friends, fromName) => {
    const { db, clock, who } = c.var;
    const values = await readForm(c);
    values.note = oneLineBreaks(one(values, 'note'));
    const again = (errors: FormState['errors']) => sendPage(c, s, friends, { values, errors }, 422);
    const parsed = check(sendSchema, values);
    const shas = many(values, 'photo');
    const errors = parsed.ok ? {} : { ...parsed.errors };
    if (shas.length > MOST_PHOTOS) {
      errors.photo = `That's a lot of photos. Keep the best ${MOST_PHOTOS}.`;
    }
    const friend = parsed.ok ? friends.find((f) => String(f.id) === parsed.data.to) : undefined;
    if (parsed.ok && !friend) errors.to = 'Pick a friend to send it to.';
    if (!parsed.ok || !friend || Object.keys(errors).length) return again(errors);
    const parcel: Parcel = {
      ...s.parcel,
      note: parsed.data.note,
      photos: await copyPhotos(c.var.photos, shas),
    };
    try {
      await db
        .insertInto('sentCoffees')
        .values({
          id: randomBytes(16).toString('hex'),
          ...s.source,
          fromName,
          toPerson: friend.id,
          toName: friend.name,
          parcel: JSON.stringify(parcel),
          site: siteOf(c).origin,
          sentAt: nowString(clock),
        })
        .execute();
    } catch (err) {
      if (isUniqueError(err)) return again({ to: `${friend.name} already has this one from you.` });
      throw err;
    }
    await sendWaiting(c.var, who.personId);
    return goTo(c, withToast(s.home, 'coffee-sent'));
  });

friendRoutes.get('/coffees/:id/send', (c) => askWho(c, coffeeSubject));
friendRoutes.post('/coffees/:id/send', (c) => send(c, coffeeSubject));
friendRoutes.get('/cups/:id/send', (c) => askWho(c, cupSubject));
friendRoutes.post('/cups/:id/send', (c) => send(c, cupSubject));

// ---------- answering ----------

/** Something a friend sent, by the id in the address. */
const loadReceived = async (c: Context<AppEnv>): Promise<Received | null> =>
  receivedById(c.var.db, c.req.param('id') ?? '');

friendRoutes.post('/received/:id/open', async (c) => {
  const r = await loadReceived(c);
  if (!r) return notFoundPage(c);
  await c.var.db
    .updateTable('receivedCoffees')
    .set({ openedAt: nowString(c.var.clock) })
    .where('id', '=', r.id)
    .where('openedAt', 'is', null)
    .execute();
  // The page has turned the label over by itself; without scripts, Home shows it turned.
  return c.req.header('HX-Request') === 'true' ? c.body(null, 204) : goTo(c, '/');
});

friendRoutes.post('/received/:id/want', async (c) => {
  const r = await loadReceived(c);
  if (!r) return notFoundPage(c);
  // Answered already, in another tab or by a second press.
  if (r.answer) return goTo(c, '/');
  const kept = await sayYes(c.var.transaction, r, c.var.clock);
  // Someone who has had it already has something to say about it.
  if ((await myRating(c.var.db, kept)) !== null) {
    return goTo(c, `${withToast('/', 'coffee-kept')}&tell=${r.id}`);
  }
  return goTo(c, withToast('/', kept.coffeeId && kept.placeId ? 'both-wanted' : 'coffee-wanted'));
});

friendRoutes.post('/received/:id/pass', async (c) => {
  const r = await loadReceived(c);
  if (!r) return notFoundPage(c);
  const now = nowString(c.var.clock);
  await c.var.db
    .updateTable('receivedCoffees')
    .set({ answer: 'pass', answeredAt: now, openedAt: r.openedAt ?? now })
    .where('id', '=', r.id)
    .where('answer', 'is', null)
    .execute();
  return goTo(c, withToast('/', 'put-away'));
});

// ---------- telling them ----------

/**
 * Where to go after a rating is saved: `url`, with the sheet that offers to tell the friend
 * who sent this coffee or café, the first time there is something to tell.
 */
export async function offerToTell(
  c: Context<AppEnv>,
  url: string,
  rated: { coffeeId?: number | null; placeId?: number | null },
): Promise<string> {
  const id = await toTell(c.var.db, rated);
  return id ? `${url}${url.includes('?') ? '&' : '?'}tell=${id}` : url;
}

friendRoutes.post('/received/:id/tell', async (c) => {
  const r = await loadReceived(c);
  if (r?.answer !== 'want') return notFoundPage(c);
  const back = backTo(c, '/');
  const rating = await myRating(c.var.db, r);
  if (rating === null || r.repliedAt) return goTo(c, back);
  const values = await readForm(c);
  const line = oneLineBreaks(one(values, 'line')).trim().slice(0, LONGEST_NOTE).trim();
  await c.var.db
    .updateTable('receivedCoffees')
    .set({ replyRating: rating, replyLine: line || null, repliedAt: nowString(c.var.clock) })
    .where('id', '=', r.id)
    .where('repliedAt', 'is', null)
    .execute();
  await sendWaiting(c.var, c.var.who.personId);
  return goTo(c, withToast(back, 'told'));
});

friendRoutes.post('/sent/:id/away', async (c) => {
  await c.var.db
    .updateTable('sentCoffees')
    .set({ putAwayAt: nowString(c.var.clock) })
    .where('id', '=', c.req.param('id'))
    .where('repliedAt', 'is not', null)
    .where('putAwayAt', 'is', null)
    .execute();
  return goTo(c, withToast('/', 'put-away'));
});

// ---------- what friends call you ----------

function namePage(c: Context<AppEnv>, form: FormState, next: string | null, status = 200) {
  const back = next ? next.replace(/\/send$/, '') : '/settings';
  return renderPage(
    c,
    {
      title: 'Your name',
      bar: 'save',
      form: {
        action: next ? `/settings/name?next=${encodeURIComponent(next)}` : '/settings/name',
        save: 'Save name',
      },
    },
    <>
      <Header title="Your name" back={{ href: back, label: next ? 'Back' : 'Back to Settings' }} />
      <main class="kx-page__body">
        <ErrorSummary form={form} what="your name" />
        <Group note="Friends on Dialed find you by it, and see it on what you send them. Only your name is shown, never your email address.">
          <div class="kx-card kx-rows">
            <TextField
              form={form}
              name="name"
              label="What do your friends call you?"
              words
              autocomplete="given-name"
              maxlength={40}
            />
          </div>
        </Group>
      </main>
    </>,
    status,
  );
}

const nextOf = (c: Context<AppEnv>) => {
  const next = safeNext(c.req.query('next'));
  return next === '/' ? null : next;
};

friendRoutes.get('/settings/name', (c) => namePage(c, emptyForm({ name: c.var.who.name ?? '' }), nextOf(c)));

friendRoutes.post('/settings/name', async (c) => {
  const values = await readForm(c);
  const next = nextOf(c);
  const name = one(values, 'name').trim();
  const problem =
    next && !name
      ? 'Your friend needs to know who it is from.'
      : await c.var.accounts.chooseName(c.var.who.personId, name);
  if (problem) return namePage(c, { values, errors: { name: problem } }, next, 422);
  return goTo(c, next ?? withToast('/settings', 'name-saved'));
});
