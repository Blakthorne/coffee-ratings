// What a coffee from a friend looks like: the label on Home that turns over
// (design/components/29-turning-label.md), what they made of one you sent, and the group
// each of the two leaves on a coffee's, a place's or a cup's page. The way it all goes
// together is design/patterns/friends.md.
import type { Context } from 'hono';
import type { Child } from 'hono/jsx';
import { countryName } from '../../domain/labels.ts';
import { showRating } from '../../domain/rating.ts';
import type { AppEnv } from '../../env.ts';
import { formatDay, instantToLocal, nowString } from '../../time/time.ts';
import { emptyForm, TextArea } from '../../ui/fields.tsx';
import { ButtonLink, Figure, Group, Icon, PhotoStrip, Row, RowEndIcon, Rows, Sheet } from '../../ui/kit.tsx';
import { originLine } from '../catalog/views.tsx';
import { type CafeCopy, LONGEST_NOTE, type Parcel, parcelName } from './parcel.ts';
import {
  alreadyHad,
  type Had,
  myRating,
  type Received,
  receivedAs,
  receivedById,
  repliesToSee,
  type Sent,
  unanswered,
} from './queries.ts';

/** "David's verdict" on a coffee, "David's rating" of one cup at a café. */
const theirs = (name: string, p: Parcel) => `${name}'s ${p.rated === 'verdict' ? 'verdict' : 'rating'}`;

const rule = (
  <span class="kx-label__rule" aria-hidden="true">
    <i />
  </span>
);

const whereabouts = (cafe: CafeCopy) =>
  [cafe.city, cafe.region, countryName(cafe.country)].filter(Boolean).slice(0, 2).join(' · ');

type FigureShown = { caption: string; value: string | null };

function LabelFigures(props: { figures: FigureShown[] }) {
  if (props.figures.length === 0) return null;
  return (
    <dl class="kx-label__figures">
      {props.figures.map((f) => (
        <div class="kx-label__verdict">
          <dt>{f.caption}</dt>
          {f.value === null ? (
            <dd data-empty>
              <span aria-hidden="true">&ndash;</span>
              <span class="kx-vh">None yet</span>
            </dd>
          ) : (
            <dd>{f.value}</dd>
          )}
        </div>
      ))}
    </dl>
  );
}

/** The Coffee label for something that was sent: a coffee, or the café it was had at. */
function ParcelLabel(props: { parcel: Parcel; figures: FigureShown[]; children?: Child }) {
  const { coffee, cafe } = props.parcel;
  if (coffee) {
    return (
      <article class="kx-label">
        <div class="kx-label__frame">
          <p class="kx-label__roaster">{coffee.roaster.name}</p>
          {rule}
          <p class="kx-label__name">{coffee.name}</p>
          {originLine(coffee) && <p class="kx-label__origin">{originLine(coffee)}</p>}
          <LabelFigures figures={props.figures} />
          {coffee.flavors.length > 0 && <p class="kx-label__notes">{coffee.flavors.join(' · ')}</p>}
          {cafe && <p class="kx-label__notes">{cafeLine(cafe)}</p>}
          {props.children}
        </div>
      </article>
    );
  }
  if (!cafe) return null;
  return (
    <article class="kx-label">
      <div class="kx-label__frame">
        <p class="kx-label__roaster">{cafe.drink ?? 'A cup'}</p>
        {rule}
        <p class="kx-label__name">{cafe.name}</p>
        {whereabouts(cafe) && <p class="kx-label__origin">{whereabouts(cafe)}</p>}
        <LabelFigures figures={props.figures} />
        {cafe.coffeeText && <p class="kx-label__notes">{cafe.coffeeText}</p>}
        {props.children}
      </div>
    </article>
  );
}

/** "Flat white at Corner Counter". */
export const cafeLine = (cafe: Pick<CafeCopy, 'drink' | 'name'>) =>
  cafe.drink ? `${cafe.drink} at ${cafe.name}` : `Had at ${cafe.name}`;

// ---------- on Home ----------

function Actions(props: { received: Received; had: Had | null }) {
  const { received: r, had } = props;
  const { coffee, cafe } = r.parcel;
  const yes = had ? `Keep ${r.fromName}'s note` : coffee ? 'Want to try' : 'Want to visit';
  return (
    <div class="kx-stack kx-stack--sm">
      <form method="post" action={`/received/${r.id}/want`}>
        <button class="kx-btn kx-btn--secondary kx-btn--block" type="submit">
          <Icon name={had ? 'check' : 'want'} />
          {yes}
        </button>
      </form>
      <form method="post" action={`/received/${r.id}/pass`}>
        <button class="kx-btn kx-btn--ghost kx-btn--block" type="submit">
          {had ? 'Put it away' : 'Not this time'}
        </button>
      </form>
      {!had && coffee && cafe && (
        <p class="kx-group__note">The coffee goes on Want to try, and {cafe.name} on Want to visit.</p>
      )}
    </div>
  );
}

