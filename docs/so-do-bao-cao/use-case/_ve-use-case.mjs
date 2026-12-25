// Tác dụng: công cụ vẽ biểu đồ use case của báo cáo ĐATN với ĐƯỜNG NỐI THẲNG, toạ độ cố định.
//   Đọc các file đặc tả H3-*.mjs (toạ độ do người vẽ đặt), tự sinh out/*.svg (ký pháp UML 2.5: tác nhân
//   hình người, elip, khung hệ thống, «include»/«extend» nét đứt mũi tên mở, tổng quát hoá tam giác rỗng),
//   rồi chụp out/*.png 150 dpi bằng Chrome/Edge chạy ngầm. Độ rộng chữ đo từ bảng số đo của phông
//   Times New Roman / Consolas trong C:/Windows/Fonts nên elip luôn vừa chữ tiếng Việt.
//   Sau khi vẽ, TỰ KIỂM TRA hình học, có lỗi thì báo và trả mã thoát 1:
//   - không có hai đường nối cắt hoặc chồng nét lên nhau; đầu mũi tên không đè nhau;
//   - không đường nối nào đi xuyên / sát (< 6 px) một hình không phải đầu mút của nó;
//   - nhãn «include»/«extend» nằm cạnh đường của nó, không đè lên đường;
//   - các hình không chồng nhau; use case và nhãn nằm trong khung, tác nhân nằm ngoài khung.
//   Cách chạy (trong thư mục này):  node _ve-use-case.mjs [lọc-tên]
//   Lý do không dùng PlantUML cho nhóm này: PlantUML tự bố cục nên đường nối luôn cong hoặc gấp khúc ở
//   mép khung (đã thử splines, polyline, ortho, ELK ngày 23/12/2026), không đạt yêu cầu "đường thẳng,
//   không chồng chéo, không uốn cong".

import { readdirSync, writeFileSync, readFileSync, mkdirSync, existsSync, rmSync } from 'node:fs';
import { join, dirname, basename } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';

const HERE = dirname(fileURLToPath(import.meta.url));
const OUT = join(HERE, 'out');

// Bảng màu theo profile "do-an-tot-nghiep" (giống _style.iuml)
const INK = '#2B2B2B';
const MUTED = '#4A4A4A';
const SOFT = '#5C5C5C';
const RULE = '#B0B0B0';
const FOCAL = '#111111';
const SERIF = "'Times New Roman', Times, serif";
const MONO = 'Consolas, monospace';
const LH = 16; // khoảng cách dòng của chữ 14 px

// ---------------------------------------------------------------- đo chữ từ file phông TrueType
function loadFont(file) {
  const b = readFileSync(join('C:/Windows/Fonts', file));
  const tables = {};
  for (let i = 0; i < b.readUInt16BE(4); i++) {
    const o = 12 + i * 16;
    tables[b.toString('ascii', o, o + 4)] = b.readUInt32BE(o + 8);
  }
  const upem = b.readUInt16BE(tables.head + 18);
  const numH = b.readUInt16BE(tables.hhea + 34);
  const c = tables.cmap;
  let sub = null;
  for (let i = 0; i < b.readUInt16BE(c + 2); i++) {
    const p = b.readUInt16BE(c + 4 + i * 8);
    const e = b.readUInt16BE(c + 6 + i * 8);
    const off = c + b.readUInt32BE(c + 8 + i * 8);
    const fmt = b.readUInt16BE(off);
    if (p === 3 && fmt === 12) sub = { fmt, off };
    else if (p === 3 && e === 1 && fmt === 4 && !sub) sub = { fmt, off };
  }
  const glyph = (cp) => {
    if (sub.fmt === 12) {
      const n = b.readUInt32BE(sub.off + 12);
      for (let i = 0; i < n; i++) {
        const g = sub.off + 16 + i * 12;
        const s = b.readUInt32BE(g);
        if (cp >= s && cp <= b.readUInt32BE(g + 4)) return b.readUInt32BE(g + 8) + cp - s;
      }
      return 0;
    }
    const seg2 = b.readUInt16BE(sub.off + 6);
    const ends = sub.off + 14;
    const starts = ends + seg2 + 2;
    const deltas = starts + seg2;
    const ranges = deltas + seg2;
    for (let i = 0; i < seg2 / 2; i++) {
      if (cp > b.readUInt16BE(ends + i * 2)) continue;
      const s = b.readUInt16BE(starts + i * 2);
      if (cp < s) return 0;
      const d = b.readInt16BE(deltas + i * 2);
      const ro = b.readUInt16BE(ranges + i * 2);
      if (!ro) return (cp + d) & 0xffff;
      const g = b.readUInt16BE(ranges + i * 2 + ro + 2 * (cp - s));
      return g ? (g + d) & 0xffff : 0;
    }
    return 0;
  };
  const adv = (g) => b.readUInt16BE(tables.hmtx + 4 * Math.min(g, numH - 1));
  return (text, size) => [...text.normalize('NFC')].reduce((w, ch) => w + adv(glyph(ch.codePointAt(0))), 0) * (size / upem);
}
const FONTS = {
  serif: loadFont('times.ttf'),
  serifBold: loadFont('timesbd.ttf'),
  serifBoldItalic: loadFont('timesbi.ttf'),
  mono: loadFont('consola.ttf'),
};

