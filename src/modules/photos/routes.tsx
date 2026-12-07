// Uploading and serving photos. A form uploads each photo as soon as it is chosen, so it
// can be attached before its cup, coffee or place is saved; the form then sends the
// photos' hashes with everything else.
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import type { AppEnv } from '../../env.ts';
import { isPhotoName, MAX_UPLOAD_BYTES, PhotoError, storePhoto } from '../../photos/store.ts';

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
    try {
      const stored = await storePhoto(c.var.config.photosDir, Buffer.from(await file.arrayBuffer()));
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
  if (!isPhotoName(name)) return c.notFound();
  try {
    const data = await readFile(join(c.var.config.photosDir, name));
    // Named by content, so a file never changes: cache it for a year, privately.
    return c.body(new Uint8Array(data), 200, {
      'Content-Type': 'image/jpeg',
      'Cache-Control': 'private, max-age=31536000, immutable',
    });
  } catch {
    return c.notFound();
  }
});
