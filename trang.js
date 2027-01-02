const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const anToan = u => /^https:\/\//i.test(u) ? u : '#';
const layJson = async ten => {
  const r = await fetch('du-lieu/' + ten, { cache: 'no-cache' });
  if (!r.ok) throw new Error(ten + ' ' + r.status);
  return r.json();
};
const thuTrenMay = ['localhost', '127.0.0.1'].includes(location.hostname);

const [cd, sp, vd, fb] = await Promise.all(['cai-dat.json', 'san-pham.json', 'video.json', 'facebook.json'].map(t =>
  layJson(t).catch(e => (console.error(e), null))));

/* Lời chào, lời mời */
if (cd) for (const [id, khoa] of [['tieu-de', 'tieuDe'], ['loi-chao', 'loiChao'], ['tieu-de-ung-ho', 'tieuDeUngHo'], ['loi-ung-ho', 'loiUngHo']])
  if (cd[khoa]) $(id).textContent = cd[khoa];

/* Phim */
const kenh = cd?.kenh ?? [];
// Bỏ hashtag và đuôi "| Tên kênh" cho tên phim dễ đọc.
const gonTen = s => s.replace(/\s*#[\p{L}\p{N}_]+/gu, '').replace(/\s*\|\s*Chuyện[^|]*$/u, '').trim() || s;
const phim = (vd ?? []).filter(v => !cd?.anVideo?.includes(v.id)).map(v => ({ ...v, tieuDe: gonTen(v.tieuDe) }));
const NGAY = 864e5;
const baoLau = iso => {
  const n = Math.floor((Date.now() - new Date(iso)) / NGAY);
  if (n < 1) return 'Hôm nay';
  if (n < 7) return n + ' ngày trước';
  if (n < 30) return Math.floor(n / 7) + ' tuần trước';
  if (n < 365) return Math.floor(n / 30) + ' tháng trước';
  return Math.floor(n / 365) + ' năm trước';
};
const laMoi = v => Date.now() - new Date(v.ngay) < 7 * NGAY;
const linkPhim = v => 'https://www.youtube.com/watch?v=' + encodeURIComponent(v.id);
const bia = v => `<span class="bia"><img src="https://i.ytimg.com/vi/${esc(v.id)}/mqdefault.jpg" alt="" loading="lazy"></span>`;
const nhanMoi = (v, chu) => laMoi(v) ? `<b class="moi">${chu}</b>` : '';
const tenKenh = v => kenh.find(k => k.ma === v.kenh)?.ten ?? '';
const moTab = 'target="_blank" rel="noopener"';

const dong = (url, hinh, v, phu) => `<a class="the-nho" href="${esc(url)}" ${moTab}>${hinh}<span><span class="ten-phim">${esc(v.tieuDe)}</span><span class="phu-chu">${nhanMoi(v, 'Mới')}${phu ? esc(phu) + ', ' + baoLau(v.ngay).toLowerCase() : baoLau(v.ngay)}</span></span></a>`;
const dongPhim = (v, phu) => dong(linkPhim(v), bia(v), v, phu);
const dongBai = b => dong(anToan(b.link), `<span class="bia"><img src="${esc(b.anh)}" alt="" loading="lazy"></span>`, { ...b, tieuDe: gonTen(b.tieuDe) });

if (phim.length) {
  const dau = phim[0];
  $('tin').href = linkPhim(dau);
  $('tin').target = '_blank';
  $('tin').rel = 'noopener';
  $('tin-chu').textContent = dau.tieuDe;
  // Mỗi kênh một phim mới nhất, để gọn cạnh lời mời mua hàng.
  $('phim-moi').innerHTML = kenh.map(k => phim.find(v => v.kenh === k.ma)).filter(Boolean)
    .sort((a, b) => b.ngay.localeCompare(a.ngay)).map(v => dongPhim(v, tenKenh(v))).join('');
}

const laPage = u => /^https:\/\/([\w-]+\.)?facebook\.com\/./i.test(u ?? '');
$('cac-kenh').innerHTML = kenh.map(k => {
  const ds = phim.filter(v => v.kenh === k.ma).slice(0, 3);
  // Bài trên Page do cong-cu/lay-facebook.mjs lấy về
  const bai = laPage(k.fb) ? (fb ?? []).filter(b => b.kenh === k.ma).slice(0, 2) : [];
  return `<div><div class="ten-kenh"><img src="${esc(k.anh)}" alt="" width="40" height="40" loading="lazy"><h3>${esc(k.ten)}</h3>
    <a href="https://www.youtube.com/${encodeURI(k.diaChi)}?sub_confirmation=1" ${moTab}>YouTube</a>${laPage(k.fb) ? `<a href="${esc(k.fb)}" ${moTab}>Facebook</a>` : ''}</div>
    <div class="ds-nho">${ds.map(v => dongPhim(v)).join('')}</div>
    ${bai.length ? `<h4>Trên Facebook</h4><div class="ds-nho">${bai.map(b => dongBai(b)).join('')}</div>` : ''}</div>`;
}).join('');

/* Đổi chữ giá ra số: "89.000đ", "89k", "1,2 triệu", "1tr2". Không đọc được thì coi như 0. */
const soTien = s => {
  const m = String(s ?? '').toLowerCase().match(/(\d[\d.,]*)\s*(triệu|tr|k|nghìn|ngàn)?(\d)?/);
  if (!m) return 0;
  const le = () => parseFloat(m[1].replace(',', '.'));
  if (/^tr/.test(m[2] ?? '')) return (le() + (m[3] ? m[3] / 10 : 0)) * 1e6;
  if (m[2]) return le() * 1e3;
  return +m[1].replace(/\D/g, '');
};

/* Quầy hàng. Hàng mẫu chỉ hiện khi chạy thử trên máy. */
const hang = (sp ?? []).filter(p => !p.an && (!p.mau || thuTrenMay))
  .sort((a, b) => !!b.ghim - !!a.ghim || soTien(b.gia) - soTien(a.gia)); // ghim trước, rồi giá cao xuống thấp
const nhom = [...new Set(hang.map(p => p.nhom).filter(Boolean))];
let chon = '';

function veHang() {
  $('loc').hidden = nhom.length < 2;
  $('loc').innerHTML = ['', ...nhom].map(n => `<button type="button" data-n="${esc(n)}" aria-pressed="${n === chon}">${esc(n || 'Tất cả')}</button>`).join('');
  const ds = hang.filter(p => !chon || p.nhom === chon);
  $('hang').innerHTML = ds.map((p, i) => {
    const nhan = p.mau ? 'Hàng mẫu' : p.ghim ? 'Quán chọn' : '';
    const link = `href="${esc(anToan(p.link))}" target="_blank" rel="sponsored nofollow noopener"`;
    const oAnh = a => `<a ${link} tabindex="-1" aria-hidden="true"><img src="${esc(a)}" alt="" loading="lazy"></a>`;
    // Có video thì video đứng đầu, ảnh bìa làm hình chờ của video.
    const o = [p.video
      ? `<div class="o-video"><video src="${esc(p.video)}" ${p.anh ? `poster="${esc(p.anh)}"` : ''} playsinline preload="none" aria-label="Video ${esc(p.ten)}"></video><button class="phat" type="button" aria-label="Xem video ${esc(p.ten)}"></button></div>`
      : oAnh(p.anh), ...(p.them ?? []).map(oAnh)];
    const hinh = `<div class="cuon">${o.join('')}</div>` + (o.length > 1
      ? `<button class="lat truoc" type="button" data-huong="-1" aria-label="Ảnh trước của ${esc(p.ten)}" hidden></button><button class="lat sau" type="button" data-huong="1" aria-label="Ảnh sau của ${esc(p.ten)}"></button><span class="dem">1/${o.length}</span>` : '');
    return `<article class="mon" style="--tt:${i % 6}"><div class="hinh">${hinh}${nhan ? `<span class="nhan">${nhan}</span>` : ''}</div>
      <div class="chu"><h3>${esc(p.ten)}</h3>${p.moTa ? `<p class="mo-ta">${esc(p.moTa)}</p>` : ''}${p.gia ? `<p class="gia">${esc(p.gia)}</p>` : ''}
      <span class="cach"></span><a class="nut" ${link} aria-label="Mua ${esc(p.ten)} trên Shopee">Mua ngay</a></div></article>`;
  }).join('') || `<p class="trong">${sp ? 'Quán đang bày hàng, mời bà con quay lại sau ít hôm.' : 'Chưa tải được quầy hàng. Bà con thử tải lại trang giúp quán nhé.'}</p>`;
}
/* Vuốt hoặc bấm mũi tên để xem các ảnh của món hàng */
$('hang').addEventListener('click', e => {
  const phat = e.target.closest('.phat');
  if (phat) {
    const v = phat.previousElementSibling;
    for (const k of document.querySelectorAll('#hang video')) if (k !== v) k.pause();
    phat.hidden = true;
    v.controls = true;
    v.focus();
    return v.play().catch(l => console.warn('Chưa phát được video', l));
  }
  const b = e.target.closest('.lat');
  if (!b) return;
  const c = b.parentElement.querySelector('.cuon');
  c.scrollTo({ left: (Math.round(c.scrollLeft / c.clientWidth) + +b.dataset.huong) * c.clientWidth });
});
$('hang').addEventListener('scroll', e => {
  const c = e.target, h = c.parentElement, dem = h?.querySelector('.dem');
  if (!dem) return;
  const i = Math.round(c.scrollLeft / c.clientWidth), n = c.children.length;
  dem.textContent = `${i + 1}/${n}`;
  h.querySelector('.truoc').hidden = i === 0;
  h.querySelector('.sau').hidden = i === n - 1;
  if (i) c.querySelector('video')?.pause();
}, true);
$('loc').addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  chon = b.dataset.n;
  veHang();
  [...$('loc').children].find(x => x.dataset.n === chon)?.focus();
});
veHang();

