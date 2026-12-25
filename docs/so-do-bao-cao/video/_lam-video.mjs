// Tác dụng: Dựng video thuyết minh cho một sơ đồ từ kịch bản trong kich-ban/: đọc lời bằng giọng Việt
//   (_giong-doc.mjs), dựng trang HTML 1920x1080 có window.seek(t) (sơ đồ thật + camera zoom vào phần đang nói,
//   chấm chạy theo mũi tên, lời thuyết minh, đoạn code trích nguyên văn từ dự án, nhãn kết luận), rồi quay thành
//   MP4 bằng seek2mp4 và ghép tiếng. Dùng: node _lam-video.mjs kich-ban/H3-10-buoi-phong-van.mjs [--chi-trang]
//   --chi-trang: chỉ sinh HTML + WAV (xem thử trong trình duyệt, chưa quay).
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { SAMPLE_RATE, pcmToWav, speak, wavPcm } from './_giong-doc.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const SO_DO = resolve(HERE, '..');
const WORKSPACE = resolve(HERE, '../../../..');
const OUT = join(HERE, 'out');
const FPS = 30;
const LEAD = 0.45; // giây im lặng trước lời của mỗi bước
const TAIL = 0.85; // giây im lặng sau lời
const SEEK2MP4 = 'seek2mp4@0.2.9';

const KET = {
  khop: { chu: 'KHỚP VỚI CODE', mau: '#2B8A3E' },
  'mot-phan': { chu: 'KHỚP MỘT PHẦN', mau: '#D9480F' },
  sai: { chu: 'SƠ ĐỒ CHƯA ĐÚNG', mau: '#C92A2A' },
  'chua-co': { chu: 'CODE CHƯA LÀM', mau: '#5F3DC4' },
};

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function findFfmpeg() {
  if (process.env.SEEK2MP4_FFMPEG) return process.env.SEEK2MP4_FFMPEG;
  const base = join(process.env.LOCALAPPDATA ?? '', 'Microsoft/WinGet/Packages');
  if (existsSync(base)) {
    for (const pkg of readdirSync(base).filter((d) => d.startsWith('Gyan.FFmpeg'))) {
      for (const sub of readdirSync(join(base, pkg))) {
        const exe = join(base, pkg, sub, 'bin', 'ffmpeg.exe');
        if (existsSync(exe)) return exe;
      }
    }
  }
  return 'ffmpeg';
}

/** Khung bên phải của một bước: nhãn kết luận, lời thuyết minh, code hoặc bảng. */
function panelHtml(b) {
  const parts = [];
  if (b.ket) {
    const k = KET[b.ket];
    parts.push(`<div class="ket" style="background:${k.mau}">${k.chu}${b.loi ? ` <span class="loi">${esc(b.loi)}</span>` : ''}</div>`);
  }
  parts.push(`<div class="noi">${esc(b.chu ?? b.noi)}</div>`);
  if (b.code) {
    const file = resolve(WORKSPACE, b.code.file);
    const lines = readFileSync(file, 'utf8').split(/\r?\n/).slice(b.code.tu - 1, b.code.den);
    const indent = Math.min(...lines.filter((l) => l.trim()).map((l) => l.match(/^ */)[0].length));
    const rows = lines
      .map((l, i) => `<div class="l"><span class="ln">${b.code.tu + i}</span><span class="c">${esc(l.slice(indent)) || ' '}</span></div>`)
      .join('');
    parts.push(`<div class="code"><div class="f">${esc(b.code.file)} · dòng ${b.code.tu}–${b.code.den}</div>${rows}</div>`);
  }
  if (b.bang) {
    const rows = b.bang
      .map(([viec, ket, loi]) => {
        const k = KET[ket];
        return `<tr><td>${esc(viec)}</td><td><span class="dot" style="background:${k.mau}"></span>${k.chu}${loi ? ` · ${esc(loi)}` : ''}</td></tr>`;
      })
      .join('');
    parts.push(`<table class="bang">${rows}</table>`);
  }
  return parts.join('');
}

function cleanSvg(svg) {
  return svg
    .replace(/<\?xml[^>]*\?>/, '')
    .replace(/preserveAspectRatio="none"/, 'preserveAspectRatio="xMidYMid meet"');
}

