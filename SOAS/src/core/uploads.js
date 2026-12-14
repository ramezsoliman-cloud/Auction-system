// Image upload: validates the file signature (not the client-supplied type) and stores it under public/uploads.
import { randomBytes } from 'node:crypto';
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { fail } from './errors.js';

export const MAX_IMAGE = 2 * 1024 * 1024;
const SIGNATURES = [
  { ext: 'jpg', test: b => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  { ext: 'png', test: b => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) },
  { ext: 'webp', test: b => b.subarray(0, 4).toString() === 'RIFF' && b.subarray(8, 12).toString() === 'WEBP' }
];
export function imageStore(dir = fileURLToPath(new URL('../../public/uploads/', import.meta.url))) {
  mkdirSync(dir, { recursive: true });
  return {
    dir,
    save(buffer) {
      if (!buffer?.length) return null;
      if (buffer.length > MAX_IMAGE) fail('The image is larger than 2 MB.');
      const type = SIGNATURES.find(s => s.test(buffer));
      if (!type) fail('Only JPEG, PNG or WebP images can be uploaded.');
      const name = randomBytes(12).toString('hex') + '.' + type.ext;
      writeFileSync(join(dir, name), buffer);
      return '/uploads/' + name;
    }
  };
}

/** Minimal multipart/form-data parser: returns { fields: URLSearchParams, files: {name: {filename, data}} }. */
export function parseMultipart(body, contentType) {
  const boundary = /boundary=(?:"([^"]+)"|([^;]+))/i.exec(contentType ?? '');
  if (!boundary) fail('Malformed upload.', 400);
  const delim = Buffer.from('--' + (boundary[1] ?? boundary[2]));
  const fields = new URLSearchParams(), files = {};
  let pos = body.indexOf(delim);
  while (pos !== -1) {
    const next = body.indexOf(delim, pos + delim.length);
    if (next === -1) break;
    const part = body.subarray(pos + delim.length + 2, next - 2);       // strip CRLF around the part
    const split = part.indexOf('\r\n\r\n');
    if (split !== -1) {
      const head = part.subarray(0, split).toString('utf8'), data = part.subarray(split + 4);
      const name = /name="([^"]*)"/.exec(head)?.[1], filename = /filename="([^"]*)"/.exec(head)?.[1];
      if (name) { if (filename !== undefined) { if (filename && data.length) files[name] = { filename, data }; } else fields.append(name, data.toString('utf8')); }
    }
    pos = next;
  }
  return { fields, files };
}
