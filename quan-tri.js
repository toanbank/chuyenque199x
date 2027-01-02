// Trang quản trị: đọc và ghi file thẳng vào kho GitHub qua Contents API.
// Khi chạy thử trên máy, cong-cu/chay-thu.mjs đóng vai GitHub nên dùng chung một đường mã.
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const thuTrenMay = ['localhost', '127.0.0.1'].includes(location.hostname);
const API = thuTrenMay ? '/github-gia' : 'https://api.github.com';
const MB = 1024 * 1024;
let kho = '', ma = '', sp = [], cd = {}, phim = [], dangSua = null;
let anhChon = []; // ảnh đang có trong form: { duong } là ảnh đã trên web, { tep, url } là ảnh vừa chọn
const TOI_DA = 10;
const cacAnh = p => [p?.anh, ...(p?.them ?? [])].filter(Boolean);

function bao(chu, loi = false) {
  $('tb').hidden = !chu;
  $('tb').textContent = chu;
  $('tb').className = loi ? 'loi' : '';
}

/* GitHub */
async function goi(duong, tuy = {}) {
  const r = await fetch(`${API}/repos/${kho}/contents/${duong}`, {
    ...tuy, cache: 'no-store',
    headers: { Authorization: 'Bearer ' + ma, Accept: 'application/vnd.github+json' },
  });
  if (r.ok) return r.json();
  const e = new Error({ 401: 'Mã truy cập sai hoặc đã hết hạn.', 403: 'Mã truy cập chưa có quyền ghi (Contents: Read and write).', 404: 'Không thấy kho, hoặc mã chưa được cấp quyền cho kho này.' }[r.status] ?? 'GitHub báo lỗi ' + r.status + '.');
  e.ma = r.status;
  throw e;
}
const sang64 = blob => new Promise((ok, hong) => {
  const f = new FileReader();
  f.onload = () => ok(f.result.split(',')[1]);
  f.onerror = () => hong(f.error);
  f.readAsDataURL(blob);
});
async function docJson(ten) {
  const f = await goi('du-lieu/' + ten);
  const b = Uint8Array.from(atob(f.content.replace(/\s/g, '')), c => c.charCodeAt(0));
  return { sha: f.sha, du: JSON.parse(new TextDecoder().decode(b)) };
}
// Luôn đọc bản mới nhất rồi mới sửa, nên đăng từ hai máy không đè mất của nhau.
async function suaJson(ten, sua, loiNhan) {
  for (let lan = 0; ; lan++) {
    const { sha, du } = await docJson(ten);
    const moi = sua(du);
    try {
      await goi('du-lieu/' + ten, { method: 'PUT', body: JSON.stringify({ message: loiNhan, sha, content: await sang64(new Blob([JSON.stringify(moi, null, 1) + '\n'])) }) });
      return moi;
    } catch (e) { if (e.ma !== 409 || lan >= 3) throw e; }
  }
}
async function taiLen(blob, duoi) {
  const ten = `tai-len/${Date.now().toString(36)}-${crypto.randomUUID().slice(0, 6)}.${duoi}`;
  for (let lan = 0; ; lan++) {
    try { await goi(ten, { method: 'PUT', body: JSON.stringify({ message: 'Tải lên ' + ten, content: await sang64(blob) }) }); return ten; }
    catch (e) { if (e.ma !== 409 || lan >= 3) throw e; }
  }
}
async function xoaTep(ten) {
  if (!ten?.startsWith('tai-len/')) return;
  try { const { sha } = await goi(ten); await goi(ten, { method: 'DELETE', body: JSON.stringify({ message: 'Dọn ' + ten, sha }) }); }
  catch (e) { console.warn('Chưa dọn được', ten, e); }
}

/* Ảnh, video */
const thanhAnh = (nguon, w, h) => new Promise((ok, hong) => {
  const tl = Math.min(1, 1200 / Math.max(w, h)), c = document.createElement('canvas');
  c.width = Math.round(w * tl); c.height = Math.round(h * tl);
  const x = c.getContext('2d');
  x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
  x.drawImage(nguon, 0, 0, c.width, c.height);
  c.toBlob(b => b ? ok(b) : hong(new Error('Không nén được ảnh.')), 'image/jpeg', .84);
});
async function nenAnh(tep) {
  const b = await createImageBitmap(tep).catch(() => { throw new Error('Không đọc được ảnh này. Hãy dùng ảnh JPG, PNG hoặc WebP.'); });
  return thanhAnh(b, b.width, b.height);
}
async function khungHinh(tep) {
  const v = document.createElement('video'), url = URL.createObjectURL(tep);
  v.muted = true; v.playsInline = true; v.preload = 'auto';
  try {
    await new Promise((ok, hong) => {
      const loi = () => hong(new Error('Trình duyệt không mở được video này. Hãy đổi sang MP4 (H.264).'));
      setTimeout(loi, 20000);
      v.onerror = loi;
      v.onloadeddata = () => { v.onseeked = ok; v.currentTime = Math.min(1, (v.duration || 2) / 2); };
      v.src = url;
    });
    if (!v.videoWidth) throw new Error('Video này không có hình.');
    return await thanhAnh(v, v.videoWidth, v.videoHeight);
  } finally { URL.revokeObjectURL(url); }
}

