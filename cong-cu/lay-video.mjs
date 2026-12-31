// Lấy video mới nhất của các kênh, ghi vào du-lieu/video.json.
// Thử lần lượt: YouTube Data API (nếu có khóa YT_API_KEY) -> RSS -> trang kênh.
// Kênh nào lỗi thì giữ nguyên danh sách cũ, web không bao giờ bị trống.
import { readFile, writeFile } from 'node:fs/promises';

const goc = new URL('../du-lieu/', import.meta.url);
const doc = async (ten, macDinh) => {
  try { return JSON.parse(await readFile(new URL(ten, goc), 'utf8')); } catch (e) {
    if (e.code === 'ENOENT') return macDinh;
    throw e;
  }
};
const SO_VIDEO = 15;

async function tai(url, headers = {}) {
  const r = await fetch(url, { headers, signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return r;
}

// Danh sách phát "UULF..." chỉ gồm video dài, không có Shorts.
const dsPhat = id => 'UULF' + id.slice(2);

async function quaApi(id) {
  const khoa = process.env.YT_API_KEY;
  if (!khoa) throw new Error('chưa có YT_API_KEY');
  const u = new URL('https://www.googleapis.com/youtube/v3/playlistItems');
  u.search = new URLSearchParams({ part: 'snippet,contentDetails', maxResults: SO_VIDEO, playlistId: dsPhat(id), key: khoa });
  const d = await (await tai(u)).json();
  return d.items.filter(i => i.contentDetails.videoPublishedAt).map(i => ({
    id: i.contentDetails.videoId, tieuDe: i.snippet.title, ngay: i.contentDetails.videoPublishedAt,
  }));
}

const giaiMa = s => s.replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');

async function quaRss(id) {
  const x = await (await tai('https://www.youtube.com/feeds/videos.xml?playlist_id=' + dsPhat(id))).text();
  return x.split('<entry>').slice(1).map(e => ({
    id: e.match(/<yt:videoId>([\w-]{11})</)[1],
    tieuDe: giaiMa(e.match(/<title>([^<]*)</)[1]),
    ngay: e.match(/<published>([^<]*)</)[1],
  }));
}

const DON_VI = { 'giây': 1, 'phút': 60, 'giờ': 3600, 'ngày': 86400, 'tuần': 604800, 'tháng': 2592000, 'năm': 31536000 };

async function quaTrang(id) {
  const h = await (await tai(`https://www.youtube.com/channel/${id}/videos?hl=vi&gl=VN`, {
    'User-Agent': 'Mozilla/5.0', 'Accept-Language': 'vi', Cookie: 'SOCS=CAI',
  })).text();
  const m = h.match(/var ytInitialData = (\{.*?\});<\/script>/s);
  if (!m) throw new Error('không đọc được trang kênh');
  const ra = [];
  const duyet = o => {
    if (!o || typeof o !== 'object') return;
    const v = o.lockupViewModel;
    if (v && /^[\w-]{11}$/.test(v.contentId || '')) {
      const md = v.metadata?.lockupMetadataViewModel;
      const chu = JSON.stringify(md?.metadata ?? '').normalize('NFC');
      const t = chu.match(/(\d+)\s+(giây|phút|giờ|ngày|tuần|tháng|năm) trước/);
      // Không có "... trước" nghĩa là phim đang hẹn giờ, chưa chiếu.
      if (md?.title?.content && t) ra.push({
        id: v.contentId, tieuDe: md.title.content,
        ngay: new Date(Date.now() - t[1] * DON_VI[t[2]] * 1000).toISOString(),
      });
      return;
    }
    Object.values(o).forEach(duyet);
  };
  duyet(JSON.parse(m[1]));
  return ra;
}

const { kenh } = await doc('cai-dat.json');
const cu = await doc('video.json', []);
const moi = [];
let loi = 0;
for (const k of kenh) {
  const cuaKenh = cu.filter(v => v.kenh === k.ma);
  let ds = null;
  for (const [ten, ham] of [['API', quaApi], ['RSS', quaRss], ['trang kênh', quaTrang]]) {
    try {
      const kq = await ham(k.id);
      if (!kq.length) throw new Error('danh sách trống');
      ds = kq;
      console.log(`${k.ten}: ${kq.length} video (${ten})`);
      break;
    } catch (e) { console.log(`${k.ten}: ${ten} không được - ${e.message}`); }
  }
  if (!ds) { loi++; moi.push(...cuaKenh); continue; }
  // Giữ ngày đã ghi lần đầu để ngày ước lượng không nhảy qua lại giữa các lần chạy.
  moi.push(...ds.slice(0, SO_VIDEO).map(v => ({
    ...v, ngay: cuaKenh.find(c => c.id === v.id)?.ngay ?? v.ngay, kenh: k.ma,
  })));
}
moi.sort((a, b) => b.ngay.localeCompare(a.ngay));
await writeFile(new URL('video.json', goc), JSON.stringify(moi, null, 1) + '\n');
if (loi) console.log(`::warning::${loi} kênh chưa lấy được video, đang giữ danh sách cũ`);