// ---------------------------------------------------------------- hình học
const sub2 = (a, b) => [a[0] - b[0], a[1] - b[1]];
const crossZ = (a, b) => a[0] * b[1] - a[1] * b[0];
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const unit = (a, b) => { const d = dist(a, b) || 1; return [(b[0] - a[0]) / d, (b[1] - a[1]) / d]; };
// Điểm trên biên elip theo hướng từ tâm tới p
function ellipseExit(e, p) {
  const dx = p[0] - e.cx;
  const dy = p[1] - e.cy;
  const t = 1 / Math.sqrt((dx / e.rx) ** 2 + (dy / e.ry) ** 2);
  return [e.cx + dx * t, e.cy + dy * t];
}
// Điểm đầu tiên đoạn p -> q (p ngoài, q trong elip) chạm biên elip
function lineEllipseEntry(p, q, e) {
  const d = sub2(q, p);
  const f = sub2(p, [e.cx, e.cy]);
  const A = (d[0] / e.rx) ** 2 + (d[1] / e.ry) ** 2;
  const B = 2 * ((f[0] * d[0]) / e.rx ** 2 + (f[1] * d[1]) / e.ry ** 2);
  const C = (f[0] / e.rx) ** 2 + (f[1] / e.ry) ** 2 - 1;
  const t = (-B - Math.sqrt(Math.max(0, B * B - 4 * A * C))) / (2 * A);
  return [p[0] + d[0] * t, p[1] + d[1] * t];
}
function segIntersection(p1, p2, p3, p4) {
  const r = sub2(p2, p1);
  const s = sub2(p4, p3);
  const den = crossZ(r, s);
  if (Math.abs(den) < 1e-9) return null;
  const t = crossZ(sub2(p3, p1), s) / den;
  const u = crossZ(sub2(p3, p1), r) / den;
  if (t < 0 || t > 1 || u < 0 || u > 1) return null;
  return [p1[0] + t * r[0], p1[1] + t * r[1]];
}
function segPointDistance(p, a, b) {
  const ab = sub2(b, a);
  const L2 = ab[0] ** 2 + ab[1] ** 2;
  const t = L2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * ab[0] + (p[1] - a[1]) * ab[1]) / L2)) : 0;
  return dist(p, [a[0] + t * ab[0], a[1] + t * ab[1]]);
}
function* samples(a, b, step = 1) {
  const n = Math.max(1, Math.ceil(dist(a, b) / step));
  for (let i = 0; i <= n; i++) yield [a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n];
}
const inEllipse = (p, s, m) => ((p[0] - s.cx) / (s.rx + m)) ** 2 + ((p[1] - s.cy) / (s.ry + m)) ** 2 < 1;
const inRect = (p, s, m) => p[0] > s.x1 - m && p[0] < s.x2 + m && p[1] > s.y1 - m && p[1] < s.y2 + m;
const inShape = (p, s, m) => (s.type === 'ellipse' ? inEllipse(p, s, m) : inRect(p, s, m));
function* outline(s, n = 120) {
  if (s.type === 'ellipse') {
    for (let i = 0; i < n; i++) {
      const t = (2 * Math.PI * i) / n;
      yield [s.cx + s.rx * Math.cos(t), s.cy + s.ry * Math.sin(t)];
    }
  } else {
    const c = [[s.x1, s.y1], [s.x2, s.y1], [s.x2, s.y2], [s.x1, s.y2]];
    for (let i = 0; i < 4; i++) yield* samples(c[i], c[(i + 1) % 4], 2);
  }
}
const shapesOverlap = (a, b, m) => [...outline(a)].some((p) => inShape(p, b, m)) || [...outline(b)].some((p) => inShape(p, a, m));
const bboxOf = (s) => (s.type === 'ellipse' ? { x1: s.cx - s.rx, x2: s.cx + s.rx, y1: s.cy - s.ry, y2: s.cy + s.ry } : s);

