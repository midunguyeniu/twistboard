/* ============================================================
   DÒ MÌN CỔ ĐIỂN: luật + bộ gợi ý (chạy được cả trong trình duyệt lẫn Node để test)
   - Bàn: w cột x h hàng, ô đánh số i = hàng * w + cột. Mìn đặt lúc bấm ô đầu tiên (ô đó luôn an toàn)
     hoặc đặt sẵn theo seed (Đề hôm nay, kèm 1 vùng trống mở sẵn để mọi người xuất phát giống nhau).
   - Gợi ý (solve) chỉ nhìn những gì người chơi thấy (ô nào mở, số bao nhiêu), không nhìn vị trí mìn.
   ============================================================ */
(function (root, factory) {
  const E = factory();
  if (typeof module === "object" && module.exports) module.exports = E; else root.MS = E;
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const LEVELS = { easy: { w: 9, h: 9, m: 10 }, normal: { w: 16, h: 16, m: 40 }, hard: { w: 30, h: 16, m: 99 } };
  // điện thoại: ô luôn vuông và cả bàn phải nằm gọn một màn hình (không cuộn ngang lẫn dọc) nên ★★ ★★★ có ít ô hơn; mật độ mìn giữ gần như bản máy tính
  const LEVELS_P = { easy: { w: 9, h: 9, m: 10 }, normal: { w: 12, h: 16, m: 30 }, hard: { w: 12, h: 20, m: 50 } };
  // Tuỳ chỉnh: máy tính rộng 8-40, cao 8-30, mìn 10 tới 35% số ô; điện thoại (cả bàn vừa một màn hình) rộng 6-12, cao 6-20, mìn 5 tới 30% số ô
  const LIMITS = { wMin: 8, wMax: 40, hMin: 8, hMax: 30, mMin: 10, mRatio: 0.35 };
  const LIMITS_P = { wMin: 6, wMax: 12, hMin: 6, hMax: 20, mMin: 5, mRatio: 0.30 };

  function hashStr(s) { let h = 2166136261 >>> 0; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h >>> 0; }
  function makeRng(seed) {
    let a = seed >>> 0;
    return function () { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }

  const levelsFor = portrait => (portrait ? LEVELS_P : LEVELS);
  const limitsFor = portrait => (portrait ? LIMITS_P : LIMITS);
  function mineRange(w, h, portrait) { const L = limitsFor(portrait); return { min: L.mMin, max: Math.max(L.mMin, Math.floor(w * h * L.mRatio)) }; }
  function clampCustom(w, h, m, portrait) {
    const L = limitsFor(portrait);
    w = Math.max(L.wMin, Math.min(L.wMax, Math.round(+w) || L.wMin));
    h = Math.max(L.hMin, Math.min(L.hMax, Math.round(+h) || L.hMin));
    const r = mineRange(w, h, portrait);
    m = Math.max(r.min, Math.min(r.max, Math.round(+m) || r.min));
    return { w, h, m };
  }

  const NB = new Map();
  function neighbors(w, h) {   // danh sách 8 ô quanh mỗi ô (cache theo cỡ bàn)
    const key = w + "x" + h; let r = NB.get(key); if (r) return r;
    r = new Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const a = [];
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const nx = x + dx, ny = y + dy;
        if (nx >= 0 && nx < w && ny >= 0 && ny < h) a.push(ny * w + nx);
      }
      r[y * w + x] = a;
    }
    NB.set(key, r); return r;
  }

  function placeMines(w, h, m, rng, avoid) {
    const N = w * h, skip = new Set(avoid || []), pool = [];
    for (let i = 0; i < N; i++) if (!skip.has(i)) pool.push(i);
    const mines = new Uint8Array(N);
    for (let k = 0; k < m && k < pool.length; k++) {   // xáo từng phần (Fisher-Yates)
      const j = k + Math.floor(rng() * (pool.length - k));
      const t = pool[k]; pool[k] = pool[j]; pool[j] = t; mines[pool[k]] = 1;
    }
    return mines;
  }
  function countAround(w, h, mines) {
    const nb = neighbors(w, h), cnt = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) { let c = 0; for (const j of nb[i]) c += mines[j]; cnt[i] = c; }
    return cnt;
  }

  /* ---------- VÁN CHƠI ----------
     st: 0 chưa mở, 1 đã mở, 2 cắm cờ. over: 0 đang chơi, 1 thắng, 2 thua. */
  function createGame(w, h, m, opts) {
    opts = opts || {};
    const N = w * h, nb = neighbors(w, h);
    const g = {
      w, h, m, N, st: new Uint8Array(N), mines: null, cnt: null, opened: 0, flags: 0, over: 0, boom: -1, started: false,
      rng: opts.seed != null ? makeRng(opts.seed) : Math.random,
    };
    if (opts.seed != null) {   // đề cố định: đặt mìn ngay, chọn 1 ô trống (0 mìn quanh) làm điểm mở sẵn
      g.mines = placeMines(w, h, m, g.rng, []); g.cnt = countAround(w, h, g.mines);
      const zeros = []; for (let i = 0; i < N; i++) if (!g.mines[i] && g.cnt[i] === 0) zeros.push(i);
      if (!zeros.length) { for (let i = 0; i < N; i++) if (!g.mines[i]) zeros.push(i); }
      g.start = zeros[Math.floor(g.rng() * zeros.length)];
    }
    function flood(i, changed) {
      const stack = [i];
      while (stack.length) {
        const c = stack.pop();
        if (g.st[c] !== 0) continue;
        g.st[c] = 1; g.opened++; changed.push(c);
        if (g.cnt[c] === 0) for (const j of nb[c]) if (g.st[j] === 0) stack.push(j);
      }
    }
    function checkWin(changed) {
      if (g.opened === N - m) {
        g.over = 1;
        for (let i = 0; i < N; i++) if (g.mines[i] && g.st[i] !== 2) { g.st[i] = 2; g.flags++; changed.push(i); }
      }
    }
    g.reveal = function (i) {   // trả về { changed: [ô đổi], boom: ô nổ hoặc -1 }
      const changed = [];
      if (g.over || g.st[i] !== 0) return { changed, boom: -1 };
      if (!g.mines) { g.mines = placeMines(w, h, m, g.rng, [i]); g.cnt = countAround(w, h, g.mines); }
      g.started = true;
      if (g.mines[i]) { g.st[i] = 1; g.boom = i; g.over = 2; changed.push(i); return { changed, boom: i }; }
      flood(i, changed); checkWin(changed);
      return { changed, boom: -1 };
    };
    g.openStart = function () { const changed = []; if (g.start != null) { flood(g.start, changed); g.started = true; } return changed; };
    g.toggleFlag = function (i) {
      if (g.over || g.st[i] === 1) return false;
      if (g.st[i] === 2) { g.st[i] = 0; g.flags--; } else { g.st[i] = 2; g.flags++; }
      return true;
    };
    g.known = function () {   // cái người chơi nhìn thấy: -1 chưa mở, 0-8 số của ô đã mở
      const k = new Int8Array(N).fill(-1);
      for (let i = 0; i < N; i++) if (g.st[i] === 1 && g.cnt) k[i] = g.cnt[i];
      return k;
    };
    return g;
  }

  /* ---------- GỢI Ý: suy luận chắc chắn từ các ô số đang thấy ----------
     known: Int8Array (-1 = chưa mở). Cờ của người chơi không được dùng (cờ sai không làm lệch gợi ý).
     Trả về { safe: [ô chắc chắn an toàn], mine: [ô chắc chắn có mìn] }. */
  function solve(w, h, known, totalMines) {
    const N = w * h, nb = neighbors(w, h);
    const dec = new Uint8Array(N);   // 0 chưa rõ, 1 an toàn, 2 mìn
    const cons = [];
    for (let i = 0; i < N; i++) {
      if (known[i] < 0) continue;
      const cells = []; for (const j of nb[i]) if (known[j] < 0) cells.push(j);
      if (cells.length) cons.push({ cells, need: known[i] });
    }
    let hiddenCount = 0; for (let i = 0; i < N; i++) if (known[i] < 0) hiddenCount++;

    function simplify() {   // gỡ ô đã rõ khỏi mỗi ràng buộc; trả về true nếu có ô mới rõ
      let any = false, again = true;
      while (again) {
        again = false;
        for (const c of cons) {
          if (c.done) continue;
          if (c.cells.some(j => dec[j])) {
            const rest = []; let need = c.need;
            for (const j of c.cells) { if (dec[j] === 2) need--; else if (dec[j] === 0) rest.push(j); }
            c.cells = rest; c.need = need;
          }
          if (!c.cells.length) { c.done = true; continue; }
          if (c.need < 0 || c.need > c.cells.length) { c.done = true; continue; }   // dữ liệu mâu thuẫn: bỏ qua
          if (c.need === 0) { for (const j of c.cells) dec[j] = 1; c.done = true; again = any = true; }
          else if (c.need === c.cells.length) { for (const j of c.cells) dec[j] = 2; c.done = true; again = any = true; }
        }
        if (again) continue;
        // luật tập con: A nằm trong B thì phần B \ A có (needB - needA) mìn
        const live = cons.filter(c => !c.done), by = new Map();
        for (const c of live) for (const j of c.cells) { let a = by.get(j); if (!a) by.set(j, a = []); a.push(c); }
        for (const A of live) {
          if (A.done) continue;
          const seen = new Set();
          for (const B of by.get(A.cells[0]) || []) {
            if (B === A || B.done || seen.has(B) || B.cells.length <= A.cells.length) continue;
            seen.add(B);
            const bs = new Set(B.cells);
            if (!A.cells.every(j => bs.has(j))) continue;
            const as = new Set(A.cells), diff = B.cells.filter(j => !as.has(j)), dn = B.need - A.need;
            if (dn === 0) { for (const j of diff) if (!dec[j]) { dec[j] = 1; again = any = true; } }
            else if (dn === diff.length) { for (const j of diff) if (!dec[j]) { dec[j] = 2; again = any = true; } }
          }
        }
      }
      return any;
    }

    function enumerate() {   // vét cạn từng cụm ô biên nhỏ: ô nào luôn an toàn / luôn mìn trong mọi cách xếp
      const live = cons.filter(c => !c.done);
      if (!live.length) return false;
      const cellToCons = new Map();
      live.forEach((c, k) => { for (const j of c.cells) { let a = cellToCons.get(j); if (!a) cellToCons.set(j, a = []); a.push(k); } });
      const seenC = new Set(); let any = false;
      for (let s = 0; s < live.length; s++) {
        if (seenC.has(s)) continue;
        const compC = [], compCells = new Set(), q = [s]; seenC.add(s);
        while (q.length) {
          const k = q.pop(); compC.push(k);
          for (const j of live[k].cells) { compCells.add(j); for (const k2 of cellToCons.get(j)) if (!seenC.has(k2)) { seenC.add(k2); q.push(k2); } }
        }
        if (compCells.size > 34) continue;
        const cells = [...compCells], idx = new Map(cells.map((j, t) => [j, t]));
        const cc = compC.map(k => ({ cells: live[k].cells.map(j => idx.get(j)), need: live[k].need }));
        const inCons = cells.map(() => []); cc.forEach((c, k) => c.cells.forEach(t => inCons[t].push(k)));
        // thứ tự gán: đi lan theo ràng buộc để cắt nhánh sớm
        const order = [], used = new Set();
        const add = t => { if (!used.has(t)) { used.add(t); order.push(t); } };
        add(0);
        for (let p = 0; p < order.length; p++) for (const k of inCons[order[p]]) for (const t of cc[k].cells) add(t);
        for (let t = 0; t < cells.length; t++) add(t);
        const asg = new Int8Array(cells.length).fill(-1);
        const mc = cc.map(() => 0), uc = cc.map(c => c.cells.length);   // mìn đã gán / ô chưa gán trong từng ràng buộc
        const everMine = new Uint8Array(cells.length), everSafe = new Uint8Array(cells.length);
        let sols = 0, nodes = 0, abort = false;
        (function dfs(p) {
          if (abort) return;
          if (++nodes > 400000) { abort = true; return; }
          if (p === order.length) { sols++; for (let t = 0; t < cells.length; t++) (asg[t] ? everMine : everSafe)[t] = 1; return; }
          const t = order[p];
          for (let v = 0; v <= 1; v++) {
            let ok = true;
            for (const k of inCons[t]) { mc[k] += v; uc[k]--; }
            for (const k of inCons[t]) if (mc[k] > cc[k].need || mc[k] + uc[k] < cc[k].need) { ok = false; break; }
            if (ok) { asg[t] = v; dfs(p + 1); asg[t] = -1; }
            for (const k of inCons[t]) { mc[k] -= v; uc[k]++; }
          }
        })(0);
        if (abort || !sols) continue;
        for (let t = 0; t < cells.length; t++) {
          if (everMine[t] && !everSafe[t] && !dec[cells[t]]) { dec[cells[t]] = 2; any = true; }
          else if (everSafe[t] && !everMine[t] && !dec[cells[t]]) { dec[cells[t]] = 1; any = true; }
        }
      }
      return any;
    }

    function byTotal() {   // theo tổng số mìn của cả bàn
      if (totalMines == null) return false;
      let mines = 0, undecided = 0;
      for (let i = 0; i < N; i++) if (known[i] < 0) { if (dec[i] === 2) mines++; else if (!dec[i]) undecided++; }
      if (!undecided) return false;
      if (mines === totalMines) { for (let i = 0; i < N; i++) if (known[i] < 0 && !dec[i]) dec[i] = 1; return true; }
      if (mines + undecided === totalMines) { for (let i = 0; i < N; i++) if (known[i] < 0 && !dec[i]) dec[i] = 2; return true; }
      return false;
    }

    if (!hiddenCount) return { safe: [], mine: [] };
    for (let guard = 0; guard < 60; guard++) {
      if (simplify()) continue;
      if (enumerate()) continue;
      if (byTotal()) continue;
      break;
    }
    const safe = [], mine = [];
    for (let i = 0; i < N; i++) if (known[i] < 0) { if (dec[i] === 1) safe.push(i); else if (dec[i] === 2) mine.push(i); }
    return { safe, mine };
  }

  return { LEVELS, LEVELS_P, LIMITS, LIMITS_P, levelsFor, limitsFor, mineRange, hashStr, makeRng, clampCustom, neighbors, placeMines, countAround, createGame, solve };
});