/* Vẽ */
function ve() {
  $('ds-nhom').innerHTML = [...new Set(sp.map(p => p.nhom).filter(Boolean))].map(n => `<option value="${esc(n)}">`).join('');
  // File vừa tải lên phải chờ web cập nhật mới xem được, nên ảnh có thể trống trong khoảng một phút đầu.
  $('ds').innerHTML = (sp.some(p => p.mau) ? '<p style="margin-top:10px">Hàng mẫu chỉ hiện khi chạy thử trên máy, khách vào web không thấy. <button class="nhe" type="button" data-v="xoa-mau">Xóa hết hàng mẫu</button></p>' : '') +
    (sp.map(p => `<div class="dong" data-id="${esc(p.id)}"><img src="${esc(p.anh)}" alt=""><div><b>${esc(p.ten)}</b>${p.mau ? ' (mẫu)' : ''}${p.ghim ? ' (ghim)' : ''}${p.an ? ' (đang ẩn)' : ''}<br><a href="${esc(/^https:/i.test(p.link) ? p.link : '#')}" target="_blank" rel="noopener">${esc(p.link)}</a></div>
    <div class="viec"><button type="button" data-v="sua">Sửa</button><button type="button" data-v="dau">Lên đầu</button><button type="button" data-v="an">${p.an ? 'Hiện' : 'Ẩn'}</button><button type="button" data-v="xoa">Xóa</button></div></div>`).join('') || '<p>Chưa có món nào. Thêm món đầu tiên ở khung phía trên.</p>');
  $('ds-phim').innerHTML = phim.map(v => {
    const an = cd.anVideo?.includes(v.id);
    return `<div class="dong" data-id="${esc(v.id)}"><img src="https://i.ytimg.com/vi/${esc(v.id)}/default.jpg" alt=""><div>${esc(v.tieuDe)}${an ? ' (đang ẩn)' : ''}</div><div class="viec"><button type="button">${an ? 'Hiện' : 'Ẩn'}</button></div></div>`;
  }).join('') || '<p>Chưa lấy được phim nào.</p>';
}
function veCaiDat() { for (const k of ['tieuDe', 'loiChao', 'tieuDeUngHo', 'loiUngHo']) $(k).value = cd[k] ?? '';
  $('o-fb').innerHTML = cd.kenh.map(k => `<label for="fb-${esc(k.ma)}">Page Facebook ${esc(k.ten)}<input id="fb-${esc(k.ma)}" type="url" pattern="https://([\\w\\-]+\\.)?facebook\\.com/.+" title="Link Page, bắt đầu bằng https://www.facebook.com/" placeholder="https://www.facebook.com/..." value="${esc(k.fb)}"></label>`).join('');
}

function datAnh(ds) {
  for (const a of anhChon) if (a.url && !ds.includes(a)) URL.revokeObjectURL(a.url);
  anhChon = ds;
  $('xem').innerHTML = ds.map((a, i) => `<figure><img src="${esc(a.url ?? a.duong)}" alt="Ảnh ${i + 1}">${i ? `<button class="nhe" type="button" data-bia="${i}">Làm ảnh bìa</button>` : '<figcaption>Ảnh bìa</figcaption>'}<button class="nhe" type="button" data-bo="${i}">Bỏ ảnh</button></figure>`).join('');
}

function moSua(p) {
  dangSua = p?.id ?? null;
  $('f-sp').reset();
  $('td-form').textContent = p ? 'Sửa món hàng' : 'Thêm món hàng';
  $('luu').textContent = p ? 'Lưu thay đổi' : 'Đăng lên quầy';
  $('huy').hidden = !p;
  $('o-bo-video').hidden = !p?.video;
  datAnh(cacAnh(p).map(duong => ({ duong })));
  if (p) {
    for (const [id, k] of [['link', 'link'], ['ten', 'ten'], ['gia', 'gia'], ['nhom', 'nhom'], ['mo-ta', 'moTa']]) $(id).value = p[k] ?? '';
    $('ghim').checked = !!p.ghim;
    $('td-form').scrollIntoView({ block: 'center' });
  }
}

