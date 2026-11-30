/* ============================================================
   ĐOÁN TỪ ẨN / HIDDEN WORD: dữ liệu, luật và AI (thuần, không đụng DOM; tools/test-hidden-word.js nạp file này bằng Node)
   Dữ liệu nằm trên máy chủ (Cloudflare, sinh bằng tools/build-hidden-word-server.mjs, chỉ tiếng Anh):
     meta = { ver, nRank, K, words: "từ\ntừ..." (nRank từ đầu là từ quen theo độ phổ biến, sau là từ hiếm a-z), hid: [chỉ số từ ẩn], groups, gnames, alias }
     hàng h (D.rows): Uint8 [số từ] = % giống × 2 của mọi từ với từ ẩn h
     khối cột k (D.cols): Uint8 [K × số từ ẩn]; từ wi nằm ở khối wi/K, vị trí (wi%K)*số từ ẩn + h
   Trang game tải hàng/cột khi cần; đọc điểm khi chưa có dữ liệu thì nhận NaN (người gọi phải tải trước).
   ============================================================ */
(function (root) {
"use strict";

const STAGE_HINTS = 5;            // tối đa 5 gợi ý mỗi chặng
const HINT_MS = 120000;           // 2 phút ra gợi ý mỗi chặng
const HINT_BONUS = 30000;         // mỗi gợi ý gửi đi (chặng chưa dừng) được cộng 30 giây (chủ game yêu cầu 30/11/2026)
const ANSWER_MS = 75000;          // 75 giây trả lời
const CUT = 95;                   // gợi ý ≥ 95% thì dừng ra gợi ý
const AI_PICK = 6, ENV_SIZE = 5;    // đấu AI: người chơi có 6 từ để chọn (bỏ bước chọn phong bì, chủ game yêu cầu 30/11/2026); online: mỗi người 5 từ (mỗi nhóm tối đa 1 từ)

/* ---------- chuẩn hoá chữ ---------- */
const lower = s => String(s || "").normalize("NFC").toLowerCase().replace(/[’']/g, "'").replace(/[^\p{L}\p{N}' -]/gu, " ").replace(/[\s-]+/g, " ").trim();
// bỏ dấu tiếng Việt để gợi ý tự hoàn thành ("meo" → "mèo")
// dấu kiểu cũ / kiểu mới (hòa / hoà, thủy / thuỷ) coi là một: đưa dấu về nguyên âm thứ hai
const toneKey = s => String(s).normalize("NFD").replace(/([oO])([̣̀́̉̃])([aAeE])/g, "$1$3$2").replace(/([uU])([̣̀́̉̃])([yY])/g, "$1$3$2").normalize("NFC");
const fold = s => lower(s).normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d");

/* ---------- từ tục: vẫn nhập được nếu gõ đủ, nhưng không hiện trong gợi ý tự hoàn thành và máy không dùng (chủ game báo 30/11/2026) ---------- */
const RUDE = new Set("ass asshole arse arsehole bitch bastard shit bullshit horseshit fuck fucker motherfucker dick cock pussy cunt whore slut nigger nigga fag faggot retard wanker twat prick tit tits titty dildo jackass dumbass dyke tranny boner jizz cum".split(" "));

/* ---------- nạp dữ liệu ---------- */
function load(raw, lang) {
  lang = lang || "en";
  const words = raw.words.split("\n");
  const V = words.length, idx = new Map();
  words.forEach((w, i) => idx.set(w, i));
  const folded = words.map(fold), tkey = new Map();
  words.forEach((w, i) => { const k = toneKey(w); if (k !== w && !idx.has(k) && !tkey.has(k)) tkey.set(k, i); });
  const D = { lang, words, V, idx, tkey, folded, hid: raw.hid.slice(), groups: raw.groups.map(g => g.slice()), alias: [], groupOf: [],
    ver: raw.ver, nRank: raw.nRank || V, K: raw.K || 8, gnames: raw.gnames || [], rows: new Map(), cols: new Map(),
    dim: raw.dim || 300, VK: raw.VK || 64, vr: null, vext: new Map(), cosCache: new Map() };
  D.hidSet = new Set(D.hid);
  D.rude = new Set(); words.forEach((w, i) => { if (RUDE.has(w)) D.rude.add(i); });
  D.groups.forEach((g, gi) => g.forEach(h => { D.groupOf[h] = gi; }));
  // cách viết được tính là đúng từ ẩn (và không được dùng làm gợi ý cho từ đó)
  D.hid.forEach((wi, h) => {
    const set = new Set([words[wi]]);
    for (const a of (raw.alias && raw.alias[h]) || []) set.add(lower(a));
    if (lang === "en") for (const f of [...set]) { if (!f.includes(" ")) { set.add(f + "s"); set.add(f + "es"); if (/[^aeiou]y$/.test(f)) set.add(f.slice(0, -1) + "ies"); } else set.add(f + "s"); }
    for (const f of [...set]) set.add(toneKey(f));
    D.alias[h] = set;
  });
  return D;
}
function score(D, h, wi) {
  const r = D.rows.get(h); if (r) return r[wi] / 2;
  const c = D.cols.get((wi / D.K) | 0); if (c) return c[(wi % D.K) * D.hid.length + h] / 2;
  return NaN;
}
const colOf = (D, wi) => (wi / D.K) | 0;                 // khối cột chứa từ wi
const hasRow = (D, h) => D.rows.has(h);
const hasCol = (D, wi) => D.cols.has(colOf(D, wi));
const hidWord = (D, h) => D.words[D.hid[h]];
// tìm từ trong từ điển: đúng nguyên văn, tiếng Anh thử bỏ số nhiều; không có trả -1
function lookup(D, text) {
  const t = lower(text);
  if (!t) return -1;
  if (D.idx.has(t)) return D.idx.get(t);
  const k = toneKey(t);
  if (D.idx.has(k)) return D.idx.get(k);
  if (D.tkey.has(k)) return D.tkey.get(k);
  if (D.lang === "en") {
    for (const c of [t.replace(/ies$/, "y"), t.replace(/es$/, ""), t.replace(/s$/, "")]) if (c !== t && D.idx.has(c)) return D.idx.get(c);
  }
  return -1;
}
// câu trả lời có đúng từ ẩn h không
const isAnswer = (D, h, text) => { const t = lower(text); return D.alias[h].has(t) || D.alias[h].has(toneKey(t)) || lookup(D, t) === D.hid[h]; };
// gợi ý có phải chính từ ẩn (hoặc cách viết khác của nó) không
const isSame = (D, h, wi) => wi === D.hid[h] || D.alias[h].has(D.words[wi]) || D.alias[h].has(toneKey(D.words[wi]));
// gợi ý tự hoàn thành: khớp đầu từ (bỏ dấu), ưu tiên khớp có dấu, từ ngắn
function suggest(D, text, max = 8) {
  const t = lower(text), f = fold(text);
  if (!f) return [];
  const out = [];
  for (let i = 0; i < D.V && out.length < 400; i++) if (D.folded[i].startsWith(f) && (!D.rude || !D.rude.has(i) || D.words[i] === t)) out.push(i);
  // gõ trùng nguyên từ lên đầu, rồi từ quen theo độ phổ biến, từ hiếm sau (ngắn trước)
  out.sort((a, b) => ((D.words[b] === t) - (D.words[a] === t)) || ((a >= D.nRank) - (b >= D.nRank)) || (a < D.nRank ? a - b : D.words[a].length - D.words[b].length || a - b));
  const seen = new Set(), res = [];
  for (const i of out) { const k = toneKey(D.words[i]); if (seen.has(k)) continue; seen.add(k); res.push(i); if (res.length >= max) break; }
  return res;
}

/* ---------- Thử độ giống: từ gốc bất kỳ ----------
   % = theo hạng của từ đoán trong lớp từ quen khi xếp theo cosine với từ gốc (giống hệt cách sinh bảng điểm ở tools/build-hidden-word-server.mjs),
   tính trên vector int8 (D.vr: từ quen, D.vext: khối từ hiếm) nên có thể lệch bảng điểm thật chút ít; từ gốc là từ ẩn thì dùng hàng thật. */
// % = min(theo hạng, chặn theo cosine): từ không liên quan 0-10% (30/11/2026). GIỮ GIỐNG tools/build-hidden-word-server.mjs
const ANCH = [[1, 99.5], [12, 95], [40, 90], [150, 80], [250, 64], [400, 45], [600, 28], [900, 14], [1300, 6], [2000, 2], [3000, 0]];
function pctOfRank(r) {
  for (let i = 1; i < ANCH.length; i++) { const [r0, p0] = ANCH[i - 1], [r1, p1] = ANCH[i]; if (r <= r1) return p0 + (p1 - p0) * (Math.log(r) - Math.log(r0)) / (Math.log(r1) - Math.log(r0)); }
  return 0;
}
const COS_CAP = [[0.04, 0], [0.058, 2], [0.075, 6], [0.09, 14], [0.11, 28], [0.13, 45], [0.16, 64], [0.20, 80], [0.25, 95], [0.30, 100]];
function capOfCos(c) {
  if (c <= COS_CAP[0][0]) return 0;
  for (let i = 1; i < COS_CAP.length; i++) { const [c0, p0] = COS_CAP[i - 1], [c1, p1] = COS_CAP[i]; if (c <= c1) return p0 + (p1 - p0) * (c - c0) / (c1 - c0); }
  return 100;
}
const pctOf = (r, c) => Math.min(pctOfRank(r), capOfCos(c));
const vecKey = (D, wi) => wi < D.nRank ? -1 : ((wi - D.nRank) / D.VK) | 0;   // -1: nằm trong D.vr
function vecOf(D, wi) {
  if (wi < D.nRank) return D.vr ? D.vr.subarray(wi * D.dim, (wi + 1) * D.dim) : null;
  const b = D.vext.get(vecKey(D, wi)); if (!b) return null;
  const j = (wi - D.nRank) % D.VK; return b.subarray(j * D.dim, (j + 1) * D.dim);
}
const dot8 = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; };
// cosine của từ bi với mọi từ quen (nhớ lại vài từ gốc gần nhất)
function cosAll(D, bi) {
  if (D.cosCache.has(bi)) return D.cosCache.get(bi);
  const a = vecOf(D, bi), na = Math.sqrt(dot8(a, a)) || 1, out = new Float32Array(D.nRank), dim = D.dim, vr = D.vr;
  for (let j = 0; j < D.nRank; j++) { let s = 0, n = 0; const o = j * dim; for (let d = 0; d < dim; d++) { const x = vr[o + d]; s += a[d] * x; n += x * x; } out[j] = s / (na * (Math.sqrt(n) || 1)); }
  if (D.cosCache.size > 6) D.cosCache.delete(D.cosCache.keys().next().value);
  D.cosCache.set(bi, out);
  return out;
}
// từ wi có phải chính từ gốc bi (hoặc số nhiều / cách viết khác) không
function sameBase(D, bi, wi) {
  if (wi === bi) return true;
  const h = D.hid.indexOf(bi); if (h >= 0) return isSame(D, h, wi);
  const b = D.words[bi], w = D.words[wi];
  return w === b + "s" || w === b + "es" || (/[^aeiou]y$/.test(b) && w === b.slice(0, -1) + "ies");
}
// dữ liệu cần trước khi gọi trySim: { vr: cần D.vr, ext: [khối vector từ hiếm], row: từ ẩn cần hàng hoặc -1 }
function tryNeeds(D, bi, gi) {
  const h = D.hid.indexOf(bi);
  if (h >= 0) return { vr: false, ext: [], row: h };
  return { vr: true, ext: [...new Set([bi, gi].map(wi => vecKey(D, wi)).filter(k => k >= 0))], row: -1 };
}
// % giống của từ đoán gi với từ gốc bi (đủ dữ liệu theo tryNeeds); trả về số 0..100, bước 0,5
function trySim(D, bi, gi) {
  if (sameBase(D, bi, gi)) return 100;
  const h = D.hid.indexOf(bi);
  if (h >= 0) return score(D, h, gi);
  const cs = cosAll(D, bi);
  let cg;
  if (gi < D.nRank) cg = cs[gi];
  else { const a = vecOf(D, bi), g = vecOf(D, gi); cg = dot8(a, g) / ((Math.sqrt(dot8(a, a)) || 1) * (Math.sqrt(dot8(g, g)) || 1)); }
  let r = 1;
  for (let j = 0; j < D.nRank; j++) if (j !== gi && cs[j] > cg && !sameBase(D, bi, j)) r++;
  return Math.round(pctOf(r, cg) * 2) / 2;
}

/* ---------- ngẫu nhiên có hạt ---------- */
function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function shuffle(a, r) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
const hash = (...xs) => { let h = 2166136261; for (const x of xs) { h ^= x | 0; h = Math.imul(h, 16777619); h ^= h >>> 13; } return h >>> 0; };

/* ---------- phong bì ----------
   k phong bì rời nhau, mỗi phong bì `size` từ thuộc `size` nhóm khác nhau. exclude: các từ ẩn không được dùng. */
function makeEnvelopes(D, k, r, exclude = [], size = ENV_SIZE) {
  for (let tries = 0; tries < 200; tries++) {
    const taken = new Set(exclude), envs = [];
    let ok = true;
    for (let e = 0; e < k && ok; e++) {
      const gs = shuffle(D.groups.map((g, i) => i), r).filter(gi => D.groups[gi].some(h => !taken.has(h))).slice(0, size);
      if (gs.length < size) { ok = false; break; }
      const env = gs.map(gi => { const free = D.groups[gi].filter(h => !taken.has(h)); const h = free[Math.floor(r() * free.length)]; taken.add(h); return h; });
      envs.push(env);
    }
    if (ok) return envs;
  }
  return null;
}
// 2 từ của AI (chế độ đấu AI): ngoài phong bì của người chơi, thuộc 2 nhóm khác nhau
function botWords(D, envOfPlayer, r, n = 2) {
  const free = shuffle(D.hid.map((x, h) => h).filter(h => !envOfPlayer.includes(h)), r), out = [];
  for (const h of free) { if (out.length >= n) break; if (!out.some(o => D.groupOf[o] === D.groupOf[h])) out.push(h); }
  return out;
}
// từ được lộ khi chặng không có gợi ý ≥ 95%: từ gần nhất chưa xuất hiện
function revealWord(D, h, usedSet) {
  let best = -1, bs = -1;
  const row = D.rows.get(h);
  for (let wi = 0; wi < D.nRank; wi++) { if (usedSet.has(wi) || isSame(D, h, wi) || D.rude.has(wi)) continue; const s = row[wi]; if (s > bs) { bs = s; best = wi; } }
  return best;
}

/* ---------- điểm ----------
   rules.gp: điểm người đoán đúng theo chặng ([6,3,1] đấu AI, [1,1,1] phòng nhiều người); người ra đề +1/+2/+3 mỗi chặng giữ được; rules.mult[round] nhân điểm. */
const setterGain = (stage, mult) => stage * mult;   // giữ qua chặng `stage`

/* ============================================================
   AI
   Đoán: giả lập "hiểu nghĩa" bằng bảng điểm cộng nhiễu cố định theo (máy, từ ẩn, gợi ý), độ nhiễu theo mức.
   Ra gợi ý: chọn gợi ý ≥95% làm nhiều ứng viên khác cũng khớp (khó đoán); ★ chọn bừa, có thêm gợi ý thấp dễ lộ.
   ============================================================ */
const AI_LEVELS = {
  easy:   { sigma: 14, use: 2, pre: [1, 2], amb: 0,  twin: 0 },
  normal: { sigma: 8,  use: 4, pre: [0, 2], amb: .6, twin: 3 },
  hard:   { sigma: 4,  use: 9, pre: [0, 1], amb: 1,  twin: 6 },
};
const gauss = r => { let u = 0, v = 0; while (!u) u = r(); while (!v) v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
// điểm "cảm nhận" của máy: điểm thật + nhiễu cố định
function perceived(D, botSeed, sigma, c, wi) {
  if (!sigma) return score(D, c, wi);
  const r = rng(hash(botSeed, c, wi));
  return score(D, c, wi) + gauss(r) * sigma;
}
/* Xếp hạng ứng viên. clues: [{wi, p}] (gợi ý, từ lộ, câu trả lời sai kèm %). cands: các từ ẩn còn có thể.
   Mỗi manh mối nặng hơn khi % cao; ★ chỉ nhớ vài manh mối gần nhất. */
function rankCandidates(D, clues, cands, lvId, botSeed) {
  const L = AI_LEVELS[lvId] || AI_LEVELS.normal;
  const use = clues.slice(-L.use);
  const out = cands.map(c => {
    let e = 0, wsum = 0;
    for (const k of use) {
      const w = 1 + Math.max(0, k.p - 60) / 8;
      const d = perceived(D, botSeed, L.sigma, c, k.wi) - k.p;
      e += w * d * d; wsum += w;
    }
    return { c, e: wsum ? e / wsum : 0 };
  });
  out.sort((a, b) => a.e - b.e || a.c - b.c);
  return out;
}
/* Máy trả lời: trả 1 hoặc 2 từ ẩn (2 khi còn lượt "đoán 2 từ", từ chặng 2, hai ứng viên đầu sát nhau). */
function botAnswer(D, clues, cands, lvId, botSeed, canTwin, stage) {
  if (!cands.length) return [];
  const R = rankCandidates(D, clues, cands, lvId, botSeed), L = AI_LEVELS[lvId] || AI_LEVELS.normal;
  const out = [R[0].c];
  if (canTwin && stage >= 2 && R[1] && L.twin && Math.sqrt(R[1].e) - Math.sqrt(R[0].e) < L.twin) out.push(R[1].c);
  return out;
}
/* Máy ra gợi ý cho từ ẩn h ở một chặng: trả danh sách chỉ số từ (các gợi ý thấp trước, gợi ý chốt ≥95 cuối).
   used: các từ đã xuất hiện; cands: các từ ẩn người đoán có thể nghĩ tới (trừ h); stage 1..3. */
function botHintPlan(D, h, used, lvId, r) {
  const L = AI_LEVELS[lvId] || AI_LEVELS.normal;
  const row = D.rows.get(h), pool = [];
  for (let wi = 0; wi < D.nRank; wi++) { if (used.has(wi) || isSame(D, h, wi) || D.rude.has(wi)) continue; pool.push(wi); }   // máy chỉ dùng từ quen, không dùng từ tục
  const closers = pool.filter(wi => row[wi] / 2 >= CUT);
  const nPre = L.pre[0] + Math.floor(r() * (L.pre[1] - L.pre[0] + 1));
  const mids = shuffle(pool.filter(wi => { const p = row[wi] / 2; return p >= 70 && p < 92; }), r).slice(0, nPre * 6);
  return { closers, mids, nPre };
}
// các từ cần khối cột trước khi gọi botHintPick
const planWords = plan => plan.closers.concat(plan.mids);
function botHintPick(D, h, plan, clues, cands, lvId, r) {
  const L = AI_LEVELS[lvId] || AI_LEVELS.normal, { closers, nPre } = plan;
  // độ mơ hồ của một gợi ý: bao nhiêu ứng viên khác cũng có điểm sát điểm của h
  const amb = wi => { const p = score(D, h, wi); let n = 0; for (const c of cands) { const q = score(D, c, wi); if (q >= p - 5) n += 1; else if (q >= p - 12) n += .4; } return n; };
  // sau khi thêm gợi ý: còn bao nhiêu ứng viên khớp mọi manh mối (người đoán khó chọn)
  const fitLeft = wi => { const all = clues.concat([{ wi, p: score(D, h, wi) }]); let n = 0; for (const c of cands) { let e = 0; for (const k of all) { const d = score(D, c, k.wi) - k.p; e += d * d; } if (Math.sqrt(e / all.length) < 7) n++; } return n; };
  let closer;
  if (!closers.length) closer = -1;
  else if (!L.amb || r() > L.amb) closer = closers[Math.floor(r() * closers.length)];
  else {
    const sc = closers.map(wi => ({ wi, v: (L.amb >= 1 ? fitLeft(wi) * 2 : 0) + amb(wi) + r() * .5 }));
    sc.sort((a, b) => b.v - a.v);
    closer = sc[Math.min(sc.length - 1, Math.floor(r() * 2))].wi;
  }
  let pre = plan.mids.filter(wi => wi !== closer);
  if (L.amb) pre.sort((a, b) => amb(b) - amb(a));
  pre = pre.slice(0, nPre);
  return closer >= 0 ? pre.concat([closer]) : pre;
}
/* Máy ra gợi ý cho từ ẩn h ở một chặng khi đã đủ dữ liệu (test dùng): gợi ý thấp trước, gợi ý chốt ≥95 cuối.
   used: các từ đã xuất hiện; cands: các từ ẩn người đoán có thể nghĩ tới (trừ h). */
function botHints(D, h, used, clues, cands, lvId, r) {
  return botHintPick(D, h, botHintPlan(D, h, used, lvId, r), clues, cands, lvId, r);
}

const HW = { toneKey, STAGE_HINTS, HINT_MS, HINT_BONUS, ANSWER_MS, CUT, AI_PICK, ENV_SIZE, AI_LEVELS, lower, fold, load, score, hidWord, lookup, isAnswer, isSame, suggest, rng, shuffle, hash,
  makeEnvelopes, botWords, revealWord, setterGain, rankCandidates, botAnswer, botHints, botHintPlan, botHintPick, planWords, colOf, hasRow, hasCol, pctOfRank, vecKey, tryNeeds, trySim, sameBase, pctOf };
if (typeof module === "object" && module.exports) module.exports = HW; else root.HW = HW;
})(typeof window !== "undefined" ? window : globalThis);