/**
 * A coffee from a friend, not yet answered. It arrives with the friend's note facing up;
 * the button turns it over. Once turned it stays that way.
 */
function FromFriend(props: { received: Received; had: Had | null; more: number }) {
  const { received: r, had, more } = props;
  const { parcel } = r;
  const figures: FigureShown[] = [];
  if (parcel.rating !== null) {
    figures.push({
      caption: had ? r.fromName : theirs(r.fromName, parcel),
      value: showRating(parcel.rating),
    });
  }
  if (had?.rating) figures.push({ caption: 'You', value: had.rating });
  const label = (
    <ParcelLabel parcel={parcel} figures={figures}>
      {had && (
        <p class="kx-label__mark">
          <Icon name="check" size="sm" />
          {parcel.coffee ? "You've had this one too" : "You've been here too"}
        </p>
      )}
    </ParcelLabel>
  );
  const rest = (
    <>
      <PhotoStrip shas={parcel.photos.map((p) => p.sha)} alt={parcelName(parcel)} />
      <Actions received={r} had={had} />
    </>
  );
  const turn = `turn-${r.id}`;
  return (
    <Group
      title={parcel.coffee ? 'A coffee for you' : 'A café for you'}
      note={
        more > 0
          ? more === 1
            ? 'One more is waiting after this.'
            : `${more} more are waiting after this.`
          : null
      }
    >
      {r.openedAt ? (
        <div class="kx-stack">
          {label}
          {rest}
        </div>
      ) : (
        <div class="kx-turn" id={turn}>
          <div class="kx-turn__sides">
            <div class="kx-turn__side">
              <article class="kx-label">
                <div class="kx-label__frame">
                  <p class="kx-label__roaster">From {r.fromName}</p>
                  {rule}
                  <p class="kx-label__words">{parcel.note ?? 'Turn it over to see what it is.'}</p>
                </div>
              </article>
            </div>
            {/* biome-ignore lint/a11y/useSemanticElements: the spec's turning label is a div with role group */}
            <div
              class="kx-turn__side"
              role="group"
              aria-label={parcel.coffee ? 'The coffee' : 'The café'}
              tabindex={-1}
              inert
            >
              {label}
            </div>
          </div>
          <form
            class="kx-turn__before"
            method="post"
            action={`/received/${r.id}/open`}
            hx-post={`/received/${r.id}/open`}
            hx-swap="none"
            data-quiet
          >
            <button class="kx-btn kx-btn--secondary kx-btn--block" type="submit" data-turn-over={turn}>
              {parcel.coffee ? 'See the coffee' : 'See the café'}
            </button>
          </form>
          <div class="kx-turn__after kx-stack">{rest}</div>
        </div>
      )}
    </Group>
  );
}

/** What a friend made of something this person sent, until it is put away. */
function FriendReplied(props: { sent: Sent }) {
  const { sent: s } = props;
  return (
    <Group title={s.parcel.coffee ? `${s.toName} tried your coffee` : `${s.toName} went to your café`}>
      <div class="kx-stack">
        <ParcelLabel
          parcel={{ ...s.parcel, coffee: s.parcel.coffee && { ...s.parcel.coffee, flavors: [] } }}
          figures={[
            { caption: 'You', value: s.parcel.rating === null ? null : showRating(s.parcel.rating) },
            { caption: s.toName, value: s.replyRating === null ? null : showRating(s.replyRating) },
          ]}
        >
          {s.replyLine && <p class="kx-label__words">{s.replyLine}</p>}
        </ParcelLabel>
        <form method="post" action={`/sent/${s.id}/away`}>
          <button class="kx-btn kx-btn--ghost kx-btn--block" type="submit">
            Put it away
          </button>
        </form>
      </div>
    </Group>
  );
}

/** The one thing from a friend that Home shows, or null. A screen has one label at most. */
export async function friendNews(c: Context<AppEnv>): Promise<Child | null> {
  const [next, ...others] = await unanswered(c.var.db);
  if (next) {
    const had = await alreadyHad(c.var.db, next.parcel);
    return <FromFriend received={next} had={had} more={others.length} />;
  }
  const [reply] = await repliesToSee(c.var.db);
  return reply ? <FriendReplied sent={reply} /> : null;
}

// ---------- on a coffee's, a place's and a cup's page ----------

/** Where a page opens the sheet that sends this person's own rating back. */
const tellHref = (path: string, id: string) => `${path}?tell=${id}`;