// Khóa nút trong lúc ghi để không bấm đúp thành hai món.
async function lam(viec, xong) {
  const nut = [...document.querySelectorAll('#lam button')];
  nut.forEach(b => b.disabled = true);
  bao('Đang lưu...');
  try {
    await viec();
    ve();
    bao(xong + (thuTrenMay ? '' : ' Web cập nhật sau khoảng một, hai phút.'));
  } catch (e) { console.error(e); bao(e instanceof TypeError ? 'Mất kết nối, chưa lưu được. Kiểm tra mạng rồi thử lại.' : e.message, true); }
  finally { document.querySelectorAll('#lam button').forEach(b => b.disabled = false); }
}

/* Sự kiện */
$('f-anh').onchange = () => {
  const ds = [...anhChon, ...[...$('f-anh').files].map(tep => ({ tep, url: URL.createObjectURL(tep) }))];
  $('f-anh').value = ''; // để chọn thêm lần nữa được, ảnh đã chọn nằm trong anhChon
  bao(ds.length > TOI_DA ? `Mỗi món tối đa ${TOI_DA} ảnh, đã giữ ${TOI_DA} ảnh đầu.` : '');
  datAnh(ds.slice(0, TOI_DA));
};
$('xem').onclick = e => {
  const { bia, bo } = e.target.dataset;
  if (bia) datAnh([anhChon[bia], ...anhChon.filter((_, i) => i !== +bia)]);
  if (bo) datAnh(anhChon.filter((_, i) => i !== +bo));
};
$('huy').onclick = () => moSua(null);

$('f-sp').onsubmit = e => {
  e.preventDefault();
  const link = $('link').value.trim();
  let host = '';
  try { const u = new URL(link); if (u.protocol === 'https:') host = u.hostname; } catch { /* báo bên dưới */ }
  if (!host) return bao('Link phải bắt đầu bằng https://', true);
  if (!/(^|\.)(shopee\.vn|shope\.ee|shp\.ee)$/.test(host) && !confirm(`Link này dẫn tới ${host}, không phải Shopee. Vẫn đăng?`)) return;
  const dsAnh = anhChon, tVideo = $('f-video').files[0], cu = sp.find(p => p.id === dangSua);
  if (!dsAnh.length && !tVideo && (!cu?.video || $('bo-video').checked)) return bao('Chọn giúp một ảnh hoặc một video cho món hàng.', true);
  if (tVideo && tVideo.size > 25 * MB) return bao(`Video nặng ${Math.ceil(tVideo.size / MB)} MB, tối đa 25 MB. Hãy cắt ngắn hoặc nén lại.`, true);
  lam(async () => {
    const moi = { ten: $('ten').value.trim(), link, gia: $('gia').value.trim(), nhom: $('nhom').value.trim(), moTa: $('mo-ta').value.trim(), ghim: $('ghim').checked };
    // Đọc và nén hết trước khi tải, để một ảnh hỏng không làm món hàng lên nửa chừng.
    const blob = [];
    for (const a of dsAnh) blob.push(a.tep ? await nenAnh(a.tep) : null);
    const bKhung = tVideo ? await khungHinh(tVideo) : null;
    const duong = [];
    for (const [i, a] of dsAnh.entries()) {
      if (a.tep) bao(`Đang lưu... ảnh ${i + 1}/${dsAnh.length}`);
      duong.push(a.duong ?? await taiLen(blob[i], 'jpg'));
    }
    if (tVideo) bao('Đang lưu... video');
    // Chỉ có video thì lấy một khung hình làm bìa.
    if (!duong.length && bKhung) duong.push(await taiLen(bKhung, 'jpg'));
    moi.anh = duong[0] ?? '';
    moi.them = duong.slice(1);
    const bo = cacAnh(cu).filter(x => !duong.includes(x));
    if (tVideo) { moi.video = await taiLen(tVideo, { 'video/webm': 'webm', 'video/quicktime': 'mov' }[tVideo.type] ?? 'mp4'); bo.push(cu?.video); }
    else if ($('bo-video').checked) { moi.video = ''; bo.push(cu?.video); }
    const id = dangSua ?? crypto.randomUUID();
    sp = await suaJson('san-pham.json', ds => ds.some(p => p.id === id)
      ? ds.map(p => p.id === id ? { ...p, ...moi, mau: undefined } : p)
      : [{ id, video: '', ...moi }, ...ds], 'Đăng hàng: ' + moi.ten);
    for (const t of bo) await xoaTep(t);
    moSua(null);
  }, dangSua ? 'Đã lưu món hàng.' : 'Đã đăng lên quầy.');
};