/* Thẻ ngang: mỗi 5 giây đổi 5 món, hết thì quay lại từ đầu */
const MOI_LUOT = 5, NHIP = 5000;
if (hang.length) {
  const o = $('nam-mon'), nut = $('dung');
  let dau = 0, dangDung = false, dangXem = false;
  const luot = tu => Array.from({ length: Math.min(MOI_LUOT, hang.length) }, (_, i) => hang[(tu + i) % hang.length]);
  const ve = () => {
    o.innerHTML = luot(dau).map(p => `<a href="${esc(anToan(p.link))}" target="_blank" rel="sponsored nofollow noopener" aria-label="Mua ${esc(p.ten)} trên Shopee"><img src="${esc(p.anh)}" alt=""><span><b>${esc(p.ten)}</b><i>${esc(p.gia || 'Mua')}</i></span></a>`).join('');
    // Tải trước ảnh của lượt sau để lúc đổi không bị chớp trắng.
    if (hang.length > MOI_LUOT) for (const p of luot(dau + MOI_LUOT)) new Image().src = p.anh;
  };
  o.style.setProperty('--so', Math.min(MOI_LUOT, hang.length));
  ve();
  $('the-ngang').hidden = false;
  if (hang.length > MOI_LUOT) {
    nut.hidden = false;
    nut.onclick = () => {
      dangDung = !dangDung;
      nut.classList.toggle('chay', dangDung);
      nut.setAttribute('aria-label', dangDung ? 'Đổi hàng tiếp' : 'Dừng đổi hàng');
    };
    // Khách đang rê chuột hoặc chọn món thì đứng yên để không bấm nhầm.
    o.addEventListener('pointerenter', e => { dangXem = e.pointerType === 'mouse'; });
    o.addEventListener('pointerleave', () => { dangXem = false; });
    setInterval(() => {
      if (dangDung || dangXem || document.hidden || o.contains(document.activeElement)) return;
      dau = (dau + MOI_LUOT) % hang.length;
      ve();
    }, NHIP);
  }
}

/* Chia sẻ */
$('chia-se').addEventListener('click', async () => {
  const url = location.origin + location.pathname;
  try {
    if (navigator.share) await navigator.share({ title: document.title, url });
    else { await navigator.clipboard.writeText(url); $('bao').textContent = 'Đã chép link, bà con dán gửi cho người quen nhé.'; }
  } catch (e) {
    if (e.name !== 'AbortError') $('bao').textContent = 'Bà con chép link này giúp quán: ' + url;
  }
});

// Mở thẳng link có #quay, #ung-ho... thì cuộn lại sau khi nội dung đã vẽ xong.
if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: 'instant' });