// ---------------------------------------------------------------- SVG
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const f1 = (n) => Number(n.toFixed(1));
// Khối chữ nhiều dòng căn giữa tại (cx, cy)
function textBlock(lines, cx, cy, { size = 14, lh = LH, family = SERIF, weight, style, fill = INK } = {}) {
  const first = cy - ((lines.length - 1) * lh) / 2 + size * 0.34;
  const attrs = [`font-family="${family}"`, `font-size="${size}"`, `fill="${fill}"`, 'text-anchor="middle"'];
  if (weight) attrs.push(`font-weight="${weight}"`);
  if (style) attrs.push(`font-style="${style}"`);
  const spans = lines.map((l, i) => `<tspan x="${f1(cx)}" y="${f1(first + i * lh)}">${esc(l)}</tspan>`).join('');
  return `<text ${attrs.join(' ')}>${spans}</text>`;
}

function build(name, spec) {
  const B = spec.boundary;
  const ents = {}; // thực thể có hình chướng ngại: use case (elip), tác nhân, nhãn, tên khung
  const parts = { boundary: [], lines: [], nodes: [], labels: [], actors: [] };

  // Khung hệ thống
  const boundary = { type: 'rect', x1: B.x, y1: B.y, x2: B.x + B.w, y2: B.y + B.h };
  parts.boundary.push(`<rect x="${B.x}" y="${B.y}" width="${B.w}" height="${B.h}" rx="8" fill="none" stroke="${RULE}" stroke-width="1"/>`);
  const tw = FONTS.serif(B.title, 13);
  ents.__title = { kind: 'title', shape: { type: 'rect', x1: B.x + B.w / 2 - tw / 2 - 3, x2: B.x + B.w / 2 + tw / 2 + 3, y1: B.y + 6, y2: B.y + 24 } };
  parts.labels.push(textBlock([B.title], B.x + B.w / 2, B.y + 15, { size: 13, fill: SOFT }));

  // Use case
  for (const [id, u] of Object.entries(spec.usecases)) {
    const lines = u.label.split('\n');
    const w = Math.max(...lines.map((l) => FONTS.serif(l, 14)));
    const h = lines.length * LH;
    const ry = h / 2 + 11;
    const rx = w / 2 / Math.sqrt(1 - (h / 2 / ry) ** 2) + 6;
    const e = { type: 'ellipse', cx: u.x, cy: u.y, rx, ry };
    ents[id] = { kind: 'usecase', shape: e };
    // Nhóm có class/id để video thuyết minh (../video/) tìm và làm nổi bật được; không đổi hình vẽ.
    parts.nodes.push(
      `<g class="entity" id="e-${id}" data-qualified-name="${id}">`,
      `<ellipse cx="${u.x}" cy="${u.y}" rx="${f1(rx)}" ry="${f1(ry)}" fill="#FFFFFF" stroke="${u.focal ? FOCAL : INK}" stroke-width="${u.focal ? 2.2 : 1}"/>`,
      textBlock(lines, u.x, u.y),
      '</g>',
    );
  }

  // Tác nhân: hình người (đầu tròn, thân, tay, chân) + tên in đậm; hệ thống ngoài có «system» phía trên
  const anchors = {};
  for (const [id, a] of Object.entries(spec.actors)) {
    const { x, y } = a;
    const lines = a.name.split('\n');
    const nameFont = a.abstract ? FONTS.serifBoldItalic : FONTS.serifBold;
    const nw = Math.max(...lines.map((l) => nameFont(l, 14)));
    const nameTop = y + 58;
    const nameBottom = nameTop + lines.length * LH;
    let shape = { type: 'rect', x1: Math.min(x - 13, x - nw / 2), x2: Math.max(x + 13, x + nw / 2), y1: y, y2: nameBottom };
    const g = [
      `<g class="entity" id="e-${id}" data-qualified-name="${id}">`,
      `<g stroke="${INK}" stroke-width="1.2" fill="none" stroke-linecap="round">`,
      `<circle cx="${x}" cy="${y + 8}" r="8" fill="#FFFFFF"/>`,
      `<path d="M${x},${y + 16} V${y + 38} M${x - 13},${y + 22} H${x + 13} M${x - 12},${y + 54} L${x},${y + 38} L${x + 12},${y + 54}"/>`,
      '</g>',
      textBlock(lines, x, nameTop + (lines.length * LH) / 2, { weight: 'bold', style: a.abstract ? 'italic' : undefined }),
    ];
    if (a.system) {
      const sw = FONTS.mono('«system»', 11);
      g.push(textBlock(['«system»'], x, y - 9, { size: 11, family: MONO, fill: SOFT }));
      shape = { ...shape, x1: Math.min(shape.x1, x - sw / 2), x2: Math.max(shape.x2, x + sw / 2), y1: y - 17 };
    }
    g.push('</g>');
    parts.actors.push(...g);
    ents[id] = { kind: 'actor', shape };
    // Điểm neo đường nối: R/L ngang tầm tay, T trên đầu (trên «system» nếu có), B dưới tên
    anchors[id] = { R: [x + 20, y + 27], L: [x - 20, y + 27], T: [x, y - (a.system ? 20 : 3)], B: [x, nameBottom + 3] };
  }

  // Đầu mút: "U1" -> biên elip; "Candidate" / "Candidate.B" -> điểm neo của tác nhân
  const aim = (r) => {
    const [id, anc] = r.split('.');
    if (spec.usecases[id]) return { id, p: [spec.usecases[id].x, spec.usecases[id].y] };
    if (!spec.actors[id]) throw new Error(`${name}: không có phần tử "${id}"`);
    return { id, anc };
  };
  // Điểm nối rải dọc cạnh tác nhân (y+8 .. y+50), xếp theo tung độ của use case đích để các đường
  // toả ra không chụm vào một điểm và không cắt nhau
  const spread = {};
  const sideOf = (actId, otherX) => (otherX > spec.actors[actId].x ? 'R' : 'L');
  for (const s of spec.associations ?? []) {
    for (const [mine, other] of [s.split(/\s+/), s.split(/\s+/).reverse()]) {
      const [id, anc] = mine.split('.');
      const o = spec.usecases[other.split('.')[0]];
      if (!spec.actors[id] || anc || !o) continue;
      const key = `${id}.${sideOf(id, o.x)}`;
      (spread[key] ??= []).push({ ref: other.split('.')[0], y: o.y, x: o.x });
    }
  }
  for (const [key, list] of Object.entries(spread)) {
    const [id, side] = key.split('.');
    const a = spec.actors[id];
    list.sort((p, q) => p.y - q.y || p.x - q.x);
    const n = list.length;
    list.forEach((it, i) => {
      const y = n === 1 ? a.y + 27 : a.y + 8 + (42 * i) / (n - 1);
      it.p = [a.x + (side === 'R' ? 20 : -20), y];
    });
  }
  const segs = [];
  const pendingLabels = [];
  const link = (from, to, kind, label) => {
    const A = aim(from);
    const C = aim(to);
    const side = (act, other) => {
      if (act.anc) return anchors[act.id][act.anc];
      if (other.p) {
        const hit = spread[`${act.id}.${sideOf(act.id, other.p[0])}`]?.find((it) => it.ref === other.id);
        if (hit) return hit.p;
      }
      const ox = other.p ? other.p[0] : spec.actors[other.id].x;
      return anchors[act.id][ox > spec.actors[act.id].x ? 'R' : 'L'];
    };
    let a = A.p ?? side(A, C);
    let b = C.p ?? side(C, A);
    if (A.p && C.p) {
      // use case - use case: nối theo đường tâm - tâm
      a = ellipseExit(ents[A.id].shape, C.p);
      b = ellipseExit(ents[C.id].shape, A.p);
    } else if (A.p || C.p) {
      // tác nhân - use case: nhắm vào điểm nằm ở nửa elip phía tác nhân (như công cụ UML nối vào phía gần),
      // để đường tới use case ở đầu / cuối cột không sượt qua use case bên cạnh
      const [uc, actorPt] = A.p ? [ents[A.id].shape, b] : [ents[C.id].shape, a];
      const sx = Math.sign(actorPt[0] - uc.cx);
      const target = [uc.cx + sx * uc.rx * 0.55, uc.cy];
      const hit = lineEllipseEntry(actorPt, target, uc);
      if (A.p) a = hit;
      else b = hit;
    }
    const u = unit(a, b);
    const tip = b;
    let lineEnd = b;
    let head = '';
    if (kind === 'dep') {
      const L = 10;
      const ang = (25 * Math.PI) / 180;
      const back = [-u[0], -u[1]];
      const rot = (v, t) => [v[0] * Math.cos(t) - v[1] * Math.sin(t), v[0] * Math.sin(t) + v[1] * Math.cos(t)];
      const p1 = rot(back, ang);
      const p2 = rot(back, -ang);
      head = `<path d="M${f1(tip[0] + p1[0] * L)},${f1(tip[1] + p1[1] * L)} L${f1(tip[0])},${f1(tip[1])} L${f1(tip[0] + p2[0] * L)},${f1(tip[1] + p2[1] * L)}" fill="none" stroke="${MUTED}" stroke-width="1"/>`;
    } else if (kind === 'gen') {
      const L = 13;
      const W = 7;
      const base = [tip[0] - u[0] * L, tip[1] - u[1] * L];
      const n = [-u[1], u[0]];
      head = `<path d="M${f1(tip[0])},${f1(tip[1])} L${f1(base[0] + n[0] * W)},${f1(base[1] + n[1] * W)} L${f1(base[0] - n[0] * W)},${f1(base[1] - n[1] * W)} Z" fill="#FFFFFF" stroke="${MUTED}" stroke-width="1"/>`;
      lineEnd = base;
    }
    const gid = `l-${segs.length + 1}`;
    parts.lines.push(
      `<!--link ${A.id} to ${C.id}-->`,
      `<g class="link" id="${gid}">`,
      `<line x1="${f1(a[0])}" y1="${f1(a[1])}" x2="${f1(lineEnd[0])}" y2="${f1(lineEnd[1])}" stroke="${MUTED}" stroke-width="1"${kind === 'dep' ? ' stroke-dasharray="6,4"' : ''}/>`,
    );
    if (head) parts.lines.push(head);
    parts.lines.push('</g>');
    let lid = null;
    if (label) {
      lid = `nhãn ${from}→${to}`;
      const lines = label.text.split('\n');
      const w = Math.max(...lines.map((l) => FONTS.serif(l, 12))) + 4;
      const h = lines.length * 14 + 2;
      pendingLabels.push({ lid, gid, lines, w, h, a, tip, u, at: label.at });
    }
    segs.push({ name: `${from} → ${to}`, a, b: tip, from: A.id, to: C.id, head: kind !== 'assoc', label: lid });
  };

  for (const s of spec.associations ?? []) {
    const [a, b] = s.split(/\s+/);
    link(a, b, 'assoc');
  }
  for (const g of spec.generalizations ?? []) link(g.from, g.to, 'gen');
  for (const i of spec.includes ?? []) link(i.from, i.to, 'dep', { text: '«include»', at: i.label });
  for (const x of spec.extends ?? []) link(x.from, x.to, 'dep', { text: x.cond ? `«extend»\n[${x.cond}]` : '«extend»', at: x.label });

  // Đặt nhãn «include»/«extend». label.at: [x, y] đặt tay; hoặc phía ưu tiên 'above' | 'below' | 'left' |
  // 'right' (có thể kèm tỉ lệ dọc đường, ví dụ ['above', 0.3]). Công cụ thử lần lượt vị trí dọc đường,
  // hai phía, các khoảng cách 8 - 28 px, nhận vị trí đầu tiên không chạm hình nào, không bị đường khác đi
  // qua (< 6 px) và nằm trong khung; không có thì giữ vị trí ưu tiên để bước kiểm tra báo lỗi.
  const inner = { x1: B.x + 6, x2: B.x + B.w - 6, y1: B.y + 4, y2: B.y + B.h - 6 };
  for (const L of pendingLabels) {
    const rectAt = (cx, cy) => ({ type: 'rect', x1: cx - L.w / 2, x2: cx + L.w / 2, y1: cy - L.h / 2, y2: cy + L.h / 2 });
    const besideLine = (sideName, t, extra) => {
      const m = [L.a[0] + (L.tip[0] - L.a[0]) * t, L.a[1] + (L.tip[1] - L.a[1]) * t];
      let n = [-L.u[1], L.u[0]];
      const want = { above: [0, -1], below: [0, 1], left: [-1, 0], right: [1, 0] }[sideName];
      if (!want) throw new Error(`${name}: vị trí nhãn "${sideName}" không hợp lệ`);
      if (n[0] * want[0] + n[1] * want[1] < 0) n = [-n[0], -n[1]];
      const d = (L.w / 2) * Math.abs(n[0]) + (L.h / 2) * Math.abs(n[1]) + 8 + extra;
      return [m[0] + n[0] * d, m[1] + n[1] * d];
    };
    const free = (r) =>
      [...outline(r)].every((p) => inRect(p, inner, 0)) &&
      Object.values(ents).every((e) => !shapesOverlap(e.shape, r, 3)) &&
      segs.every((sg) => ![...samples(sg.a, sg.b, 2)].some((p) => inRect(p, r, sg.label === L.lid ? 3 : 6)));
    let c;
    if (typeof L.at[0] === 'number') c = L.at;
    else {
      const [pref, t0] = typeof L.at === 'string' ? [L.at] : L.at;
      const other = { above: 'below', below: 'above', left: 'right', right: 'left' }[pref];
      const ts = t0 !== undefined ? [t0, t0 - 0.05, t0 + 0.05, t0 - 0.1, t0 + 0.1] : [0.5, 0.45, 0.55, 0.4, 0.6, 0.35, 0.65, 0.3, 0.7, 0.25, 0.75];
      const tries = [];
      for (const sd of [pref, other]) for (const extra of [0, 6, 12, 20]) for (const t of ts) tries.push([sd, t, extra]);
      const ok = tries.map(([sd, t, extra]) => besideLine(sd, t, extra)).find(([x, y]) => free(rectAt(x, y)));
      c = ok ?? besideLine(pref, t0 ?? 0.5, 0);
      if (!ok && process.env.DEBUG) {
        // chẩn đoán: in lý do từng vị trí thử bị loại
        for (const [sd, t, extra] of tries) {
          const r = rectAt(...besideLine(sd, t, extra));
          const why = [];
          if (![...outline(r)].every((p) => inRect(p, inner, 0))) why.push('ngoài khung');
          for (const [id, e] of Object.entries(ents)) if (shapesOverlap(e.shape, r, 3)) why.push(id);
          for (const sg of segs) if ([...samples(sg.a, sg.b, 2)].some((p) => inRect(p, r, sg.label === L.lid ? 3 : 6))) why.push('đường ' + sg.name);
          console.log(`   [${L.lid}] ${sd} t=${t.toFixed(2)} +${extra}: ${why.join(', ')}`);
        }
      }
    }
    const r = rectAt(c[0], c[1]);
    ents[L.lid] = { kind: 'label', shape: r };
    parts.labels.push(
      `<g class="lbl" data-link="${L.gid}">`,
      `<rect x="${f1(r.x1)}" y="${f1(r.y1)}" width="${f1(r.x2 - r.x1)}" height="${f1(r.y2 - r.y1)}" fill="#FFFFFF"/>`,
      textBlock(L.lines, c[0], c[1], { size: 12, lh: 14, fill: MUTED }),
      '</g>',
    );
  }

  // Khung ảnh: bao tất cả + lề 12 px
  const all = [boundary, ...Object.values(ents).map((e) => bboxOf(e.shape))];
  const X1 = Math.floor(Math.min(...all.map((s) => s.x1)) - 12);
  const Y1 = Math.floor(Math.min(...all.map((s) => s.y1)) - 12);
  const W = Math.ceil(Math.max(...all.map((s) => s.x2)) + 12) - X1;
  const H = Math.ceil(Math.max(...all.map((s) => s.y2)) + 12) - Y1;
  const svg = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="${X1} ${Y1} ${W} ${H}" role="img" aria-labelledby="${name}-title">`,
    `<title id="${name}-title">${esc(spec.title ?? name)}</title>`,
    `<rect x="${X1}" y="${Y1}" width="${W}" height="${H}" fill="#FFFFFF"/>`,
    ...parts.boundary, ...parts.lines, ...parts.nodes, ...parts.labels, ...parts.actors,
    '</svg>', '',
  ].join('\n');
  return { svg, ents, segs, boundary, size: [W, H] };
}

// ---------------------------------------------------------------- kiểm tra hình học
function check({ ents, segs, boundary }) {
  const issues = [];
  // 1. Hai đường nối không cắt nhau, không chồng nét; đầu mút trên cùng một hình không quá sát nhau
  for (let i = 0; i < segs.length; i++) {
    for (let k = i + 1; k < segs.length; k++) {
      const A = segs[i];
      const C = segs[k];
      const x = segIntersection(A.a, A.b, C.a, C.b);
      const nearEnd = (p) => [A.a, A.b, C.a, C.b].some((q) => dist(p, q) < 3);
      if (x && !nearEnd(x)) issues.push(`đường ${A.name} cắt đường ${C.name} tại (${x[0].toFixed(0)}, ${x[1].toFixed(0)})`);
      // bỏ qua đoạn 15 px quanh điểm chung (các đường toả ra từ cùng một tác nhân)
      const shared = [A.a, A.b].filter((p) => [C.a, C.b].some((q) => dist(p, q) < 1));
      const close = [...samples(A.a, A.b, 2)].filter((p) => shared.every((q) => dist(p, q) > 15) && segPointDistance(p, C.a, C.b) < 2.5);
      if (close.length > 4) issues.push(`đường ${A.name} chồng nét lên đường ${C.name}`);
      // hai đầu nối vào cùng một hình: giữ khoảng cách để đầu mũi tên / nét không dính nhau
      const pairs = [[A.a, C.a, A.from === C.from], [A.a, C.b, A.from === C.to], [A.b, C.a, A.to === C.from], [A.b, C.b, A.to === C.to]];
      for (const [p, q2, same] of pairs) {
        if (!same || ents[A.from]?.kind === 'actor' && p === A.a && q2 === C.a) continue;
        const need = (p === A.b && A.head) || (q2 === C.b && C.head) ? 16 : 8;
        if (dist(p, q2) > 0.5 && dist(p, q2) < need) issues.push(`đường ${A.name} và ${C.name} chạm vào hình quá sát nhau (${dist(p, q2).toFixed(0)} px)`);
      }
    }
  }
  // 2. Đường không đi xuyên / sát hình không phải đầu mút; không đè lên nhãn của chính nó
  for (const s of segs) {
    for (const [id, e] of Object.entries(ents)) {
      if (id === s.from || id === s.to) continue;
      const m = id === s.label ? 3 : 6;
      if ([...samples(s.a, s.b, 1)].some((p) => inShape(p, e.shape, m))) {
        issues.push(id === s.label ? `${id} đè lên đường của nó` : `đường ${s.name} đi qua/sát ${id}`);
      }
    }
  }
  // 3. Các hình không chồng nhau
  const ids = Object.keys(ents);
  for (let i = 0; i < ids.length; i++) {
    for (let k = i + 1; k < ids.length; k++) {
      if (shapesOverlap(ents[ids[i]].shape, ents[ids[k]].shape, 3)) issues.push(`${ids[i]} chồng lên ${ids[k]}`);
    }
  }
  // 4. Use case + nhãn + tên khung nằm trong khung; tác nhân nằm ngoài khung
  const inner = { ...boundary, x1: boundary.x1 + 6, x2: boundary.x2 - 6, y1: boundary.y1 + 4, y2: boundary.y2 - 6 };
  for (const [id, e] of Object.entries(ents)) {
    if (e.kind === 'actor') {
      if (shapesOverlap(e.shape, boundary, 2)) issues.push(`tác nhân ${id} chạm khung hệ thống`);
    } else if ([...outline(e.shape)].some((p) => !inRect(p, inner, 0))) issues.push(`${id} không nằm gọn trong khung hệ thống`);
  }
  return issues;
}

// ---------------------------------------------------------------- PNG 150 dpi bằng Chrome/Edge chạy ngầm
function toPng(svgFile, pngFile, [w, h]) {
  const browser = [
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  ].find((p) => existsSync(p));
  if (!browser) throw new Error('Không tìm thấy Chrome/Edge để xuất PNG');
  rmSync(pngFile, { force: true });
  execFileSync(browser, [
    '--headless=new', '--disable-gpu', '--hide-scrollbars', '--default-background-color=FFFFFFFF',
    `--window-size=${w},${h}`, '--force-device-scale-factor=1.5625', // 1 px SVG = 1/96 in -> 150 dpi
    `--screenshot=${pngFile}`, pathToFileURL(svgFile).href,
  ], { stdio: 'ignore' });
}

// ---------------------------------------------------------------- chạy
const filter = process.argv[2] ?? '';
const files = readdirSync(HERE).filter((f) => /^H3-.*\.mjs$/.test(f) && f.includes(filter)).sort();
mkdirSync(OUT, { recursive: true });
let bad = 0;
for (const f of files) {
  const name = basename(f, '.mjs');
  const spec = (await import(pathToFileURL(join(HERE, f)).href)).default;
  const r = build(name, spec);
  const svgFile = join(OUT, `${name}.svg`);
  writeFileSync(svgFile, r.svg);
  toPng(svgFile, join(OUT, `${name}.png`), r.size);
  const issues = check(r);
  console.log(`${issues.length ? '✗' : '✓'} ${name}  (${r.size[0]}×${r.size[1]} px)`);
  for (const i of issues) console.log(`    - ${i}`);
  bad += issues.length;
}
process.exit(bad ? 1 : 0);