$('ds').onclick = e => {
  const v = e.target.dataset?.v;
  if (!v) return;
  if (v === 'xoa-mau') return confirm('Xóa hết hàng mẫu?') && lam(async () => { sp = await suaJson('san-pham.json', ds => ds.filter(p => !p.mau), 'Xóa hàng mẫu'); }, 'Đã xóa hàng mẫu.');
  const p = sp.find(x => x.id === e.target.closest('.dong').dataset.id);
  if (v === 'sua') return moSua(p);
  if (v === 'xoa') return confirm(`Xóa "${p.ten}" khỏi quầy?`) && lam(async () => {
    sp = await suaJson('san-pham.json', ds => ds.filter(x => x.id !== p.id), 'Xóa hàng: ' + p.ten);
    for (const t of [...cacAnh(p), p.video]) await xoaTep(t);
    if (dangSua === p.id) moSua(null);
  }, 'Đã xóa.');
  if (v === 'an') return lam(async () => { sp = await suaJson('san-pham.json', ds => ds.map(x => x.id === p.id ? { ...x, an: !p.an } : x), 'Ẩn/hiện: ' + p.ten); }, p.an ? 'Đã hiện lại.' : 'Đã ẩn.');
  if (v === 'dau') return lam(async () => { sp = await suaJson('san-pham.json', ds => [...ds.filter(x => x.id === p.id), ...ds.filter(x => x.id !== p.id)], 'Đưa lên đầu: ' + p.ten); }, 'Đã đưa lên đầu.');
};

$('f-cd').onsubmit = e => {
  e.preventDefault();
  const moi = Object.fromEntries(['tieuDe', 'loiChao', 'tieuDeUngHo', 'loiUngHo'].map(k => [k, $(k).value.trim()]));
  const fb = Object.fromEntries(cd.kenh.map(k => [k.ma, $('fb-' + k.ma).value.trim()]));
  lam(async () => { cd = await suaJson('cai-dat.json', c => ({ ...c, ...moi, kenh: c.kenh.map(k => ({ ...k, fb: fb[k.ma] ?? k.fb })) }), 'Sửa lời mời'); }, 'Đã lưu.');
};
$('ds-phim').onclick = e => {
  if (e.target.tagName !== 'BUTTON') return;
  const id = e.target.closest('.dong').dataset.id, an = cd.anVideo?.includes(id);
  lam(async () => { cd = await suaJson('cai-dat.json', c => ({ ...c, anVideo: an ? c.anVideo.filter(x => x !== id) : [...new Set([...(c.anVideo ?? []), id])] }), 'Ẩn/hiện phim'); }, an ? 'Phim đã hiện lại.' : 'Đã ẩn phim.');
};

// Mỗi lần kho có thay đổi, GitHub tự lấy phim mới rồi đăng web, nên chỉ cần ghi lại giờ bấm.
$('lay-phim').onclick = () => lam(async () => { cd = await suaJson('cai-dat.json', c => ({ ...c, goiPhim: new Date().toISOString() }), 'Lấy phim mới'); }, 'Đã gọi lấy phim mới.');

/* Đăng nhập */
async function vao() {
  const [a, b, c] = await Promise.all(['san-pham.json', 'cai-dat.json', 'video.json'].map(docJson));
  sp = a.du; cd = b.du; phim = c.du;
  $('dang-nhap').hidden = true; $('lam').hidden = false; $('thoat').hidden = thuTrenMay;
  ve(); veCaiDat();
  bao(thuTrenMay ? 'Đang chạy thử trên máy này. Hàng đăng ở đây chưa lên mạng.' : '');
}
$('f-dn').onsubmit = async e => {
  e.preventDefault();
  kho = $('kho').value.trim(); ma = $('ma').value.trim();
  bao('Đang vào...');
  try { await vao(); localStorage.setItem('quan', JSON.stringify({ kho, ma })); }
  catch (l) { bao(l instanceof TypeError ? 'Không kết nối được GitHub.' : l.message, true); }
};
$('thoat').onclick = () => { localStorage.removeItem('quan'); location.reload(); };

const nho = JSON.parse(localStorage.getItem('quan') ?? 'null');
if (thuTrenMay || nho) {
  ({ kho, ma } = thuTrenMay ? { kho: 'thu/thu', ma: 'thu' } : nho);
  try { await vao(); } catch (e) { bao(e.message, true); $('dang-nhap').hidden = thuTrenMay; $('kho').value = kho; }
} else {
  $('dang-nhap').hidden = false;
  const m = location.hostname.match(/^([\w-]+)\.github\.io$/);
  if (m) $('kho').value = m[1] + '/' + (location.pathname.split('/').slice(1, -1)[0] || location.hostname);
}