const PAGE_JS = String.raw`
const DATA = JSON.parse(document.getElementById('data').textContent);
const STAGE_W = 1000, STAGE_H = 930, PAD = 70, MAX_ZOOM = 1.3, CAM_T = 0.9;
const svg = document.querySelector('#cam svg');
const NS = 'http://www.w3.org/2000/svg';
const cam = document.getElementById('cam');
const side = document.getElementById('side');
const bar = document.getElementById('bar');
const foot = document.getElementById('foot');
const phan = document.getElementById('phan');
const VB = svg.viewBox.baseVal;
const W = VB.width, H = VB.height, VX = VB.x, VY = VB.y;
svg.setAttribute('width', W); svg.setAttribute('height', H);
svg.style.width = W + 'px'; svg.style.height = H + 'px';

// PlantUML vẽ trạng thái không có dòng mô tả thành rect + chữ đậm rời, không bọc nhóm: bọc lại để làm nổi bật / làm mờ
// được; tên tra cứu là chữ hiển thị (ví dụ 'Đã chấm').
svg.querySelectorAll('text[font-weight="700"]').forEach((t) => {
  if (t.closest('g.entity, g.cluster, g.link, g.start_entity, g.end_entity, g.legend')) return;
  const r = t.previousElementSibling;
  if (!r || r.tagName !== 'rect') return;
  const g = document.createElementNS(NS, 'g');
  g.setAttribute('class', 'entity');
  g.setAttribute('data-qualified-name', t.textContent.trim());
  r.before(g); g.append(r, t);
});

// Ánh xạ tên trong kịch bản -> phần tử SVG. Nút: tên PlantUML (đủ hoặc phần sau dấu chấm của trạng thái lồng),
// hoặc chữ in đậm đầu tiên trong nút. Mũi tên: 'NGUỒN>ĐÍCH' lấy từ chú thích <!--link A to B--> ngay trước nhóm;
// '*' điểm đầu, '$' điểm kết thúc, '#2' mũi tên thứ hai cùng cặp.
const entName = {}; const nodes = {}; const links = {};
const addNode = (n, g) => { if (n) (nodes[n] ??= []).includes(g) || nodes[n].push(g); };
svg.querySelectorAll('g.entity, g.start_entity, g.end_entity, g.cluster').forEach((g) => {
  const n = g.classList.contains('start_entity') ? '*' : g.classList.contains('end_entity') ? '$' : g.dataset.qualifiedName;
  entName[g.id] = n;
  addNode(n, g);
  if (n && n.includes('.')) addNode(n.split('.').pop(), g);
  // Package của ERD tổng quan có tên tiếng Việt bị PlantUML đổi dấu thành '.', và tiêu đề không in đậm:
  // gọi bằng chữ đầu tiên của nhóm.
  const title = g.querySelector('text[font-weight="700"], text[font-weight="bold"]')
    ?? (g.classList.contains('cluster') ? g.querySelector('text') : null);
  if (title) addNode(title.textContent.trim(), g);
});
const endName = (s) => (s === '*start*' ? '*' : s === '*end*' ? '$' : s);
svg.querySelectorAll('g.link').forEach((g) => {
  let c = g.previousSibling;
  while (c && c.nodeType === 3) c = c.previousSibling;
  const m = c && c.nodeType === 8 ? /^link (\S+) to (\S+)$/.exec(c.data.trim()) : null;
  let key = m ? endName(m[1]) + '>' + endName(m[2])
    : entName[g.getAttribute('data-entity-1')] + '>' + entName[g.getAttribute('data-entity-2')];
  if (links[key]) { let i = 2; while (links[key + '#' + i]) i++; key = key + '#' + i; }
  links[key] = g;
});
const dimmable = [...svg.querySelectorAll('g.entity, g.start_entity, g.end_entity, g.link, g.cluster, g.lbl')];
// Nhãn «include»/«extend» của sơ đồ use case nằm ngoài nhóm đường nối, gắn bằng data-link.
const labelsOf = (g) => (g.id ? [...svg.querySelectorAll('g.lbl[data-link="' + g.id + '"]')] : []);
const overlay = document.createElementNS(NS, 'g');
svg.appendChild(overlay);

function need(map, key, kind) {
  const v = map[key];
  if (!v) throw new Error('Kịch bản nhắc tới ' + kind + ' không có trong sơ đồ: ' + key + ' (có: ' + Object.keys(map).join(', ') + ')');
  return v;
}
function union(boxes) {
  if (!boxes.length) return null;
  const x1 = Math.min(...boxes.map((b) => b.x)), y1 = Math.min(...boxes.map((b) => b.y));
  const x2 = Math.max(...boxes.map((b) => b.x + b.width)), y2 = Math.max(...boxes.map((b) => b.y + b.height));
  return { x: x1, y: y1, width: x2 - x1, height: y2 - y1 };
}
function camFor(box) {
  const fit = Math.min(STAGE_W / W, STAGE_H / H);
  if (!box) return { s: fit, x: (STAGE_W - W * fit) / 2, y: (STAGE_H - H * fit) / 2 };
  // Sơ đồ nhỏ (use case) vừa khung đã to hơn MAX_ZOOM: cho phóng thêm tới 1,5 lần mức vừa khung.
  let s = Math.min(STAGE_W / (box.width + 2 * PAD), STAGE_H / (box.height + 2 * PAD), Math.max(MAX_ZOOM, fit * 1.5));
  s = Math.max(s, fit);
  const cx = box.x - VX + box.width / 2, cy = box.y - VY + box.height / 2;
  let x = STAGE_W / 2 - cx * s, y = STAGE_H / 2 - cy * s;
  const sw = W * s, sh = H * s;
  x = sw <= STAGE_W ? (STAGE_W - sw) / 2 : Math.min(0, Math.max(STAGE_W - sw, x));
  y = sh <= STAGE_H ? (STAGE_H - sh) / 2 : Math.min(0, Math.max(STAGE_H - sh, y));
  return { s, x, y };
}

const steps = DATA.steps.map((st) => {
  const ns = (st.nut ?? []).flatMap((k) => need(nodes, k, 'trạng thái'));
  const ls = (st.duong ?? []).flatMap((k) => { const g = need(links, k, 'mũi tên'); return [g, ...labelsOf(g)]; });
  const run = st.chay ? need(links, st.chay, 'mũi tên').querySelector('path, line') : null;
  const box = union([...ns, ...ls].map((g) => g.getBBox()));
  // Làm nổi bật trạng thái lồng (cluster) thì các trạng thái con bên trong cũng không bị làm mờ.
  const keep = ns.filter((g) => g.classList.contains("cluster")).flatMap((c) =>
    [...svg.querySelectorAll("g.entity")].filter((e) => (e.dataset.qualifiedName ?? "").startsWith(c.dataset.qualifiedName + ".")));
  return { ...st, ns, ls, keep, run, runLen: run ? run.getTotalLength() : 0, cam: camFor(box) };
});

let shown = -1;
let token = null;
function apply(i) {
  shown = i;
  const st = steps[i];
  const focus = new Set([...st.ns, ...st.ls, ...st.keep]);
  dimmable.forEach((g) => g.classList.toggle('dim', focus.size > 0 && !focus.has(g)));
  overlay.replaceChildren();
  for (const g of st.ns) {
    const b = g.getBBox();
    const r = document.createElementNS(NS, 'rect');
    Object.entries({ x: b.x - 9, y: b.y - 9, width: b.width + 18, height: b.height + 18, rx: 12, class: 'hl' }).forEach(([k, v]) => r.setAttribute(k, v));
    overlay.appendChild(r);
  }
  for (const g of st.ls.filter((g) => g.classList.contains('link'))) {
    g.querySelectorAll('path, polygon, line').forEach((p) => {
      const c = p.cloneNode(false);
      c.removeAttribute('id'); c.removeAttribute('style');
      c.setAttribute('class', p.tagName === 'polygon' ? 'hla' : 'hlp');
      overlay.appendChild(c);
    });
  }
  token = null;
  if (st.run) {
    token = document.createElementNS(NS, 'circle');
    token.setAttribute('r', 11); token.setAttribute('class', 'tok');
    overlay.appendChild(token);
  }
  side.innerHTML = st.html;
  phan.textContent = st.phan;
  // Khung phải không được tràn: thu nhỏ code trước, rồi tới lời thuyết minh, cho tới khi vừa 930 px.
  const code = side.querySelector('.code'), noi = side.querySelector('.noi');
  let cf = 17.5, nf = 27;
  while (side.scrollHeight > side.clientHeight + 1 && (cf > 12 || nf > 21)) {
    if (code && cf > 12) code.style.fontSize = (cf -= 0.5) + 'px';
    else noi.style.fontSize = (nf -= 0.5) + 'px';
  }
}

const ease = (u) => (u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2);
const clamp = (u) => Math.max(0, Math.min(1, u));
const mmss = (s) => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');

window.seek = (t) => {
  let i = 0;
  while (i + 1 < steps.length && steps[i + 1].start <= t) i++;
  if (i !== shown) apply(i);
  const st = steps[i];
  const prev = steps[Math.max(0, i - 1)].cam;
  const u = i === 0 ? 1 : ease(clamp((t - st.start) / CAM_T));
  const c = { s: prev.s + (st.cam.s - prev.s) * u, x: prev.x + (st.cam.x - prev.x) * u, y: prev.y + (st.cam.y - prev.y) * u };
  cam.style.transform = 'translate(' + c.x + 'px,' + c.y + 'px) scale(' + c.s + ')';
  side.style.opacity = clamp((t - st.start) / 0.35);
  if (token) {
    const loop = 2.6, travel = 2.0;
    const k = clamp(((t - st.start) % loop) / travel);
    const p = st.run.getPointAtLength(ease(k) * st.runLen);
    token.setAttribute('cx', p.x); token.setAttribute('cy', p.y);
    token.style.opacity = k >= 1 ? 0.35 : 1;
  }
  bar.style.width = (t / DATA.total) * 1920 + 'px';
  foot.textContent = 'Bước ' + (i + 1) + ' / ' + steps.length + '   ·   ' + mmss(t) + ' / ' + mmss(DATA.total);
};
window.ready = document.fonts.ready.then(() => window.seek(0));
`;

