// Takes everything but the picture out of a JPEG. Cloudflare Images already drops a
// photo's location when it writes a new file, but it keeps some tags and may hand a file
// back untouched; this makes the promise ours. What stays: the picture itself, the JFIF
// header, the color profile and Adobe's color marker, without which colors would shift.
const KEPT_APP_MARKERS = new Set([0xe0, 0xe2, 0xee]);

export function stripMetadata(jpeg: Uint8Array): Uint8Array {
  if (jpeg[0] !== 0xff || jpeg[1] !== 0xd8) throw new Error('Not a JPEG.');
  const kept: Uint8Array[] = [jpeg.subarray(0, 2)];
  let at = 2;
  while (at + 4 <= jpeg.length) {
    if (jpeg[at] !== 0xff) throw new Error('A JPEG segment is out of place.');
    const marker = jpeg[at + 1] as number;
    // Padding before a marker.
    if (marker === 0xff) {
      at += 1;
      continue;
    }
    // The picture data starts here and runs to the end.
    if (marker === 0xda) {
      kept.push(jpeg.subarray(at));
      break;
    }
    const end = at + 2 + ((jpeg[at + 2] as number) << 8) + (jpeg[at + 3] as number);
    const isApp = marker >= 0xe0 && marker <= 0xef;
    const isComment = marker === 0xfe;
    if (!isComment && (!isApp || KEPT_APP_MARKERS.has(marker))) kept.push(jpeg.subarray(at, end));
    at = end;
  }
  const out = new Uint8Array(kept.reduce((n, part) => n + part.length, 0));
  let to = 0;
  for (const part of kept) {
    out.set(part, to);
    to += part.length;
  }
  return out;
}