/** What friends said when they sent this coffee, or this café. */
export async function FromFriends(props: {
  c: Context<AppEnv>;
  what: { coffeeId: number } | { placeId: number };
}) {
  const { c, what } = props;
  const received = await receivedAs(c.var.db, what);
  const mine = received.length ? await Promise.all(received.map((r) => myRating(c.var.db, r))) : [];
  return (
    <>
      {received.map((r, i) => (
        <Group title={`From ${r.fromName}`}>
          {r.parcel.note && <div class="kx-card kx-card--pad">{r.parcel.note}</div>}
          <PhotoStrip shas={r.parcel.photos.map((p) => p.sha)} alt={`From ${r.fromName}`} />
          <TheirFacts received={r} what={what} path={c.req.path} mine={mine[i] ?? null} />
        </Group>
      ))}
    </>
  );
}

function TheirFacts(props: {
  received: Received;
  what: { coffeeId: number } | { placeId: number };
  path: string;
  mine: number | null;
}) {
  const { received: r, what, path, mine } = props;
  const { cafe, coffee, rating } = r.parcel;
  // Each page names the other half of what was sent: the coffee's its café, the café's its coffee.
  const other =
    'coffeeId' in what
      ? cafe && { title: cafeLine(cafe), href: r.placeId ? `/places/${r.placeId}` : null }
      : (coffee || cafe?.drink) && {
          title: [cafe?.drink, coffee?.name ?? cafe?.coffeeText].filter(Boolean).join(' · '),
          href: r.coffeeId ? `/coffees/${r.coffeeId}` : null,
        };
  const rows = [
    rating !== null && (
      <Row
        title={theirs(r.fromName, r.parcel)}
        end={<Figure value={showRating(rating)} label={theirs(r.fromName, r.parcel)} />}
      />
    ),
    other && (
      <Row
        title={other.title}
        {...(other.href ? { href: other.href, end: <RowEndIcon icon="next" /> } : {})}
      />
    ),
    r.replyRating !== null ? (
      <Row
        title={`What you told ${r.fromName}`}
        sub={r.replyLine ?? undefined}
        end={<Figure value={showRating(r.replyRating)} />}
      />
    ) : (
      mine !== null && (
        <Row
          href={tellHref(path, r.id)}
          title={`Tell ${r.fromName} what you thought`}
          end={<RowEndIcon icon="next" />}
        />
      )
    ),
  ].filter(Boolean);
  return rows.length ? <Rows>{rows}</Rows> : null;
}

/** Who this coffee, or café cup, went to, and what they made of it. */
export function SentTo(props: { c: Context<AppEnv>; sent: Sent[] }) {
  const { c, sent } = props;
  if (sent.length === 0) return null;
  const day = (iso: string) =>
    formatDay(instantToLocal(iso, c.var.settings.timeZone).date, c.var.today, { lower: true });
  return (
    <Group title="Sent to">
      <Rows>
        {sent.map((s) => (
          <Row
            title={s.toName}
            sub={s.replyLine ?? (s.arrivedAt ? `Sent ${day(s.sentAt)}` : 'Still on its way')}
            end={
              <Figure
                value={s.replyRating === null ? null : showRating(s.replyRating)}
                empty="Nothing back yet"
              />
            }
          />
        ))}
      </Rows>
    </Group>
  );
}

export const SendButton = (props: { href: string }) => (
  <ButtonLink href={props.href} icon="share">
    Send to a friend
  </ButtonLink>
);

// ---------- telling them ----------

/**
 * The sheet that sends this person's own rating back, for a page asked for with ?tell=.
 * Showing it once counts as having asked: nothing brings it up again by itself, and the
 * coffee's page keeps a row that does.
 */
export async function tellSheet(c: Context<AppEnv>): Promise<Child | null> {
  const id = c.req.query('tell');
  const r = id ? await receivedById(c.var.db, id) : null;
  if (r?.answer !== 'want' || r.repliedAt) return null;
  const rating = await myRating(c.var.db, r);
  if (rating === null) return null;
  await c.var.db
    .updateTable('receivedCoffees')
    .set({ askedAt: nowString(c.var.clock) })
    .where('id', '=', r.id)
    .where('askedAt', 'is', null)
    .execute();
  const back = encodeURIComponent(c.req.path);
  return (
    <Sheet
      id="tell-sheet"
      now
      title={`Tell ${r.fromName} what you thought?`}
      text={`${r.fromName} sent you this one. Your ${showRating(rating)} goes back, with a line if you like.`}
    >
      <form method="post" action={`/received/${r.id}/tell?back=${back}`} class="kx-stack">
        <TextArea
          form={emptyForm()}
          name="line"
          label={`A line for ${r.fromName}`}
          rows={2}
          maxlength={LONGEST_NOTE}
        />
        <div class="kx-stack kx-stack--sm">
          <button class="kx-btn kx-btn--primary kx-btn--block" type="submit">
            Tell {r.fromName}
          </button>
          <button class="kx-btn kx-btn--ghost kx-btn--block" type="button" data-sheet-close>
            Keep it to yourself
          </button>
        </div>
      </form>
    </Sheet>
  );
}