function pageHtml(kb, svg, steps, total) {
  const data = JSON.stringify({ total, steps }).replace(/</g, '\\u003c');
  return `<!doctype html>
<html lang="vi"><head><meta charset="utf-8"><title>${esc(kb.ma)} ${esc(kb.ten)}</title>
<style>
html,body{margin:0;width:1920px;height:1080px;overflow:hidden;background:#F4F1EA;font-family:'Segoe UI',Arial,sans-serif;color:#1F2328}
#hdr{position:absolute;left:0;top:0;width:1920px;height:88px;background:#1F2328;color:#fff;display:flex;align-items:center;gap:22px;padding:0 40px;box-sizing:border-box}
#hdr .ma{font-size:30px;font-weight:700;color:#FFB570}
#hdr .ten{font-size:30px;font-weight:600}
#hdr .loai{font-size:22px;color:#C9CED6}
#phan{margin-left:auto;font-size:22px;padding:7px 18px;border:2px solid #FFB570;border-radius:6px;color:#FFB570}
#bar{position:absolute;left:0;top:88px;height:6px;width:0;background:#E8590C}
#stage{position:absolute;left:32px;top:116px;width:1000px;height:930px;background:#fff;border:1px solid #D6D1C6;border-radius:8px;overflow:hidden}
#cam{position:absolute;left:0;top:0;transform-origin:0 0}
#cam svg{display:block}
#side{position:absolute;left:1058px;top:116px;width:830px;height:930px;display:flex;flex-direction:column;gap:16px}
.ket{align-self:flex-start;font-size:23px;font-weight:700;padding:7px 16px;border-radius:6px;color:#fff;letter-spacing:.3px}
.ket .loi{margin-left:8px;padding:1px 9px;border-radius:4px;background:rgba(255,255,255,.25)}
.noi{font-size:27px;line-height:1.45;background:#fff;border:1px solid #D6D1C6;border-left:6px solid #E8590C;border-radius:8px;padding:18px 22px}
.code{background:#1F2328;color:#E6EDF3;border-radius:8px;padding:12px 16px 14px;font:17.5px/1.42 Consolas,monospace;overflow:hidden}
.code .f{color:#FFB570;font:600 17px 'Segoe UI',sans-serif;margin-bottom:8px}
.code .l{display:flex}
.code .ln{color:#7D8590;flex:0 0 44px;text-align:right;margin-right:14px}
.code .c{white-space:pre-wrap;overflow-wrap:anywhere;flex:1}
.bang{border-collapse:collapse;background:#fff;font-size:20px;width:100%;border:1px solid #D6D1C6}
.bang td{padding:7px 12px;border-bottom:1px solid #E7E3DA;vertical-align:top}
.bang td:last-child{white-space:nowrap;font-weight:600}
.dot{display:inline-block;width:12px;height:12px;border-radius:50%;margin-right:8px}
#foot{position:absolute;left:32px;top:1052px;font-size:18px;color:#6B6F76}
svg .dim{opacity:.16}
svg .hl{fill:none;stroke:#E8590C;stroke-width:5}
svg .hlp{fill:none;stroke:#E8590C;stroke-width:4.5}
svg .hla{fill:#E8590C;stroke:#E8590C;stroke-width:2}
svg .tok{fill:#E8590C;stroke:#fff;stroke-width:3.5}
</style></head><body>
<div id="hdr"><span class="ma">${esc(kb.ma)}</span><span class="ten">${esc(kb.ten)}</span><span class="loai">${esc(kb.loai)}</span><span id="phan"></span></div>
<div id="bar"></div>
<div id="stage"><div id="cam">${svg}</div></div>
<div id="side"></div>
<div id="foot"></div>
<script type="application/json" id="data">${data}</script>
<script>${PAGE_JS}</script>
</body></html>`;
}

