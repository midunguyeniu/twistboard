/* ============================================================
   DOMINO (Dominoes): luật + máy. Không đụng DOM, chạy được cả trong Node (tools/test-domino.js).
   Bộ double-six 28 quân (id 0..27, a ≤ b). 3 luật: draw (bốc), fives (All Fives), block (chặn).
   Bàn chơi (B): { center, br:{L,R} } với center = id quân mở màn (-1 = chưa đặt); chuỗi chỉ có hai đầu (trái / phải), không có ngã tư,
   mỗi nhánh là danh sách {id, in, out}: in = số chạm quân trước, out = số hở ra ngoài.
   Cả G (ván) lẫn góc nhìn gửi cho khách online đều có các trường này nên dùng chung hàm.
   ============================================================ */
(function (root) {
  "use strict";
  const TILES = [];
  for (let a = 0; a <= 6; a++) for (let b = a; b <= 6; b++) TILES.push([a, b]);
  const pips = id => TILES[id][0] + TILES[id][1];
  const isDbl = id => TILES[id][0] === TILES[id][1];
  const has = (id, v) => TILES[id][0] === v || TILES[id][1] === v;
  const RULES = {
    draw: { target: 100, drawing: true, fives: false },
    fives: { target: 150, drawing: true, fives: true },
    block: { target: 100, drawing: false, fives: false },
  };
  const HAND_N = { 2: 7, 3: 5, 4: 5 };
  const BRANCHES = ["L", "R"];

  function mulberry(seed) {
    let a = seed >>> 0;
    return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }
  const shuffle = (arr, rnd) => { for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; } return arr; };
  const sum = a => a.reduce((x, t) => x + pips(t), 0);
  const round5 = x => Math.round(x / 5) * 5;

  /* ---------- bàn ---------- */
  const emptyBoard = () => ({ center: -1, br: { L: [], R: [] } });
  const cloneBoard = B => ({ center: B.center, br: { L: B.br.L.slice(), R: B.br.R.slice() } });
  /* các đầu đang mở: {b: nhánh, v: số ở đầu, dbl: quân cuối là đôi, n: số quân trong nhánh, c0: điểm đầu này khi nhánh còn trống} */
  function infos(B) {
    if (B.center < 0) return [];
    const [a, b] = TILES[B.center], d = a === b;
    const mk = (br, v, c0) => {
      const arr = B.br[br];
      if (arr.length) { const l = arr[arr.length - 1]; return { b: br, v: l.out, dbl: l.in === l.out, n: arr.length, c0 }; }
      return { b: br, v, dbl: d, n: 0, c0 };
    };
    return [mk("L", a, d ? 2 * a : a), mk("R", b, d ? 2 * b : b)];   // quân đôi ở đầu chuỗi tính cả hai nửa
  }
  const contrib = i => i.n > 0 ? (i.dbl ? 2 * i.v : i.v) : i.c0;
  function sumInfos(inf, center) {
    if (!inf.length) return 0;
    if (inf.every(i => i.n === 0)) return pips(center);   // mới có quân mở màn: tính cả hai nửa của nó
    return inf.reduce((x, i) => x + contrib(i), 0);
  }
  const boardSum = B => B.center < 0 ? 0 : sumInfos(infos(B), B.center);
  const endVal = (B, br) => { const i = infos(B).find(x => x.b === br); return i ? i.v : -1; };
  function placeOn(B, tile, branch) {
    if (B.center < 0) { B.center = tile; return; }
    const v = endVal(B, branch), [a, b] = TILES[tile];
    B.br[branch].push({ id: tile, in: v, out: a === v ? b : a });
  }
  function movesFor(B, hand, forced) {
    if (B.center < 0) {
      if (forced !== undefined && forced >= 0) return hand.includes(forced) ? [{ tile: forced, branch: "C" }] : [];
      return hand.map(t => ({ tile: t, branch: "C" }));
    }
    const inf = infos(B), out = [];
    for (const t of hand) for (const i of inf) if (has(t, i.v)) out.push({ tile: t, branch: i.b });
    return out;
  }
  const boardTiles = B => { const r = []; if (B.center >= 0) r.push(B.center); for (const k of BRANCHES) for (const it of B.br[k]) r.push(it.id); return r; };

  /* ---------- ván ---------- */
  function newGame(opts) {
    const rule = RULES[opts.rule] ? opts.rule : "draw";
    const seed = opts.seed !== undefined ? opts.seed : Math.floor(Math.random() * 4294967296);
    const G = {
      n: opts.seats.length, seats: opts.seats.map(s => Object.assign({ level: "medium" }, s)), rule, target: RULES[rule].target,
      scores: opts.seats.map(() => 0), round: 0, starter: -1, nextStarter: -1, rnd: mulberry(seed), seed,
      matchOver: false, champ: -1,
    };
    deal(G);
    return G;
  }
  function deal(G) {
    G.round++;
    const tiles = shuffle([...Array(28).keys()], G.rnd), hn = HAND_N[G.n];
    G.hands = []; for (let s = 0; s < G.n; s++) G.hands.push(tiles.splice(0, hn).sort((a, b) => a - b));
    G.deck = tiles;
    Object.assign(G, emptyBoard());
    G.over = false; G.result = null; G.passes = 0; G.nmoves = 0; G.last = null;
    G.gains = G.hands.map(() => 0);
    if (G.round === 1 || G.nextStarter < 0) {   // ván đầu: đôi cao nhất, không có đôi thì quân nhiều chấm nhất; bắt buộc đánh quân đó
      let best = -1, who = 0;
      const key = t => (isDbl(t) ? 100 : 0) + pips(t) * 3 + TILES[t][1] * 0.1;
      G.hands.forEach((h, s) => h.forEach(t => { if (best < 0 || key(t) > key(best)) { best = t; who = s; } }));
      G.starter = who; G.forced = best;
    } else { G.starter = G.nextStarter; G.forced = -1; }
    G.turn = G.starter;
  }
  const next = (G, s) => (s + 1) % G.n;
  const legal = (G, s) => G.over || G.turn !== s ? [] : movesFor(G, G.hands[s], G.forced);
  const canDraw = (G, s) => !G.over && G.turn === s && RULES[G.rule].drawing && G.deck.length > 0 && legal(G, s).length === 0;
  const canPass = (G, s) => !G.over && G.turn === s && legal(G, s).length === 0 && (!RULES[G.rule].drawing || G.deck.length === 0);

  function play(G, s, tile, branch) {
    if (!legal(G, s).some(m => m.tile === tile && m.branch === branch)) return false;
    const h = G.hands[s]; h.splice(h.indexOf(tile), 1);
    placeOn(G, tile, branch);
    G.forced = -1; G.nmoves++; G.passes = 0;
    let pts = 0;
    if (RULES[G.rule].fives) { const t = boardSum(G); if (t > 0 && t % 5 === 0) { pts = t; G.gains[s] += t; G.scores[s] += t; } }
    G.last = { kind: "play", s, tile, branch, pts };
    if (!h.length) finishRound(G, s, "out"); else G.turn = next(G, s);
    return true;
  }
  function draw(G, s) {
    if (!canDraw(G, s)) return false;
    G.hands[s].push(G.deck.pop()); G.hands[s].sort((a, b) => a - b);
    G.last = { kind: "draw", s };
    return true;
  }
  function pass(G, s) {
    if (!canPass(G, s)) return false;
    G.passes++; G.nmoves++; G.last = { kind: "pass", s };
    if (G.passes >= G.n) finishRound(G, -1, "block"); else G.turn = next(G, s);
    return true;
  }
  /* chấm ván: hết quân thì ăn tổng chấm quân còn lại của mọi người khác; bí thì ai ít chấm nhất (duy nhất) ăn tổng của người khác trừ chấm của mình
     (All Fives làm tròn tới bội 5 gần nhất) */
  function finishRound(G, who, why) {
    const hp = G.hands.map(sum);
    let winner = who, gain = 0, tie = false;
    if (why === "block") {
      const mn = Math.min(...hp), lo = hp.map((p, i) => p === mn ? i : -1).filter(i => i >= 0);
      if (lo.length > 1) { tie = true; winner = -1; } else winner = lo[0];
    }
    if (winner >= 0) {
      const others = hp.reduce((x, p, i) => x + (i === winner ? 0 : p), 0);
      gain = why === "out" ? others : Math.max(0, others - hp[winner]);
      if (RULES[G.rule].fives) gain = round5(gain);
      G.scores[winner] += gain; G.gains[winner] += gain;
    }
    G.over = true;
    G.result = { why, winner, gain, tie, pips: hp, hands: G.hands.map(h => h.slice()) };
    G.nextStarter = winner >= 0 ? winner : next(G, G.starter);
    const mx = Math.max(...G.scores), top = G.scores.map((x, i) => x === mx ? i : -1).filter(i => i >= 0);
    if (mx >= G.target && top.length === 1) { G.matchOver = true; G.champ = top[0]; }
  }
  function nextRound(G) { if (!G.over || G.matchOver) return false; deal(G); return true; }
  function restart(G) { G.scores = G.seats.map(() => 0); G.round = 0; G.nextStarter = -1; G.starter = -1; G.matchOver = false; G.champ = -1; deal(G); }

  /* ---------- máy ---------- */
  function unseenOf(B, hand) {
    const seen = new Set(boardTiles(B).concat(hand)), r = [];
    for (let t = 0; t < 28; t++) if (!seen.has(t)) r.push(t);
    return r;
  }
  function evalMove(G, s, m, lv) {
    const fives = RULES[G.rule].fives, hand = G.hands[s], rest = hand.filter(t => t !== m.tile);
    const S = cloneBoard(G); placeOn(S, m.tile, m.branch);
    const inf = infos(S), tot = sumInfos(inf, S.center);
    const pts = fives && tot > 0 && tot % 5 === 0 ? tot : 0;
    let v = pts * 1.6 + pips(m.tile) * (lv === "hard" ? 0.9 : 0.7) + (isDbl(m.tile) ? 1.5 : 0);
    let match = 0; for (const i of inf) for (const t of rest) if (has(t, i.v)) match++;
    v += match * 1.2;
    if (lv === "hard") {
      const un = unseenOf(S, rest), nu = Math.max(1, un.length);
      const frac = val => un.filter(t => has(t, val)).length / nu;
      let blk = 0, own = 0;
      for (const i of inf) { const f = frac(i.v); blk += 1 - f; own += rest.filter(t => has(t, i.v)).length * (1 - f); }
      v += 4 * blk / Math.max(1, inf.length) + 1.5 * own;
      if (RULES[G.rule].drawing === false && rest.length <= 2) v += 2;   // chặn: sắp hết quân thì ưu tiên thoát nhanh
      if (fives) {   // đừng để tổng hai đầu vừa chia hết cho 5 cho người sau ăn (ước lượng thô: tổng chia hết cho 5 mà mình không ăn)
        if (!pts && tot % 5 === 0) v -= 3;
      }
    }
    return v + (G.rnd() * 0.01);
  }
  function botMove(G, s) {
    const mv = legal(G, s);
    if (!mv.length) return canDraw(G, s) ? { type: "draw" } : { type: "pass" };
    const lv = G.seats[s].level || "medium";
    let pick;
    if (lv === "easy") pick = mv[Math.floor(G.rnd() * mv.length)];
    else { let bv = -1e9; for (const m of mv) { const v = evalMove(G, s, m, lv); if (v > bv) { bv = v; pick = m; } } }
    return { type: "play", tile: pick.tile, branch: pick.branch };
  }
  /* hết giờ (online): bốc tới khi đánh được, rồi đánh quân nhiều chấm nhất, không có thì bỏ lượt */
  function autoTurn(G, s) {
    if (G.over || G.turn !== s) return false;
    while (canDraw(G, s)) draw(G, s);
    const mv = legal(G, s);
    if (!mv.length) return pass(G, s);
    let best = mv[0];
    for (const m of mv) if (pips(m.tile) > pips(best.tile)) best = m;
    return play(G, s, best.tile, best.branch);
  }

  const API = { TILES, RULES, HAND_N, BRANCHES, pips, isDbl, has, mulberry, shuffle, sum, round5, emptyBoard, cloneBoard, infos, sumInfos, boardSum, endVal, placeOn, movesFor, boardTiles,
    newGame, deal, legal, canDraw, canPass, play, draw, pass, finishRound, nextRound, restart, botMove, autoTurn, evalMove };
  root.DM = API;
  if (typeof module !== "undefined" && module.exports) module.exports = API;
})(typeof window !== "undefined" ? window : globalThis);
