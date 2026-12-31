// Chạy web trên máy: node cong-cu/chay-thu.mjs rồi mở http://localhost:1990
// Đường /github-gia/ bắt chước GitHub để thử trang quản trị; file ghi thẳng vào thư mục này.
import { createServer } from 'node:http';
import { readFile, writeFile, unlink } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { join, extname, sep } from 'node:path';

const goc = fileURLToPath(new URL('..', import.meta.url));
const cong = Number(process.env.PORT) || 1990;
const LOAI = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png', '.mp4': 'video/mp4', '.webm': 'video/webm', '.mov': 'video/quicktime' };
const sha = b => createHash('sha1').update(b).digest('hex');
const doc = p => readFile(p).catch(() => null);

createServer(async (q, r) => {
  const tra = (ma, than = '', loai = 'application/json') => r.writeHead(ma, { 'Content-Type': loai, 'Cache-Control': 'no-store' }).end(than);
  try {
    // Chỉ nhận yêu cầu từ chính trang này, trang web lạ không ghi được vào máy.
    const chu = [`localhost:${cong}`, `127.0.0.1:${cong}`];
    if (!chu.includes(q.headers.host)) return tra(403);
    const duong = decodeURIComponent(new URL(q.url, 'http://x').pathname);
    const gia = duong.match(/^\/github-gia\/repos\/[^/]+\/[^/]+\/contents\/((?:du-lieu|tai-len)\/[\w.-]+)$/);
    if (gia) {
      if (q.method !== 'GET' && !chu.some(c => q.headers.origin === 'http://' + c)) return tra(403);
      const tep = join(goc, gia[1]), cu = await doc(tep);
      if (q.method === 'GET') return cu ? tra(200, JSON.stringify({ sha: sha(cu), content: cu.toString('base64') })) : tra(404);
      const khuc = [];
      for await (const k of q) khuc.push(k);
      const d = JSON.parse(Buffer.concat(khuc));
      if ((cu && sha(cu)) != d.sha) return tra(409);
      if (q.method === 'DELETE') { await unlink(tep); return tra(200, '{}'); }
      if (q.method === 'PUT') { await writeFile(tep, Buffer.from(d.content, 'base64')); return tra(cu ? 200 : 201, '{}'); }
      return tra(405);
    }
    const tep = join(goc, duong.endsWith('/') ? duong + 'index.html' : duong);
    const nd = tep.startsWith(goc.endsWith(sep) ? goc : goc + sep) ? await doc(tep) : null;
    return nd ? tra(200, nd, LOAI[extname(tep).toLowerCase()] ?? 'application/octet-stream') : tra(404, 'Không có trang này', 'text/plain; charset=utf-8');
  } catch (e) { console.error(e); if (!r.headersSent) tra(500); }
}).listen(cong, '127.0.0.1', () => console.log(`Mở http://localhost:${cong}`));