async function build(file, onlyPage) {
  const kb = (await import(pathToFileURL(resolve(file)).href)).default;
  const slug = basename(file).replace(/\.mjs$/, '');
  const svg = cleanSvg(readFileSync(resolve(SO_DO, kb.svg), 'utf8'));
  mkdirSync(OUT, { recursive: true });

  let t = 0;
  const steps = [];
  const audio = [];
  for (const [i, b] of kb.buoc.entries()) {
    const a = await speak(b.noi);
    process.stdout.write(`  bước ${i + 1}/${kb.buoc.length}: ${a.seconds.toFixed(1)} s\n`);
    const dur = LEAD + a.seconds + TAIL;
    steps.push({ start: t, dur, phan: b.phan, nut: b.nut, duong: b.duong, chay: b.chay, html: panelHtml(b) });
    audio.push({ at: t + LEAD, file: a.file });
    t += dur;
  }
  const total = Math.ceil(t * FPS) / FPS;

  const pcm = Buffer.alloc(Math.ceil(total * SAMPLE_RATE) * 2);
  for (const a of audio) wavPcm(readFileSync(a.file)).copy(pcm, Math.round(a.at * SAMPLE_RATE) * 2);
  const wav = join(OUT, `${slug}.wav`);
  writeFileSync(wav, pcmToWav(pcm));
  const html = join(OUT, `${slug}.html`);
  writeFileSync(html, pageHtml(kb, svg, steps, total));
  console.log(`${kb.ma}: ${steps.length} bước, ${total.toFixed(1)} s → ${html}`);
  if (onlyPage) return;

  // seek2mp4 chỉ quay hình; tiếng ghép riêng bằng ffmpeg vì `--audio file.wav` làm trang treo lúc tải (23/12/2026).
  const ffmpeg = findFfmpeg();
  const silent = join(OUT, `${slug}.hinh.mp4`);
  const args = ['-y', SEEK2MP4, 'render', html, '-o', silent, '--width', '1920', '--height', '1080', '--fps', String(FPS),
    '--duration', total.toFixed(3), '--seek', 'custom', '--ffmpeg', ffmpeg, '--load-timeout', '120000',
    '--workers', process.env.VIDEO_WORKERS || '3']; // 8 tiến trình làm nghẽn máy 4 nhân (stream stalled)
  // Mặc định quay bằng CPU: trên máy chỉ có GPU Intel, đường GPU mất ngữ cảnh WebGL2 sau vài phút quay (23/12/2026),
  // còn CPU cùng tốc độ (~10 khung/giây) và ổn định. Máy có NVIDIA thì đặt VIDEO_BACKEND=native để nhanh hơn.
  const backend = process.env.VIDEO_BACKEND || 'cpu';
  const env = { ...process.env, SEEK2MP4_BACKEND: backend };
  // Laptop bật / tắt card NVIDIA theo chế độ nguồn: seek2mp4 thấy "GPU đổi" và đòi setup lại (mã 3), còn setup thì
  // đòi đặt Windows chạy Electron trên NVIDIA. Quay bằng CPU + mã hoá QSV không dùng NVIDIA nên bỏ bước kiểm đó.
  if (backend === 'cpu') env.SEEK2MP4_SKIP_SETUP_CHECK = '1';
  const r = spawnSync(process.platform === 'win32' ? 'npx.cmd' : 'npx', args, { stdio: 'inherit', shell: process.platform === 'win32', env });
  if (r.status !== 0) throw new Error(`seek2mp4 lỗi (mã ${r.status})`);

  const mp4 = join(OUT, `${slug}.mp4`);
  const m = spawnSync(ffmpeg, ['-v', 'error', '-y', '-i', silent, '-i', wav, '-map', '0:v', '-map', '1:a', '-c:v', 'copy',
    '-c:a', 'aac', '-b:a', '160k', '-shortest', '-movflags', '+faststart', mp4], { stdio: 'inherit' });
  if (m.status !== 0) throw new Error(`ffmpeg ghép tiếng lỗi (mã ${m.status})`);
  rmSync(silent);
  console.log(`  → ${mp4}`);
}

const files = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const onlyPage = process.argv.includes('--chi-trang');
if (!files.length) {
  console.error('Dùng: node _lam-video.mjs kich-ban/<file>.mjs [...] [--chi-trang]');
  process.exit(1);
}
for (const f of files) await build(f, onlyPage);
