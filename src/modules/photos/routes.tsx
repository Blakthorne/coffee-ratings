// Uploading and serving photos. A form uploads each photo as soon as it is chosen, so it
// can be attached before its cup, coffee or place is saved; the form then sends the
// photos' hashes with everything else.
import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import type { AppEnv } from '../../env.ts';
import { hasRoom, isPhotoName, MAX_UPLOAD_BYTES, PhotoError } from '../../photos/store.ts';

export const photoRoutes = new Hono<AppEnv>();

photoRoutes.post(
  '/photos',
  bodyLimit({
    maxSize: MAX_UPLOAD_BYTES,
    onError: (c) => c.json({ error: 'That photo is too big to send. Try a smaller one.' }, 413),
  }),
  async (c) => {
    const body = await c.req.parseBody();
    const file = body.photo;
    if (!(file instanceof File)) return c.json({ error: 'Choose a photo to add.' }, 422);
    if (!(await hasRoom(c.var.db))) {
      return c.json(
        { error: "Your photos have filled their shelf. Remove a few you don't need first." },
        422,
      );
    }
    try {
      const stored = await c.var.photos.save(file);
      return c.json({
        sha: stored.sha,
        thumb: `/photos/${stored.sha}-thumb.jpg`,
        full: `/photos/${stored.sha}.jpg`,
        bytes: stored.bytes,
      });
    } catch (err) {
      if (err instanceof PhotoError) return c.json({ error: err.message }, 422);
      throw err;
    }
  },
);

photoRoutes.get('/photos/:name', async (c) => {
  const name = c.req.param('name');
  const file = isPhotoName(name) ? await c.var.photos.open(name) : null;
  if (!file) return c.notFound();
  // Named by content, so a file never changes: cache it for a year, privately.
  return c.body(file, 200, {
    'Content-Type': 'image/jpeg',
    'Cache-Control': 'private, max-age=31536000, immutable',
  });
});
