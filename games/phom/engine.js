/* Phỏm (Tá lả): luật + máy (chạy được cả trình duyệt: window.PH, lẫn Node).
   Lá bài: id 0..51 = hạng*4 + chất; hạng 0 = A, 1 = 2 ... 9 = 10, 10 = J, 11 = Q, 12 = K; chất 0 ♠, 1 ♣, 2 ♦, 3 ♥.
   Điểm lá: A = 1, 2..10 = số, J = 11, Q = 12, K = 13 (điểm = hạng + 1).
   Phỏm: sám (3-4 lá cùng hạng) hoặc sảnh (≥ 3 lá liên tiếp cùng chất, A chỉ đứng đầu: A-2-3 được, Q-K-A không).
   Ván: mỗi người 9 lá, người đi đầu 10 lá. Mỗi lượt: bốc bài (hoặc ăn lá người trước vừa đánh nếu tạo được phỏm, phải hạ phỏm đó ngay), rồi đánh 1 lá.
   Mỗi người đánh đủ 4 lá thì hết ván: ai cũng hạ bài (máy xếp phỏm tối ưu), gửi lá lẻ vào phỏm đã hạ, ít điểm nhất thắng.
   Ù: bốc/ăn xong mà đánh 1 lá thì 9 lá còn lại thành phỏm hết (ù), hoặc cả 10 lá đã là phỏm (ù tròn): thắng ngay. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory(); else root.PH = factory();
})(this, function () {
  "use strict";
  const rk = c => c >> 2, su = c => c & 3, isRed = c => (c & 3) >= 2, val = c => (c >> 2) + 1;
  const LABEL = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];
  const NDISC = 4;
  const TUNE = { eatM: 1.2, eatH: 2.2, bonus: 1, hardBonus: 2.2, rate: 2 };   // số lá mỗi người đánh trong một ván

  function rng(seed) {   // mulberry32
    let a = seed >>> 0;
    return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  function shuffled(rnd) {
    const d = Array.from({ length: 52 }, (_, i) => i);
    for (let i = 51; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); const t = d[i]; d[i] = d[j]; d[j] = t; }
    return d;
  }
  const sum = cards => cards.reduce((a, c) => a + val(c), 0);

  /* ---------- PHỎM ---------- */
  /* cards có phải 1 phỏm không (≥ 3 lá). Trả "set" | "run" | null */
  function meldType(cards) {
    const n = cards.length; if (n < 3) return null;
    const cs = cards.slice().sort((a, b) => a - b);
    for (let i = 1; i < n; i++) if (cs[i] === cs[i - 1]) return null;
    if (cs.every(c => rk(c) === rk(cs[0]))) return n <= 4 ? "set" : null;
    if (cs.every(c => su(c) === su(cs[0]))) {
      const r = cs.map(rk).sort((a, b) => a - b);
      for (let i = 1; i < n; i++) if (r[i] !== r[i - 1] + 1) return null;
      return "run";
    }
    return null;
  }
  const isMeld = cards => !!meldType(cards);

  /* mọi phỏm tạo được từ một nhóm lá (mỗi phỏm là mảng lá, sắp tăng) */
  function allMelds(cards) {
    const out = [], byR = Array.from({ length: 13 }, () => []), byS = Array.from({ length: 4 }, () => Array(13).fill(-1));
    for (const c of cards) { byR[rk(c)].push(c); byS[su(c)][rk(c)] = c; }
    for (let r = 0; r < 13; r++) {
      const a = byR[r].slice().sort((x, y) => x - y);
      if (a.length >= 3) {
        if (a.length === 3) out.push(a);
        else { for (let skip = 0; skip < 4; skip++) out.push(a.filter((_, i) => i !== skip)); out.push(a); }   // đủ 4 lá: 4 cách bỏ 1 lá + cả 4 lá
      }
    }
    for (let s = 0; s < 4; s++) for (let a = 0; a < 13; a++) {
      if (byS[s][a] < 0) continue;
      for (let b = a; b < 13 && byS[s][b] >= 0; b++) if (b - a >= 2) { const m = []; for (let x = a; x <= b; x++) m.push(byS[s][x]); out.push(m); }
    }
    return out;
  }
  /* xếp phỏm sao cho tổng điểm lá lẻ nhỏ nhất. Trả { melds, rest, pts } (hoà thì ưu tiên nhiều phỏm hơn) */
  function bestMelds(cards) {
    const n = cards.length, idx = new Map(); cards.forEach((c, i) => idx.set(c, i));
    const ms = allMelds(cards).map(m => ({ m, mask: m.reduce((a, c) => a | (1 << idx.get(c)), 0) }));
    const full = (1 << n) - 1;
    let best = { pts: Infinity, cnt: -1, pick: [] };
    const total = sum(cards), vals = cards.map(val);
    (function rec(start, used, pick, melded) {
      const pts = total - melded;
      if (pts < best.pts || (pts === best.pts && pick.length > best.cnt)) best = { pts, cnt: pick.length, pick: pick.slice() };
      if (pts === 0) return;
      for (let i = start; i < ms.length; i++) {
        if (ms[i].mask & used) continue;
        let add = 0; for (let b = 0; b < n; b++) if (ms[i].mask & (1 << b)) add += vals[b];
        pick.push(ms[i].m); rec(i + 1, used | ms[i].mask, pick, melded + add); pick.pop();
      }
    })(0, 0, [], 0);
    const inM = new Set(); for (const m of best.pick) for (const c of m) inM.add(c);
    return { melds: best.pick, rest: cards.filter(c => !inM.has(c)).sort((a, b) => a - b), pts: best.pts };
  }
  /* các cách ăn lá card bằng bài trên tay: mỗi cách là một phỏm (có card, ≥ 2 lá từ tay) */
  function eatOptions(hand, card) {
    return allMelds(hand.concat([card])).filter(m => m.includes(card));
  }
  /* ù: "tron" nếu cả tay (không tính lá đã hạ) đã là phỏm hết; "u" nếu đánh 1 lá thì phần còn lại là phỏm hết; không thì null.
     Trả thêm lá nên đánh khi ù thường. */
  function canU(hand) {
    if (!hand.length) return null;
    if (!bestMelds(hand).rest.length) return { kind: "tron" };
    for (const c of hand) { const h = hand.filter(x => x !== c); if (!h.length || !bestMelds(h).rest.length) return { kind: "u", discard: c }; }
    return null;
  }
  /* lá card có gửi được vào phỏm m không (sám còn thiếu chất, hoặc nối đầu / đuôi sảnh) */
  function canGui(m, card) {
    const t = meldType(m); if (!t) return false;
    if (m.includes(card)) return false;
    if (t === "set") return m.length < 4 && rk(card) === rk(m[0]);
    if (su(card) !== su(m[0])) return false;
    const r = m.map(rk), lo = Math.min(...r), hi = Math.max(...r);
    return rk(card) === lo - 1 || rk(card) === hi + 1;
  }

  /* ---------- VÁN CHƠI ---------- */
  const RANK_PTS = { 4: [3, 1, -1, -3], 3: [2, 0, -2], 2: [1, -1] };
  const U_PTS = 3;   // ù: mỗi đối thủ trả 3 điểm; ù tròn: gấp đôi
  const nextSeat = (G, s) => (s + 1) % G.n, prevSeat = (G, s) => (s + G.n - 1) % G.n;

  function deal(G, starter) {
    const deck = shuffled(G.rnd), n = G.n;
    G.hands = []; G.laid = []; G.discards = []; G.dc = Array(n).fill(0);
    for (let s = 0; s < n; s++) { G.hands.push(deck.slice(s * 9, s * 9 + 9).sort((a, b) => a - b)); G.laid.push([]); G.discards.push([]); }
    let k = n * 9;
    if (starter == null) starter = Math.floor(G.rnd() * n);
    G.hands[starter].push(deck[k++]); G.hands[starter].sort((a, b) => a - b);
    G.deck = deck.slice(k);
    G.top = null; G.turn = starter; G.starter = starter; G.phase = "discard"; G.first = true;   // người đi đầu không bốc, đánh luôn
    G.over = false; G.result = null; G.last = null; G.seq++;
    G.ate = Array(n).fill(0);
  }
  function newGame(opts) {
    const n = opts.seats.length;
    const G = { n, seats: opts.seats.map(x => Object.assign({}, x)), rnd: opts.rnd || Math.random, scores: Array(n).fill(0), wins: Array(n).fill(0), game: 1, seq: 0 };
    deal(G, null);
    return G;
  }
  function nextGame(G) {
    const starter = G.result ? G.result.order[0] : G.starter;   // người thắng đi đầu
    G.game++;
    deal(G, starter);
  }

  function draw(G, s) {
    if (G.over || G.turn !== s || G.phase !== "draw") return false;
    if (!G.deck.length) { endGame(G, null); return true; }
    const c = G.deck.shift(); G.hands[s].push(c); G.hands[s].sort((a, b) => a - b);
    G.phase = "discard"; G.last = { kind: "draw", s }; G.seq++;
    return true;
  }
  const canEat = (G, s) => !G.over && G.turn === s && G.phase === "draw" && !!G.top && G.top.by === prevSeat(G, s) && eatOptions(G.hands[s], G.top.card).length > 0;
  /* ăn lá người trước vừa đánh bằng phỏm meld (gồm lá đó + ≥ 2 lá trên tay), hạ phỏm ngay */
  function eat(G, s, meld) {
    if (G.over || G.turn !== s || G.phase !== "draw" || !G.top || G.top.by !== prevSeat(G, s) || !Array.isArray(meld)) return false;
    const card = G.top.card;
    if (!meld.includes(card) || !isMeld(meld)) return false;
    const hand = G.hands[s];
    for (const c of meld) if (c !== card && !hand.includes(c)) return false;
    G.hands[s] = hand.filter(c => !meld.includes(c));
    const pile = G.discards[G.top.by], i = pile.lastIndexOf(card); if (i >= 0) pile.splice(i, 1);
    G.laid[s].push(meld.slice().sort((a, b) => a - b));
    G.ate[s]++; G.top = null; G.phase = "discard"; G.last = { kind: "eat", s, card, from: prevSeat(G, s) }; G.seq++;
    if (!G.hands[s].length) { G.last = { kind: "u", s }; endGame(G, { seat: s, kind: "u" }); }   // ăn xong hết bài trên tay (9 lá đều đã hạ thành phỏm): ù
    return true;
  }
  function discard(G, s, card) {
    if (G.over || G.turn !== s || G.phase !== "discard") return false;
    const hand = G.hands[s], i = hand.indexOf(card); if (i < 0) return false;
    hand.splice(i, 1);
    G.discards[s].push(card); G.dc[s]++; G.top = { card, by: s }; G.first = false;
    G.last = { kind: "discard", s, card }; G.seq++;
    if (G.dc.every(x => x >= NDISC)) { endGame(G, null); return true; }
    G.turn = nextSeat(G, s); G.phase = "draw";
    return true;
  }
  function declareU(G, s) {
    if (G.over || G.turn !== s || G.phase !== "discard") return false;
    const u = canU(G.hands[s]); if (!u) return false;
    if (u.kind === "u") { const hand = G.hands[s], i = hand.indexOf(u.discard); hand.splice(i, 1); G.discards[s].push(u.discard); G.dc[s]++; }
    G.last = { kind: u.kind === "tron" ? "utron" : "u", s }; G.seq++;
    endGame(G, { seat: s, kind: u.kind });
    return true;
  }

  /* hạ bài + gửi + chấm điểm. u = { seat, kind } nếu có người ù */
  function endGame(G, u) {
    G.over = true; G.phase = "over"; G.top = null;
    const n = G.n, startOrder = Array.from({ length: n }, (_, i) => (G.starter + i) % n);
    const table = [];   // phỏm đã hạ: { cards, owner }
    for (let s = 0; s < n; s++) for (const m of G.laid[s]) table.push({ cards: m.slice(), owner: s, eaten: true });
    const lay = [], rest = Array.from({ length: n }, () => []), guis = [], nMelds = Array(n).fill(0);
    for (const s of startOrder) {
      const b = bestMelds(G.hands[s]);
      for (const m of b.melds) table.push({ cards: m.slice(), owner: s, eaten: false });
      nMelds[s] = b.melds.length + G.laid[s].length;
      let r = b.rest.slice();
      for (let changed = true; changed && r.length;) {   // gửi lá lẻ vào phỏm đã hạ (cả phỏm của mình), lá điểm cao trước
        changed = false;
        for (const c of r.slice().sort((x, y) => val(y) - val(x))) {
          const t = table.find(m => canGui(m.cards, c));
          if (t) { t.cards.push(c); t.cards.sort((x, y) => x - y); guis.push({ seat: s, card: c, to: table.indexOf(t) }); r = r.filter(x => x !== c); changed = true; break; }
        }
      }
      rest[s] = r;
    }
    const pts = rest.map(r => sum(r));
    let order, why = Array.from({ length: n }, () => ({ rank: 0, u: 0 }));
    const mom = nMelds.map(x => x === 0);   // móm: không có phỏm nào
    if (u) {
      order = [u.seat]; for (let i = 1; i < n; i++) order.push((u.seat + i) % n);
      const each = u.kind === "tron" ? 2 * U_PTS : U_PTS;
      for (let s = 0; s < n; s++) why[s].u = s === u.seat ? each * (n - 1) : -each;
    } else {
      const lo = Array(n).fill(0); startOrder.forEach((s, i) => { lo[s] = i; });
      order = startOrder.slice().sort((a, b) => (mom[a] - mom[b]) || (pts[a] - pts[b]) || (lo[a] - lo[b]));
      const rp = RANK_PTS[n]; order.forEach((s, i) => { why[s].rank = rp[i]; });
    }
    const delta = why.map(w => w.rank + w.u);
    for (let s = 0; s < n; s++) G.scores[s] += delta[s];
    G.wins[order[0]]++;
    G.result = { order, delta, why, pts, mom, u: u ? { seat: u.seat, kind: u.kind } : null, table, rest, guis, startOrder, hands: G.hands.map(h => h.slice()) };
    G.seq++;
  }

  /* ---------- MÁY ---------- */
  /* điểm tay bài (càng thấp càng tốt): điểm lá lẻ sau khi xếp phỏm trừ phần thưởng cho các "cạ" (cặp chờ thành phỏm).
     hard dùng số lá chưa lộ để tính cạ còn kịp thành phỏm hay không. */
  function evalHand(hand, ctx) {
    const b = bestMelds(hand), rest = b.rest;
    let bonus = 0;
    const seen = ctx && ctx.seen, left = ctx ? ctx.turnsLeft : 3, unseen = ctx ? ctx.unseen : 0;
    const out = c => seen ? (seen[c] ? 0 : 1) : 1;   // lá c còn ra được không (chưa lộ, không ở tay mình)
    const prob = outs => {
      if (!ctx) return outs ? .4 : 0;
      if (!outs || left <= 0 || unseen <= 0) return 0;
      const p = Math.min(1, outs / unseen);
      return 1 - Math.pow(1 - p, left * TUNE.rate);   // nhiều lượt còn lại thì dễ tới hơn (gồm cả khả năng ăn lá người trước)
    };
    for (let i = 0; i < rest.length; i++) for (let j = i + 1; j < rest.length; j++) {
      const a = rest[i], c = rest[j];
      let outs = 0;
      if (rk(a) === rk(c)) { for (let s = 0; s < 4; s++) { const x = rk(a) * 4 + s; if (x !== a && x !== c) outs += out(x); } }
      else if (su(a) === su(c)) {
        const lo = Math.min(rk(a), rk(c)), hi = Math.max(rk(a), rk(c)), s = su(a);
        if (hi - lo === 1) { if (lo > 0) outs += out((lo - 1) * 4 + s); if (hi < 12) outs += out((hi + 1) * 4 + s); }
        else if (hi - lo === 2) outs += out((lo + 1) * 4 + s);
      }
      if (outs) bonus += (val(a) + val(c)) * .5 * prob(outs) * (ctx ? TUNE.hardBonus : TUNE.bonus);
    }
    return b.pts - bonus;
  }
  const seenCtx = (G, s) => {
    const seen = new Array(52).fill(false); let known = 0;
    const mark = c => { if (!seen[c]) { seen[c] = true; known++; } };
    G.hands[s].forEach(mark);
    for (let t = 0; t < G.n; t++) { G.discards[t].forEach(mark); G.laid[t].forEach(m => m.forEach(mark)); }
    // lá ăn đi cũng đã lộ (nằm trong laid)
    return { seen, unseen: 52 - known, turnsLeft: Math.max(0, NDISC - G.dc[s]) };
  };
  function bestDiscard(hand, ctxFn) {
    let bi = -1, bs = Infinity;
    for (const c of hand) {
      const h = hand.filter(x => x !== c), e = evalHand(h, ctxFn ? ctxFn(h) : null) + val(c) * .001;
      if (e < bs - 1e-9 || (Math.abs(e - bs) < 1e-9 && val(c) > val(bi))) { bs = e; bi = c; }
    }
    return { card: bi, ev: bs };
  }
  /* một nước của máy theo pha hiện tại: draw | eat {meld} | u | discard {card} */
  function botMove(G, s) {
    const lv = G.seats[s].level || "medium", hand = G.hands[s], rnd = G.rnd;
    if (G.phase === "draw") {
      const opts = G.top && G.top.by === prevSeat(G, s) ? eatOptions(hand, G.top.card) : [];
      if (!opts.length) return { type: "draw" };
      if (lv === "easy") return rnd() < .5 ? { type: "eat", meld: opts[Math.floor(rnd() * opts.length)] } : { type: "draw" };
      const ctx = lv === "hard" ? h => seenCtx(Object.assign({}, G, { hands: G.hands.map((x, i) => i === s ? h : x) }), s) : null;
      const now = evalHand(hand, lv === "hard" ? seenCtx(G, s) : null);
      let best = null, bev = Infinity;
      for (const m of opts) {
        const h = hand.filter(c => !m.includes(c));
        const g2 = lv === "hard" ? (hh => seenCtx(Object.assign({}, G, { hands: G.hands.map((x, i) => i === s ? hh : x), laid: G.laid.map((l, i) => i === s ? l.concat([m]) : l) }), s)) : null;
        const e = h.length ? bestDiscard(h, g2).ev : 0;
        if (e < bev) { bev = e; best = m; }
      }
      // ăn nếu tay sau khi ăn + đánh tốt hơn mức bốc bài kỳ vọng (bốc trung bình giảm ~1-2 điểm)
      return bev <= now - (lv === "hard" ? TUNE.eatH : TUNE.eatM) ? { type: "eat", meld: best } : { type: "draw" };
    }
    // pha đánh
    const u = canU(hand); if (u) return { type: "u" };
    if (lv === "easy") {
      const b = bestMelds(hand), pool = b.rest.length ? b.rest : hand;
      if (rnd() < .45) return { type: "discard", card: hand[Math.floor(rnd() * hand.length)] };
      return { type: "discard", card: pool.slice().sort((a, c) => val(c) - val(a))[0] };
    }
    const ctxFn = lv === "hard" ? h => seenCtx(Object.assign({}, G, { hands: G.hands.map((x, i) => i === s ? h : x) }), s) : null;
    return { type: "discard", card: bestDiscard(hand, ctxFn).card };
  }
  /* một lượt hết giờ / đánh thay: bốc, rồi đánh lá hợp lý nhất */
  const fallbackDiscard = hand => bestDiscard(hand, null).card;

  return { LABEL, NDISC, rk, su, isRed, val, rng, shuffled, sum, meldType, isMeld, allMelds, bestMelds, eatOptions, canU, canGui, newGame, nextGame, draw, eat, canEat, discard, declareU, botMove, fallbackDiscard, evalHand, TUNE, RANK_PTS, prevSeat, nextSeat };
});
