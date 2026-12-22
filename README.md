# coffee-ratings

**Dialed** — a private log of every coffee I try: what it was, how I ground and brewed it, and what I thought of it. Built around one person's habits, with room for a few friends, each with a diary of their own; not a general product.

- Phone-first, server-rendered pages: TypeScript, Hono, htmx, SQLite, on Cloudflare Workers.
- Every cup rated 1 to 10 in half points; each coffee keeps its best, its average and a verdict.
- Remembers how each bag was dialed in, per brewer and per grinder, and fills in the next cup from the last.
- Cafés, named recipes, photos, and a taste profile built from the cups.
- By invitation: an email address and a password, a passkey, or a code by email. Each person's coffee lives in a database only they can reach.

The design spec lives in [`design/`](design/) and is the source of truth for every screen. Start with [`docs/development.md`](docs/development.md) to run it, and [`docs/domain.md`](docs/domain.md) for the words.

MIT licensed.
