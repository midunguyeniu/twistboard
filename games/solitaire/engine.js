/* Solitaire Klondike: luật + bộ giải (chạy được cả trình duyệt: window.SOL, lẫn Node).
   Lá bài là số nguyên: id 0..51 (hạng = id % 13, 0 = A ... 12 = K; chất = id / 13: 0 ♠, 1 ♥, 2 ♣, 3 ♦),
   lá trong cột bàn có thêm cờ UP (64) khi đang ngửa.
   Trạng thái: { tab: [7 cột], fnd: [4 số lá đã lên mỗi chất], stock: [...], waste: [...], draw: 1|3 }
   (đỉnh chồng = phần tử cuối mảng). Rút hết bài rút thì lật cả chồng bỏ lại làm chồng rút mới, không giới hạn lần. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory(); else root.SOL = factory();
})(this, function () {
  "use strict";
  const UP = 64;
  const rankOf = c => c % 13, suitOf = c => (c / 13) | 0, isRed = c => { const s = (c / 13) | 0; return s === 1 || s === 3; };

  function rng(seed) {   // mulberry32
    let a = seed >>> 0;
    return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  function shuffledDeck(seed) {
    const r = rng(seed), d = Array.from({ length: 52 }, (_, i) => i);
    for (let i = 51; i > 0; i--) { const j = Math.floor(r() * (i + 1)); const t = d[i]; d[i] = d[j]; d[j] = t; }
    return d;
  }
  function dealFrom(deck, draw) {
    const tab = []; let k = 0;
    for (let c = 0; c < 7; c++) { const pile = []; for (let j = 0; j <= c; j++) { const v = deck[k++]; pile.push(j === c ? v | UP : v); } tab.push(pile); }
    return { tab, fnd: [0, 0, 0, 0], stock: deck.slice(k).reverse(), waste: [], draw: draw === 3 ? 3 : 1 };
  }
  const clone = st => ({ tab: st.tab.map(a => a.slice()), fnd: st.fnd.slice(), stock: st.stock.slice(), waste: st.waste.slice(), draw: st.draw });
  const isWon = st => st.fnd[0] + st.fnd[1] + st.fnd[2] + st.fnd[3] === 52;

  function canPlace(card, col) {   // đặt lá `card` lên cột `col`?
    if (!col.length) return rankOf(card) === 12;
    const top = col[col.length - 1];
    return (top & UP) !== 0 && isRed(top & 63) !== isRed(card) && rankOf(top & 63) === rankOf(card) + 1;
  }
  const flipTop = col => { if (col.length && !(col[col.length - 1] & UP)) col[col.length - 1] |= UP; };

  /* Đi một nước. src: {k:"w"} | {k:"t",col,idx} | {k:"f",s} | {k:"d"} (rút bài); dst: {k:"f"} | {k:"t",col}.
     Sửa thẳng st, trả true nếu đi được. */
  function tryMove(st, src, dst) {
    if (src.k === "d") {
      if (st.stock.length) { const n = Math.min(st.draw, st.stock.length); for (let i = 0; i < n; i++) st.waste.push(st.stock.pop()); return true; }
      if (st.waste.length) { st.stock = st.waste.reverse(); st.waste = []; return true; }
      return false;
    }
    if (src.k === "w") {
      if (!st.waste.length) return false;
      const card = st.waste[st.waste.length - 1];
      if (dst.k === "f") { const s = suitOf(card); if (st.fnd[s] !== rankOf(card)) return false; st.waste.pop(); st.fnd[s]++; return true; }
      if (dst.k === "t") { if (!canPlace(card, st.tab[dst.col])) return false; st.waste.pop(); st.tab[dst.col].push(card | UP); return true; }
      return false;
    }
    if (src.k === "t") {
      const col = st.tab[src.col]; if (!col) return false;
      const v = col[src.idx]; if (v === undefined || !(v & UP)) return false;
      const card = v & 63;
      if (dst.k === "f") {
        if (src.idx !== col.length - 1) return false;
        const s = suitOf(card); if (st.fnd[s] !== rankOf(card)) return false;
        col.pop(); st.fnd[s]++; flipTop(col); return true;
      }
      if (dst.k === "t") {
        if (dst.col === src.col || !canPlace(card, st.tab[dst.col])) return false;
        const moved = col.splice(src.idx); for (const m of moved) st.tab[dst.col].push(m); flipTop(col); return true;
      }
      return false;
    }
    if (src.k === "f") {
      const s = src.s; if (!(st.fnd[s] > 0) || dst.k !== "t") return false;
      const card = s * 13 + st.fnd[s] - 1;
      if (!canPlace(card, st.tab[dst.col])) return false;
      st.fnd[s]--; st.tab[dst.col].push(card | UP); return true;
    }
    return false;
  }

  /* Chọn chỗ đi cho lá được bấm (bấm là tự đi): ưu tiên lên móng, rồi cột có lá, rồi cột trống. Trả dst hoặc null. */
  function autoTarget(st, src) {
    let card;
    if (src.k === "w") { if (!st.waste.length) return null; card = st.waste[st.waste.length - 1]; }
    else if (src.k === "t") { const v = st.tab[src.col][src.idx]; if (v === undefined || !(v & UP)) return null; card = v & 63; }
    else return null;
    const single = src.k === "w" || src.idx === st.tab[src.col].length - 1;
    if (single && st.fnd[suitOf(card)] === rankOf(card)) return { k: "f" };
    for (let c = 0; c < 7; c++) if ((src.k !== "t" || c !== src.col) && st.tab[c].length && canPlace(card, st.tab[c])) return { k: "t", col: c };
    for (let c = 0; c < 7; c++) {
      if (st.tab[c].length || (src.k === "t" && c === src.col) || rankOf(card) !== 12) continue;
      if (src.k === "t" && src.idx === 0) continue;   // vua đã nằm đầu cột thì chuyển sang cột trống vô ích
      return { k: "t", col: c };
    }
    return null;
  }

  /* ---------- BỘ GIẢI (DFS có nhớ thế bài, nhìn được mọi lá úp) ---------- */
  function solve(st0, cap) {
    cap = cap || 60000;
    const path = [], seen = new Set(); let nodes = 0, aborted = false;
    const keyOf = st => st.tab.map(a => a.join(",")).sort().join("|") + "#" + st.fnd.join("") + "#" + st.stock.join(",") + "#" + st.waste.join(",");
    function genMoves(st) {
      const out = [];   // [ưu tiên, src, dst]
      let emptyDone = false;
      const emptyCol = st.tab.findIndex(a => !a.length);
      for (let c = 0; c < 7; c++) {
        const col = st.tab[c]; let fu = 0; while (fu < col.length && !(col[fu] & UP)) fu++;
        for (let idx = fu; idx < col.length; idx++) {
          const card = col[idx] & 63;
          for (let d = 0; d < 7; d++) {
            if (d === c) continue;
            const dest = st.tab[d];
            if (dest.length === 0) { if (rankOf(card) !== 12 || idx === 0 || d !== emptyCol) continue; }
            else if (!canPlace(card, dest)) continue;
            const pr = idx === fu && fu > 0 ? 0 : (idx === fu && fu === 0 ? 1 : 3);
            out.push([pr, { k: "t", col: c, idx }, { k: "t", col: d }]);
          }
        }
      }
      if (st.waste.length) {
        const card = st.waste[st.waste.length - 1];
        if (st.fnd[suitOf(card)] === rankOf(card)) out.push([4, { k: "w" }, { k: "f" }]);
        for (let d = 0; d < 7; d++) {
          const dest = st.tab[d];
          if (dest.length === 0) { if (rankOf(card) !== 12 || d !== emptyCol) continue; } else if (!canPlace(card, dest)) continue;
          out.push([2, { k: "w" }, { k: "t", col: d }]);
        }
      }
      for (let c = 0; c < 7; c++) {
        const col = st.tab[c]; if (!col.length) continue;
        const card = col[col.length - 1] & 63;
        if (st.fnd[suitOf(card)] === rankOf(card)) out.push([4, { k: "t", col: c, idx: col.length - 1 }, { k: "f" }]);
      }
      if (st.stock.length || st.waste.length) out.push([5, { k: "d" }, null]);
      return out.sort((a, b) => a[0] - b[0]);
    }
    function safeAuto(st) {
      let moved = true;
      while (moved) {
        moved = false;
        const check = (card, src) => {
          const s = suitOf(card), r = rankOf(card);
          if (st.fnd[s] !== r) return false;
          const o1 = isRed(card) ? 0 : 1, o2 = isRed(card) ? 2 : 3;   // 2 chất khác màu
          if (!(r <= 1 || (st.fnd[o1] >= r && st.fnd[o2] >= r))) return false;
          tryMove(st, src, { k: "f" }); path.push([src, { k: "f" }]); return true;
        };
        if (st.waste.length && check(st.waste[st.waste.length - 1], { k: "w" })) { moved = true; continue; }
        for (let c = 0; c < 7; c++) {
          const col = st.tab[c]; if (!col.length) continue;
          if (check(col[col.length - 1] & 63, { k: "t", col: c, idx: col.length - 1 })) { moved = true; break; }
        }
      }
    }
    function dfs(st) {
      if (++nodes > cap) { aborted = true; return false; }
      const start = path.length;
      safeAuto(st);
      if (isWon(st)) return true;
      const k = keyOf(st);
      if (seen.has(k)) { path.length = start; return false; }
      seen.add(k);
      for (const [, src, dst] of genMoves(st)) {
        const child = clone(st);
        if (!tryMove(child, src, dst)) continue;
        path.push([src, dst]);
        if (dfs(child)) return true;
        path.pop();
        if (aborted) break;
      }
      path.length = start; return false;
    }
    const st = clone(st0);
    if (isWon(st)) return { moves: [], nodes: 0 };
    const ok = dfs(st);
    return ok ? { moves: path.map(p => ({ src: p[0], dst: p[1] })), nodes } : { moves: null, nodes, aborted };
  }

  /* Chia một ván luôn thắng được: thử từng seed, giữ ván nào bộ giải tìm ra lời giải. */
  function dealSolvable(draw, seed0, cap, maxTry) {
    let seed = seed0 >>> 0;
    for (let i = 0; i < (maxTry || 60); i++, seed = (seed + 1) >>> 0) {
      const st = dealFrom(shuffledDeck(seed), draw);
      const r = solve(st, cap || 30000);
      if (r.moves) return { st, seed, tries: i + 1, solution: r.moves.length };
    }
    return { st: dealFrom(shuffledDeck(seed0), draw), seed: seed0, tries: -1, solution: 0 };   // không nên xảy ra
  }

  return { UP, rankOf, suitOf, isRed, shuffledDeck, dealFrom, clone, isWon, canPlace, tryMove, autoTarget, solve, dealSolvable };
});
