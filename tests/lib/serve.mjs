import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import zlib from 'node:zlib';

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' };

/* As LozemaStaticFiles.cs does it: compressed, and with a hash in the name kept for good. */
const packed = new Map();
const likeStaging = (request, file) => {
  const isText = /\.(html|css|js|json|svg)$/.test(file);
  const isKept = /-[A-Z0-9]{8}\.js$/.test(file) || new URL(request.url, 'http://localhost').searchParams.has('v');
  if (isText && !packed.has(file)) packed.set(file, zlib.gzipSync(fs.readFileSync(file), { level: 9 }));
  const { mtimeMs, size } = fs.statSync(file);
  const etag = `"${mtimeMs}-${size}"`;
  return { etag, body: packed.get(file), headers: { etag, ...(isText ? { 'content-encoding': 'gzip', vary: 'accept-encoding' } : {}), 'cache-control': isKept ? 'public, max-age=31536000, immutable' : file.endsWith('.woff2') ? 'public, max-age=604800' : 'no-cache' } };
};

/** Serves one folder on this machine only, plus pages held in memory (`pages`: path to HTML) and other folders under an address of their own (`mounts`: address that ends with a slash, to folder).
    With `likeStaging` the files are compressed and kept by the browser as those of the staging server, for measuring. */
export const serve = (root, mounts = {}, { likeStaging: isLikeStaging = false } = {}) =>
  new Promise(resolve => {
    const pages = new Map();
    const server = http.createServer((request, response) => {
      const url = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
      const page = pages.get(url);
      if (page) return response.writeHead(200, { 'content-type': TYPES['.html'] }).end(page);
      const mount = Object.keys(mounts).find(address => url.startsWith(address));
      const base = mount ? path.resolve(mounts[mount]) : root;
      const file = path.join(base, mount ? url.slice(mount.length) : url);
      if (!file.startsWith(base + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) return response.writeHead(404).end();
      const type = { 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream' };
      if (isLikeStaging) {
        const { etag, body, headers } = likeStaging(request, file);
        if (request.headers['if-none-match'] === etag) return response.writeHead(304, headers).end();
        return response.writeHead(200, { ...type, ...headers }).end(body ?? fs.readFileSync(file));
      }
      return response.writeHead(200, type).end(fs.readFileSync(file));
    });
    server.listen(0, '127.0.0.1', () => resolve({ url: `http://127.0.0.1:${server.address().port}`, pages, close: () => server.close() }));
  });
