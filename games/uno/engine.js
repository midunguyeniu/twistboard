/* UNO: luật + máy (chạy được cả trình duyệt: window.UNO, lẫn Node).
   Bộ bài 108 lá: id 0..99 là lá màu (màu c = id/25 | 0: 0 vàng, 1 đỏ, 2 xanh dương, 3 xanh lá; trong mỗi màu: 0 một lá số 0, 1..18 hai lá mỗi số 1..9,
   19-20 cấm lượt, 21-22 đảo chiều, 23-24 +2); id 100..103 đổi màu, 104..107 đổi màu +4 (màu = 4, chưa có màu).
   kind: 0..9 số, 10 cấm lượt, 11 đảo chiều, 12 +2, 13 đổi màu, 14 +4.
   Luật chuẩn + 3 luật nhà (bật/tắt riêng): stack (cộng dồn +2 trên +2, +4 trên +4), seven (7 đổi bài với 1 người, 0 xoay bài cả bàn), jump (nhảy vào bằng lá y hệt lá trên bàn).
   +4 chỉ đánh được khi không còn lá cùng màu trên bàn (không có thách thức). Tự hô UNO, không bị phạt.
   Điểm: người hết bài trước được tổng điểm bài còn lại của mọi người (số = mặt, cấm/đảo/+2 = 20, đổi màu/+4 = 50); cộng dồn tới 500 thì thắng cả trận. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory(); else root.UNO = factory();
})(this, function () {
  "use strict";
  const TARGET = 500, HAND = 7;
  const COLORS = ["y", "r", "b", "g"];
  const colorOf = id => id < 100 ? (id / 25) | 0 : 4;
  const kindOf = id => {
    if (id >= 104) return 14; if (id >= 100) return 13;
    const o = id % 25; return o === 0 ? 0 : o <= 18 ? ((o - 1) >> 1) + 1 : o <= 20 ? 10 : o <= 22 ? 11 : 12;
  };
  const pointsOf = id => { const k = kindOf(id); return k <= 9 ? k : k <= 12 ? 20 : 50; };
  const imgKey = id => { const c = colorOf(id), k = kindOf(id); return c === 4 ? (k === 13 ? "k_wild" : "k_d4") : COLORS[c] + (k <= 9 ? k : ["", "", "", "", "", "", "", "", "", "", "_skip", "_rev", "_d2"][k]); };

  function rng(seed) {   // mulberry32
    let a = seed >>> 0;
    return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  function shuffle(a, rnd) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  const DEFAULT_RULES = { stack: false, seven: false, jump: false };
  const cleanRules = r => ({ stack: !!(r && r.stack), seven: !!(r && r.seven), jump: !!(r && r.jump) });

  const next = (G, s, dir) => (s + (dir == null ? G.dir : dir) + G.n) % G.n;

  /* ---------- CHIA BÀI ---------- */
  function deal(G) {
    const rnd = G.rnd, n = G.n;
    let deck = shuffle(Array.from({ length: 108 }, (_, i) => i), rnd);
    G.hands = Array.from({ length: n }, () => deck.splice(0, HAND));
    // lá lật đầu tiên phải là lá số (lá khác xếp xuống đáy chồng rút)
    const skipped = [];
    while (kindOf(deck[0]) > 9) skipped.push(deck.shift());
    const top = deck.shift();
    deck = deck.concat(skipped);
    G.draw = deck; G.disc = [top]; G.color = colorOf(top); G.topK = kindOf(top);
    G.dir = 1; G.pend = null; G.drawn = null; G.over = false; G.result = null; G.last = null;
    G.lacks = Array.from({ length: n }, () => [false, false, false, false]);
    G.turn = G.starter;
  }
  function newGame({ seats, rules, rnd, seed }) {
    const G = { n: seats.length, seats: seats.map(s => Object.assign({}, s)), rules: cleanRules(rules), rnd: rnd || rng(seed == null ? (Math.random() * 4294967296) >>> 0 : seed),
      scores: seats.map(() => 0), game: 1, starter: 0, matchOver: false, winner: -1, target: TARGET };
    G.starter = Math.floor(G.rnd() * G.n);
    deal(G);
    return G;
  }
  function nextGame(G) {
    if (G.matchOver) { G.scores = G.scores.map(() => 0); G.game = 1; G.matchOver = false; G.winner = -1; G.starter = Math.floor(G.rnd() * G.n); }
    else { G.game++; G.starter = G.result ? G.result.winner : 0; }
    deal(G);
  }

  /* ---------- LUẬT ---------- */
  function canPlay(G, s, id) {
    if (G.over || !G.hands[s].includes(id)) return false;
    const c = colorOf(id), k = kindOf(id);
    if (G.pend) return k === G.pend.kind && G.rules.stack;   // đang bị cộng dồn: chỉ chồng đúng loại
    if (k === 13) return true;
    if (k === 14) return !G.hands[s].some(x => colorOf(x) === G.color);
    return c === G.color || k === G.topK;
  }
  const legalPlays = (G, s) => {
    if (G.drawn != null) return canPlay(G, s, G.drawn) ? [G.drawn] : [];
    return G.hands[s].filter(id => canPlay(G, s, id));
  };
  function refill(G) {   // chồng rút hết: xáo chồng bỏ (trừ lá trên cùng)
    if (G.draw.length || G.disc.length < 2) return;
    const top = G.disc.pop(); G.draw = shuffle(G.disc, G.rnd); G.disc = [top];
  }
  function drawCards(G, s, n) {
    let got = 0;
    for (let i = 0; i < n; i++) { refill(G); if (!G.draw.length) break; G.hands[s].push(G.draw.shift()); got++; }
    return got;
  }
  function endRound(G, w) {
    G.over = true; G.drawn = null; G.pend = null;
    const pts = G.hands.map((h, i) => i === w ? 0 : h.reduce((a, c) => a + pointsOf(c), 0));
    const total = pts.reduce((a, b) => a + b, 0);
    const delta = G.hands.map((_, i) => i === w ? total : 0);
    G.scores = G.scores.map((x, i) => x + delta[i]);
    G.result = { winner: w, delta, pts, total };
    if (G.scores[w] >= G.target) { G.matchOver = true; G.winner = w; }
  }
  /* đánh lá id (opts.color cho lá đổi màu, opts.target cho lá 7 khi bật luật 7-0) */
  function applyPlay(G, s, id, opts) {
    opts = opts || {};
    const c = colorOf(id), k = kindOf(id);
    let col = c;
    if (c === 4) { col = opts.color; if (!(col >= 0 && col <= 3)) return false; }
    if (G.rules.seven && k === 7 && G.hands[s].length > 1) { if (!(opts.target >= 0 && opts.target < G.n && opts.target !== s)) return false; }
    const hand = G.hands[s]; hand.splice(hand.indexOf(id), 1);
    G.disc.push(id); G.color = col; G.topK = k; G.drawn = null;
    G.last = { kind: "play", s, id, color: col };
    const nx = next(G, s);
    const finished = hand.length === 0;
    if (k === 10) { G.turn = next(G, nx); G.last.skipped = nx; }
    else if (k === 11) { G.dir = -G.dir; G.turn = G.n === 2 ? s : next(G, s); if (G.n === 2) G.last.skipped = nx; }
    else if (k === 12 || k === 14) {
      const add = k === 12 ? 2 : 4;
      if (G.rules.stack && !finished) { G.pend = { n: (G.pend ? G.pend.n : 0) + add, kind: k }; G.turn = nx; }
      else {
        const pn = (G.pend ? G.pend.n : 0) + add; G.pend = null;
        G.last.drew = { s: nx, n: drawCards(G, nx, pn) }; G.turn = next(G, nx); G.last.skipped = nx;
      }
    } else G.turn = nx;
    if (finished) { endRound(G, s); return true; }
    if (G.rules.seven && k === 7 && opts.target != null) {
      const t = opts.target, tmp = G.hands[s]; G.hands[s] = G.hands[t]; G.hands[t] = tmp; G.last.swap = t;
    } else if (G.rules.seven && k === 0) {
      const old = G.hands.map(h => h.slice()); for (let i = 0; i < G.n; i++) G.hands[next(G, i)] = old[i]; G.last.rotate = true;
    }
    return true;
  }
  function play(G, s, id, opts) {
    if (G.over || G.turn !== s || !canPlay(G, s, id)) return false;
    if (G.drawn != null && id !== G.drawn) return false;
    return applyPlay(G, s, id, opts);
  }
  /* nhảy vào: không tới lượt nhưng có lá y hệt lá trên bàn (cùng màu, cùng số/ký hiệu, không phải lá đổi màu) */
  function canJump(G, s, id) {
    if (!G.rules.jump || G.over || G.turn === s || G.pend || G.drawn != null || !G.hands[s].includes(id)) return false;
    const top = G.disc[G.disc.length - 1], k = kindOf(id);
    return k <= 12 && colorOf(top) < 4 && colorOf(id) === colorOf(top) && k === kindOf(top);
  }
  function jump(G, s, id, opts) {
    if (!canJump(G, s, id)) return false;
    const was = G.turn; G.turn = s;
    if (!applyPlay(G, s, id, opts)) { G.turn = was; return false; }
    G.last.jump = true; return true;
  }
  function draw(G, s) {
    if (G.over || G.turn !== s || G.drawn != null) return false;
    if (G.pend) {   // bị cộng dồn mà không chồng được: rút hết và mất lượt
      const n = drawCards(G, s, G.pend.n); G.pend = null; G.last = { kind: "penalty", s, n }; G.turn = next(G, s); return true;
    }
    const n = drawCards(G, s, 1);
    G.lacks[s][G.color] = true;
    const id = n ? G.hands[s][G.hands[s].length - 1] : null;
    const can = id != null && canPlay(G, s, id);
    G.last = { kind: "draw", s, n, can };
    if (can) G.drawn = id; else G.turn = next(G, s);
    return true;
  }
  function pass(G, s) {   // sau khi rút được lá đánh được mà không muốn đánh
    if (G.over || G.turn !== s || G.drawn == null) return false;
    G.drawn = null; G.last = { kind: "pass", s }; G.turn = next(G, s); return true;
  }

  /* ---------- MÁY ---------- */
  const countColors = (hand, skip) => { const c = [0, 0, 0, 0]; for (const x of hand) if (x !== skip && colorOf(x) < 4) c[colorOf(x)]++; return c; };
  function bestColor(G, s, id, lv) {
    const cc = countColors(G.hands[s], id);
    if (lv === "easy") { const have = [0, 1, 2, 3].filter(c => cc[c]); const pool = have.length ? have : [0, 1, 2, 3]; return pool[Math.floor(G.rnd() * pool.length)]; }
    const nx = next(G, s), score = [0, 1, 2, 3].map(c => cc[c] * 3 + G.rnd() * .5 - (lv === "hard" && G.lacks[nx][c] ? -4 : 0));   // ★★★: chọn màu người kế đang thiếu
    return score.indexOf(Math.max(...score));
  }
  function pickTarget(G, s, lv) {   // lá 7: đổi bài với người ít lá nhất (không có ai ít hơn mình thì vẫn chọn người ít nhất)
    const others = [...Array(G.n).keys()].filter(i => i !== s);
    if (lv === "easy") return others[Math.floor(G.rnd() * others.length)];
    others.sort((a, b) => G.hands[a].length - G.hands[b].length);
    return others[0];
  }
  /* số lá nhiều nhất có thể đánh liên tiếp từ tay này (tìm có giới hạn độ sâu); lá đổi màu coi như đánh được, chọn màu đa số */
  function chain(hand, color, kind, depth) {
    if (!depth || !hand.length) return 0;
    let best = 0;
    for (let i = 0; i < hand.length; i++) {
      const id = hand[i], c = colorOf(id), k = kindOf(id);
      if (i && hand.indexOf(id) !== i) continue;
      let ok = k === 13 || (k === 14 ? !hand.some(x => colorOf(x) === color) : (c === color || k === kind));
      if (!ok) continue;
      const rest = hand.slice(0, i).concat(hand.slice(i + 1));
      let nc = c;
      if (c === 4) { const cc = countColors(rest); nc = cc.indexOf(Math.max(...cc)); }
      const v = 1 + chain(rest, nc, k, depth - 1) - (c === 4 ? .3 : 0);
      if (v > best) best = v;
    }
    return best;
  }
  function scorePlay(G, s, id, lv) {
    if (lv === "hard") return scoreHard(G, s, id);
    const k = kindOf(id), c = colorOf(id), hand = G.hands[s], nx = next(G, s), nc = G.hands[nx].length, mine = hand.length;
    let sc = G.rnd() * 2;
    if (k <= 9) sc += k * .6 + 4;
    else if (k <= 12) sc += nc <= 2 ? 28 : nc <= 4 ? 12 : 3;
    else sc += (hand.length <= 3 ? 6 : -22) + (k === 14 ? 4 : 0) + (nc <= 2 ? 20 : 0);
    if (c < 4 && c !== G.color) { const cc = countColors(hand, id); sc += cc[c] * 2.2; }   // đổi sang màu mình nhiều
    if (c < 4) { const cc = countColors(hand, id); sc += cc[c] * .8; }
    if (G.pend) sc += 30;
    if (lv === "hard") {
      if (c < 4 && G.lacks[nx][c]) sc += 5;                     // người kế đang thiếu màu này
      if (c < 4 && G.lacks[nx][c] === false && c === G.color) sc -= 1;
      const minOpp = Math.min(...[...Array(G.n).keys()].filter(i => i !== s).map(i => G.hands[i].length));
      if (minOpp <= 2) sc += pointsOf(id) * .35;                // có người sắp hết: bỏ bài điểm cao trước
      if (mine === 2 && k >= 13) sc -= 8;                       // còn 2 lá: giữ lá đổi màu làm lá cuối
      if (G.rules.seven && k === 7) { const t = pickTarget(G, s, lv); sc += (mine - 1 - G.hands[t].length) * 4; }
      if (G.rules.seven && k === 0) { const pv = next(G, s, -G.dir); sc += (mine - G.hands[pv].length) * 2; }
    } else if (G.rules.seven && k === 7) sc += (mine - 1) * 1.5;
    return sc;
  }
  function scoreHard(G, s, id) {
    const k = kindOf(id), c = colorOf(id), hand = G.hands[s], nx = next(G, s), nc = G.hands[nx].length, mine = hand.length;
    const rest = hand.filter(x => x !== id);
    const col = c === 4 ? (() => { const cc = countColors(rest); return cc.indexOf(Math.max(...cc)); })() : c;
    let sc = chain(rest, col, k, 6) * 10 + G.rnd();
    if (k >= 10 && k <= 12) sc += nc <= 2 ? 30 : nc <= 3 ? 10 : 0;
    if (k >= 13) sc += nc <= 2 ? 25 : mine <= 3 ? 8 : -6;
    if (c < 4 && G.lacks[nx][c]) sc += 6;
    if (G.pend) sc += 40;
    const minOpp = Math.min(...[...Array(G.n).keys()].filter(i => i !== s).map(i => G.hands[i].length));
    if (minOpp <= 2) sc += pointsOf(id) * .3;
    if (G.rules.seven && k === 7) { const t = pickTarget(G, s, "hard"); sc += (mine - 1 - G.hands[t].length) * 4; }
    if (G.rules.seven && k === 0) { const pv = next(G, s, -G.dir); sc += (mine - G.hands[pv].length) * 2; }
    return sc;
  }
  function botMove(G, s) {
    const lv = G.seats[s].level || "medium", legal = legalPlays(G, s);
    if (!legal.length) return G.drawn != null ? { act: "pass" } : { act: "draw" };
    let id;
    if (lv === "easy") {
      if (G.drawn != null && G.rnd() < .4) return { act: "pass" };
      id = legal[Math.floor(G.rnd() * legal.length)];
    } else {
      let best = -1e9; id = legal[0];
      for (const x of legal) { const v = scorePlay(G, s, x, lv); if (v > best) { best = v; id = x; } }
    }
    const m = { act: "play", id };
    if (colorOf(id) === 4) m.color = bestColor(G, s, id, lv);
    if (G.rules.seven && kindOf(id) === 7 && G.hands[s].length > 1) m.target = pickTarget(G, s, lv);
    return m;
  }
  /* máy nhảy vào (chỉ khi bật luật jump): trả về nước nhảy hoặc null; ★ không bao giờ nhảy, ★★ 50%, ★★★ luôn */
  function botJump(G, s) {
    const lv = G.seats[s].level || "medium";
    if (lv === "easy" || (lv === "medium" && G.rnd() < .5)) return null;
    for (const id of G.hands[s]) if (canJump(G, s, id)) {
      const m = { id };
      if (G.rules.seven && kindOf(id) === 7 && G.hands[s].length > 1) m.target = pickTarget(G, s, lv);
      return m;
    }
    return null;
  }

  return { TARGET, COLORS, colorOf, kindOf, pointsOf, imgKey, rng, shuffle, DEFAULT_RULES, cleanRules, newGame, nextGame, canPlay, legalPlays, canJump, play, jump, draw, pass, botMove, botJump, next };
});
