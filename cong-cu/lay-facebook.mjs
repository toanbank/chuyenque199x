// Lấy bài mới trên Page Facebook bằng Graph API chính thức, ghi vào du-lieu/facebook.json.
// Cần mã truy cập Page trong biến FB_TOKEN_<MÃ KÊNH>, ví dụ FB_TOKEN_NHUNG_NAM.
// Page nào chưa có mã hoặc bị lỗi thì giữ nguyên danh sách cũ.
import { readFile, writeFile, readdir, unlink, access } from 'node:fs/promises';

const goc = new URL('../', import.meta.url);
const API = process.env.FB_API ?? 'https://graph.facebook.com';
const SO_BAI = 8;
const tep = new URL('du-lieu/facebook.json', goc);

const { kenh } = JSON.parse(await readFile(new URL('du-lieu/cai-dat.json', goc), 'utf8'));
const cu = JSON.parse(await readFile(tep, 'utf8'));

async function layBai(k, ma) {
  const q = new URLSearchParams({ fields: 'id,message,created_time,permalink_url,full_picture', limit: 25 });
  const r = await fetch(`${API}/me/posts?${q}`, { headers: { Authorization: 'Bearer ' + ma }, signal: AbortSignal.timeout(20000) });
  const d = await r.json();
  if (!r.ok) throw new Error(d.error?.message ?? 'HTTP ' + r.status);
  const ra = [];
  for (const b of d.data.filter(b => b.message && b.full_picture).slice(0, SO_BAI)) {
    // Link ảnh của Facebook hết hạn sau ít ngày nên phải chép ảnh về kho.
    const anh = `tai-len/fb-${b.id.replace(/\W/g, '-')}.jpg`, noi = new URL(anh, goc);
    if (!await access(noi).then(() => true, () => false)) {
      const a = await fetch(b.full_picture, { signal: AbortSignal.timeout(20000) });
      if (!a.ok) throw new Error('không tải được ảnh, HTTP ' + a.status);
      await writeFile(noi, Buffer.from(await a.arrayBuffer()));
    }
    ra.push({ id: b.id, kenh: k.ma, tieuDe: b.message.split('\n')[0].trim(), ngay: new Date(b.created_time).toISOString(), link: b.permalink_url, anh });
  }
  return ra;
}

const moi = [];
for (const k of kenh) {
  const ma = process.env['FB_TOKEN_' + k.ma.toUpperCase().replaceAll('-', '_')];
  try {
    if (!ma) throw new Error('chưa có mã truy cập');
    const ds = await layBai(k, ma);
    console.log(`Page ${k.ten}: ${ds.length} bài`);
    moi.push(...ds);
  } catch (e) {
    console.log(`${ma ? '::warning::' : ''}Page ${k.ten}: ${e.message}`);
    moi.push(...cu.filter(b => b.kenh === k.ma));
  }
}
await writeFile(tep, JSON.stringify(moi, null, 1) + '\n');

const dung = new Set(moi.map(b => b.anh));
for (const t of await readdir(new URL('tai-len/', goc)))
  if (t.startsWith('fb-') && !dung.has('tai-len/' + t)) await unlink(new URL('tai-len/' + t, goc));
