/* Tiến lên miền Nam: luật + máy (chạy được cả trình duyệt: window.TL, lẫn Node).
   Lá bài: id 0..51 xếp theo sức mạnh tăng dần: hạng = id >> 2 (0 = 3, 1 = 4 ... 8 = J, 9 = Q, 10 = K, 11 = A, 12 = 2),
   chất = id & 3 (0 ♠ bích, 1 ♣ chuồn, 2 ♦ rô, 3 ♥ cơ); 2 chất sau màu đỏ.
   Bộ bài: đơn (s), đôi (p), sám (t), tứ quý (q), sảnh (st, ≥ 3 lá liên tiếp, không có 2), đôi thông (dt, ≥ 3 đôi liên tiếp, không có 2).
   Chặt: tứ quý / 3 đôi thông chặt 1 heo; tứ quý / 4 đôi thông chặt đôi heo; 4 đôi thông chặt tứ quý; tứ quý và đôi thông dài hơn chặt 3 đôi thông. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory(); else root.TL = factory();
})(this, function () {
  "use strict";
  const rk = c => c >> 2, su = c => c & 3, isRed = c => (c & 3) >= 2;
  const LABEL = ["3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K", "A", "2"];

  function rng(seed) {   // mulberry32
    let a = seed >>> 0;
    return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  function shuffled(rnd) {
    const d = Array.from({ length: 52 }, (_, i) => i);
    for (let i = 51; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); const t = d[i]; d[i] = d[j]; d[j] = t; }
    return d;
  }

  /* ---------- NHẬN DẠNG + SO SÁNH BỘ BÀI ---------- */
  function classify(cards) {
    const n = cards.length; if (!n) return null;
    const cs = cards.slice().sort((a, b) => a - b);
    for (let i = 1; i < n; i++) if (cs[i] === cs[i - 1]) return null;
    const top = cs[n - 1], r = rk(top), ranks = cs.map(rk);
    const mk = (type, len) => ({ type, n, len, top, r, cards: cs });
    if (n === 1) return mk("s", 1);
    if (ranks.every(x => x === ranks[0])) return n === 2 ? mk("p", 1) : n === 3 ? mk("t", 1) : n === 4 ? mk("q", 1) : null;
    if (n >= 3 && r <= 11) {
      let ok = true; for (let i = 1; i < n; i++) if (ranks[i] !== ranks[i - 1] + 1) { ok = false; break; }
      if (ok) return mk("st", n);
    }
    if (n >= 6 && n % 2 === 0 && r <= 11) {
      let ok = true;
      for (let i = 0; i < n; i += 2) { if (ranks[i] !== ranks[i + 1]) { ok = false; break; } if (i > 0 && ranks[i] !== ranks[i - 2] + 1) { ok = false; break; } }
      if (ok) return mk("dt", n / 2);
    }
    return null;
  }
  /* next có đè được prev không (cùng loại cùng độ dài thì lá cao nhất lớn hơn; hoặc chặt) */
  function beats(prev, next) {
    if (!prev || !next) return false;
    if (next.type === prev.type && next.n === prev.n) return next.top > prev.top;
    if (prev.type === "s" && prev.r === 12) return next.type === "q" || (next.type === "dt" && next.len >= 3);
    if (prev.type === "p" && prev.r === 12) return next.type === "q" || (next.type === "dt" && next.len >= 4);
    if (prev.type === "q") return next.type === "dt" && next.len >= 4;
    if (prev.type === "dt" && prev.len === 3) return next.type === "q" || (next.type === "dt" && next.len >= 4);
    if (prev.type === "dt" && prev.len >= 4) return next.type === "dt" && next.len > prev.len;
    return false;
  }
  /* Chặt heo thì đòi điểm: heo đen 1, heo đỏ 2 mỗi con (♠ ♣ đen, ♦ ♥ đỏ). Chỉ tính khi bộ bị chặt có heo. */
  const heoPts = cards => cards.reduce((a, c) => a + (rk(c) === 12 ? (isRed(c) ? 2 : 1) : 0), 0);
  const isChop = (prev, next) => !(next.type === prev.type && next.n === prev.n) && beats(prev, next);

  /* ---------- SINH MỌI BỘ BÀI TỪ MỘT TAY ---------- */
  function combosOf(arr, k) {
    const out = [];
    (function rec(start, cur) {
      if (cur.length === k) { out.push(cur.slice()); return; }
      for (let i = start; i < arr.length; i++) { cur.push(arr[i]); rec(i + 1, cur); cur.pop(); }
    })(0, []);
    return out;
  }
  /* rep = true: sảnh/đôi thông chỉ thử lá thấp nhất cho các hạng dưới và mọi lá cho hạng trên cùng (đủ cho máy, ít bộ hơn nhiều) */
  function genAll(hand, rep) {
    const by = Array.from({ length: 13 }, () => []);
    for (const c of hand.slice().sort((a, b) => a - b)) by[rk(c)].push(c);
    const out = [], add = cards => { const c = classify(cards); if (c) out.push(c); };
    for (const c of hand) add([c]);
    for (let r = 0; r < 13; r++) for (let k = 2; k <= 4; k++) if (by[r].length >= k) for (const cb of combosOf(by[r], k)) add(cb);
    for (let s = 0; s <= 9; s++) {
      for (let e = s + 2; e <= 11; e++) {   // sảnh s..e (≥ 3 lá)
        let ok = true; for (let x = s; x <= e; x++) if (!by[x].length) { ok = false; break; }
        if (!ok) break;
        const lists = []; for (let x = s; x <= e; x++) lists.push(rep && x < e ? [by[x][0]] : by[x]);
        for (const cb of product(lists)) add(cb);
      }
      for (let e = s + 2; e <= 11; e++) {   // đôi thông s..e (≥ 3 đôi)
        let ok = true; for (let x = s; x <= e; x++) if (by[x].length < 2) { ok = false; break; }
        if (!ok) break;
        const lists = []; for (let x = s; x <= e; x++) lists.push(rep && x < e ? [by[x].slice(0, 2)] : combosOf(by[x], 2));
        for (const cb of product(lists)) add([].concat(...cb));
      }
    }
    return out;
  }
  function product(lists) {
    let acc = [[]];
    for (const l of lists) { const nx = []; for (const a of acc) for (const x of l) nx.push(a.concat([x])); acc = nx; }
    return acc;
  }
  function legal(hand, table, must, rep) {
    let all = genAll(hand, rep);
    if (table) all = all.filter(c => beats(table.combo, c));
    else if (must != null) all = all.filter(c => c.cards.includes(must));
    return all;
  }

  /* ---------- VÁN CHƠI ---------- */
  const RANK_PTS = { 4: [3, 1, -1, -3], 3: [2, 0, -2], 2: [1, -1] };
  const nextSeat = (G, s) => (s + 1) % G.n;
  const active = (G, s) => !G.done[s];

  function whiteWin(hand) {   // thắng trắng: tứ quý 3, 4 heo, sảnh rồng (3 đến A), 6 đôi
    const cnt = Array(13).fill(0); for (const c of hand) cnt[rk(c)]++;
    if (cnt[0] === 4) return "q3";
    if (cnt[12] === 4) return "q2";
    if (cnt.slice(0, 12).every(x => x >= 1)) return "dragon";
    if (cnt.reduce((a, x) => a + (x >> 1), 0) >= 6) return "pairs6";
    return null;
  }
  function deal(G, starter) {
    const deck = shuffled(G.rnd);
    G.hands = []; for (let s = 0; s < G.n; s++) G.hands.push(deck.slice(s * 13, s * 13 + 13).sort((a, b) => a - b));
    G.table = null; G.passed = Array(G.n).fill(false); G.done = Array(G.n).fill(false); G.out = []; G.over = false; G.result = null;
    G.chops = []; G.played = []; G.white = null; G.seq++; G.last = null;
    let first = starter;
    if (first == null) {   // ván đầu: ai giữ lá nhỏ nhất (3♠ nếu có chia) đi trước và phải đánh lá đó
      let low = 99; for (let s = 0; s < G.n; s++) if (G.hands[s][0] < low) { low = G.hands[s][0]; first = s; }
      G.must = low;
    } else G.must = null;
    G.turn = first; G.starter = first;
    // thắng trắng: xét từ người đi trước theo chiều kim đồng hồ
    for (let i = 0; i < G.n; i++) {
      const s = (first + i) % G.n, w = whiteWin(G.hands[s]);
      if (w) { G.white = { seat: s, kind: w }; endGame(G); break; }
    }
  }
  function newGame(opts) {
    const n = opts.seats.length;
    const G = { n, seats: opts.seats.map(x => Object.assign({}, x)), rnd: opts.rnd || Math.random, scores: Array(n).fill(0), game: 1, seq: 0, wins: Array(n).fill(0) };
    deal(G, null);
    return G;
  }
  function nextGame(G) {
    const starter = G.out.length ? G.out[0] : G.starter;
    G.game++;
    deal(G, starter);
  }
  function endGame(G) {
    G.over = true;
    const delta = Array(G.n).fill(0), why = { rank: Array(G.n).fill(0), chop: Array(G.n).fill(0), rot: Array(G.n).fill(0), white: Array(G.n).fill(0) };
    if (G.white) {
      const w = G.white.seat; G.out = [w]; for (let i = 1; i < G.n; i++) G.out.push((w + i) % G.n);
      for (let s = 0; s < G.n; s++) { if (s === w) why.white[s] = 3 * (G.n - 1); else why.white[s] = -3; }
    } else {
      if (G.out.length < G.n) for (let s = 0; s < G.n; s++) if (!G.out.includes(s)) G.out.push(s);
      const pts = RANK_PTS[G.n]; G.out.forEach((s, i) => { why.rank[s] = pts[i]; });
      for (const c of G.chops) { why.chop[c.to] += c.pts; why.chop[c.from] -= c.pts; }
      const last = G.out[G.n - 1], p = heoPts(G.hands[last]);   // thối heo: người bét còn heo trên tay trả cho người nhất
      if (p) { why.rot[last] -= p; why.rot[G.out[0]] += p; }
    }
    for (let s = 0; s < G.n; s++) { delta[s] = why.rank[s] + why.chop[s] + why.rot[s] + why.white[s]; G.scores[s] += delta[s]; }
    G.wins[G.out[0]]++;
    G.result = { order: G.out.slice(), delta, why, white: G.white };
    G.seq++;
  }
  function roundEndCheck(G) {   // mọi người còn lại (trừ người vừa đánh) đã bỏ lượt: hết vòng
    const by = G.table.by;
    for (let s = 0; s < G.n; s++) if (s !== by && active(G, s) && !G.passed[s]) return false;
    return true;
  }
  function advance(G) {
    if (G.over) return;
    if (G.table && roundEndCheck(G)) {
      const by = G.table.by; G.table = null; G.passed = Array(G.n).fill(false);
      let s = by; if (G.done[s]) { do s = nextSeat(G, s); while (G.done[s]); }
      G.turn = s; G.last = { kind: "round", s: by };
      return;
    }
    let s = G.turn; do s = nextSeat(G, s); while (G.done[s] || G.passed[s]);
    G.turn = s;
  }
  function play(G, s, cards) {
    if (G.over || G.turn !== s || !Array.isArray(cards)) return false;
    const hand = G.hands[s];
    for (const c of cards) if (!hand.includes(c)) return false;
    const combo = classify(cards); if (!combo) return false;
    if (G.table) { if (!beats(G.table.combo, combo)) return false; }
    else if (G.must != null && !combo.cards.includes(G.must)) return false;
    const chop = G.table && isChop(G.table.combo, combo) && heoPts(G.table.combo.cards) > 0 ? { from: G.table.by, to: s, pts: heoPts(G.table.combo.cards) } : null;
    if (chop) G.chops.push(chop);
    G.hands[s] = hand.filter(c => !combo.cards.includes(c));
    G.played.push(...combo.cards);
    G.table = { combo, by: s }; G.must = null;
    G.last = { kind: "play", s, type: combo.type, n: combo.n, chop: !!(G.table && chop) };
    G.seq++;
    if (!G.hands[s].length) { G.done[s] = true; G.out.push(s); if (G.out.length >= G.n - 1) { endGame(G); return true; } }
    advance(G);
    return true;
  }
  function pass(G, s) {
    if (G.over || G.turn !== s || !G.table) return false;
    G.passed[s] = true; G.last = { kind: "pass", s }; G.seq++;
    advance(G); return true;
  }
  const canPass = (G, s) => !G.over && G.turn === s && !!G.table;

  /* ---------- MÁY ---------- */
  const countsOf = hand => { const c = Array(13).fill(0); for (const x of hand) c[rk(x)]++; return c; };
  const COST = new Map();
  /* số lượt đánh ít nhất để hết bài (chỉ xét hạng, bỏ qua chất) */
  function cost(cnt) {
    let low = -1; for (let r = 0; r < 13; r++) if (cnt[r]) { low = r; break; }
    if (low < 0) return 0;
    const key = cnt.join("");
    const hit = COST.get(key); if (hit !== undefined) return hit;
    let best = 99;
    const c = cnt[low];
    const take = (arr, r0, r1, k) => { for (let r = r0; r <= r1; r++) arr[r] -= k; };
    for (let k = 1; k <= c; k++) { if (k === 1 || k >= 1) { const nx = cnt.slice(); nx[low] -= k; best = Math.min(best, 1 + cost(nx)); } }
    for (let e = low + 2; e <= 11; e++) { let ok = true; for (let r = low; r <= e; r++) if (cnt[r] < 1) { ok = false; break; } if (!ok) break; const nx = cnt.slice(); take(nx, low, e, 1); best = Math.min(best, 1 + cost(nx)); }
    for (let e = low + 2; e <= 11; e++) { let ok = true; for (let r = low; r <= e; r++) if (cnt[r] < 2) { ok = false; break; } if (!ok) break; const nx = cnt.slice(); take(nx, low, e, 2); best = Math.min(best, 1 + cost(nx)); }
    if (COST.size > 60000) COST.clear();
    COST.set(key, best); return best;
  }
  const costAfter = (hand, cards) => { const c = countsOf(hand); for (const x of cards) c[rk(x)]--; return cost(c); };
  const handCost = hand => cost(countsOf(hand));
  const others = (G, s) => { const o = []; for (let t = 0; t < G.n; t++) if (t !== s && !G.done[t]) o.push(t); return o; };

  function scoredPlays(G, s, plays) {
    const hand = G.hands[s];
    return plays.map(p => {
      const after = costAfter(hand, p.cards);
      let pen = 0;
      if (p.cards.some(c => rk(c) === 12) && (p.type === "s" || p.type === "p" || p.type === "st") && after > 0) pen += 70;   // đừng phí heo
      return { p, after, sc: after * 100 + pen + p.top / 10 };
    }).sort((a, b) => a.sc - b.sc);
  }
  /* mức ★★: quy tắc (số lượt tối thiểu để hết bài + áp lực khi có người sắp hết bài) */
  function heur(G, s, hard, plays) {
    const hand = G.hands[s], rnd = G.rnd;
    const base = handCost(hand), opp = others(G, s), minOpp = Math.min(...opp.map(t => G.hands[t].length));
    const nextOpp = (() => { let t = s; do t = nextSeat(G, t); while (G.done[t]); return t; })();
    const scored = scoredPlays(G, s, plays);
    if (!G.table) {   // dẫn vòng
      let pool = scored;
      if (minOpp === 1) {   // có người chỉ còn 1 lá: đừng dẫn lá đơn thấp
        const multi = scored.filter(x => x.p.type !== "s");
        if (multi.length) pool = multi;
        else { const singles = scored.slice().sort((a, b) => b.p.top - a.p.top); return { cards: singles[0].p.cards }; }
      }
      return { cards: pool[0].p.cards };
    }
    const best = scored[0], prev = G.table.combo;
    if (best.after === 0) return { cards: best.p.cards };
    const pressure = minOpp <= 2 || G.hands[nextOpp].length <= 1;
    if (pressure) {
      if (prev.type === "s" && G.hands[nextOpp].length === 1) { const hi = scored.slice().sort((a, b) => b.p.top - a.p.top)[0]; return { cards: hi.p.cards }; }
      return { cards: best.p.cards };
    }
    const chopBest = scored.find(x => isChop(prev, x.p) && heoPts(prev.cards) > 0 && x.after <= base);
    if (chopBest) return { cards: chopBest.p.cards };
    if (best.after <= base - 1) return { cards: best.p.cards };
    if (best.after === base && rnd() < .35) return { cards: best.p.cards };
    return { pass: true };
  }

  /* mức ★★★: đoán bài đối thủ từ những lá chưa lộ, chơi thử nhiều ván (người chơi ★★) cho từng nước đáng chọn rồi chọn nước có điểm TB cao nhất */
  function cloneG(G) {
    return { n: G.n, seats: G.seats.map(x => Object.assign({}, x, { level: "medium" })), rnd: G.rnd, hands: G.hands.map(h => h.slice()), table: G.table ? { combo: G.table.combo, by: G.table.by } : null,
      passed: G.passed.slice(), done: G.done.slice(), out: G.out.slice(), over: false, chops: G.chops.slice(), played: G.played.slice(), must: G.must, turn: G.turn,
      scores: Array(G.n).fill(0), wins: Array(G.n).fill(0), seq: 0, last: null, white: null, starter: G.starter, game: G.game };
  }
  const MC = { samples: 40, top: 5 };
  function mcMove(G, s, plays) {
    const scored = scoredPlays(G, s, plays);
    const fin = scored.find(x => x.after === 0); if (fin) return { cards: fin.p.cards };
    const cands = scored.slice(0, MC.top).map(x => ({ cards: x.p.cards }));
    if (G.table) cands.push({ pass: true });
    if (cands.length === 1) return cands[0].pass ? { pass: true } : { cards: cands[0].cards };
    const unseen = []; { const mine = new Set(G.hands[s]), pl = new Set(G.played); for (let c = 0; c < 52; c++) if (!mine.has(c) && !pl.has(c)) unseen.push(c); }
    const sums = cands.map(() => 0), M = MC.samples;
    for (let m = 0; m < M; m++) {
      const pool = unseen.slice(); for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(G.rnd() * (i + 1)); const t = pool[i]; pool[i] = pool[j]; pool[j] = t; }
      const hands = G.hands.map(h => h.slice()); let k = 0;
      for (let t = 0; t < G.n; t++) if (t !== s) { hands[t] = pool.slice(k, k + G.hands[t].length).sort((a, b) => a - b); k += G.hands[t].length; }
      for (let ci = 0; ci < cands.length; ci++) {
        const C = cloneG(G); C.hands = hands.map(h => h.slice());
        const c = cands[ci]; if (c.pass ? !pass(C, s) : !play(C, s, c.cards)) { sums[ci] -= 99; continue; }
        let guard = 0;
        while (!C.over && guard++ < 500) { const t = C.turn, mv = botMove(C, t); if (mv.pass) pass(C, t); else play(C, t, mv.cards); }
        sums[ci] += C.over && C.result ? C.result.delta[s] : 0;
      }
    }
    let bi = 0; for (let i = 1; i < cands.length; i++) if (sums[i] > sums[bi] + 1e-9) bi = i;
    return cands[bi].pass ? { pass: true } : { cards: cands[bi].cards };
  }

  function botMove(G, s) {
    const lv = G.seats[s].level || "medium", hand = G.hands[s], rnd = G.rnd;
    const plays = legal(hand, G.table, G.must, true);
    if (!plays.length) return { pass: true };
    if (lv === "easy") {
      if (G.table) return rnd() < .22 ? { pass: true } : { cards: plays[Math.floor(rnd() * plays.length)].cards };
      plays.sort((a, b) => a.top - b.top);
      return { cards: plays[Math.floor(Math.pow(rnd(), 2) * plays.length)].cards };
    }
    if (lv === "hard") return mcMove(G, s, plays);
    return heur(G, s, false, plays);
  }

  return { LABEL, rk, su, isRed, rng, shuffled, classify, beats, isChop, heoPts, genAll, legal, whiteWin, newGame, nextGame, play, pass, canPass, botMove, MC, handCost, countsOf, cost, RANK_PTS };
});
