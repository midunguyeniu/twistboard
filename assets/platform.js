/* ============================================================
   TWISTBOARD: phần dùng chung (header, ngôn ngữ, danh sách game, trang chủ, trang "sắp ra mắt")
   Trang nào cũng: <html data-tb-root="đường dẫn tới thư mục gốc">, nạp platform.css + platform.js trong <head>,
   rồi đặt <div id="tb-header"></div><script>TB.mountHeader(...)</script> ngay đầu <body>.
   Thêm game mới: thêm 1 mục vào GAMES (và ảnh vuông trong assets/thumbs/).
   ============================================================ */
(function () {
  "use strict";
  const ROOT = document.documentElement.dataset.tbRoot || "";
  /* Link tới trang trong site. Trên web, "games/x/" tự mở index.html; mở thẳng file trên ổ đĩa (file://) thì trình duyệt
     chỉ hiện danh sách thư mục, nên lúc đó trỏ thẳng tới index.html. */
  const ON_DISK = location.protocol === "file:";
  const link = p => { const u = ROOT + p; return ON_DISK && (u === "" || u.endsWith("/")) ? u + "index.html" : (u || "./"); };

  /* ---------- MÁY CHỦ KẾT NỐI CHO CHƠI ONLINE (PeerJS) ----------
     Hai máy ở hai mạng khác nhau thường không nối thẳng được, phải đi vòng qua máy chủ trung chuyển TURN.
     TURN công cộng của PeerJS (eu-0/us-0.turn.peerjs.com) đã chết (11/2026), nên dùng TURN Metered của chủ game
     (gói miễn phí 500 MB/tháng, không cần thẻ; hết lượt thì chỉ còn nối thẳng, không bị tính tiền). Mọi game gọi `new Peer(...)` sau khi nạp PeerJS; ở đây chặn lúc PeerJS gán window.Peer và
     bọc lại để mọi Peer tự dùng danh sách ICE_SERVERS này, nên không phải sửa từng game. */
  const TURN_USER = "626d1e54e314f6fbc4cd398d", TURN_PASS = "1YiKY/GwBcb59EzP";   // credential Metered của chủ game (TURN Server → Credentials, gói 500 MB không thẻ, 11/2026); lộ công khai là chấp nhận
  const ICE_SERVERS = [
    { urls: "stun:stun.l.google.com:19302" },
    { urls: "stun:stun.relay.metered.ca:80" },
  ].concat(TURN_USER ? [{
    urls: ["turn:global.relay.metered.ca:80", "turn:global.relay.metered.ca:80?transport=tcp",
      "turn:global.relay.metered.ca:443", "turns:global.relay.metered.ca:443?transport=tcp"],
    username: TURN_USER, credential: TURN_PASS,
  }] : []);
  (function hookPeer() {
    let Wrapped;
    try {
      Object.defineProperty(window, "Peer", {
        configurable: true,
        get() { return Wrapped; },
        set(P) {
          Wrapped = typeof P !== "function" ? P : class extends P {
            constructor(id, opt) {
              if (id && typeof id === "object") { opt = id; id = undefined; }
              opt = Object.assign({}, opt);
              opt.config = Object.assign({}, opt.config, { iceServers: (opt.config && opt.config.iceServers) || ICE_SERVERS });
              super(id, opt);
            }
          };
        },
      });
    } catch (e) {}
  })();

  /* ---------- NGÔN NGỮ (dùng chung khoá localStorage "lang" với game) ---------- */
  let LANG = "vi";
  try { const s = localStorage.getItem("lang"); LANG = s === "vi" || s === "en" ? s : ((navigator.language || "").toLowerCase().startsWith("vi") ? "vi" : "en"); }
  catch (e) { LANG = (navigator.language || "").toLowerCase().startsWith("vi") ? "vi" : "en"; }
  const listeners = [];

  const I18N = {
    vi: {
      home_title: "Twistboard · Game cờ biến thể", search_ph: "Nhập tên game...", search_btn: "Tìm", close: "Đóng", credit: "Game được làm bởi Gary Duc Nguyen", src_dp: "Lấy cảm hứng từ The Devil's Plan", st_play: "Chơi game", st_tut: "Hướng dẫn", st_rules: "Luật chơi", st_exit: "Thoát",
      all_games: "Tất cả game", games_n: "{0} game", empty: "Không tìm thấy game nào khớp với “{0}”.", empty_cat: "Chưa có game nào trong mục này.",
      play: "Chơi ngay", home: "Trang chủ", soon: "Sắp ra mắt", soon_dev: "Game đang được phát triển",
      soon_desc_todo: "Mô tả luật chơi sẽ được cập nhật sớm.", back_home: "Về trang chủ", try_other: "Trong lúc chờ, thử {0}",
      footer: "Twistboard · Game được làm bởi Gary Duc Nguyen",
      cat_all: "Tất cả", cat_all_s: "Tất cả", cat_online: "Chơi online", cat_ai: "Đấu với máy", cat_soon: "Sắp ra mắt", cat_chess: "Cờ", cat_caro: "Cờ ca-rô", cat_puzzle: "Đố trí", cat_card: "Poker", cat_strategy: "Chiến thuật", cat_2p: "2 người",
    },
    en: {
      home_title: "Twistboard · Board games with a twist", search_ph: "Search games...", search_btn: "Search", close: "Close", credit: "Game made by Gary Duc Nguyen", src_dp: "Inspired by The Devil's Plan game", st_play: "Play game", st_tut: "Tutorials", st_rules: "Rules", st_exit: "Exit",
      all_games: "All games", games_n: "{0} games", empty: "No games match “{0}”.", empty_cat: "No games in this category yet.",
      play: "Play now", home: "Home", soon: "Coming soon", soon_dev: "This game is in development",
      soon_desc_todo: "The rules will be announced soon.", back_home: "Back to home", try_other: "Meanwhile, try {0}",
      footer: "Twistboard · Games made by Gary Duc Nguyen",
      cat_all: "All games", cat_all_s: "All", cat_online: "Online", cat_ai: "Vs AI", cat_soon: "Coming soon", cat_chess: "Chess", cat_caro: "Gomoku", cat_puzzle: "Puzzles", cat_card: "Poker", cat_strategy: "Strategy", cat_2p: "2 players",
    },
  };
  const t = (key, ...a) => String(I18N[LANG][key] ?? I18N.vi[key] ?? key).replace(/\{(\d)\}/g, (m, i) => a[i]);
  const L = obj => (obj && (obj[LANG] ?? obj.vi)) || "";   // chọn chữ theo ngôn ngữ từ {vi, en}

  /* ---------- DANH SÁCH GAME ---------- */
  const GAMES = [
    {
      id: "summoning-chess", status: "live", big: true, path: "games/summoning-chess/", thumb: "assets/thumbs/summoning-chess.svg",
      name: { vi: "Cờ Vua Triệu Hồi", en: "Summoning Chess" },
      meta: { vi: "Đấu máy · 2 người · Online", en: "Vs AI · 2 players · Online" },
      tagline: { vi: "Bắt đầu chỉ với Vua, gom tài nguyên để triệu hồi quân", en: "Start with a lone King, gather resources and summon an army" },
      tags: ["chess", "2p", "online", "ai"], aliases: ["summoning chess", "co vua trieu hoi", "chess", "co vua"],
    },
    {
      id: "original-chess", status: "live", path: "games/original-chess/", thumb: "assets/thumbs/original-chess.svg",
      name: { vi: "Cờ Vua Truyền Thống", en: "Original Chess" },
      meta: { vi: "Đấu máy · 2 người · Online", en: "Vs AI · 2 players · Online" },
      tagline: { vi: "Cờ vua luật FIDE, có đồng hồ thi đấu", en: "Classic FIDE chess with tournament clocks" },
      tags: ["chess", "2p", "online", "ai"], aliases: ["original chess", "co vua truyen thong", "co vua", "chess", "classic chess"],
    },
    {
      id: "chinese-chess", status: "live", path: "games/chinese-chess/", thumb: "assets/thumbs/chinese-chess.svg",
      name: { vi: "Cờ Tướng", en: "Chinese Chess" },
      meta: { vi: "Đấu máy · 2 người · Online", en: "Vs AI · 2 players · Online" },
      tagline: { vi: "Cờ Tướng truyền thống trên bàn 9×10", en: "Traditional xiangqi on a 9×10 board" },
      tags: ["chess", "2p", "online", "ai"], aliases: ["chinese chess", "co tuong", "xiangqi", "tuong ky", "chess"],
    },
    {
      id: "racing-kings", status: "live", path: "games/racing-kings/", thumb: "assets/thumbs/racing-kings.svg",
      name: { vi: "Đua Vua", en: "Racing Kings" },
      meta: { vi: "Đấu máy · 2 người · Online", en: "Vs AI · 2 players · Online" },
      tagline: { vi: "Đưa Vua về hàng 8 trước, cấm chiếu", en: "Race your King to the 8th rank, no checks allowed" },
      tags: ["chess", "2p", "online", "ai"], aliases: ["racing kings", "dua vua", "co vua dua vua", "chess variant", "co vua", "chess"],
    },
    {
      id: "nine-mens-morris", status: "live", path: "games/nine-mens-morris/", thumb: "assets/thumbs/nine-mens-morris.svg",
      name: { vi: "Nine Men's Morris", en: "Nine Men's Morris" },
      meta: { vi: "Đấu máy · Online", en: "Vs AI · Online" },
      tagline: { vi: "Xếp 3 quân thẳng hàng thành cối xay để ăn quân đối thủ", en: "Line up three to form a mill and take an enemy piece" },
      tags: ["chess", "online", "ai"], aliases: ["nine mens morris", "nine men's morris", "9 mens morris", "morris", "mill", "muhle", "co coi xay", "coi xay", "cuu tu ky", "9 quan", "chess"],
    },
    {
      id: "card-janggi", status: "live", path: "games/card-janggi/", thumb: "assets/thumbs/card-janggi.svg",
      name: { vi: "Cờ Tướng Thẻ Bài", en: "Card Janggi" },
      meta: { vi: "Đấu máy · Online", en: "Vs AI · Online" },
      tagline: { vi: "5 thẻ con vật xếp úp quyết định nước đi: ăn Vua hoặc đưa Vua về đích", en: "Five face-down animal cards decide your moves: take the king or reach its square" },
      tags: ["chess", "online", "ai", "2p"], aliases: ["card janggi", "cardjanggi", "janggi", "co tuong the bai", "co tuong", "the bai", "the con vat", "chuot ngua khi voi huou", "devils plan", "chess"],
    },
    {
      id: "blind-gomoku", status: "live", path: "games/blind-gomoku/", thumb: "assets/thumbs/blind-gomoku.svg",
      name: { vi: "Cờ Ca-rô Mù", en: "Blind Gomoku" },
      meta: { vi: "Đấu máy · Online", en: "Vs AI · Online" },
      tagline: { vi: "Xếp 5 quân liền hàng khi mọi quân trông như nhau", en: "Get five in a row when every stone looks the same" },
      tags: ["caro", "online", "ai"], aliases: ["blind gomoku", "co caro mu", "caro mu", "gomoku", "caro", "devils gomoku", "omok"],
    },
    {
      id: "point-gomoku", status: "live", path: "games/point-gomoku/", thumb: "assets/thumbs/point-gomoku.svg",
      name: { vi: "Cờ Ca-rô Cược Điểm", en: "Point Gomoku" },
      meta: { vi: "Đấu máy · Online", en: "Vs AI · Online" },
      tagline: { vi: "Cược điểm kín để giành từng ô, rồi xếp 5 quân", en: "Bid in secret for each square, then line up five" },
      tags: ["caro", "online", "ai"], aliases: ["point gomoku", "point omok", "co caro cuoc diem", "caro cuoc diem", "dat cuoc diem", "gomoku", "caro", "omok"],
      desc: null,   // TODO: như trên
    },
    {
      id: "sliding-tictactoe", status: "live", path: "games/sliding-tictactoe/", thumb: "assets/thumbs/sliding-tictactoe.svg",
      name: { vi: "Cờ ca-rô trượt", en: "Sliding Tic Tac Toe" },
      meta: { vi: "Đấu máy · Online", en: "Vs AI · Online" },
      tagline: { vi: "Mỗi bên chỉ 3 quân, hết quân thì kéo quân cũ đi", en: "Only 3 pieces each, then slide your old ones around" },
      tags: ["caro", "online", "ai"], aliases: ["sliding tic tac toe", "co ca ro truot", "ca ro truot", "caro truot", "tic tac toe", "tictactoe", "ca ro 3x3", "caro 3x3", "co ca ro", "caro", "xo", "x o", "keo quan"],
    },
    {
      id: "ultimate-tictactoe", status: "live", path: "games/ultimate-tictactoe/", thumb: "assets/thumbs/ultimate-tictactoe.svg",
      name: { vi: "Cờ ca-rô tối thượng", en: "Ultimate Tic Tac Toe" },
      meta: { vi: "Đấu máy · Online", en: "Vs AI · Online" },
      tagline: { vi: "9 bàn ca-rô lồng nhau, nước của bạn chọn bàn cho đối thủ", en: "Nine boards in one, your move picks your opponent's board" },
      tags: ["caro", "online", "ai"], aliases: ["ultimate tic tac toe", "co ca ro toi thuong", "ca ro toi thuong", "caro toi thuong", "super tic tac toe", "meta tic tac toe", "tic tac toe", "tictactoe", "ca ro long nhau", "caro 9 ban", "co ca ro", "caro", "xo"],
    },
    {
      id: "equation-hilo", tut: true, status: "live", path: "games/equation-hilo/", thumb: "assets/thumbs/equation-hilo.svg",
      name: { vi: "Poker Phép Tính", en: "Equation Hi-Lo" },
      meta: { vi: "Đấu máy · Online 2-5 người", en: "Vs AI · Online 2-5 players" },
      tagline: { vi: "Ghép phép tính sát 1 hoặc 20, cược như poker", en: "Build an equation close to 1 or 20, bet like poker" },
      tags: ["card", "online", "ai"], aliases: ["equation hi-lo", "equation hilo", "poker phep tinh", "math poker", "poker toan", "poker", "phep tinh", "devils plan", "bai"],
    },
    {
      id: "hit-stay", tut: true, status: "live", path: "games/hit-stay/", thumb: "assets/thumbs/hit-stay.svg",
      name: { vi: "Hit, Stay", en: "Hit, Stay" },
      meta: { vi: "Đấu máy · Online 2-5 người", en: "Vs AI · Online 2-5 players" },
      tagline: { vi: "Sát giới hạn nhất mà không vượt thì ăn cả pot", en: "Get closest to the limit without going over" },
      tags: ["card", "online", "ai"], aliases: ["hit stay", "hit, stay", "hitstay", "hit or stay", "rut bai", "gioi han", "xuc xac", "devils plan", "bai"],
    },
    {
      id: "memory-poker", status: "live", path: "games/memory-poker/", thumb: "assets/thumbs/memory-poker.svg",
      name: { vi: "Poker Trí Nhớ", en: "Memory Poker" },
      meta: { vi: "Đấu máy · Luyện tập · Online 2 người", en: "Vs AI · Practice · Online 2 players" },
      tagline: { vi: "Nhớ 16 lá trong 30 giây, lật đúng 2 lá ghép tay poker mạnh nhất", en: "Memorize 16 cards in 30 seconds, then flip 2 for the best poker hand" },
      tags: ["card", "online", "ai", "2p"], aliases: ["memory poker", "poker tri nho", "tri nho", "ghi nho", "nho bai", "lat bai", "poker", "devils plan", "bai"],
    },
    {
      id: "poker-dice", tut: true, status: "live", path: "games/poker-dice/", thumb: "assets/thumbs/poker-dice.svg",
      srcShort: { vi: "Theo Poker Dice cổ điển", en: "Based on classic Poker Dice" },
      name: { vi: "Poker Xúc Xắc", en: "Poker Dice" },
      meta: { vi: "Đấu máy · Online 2-5 người", en: "Vs AI · Online 2-5 players" },
      tagline: { vi: "Đổ 5 xúc xắc ghép tay poker, viên giữ lại phải lật ngửa", en: "Roll five dice into a poker hand; the dice you keep go face up" },
      tags: ["card", "online", "ai"], aliases: ["poker dice", "poker xuc xac", "xuc xac", "do xuc xac", "dice poker", "dice", "poker", "bai"],
    },
    {
      id: "sniper-holdem", tut: true, status: "live", path: "games/sniper-holdem/", thumb: "assets/thumbs/sniper-holdem.svg",
      name: { vi: "Poker Bắn Tỉa", en: "Sniper Hold'em" },
      meta: { vi: "Đấu máy · Online 2-5 người", en: "Vs AI · Online 2-5 players" },
      tagline: { vi: "Tay mạnh nhất thắng, trừ khi bị bắn tỉa trúng", en: "The best hand wins, unless it gets sniped" },
      tags: ["card", "online", "ai"], aliases: ["sniper holdem", "sniper hold'em", "snipe holdem", "snipe hold'em", "poker ban tia", "ban tia", "sniper", "hold em", "holdem", "poker", "devils plan", "bai"],
    },
    {
      id: "call-the-liar", status: "live", path: "games/call-the-liar/", thumb: "assets/thumbs/call-the-liar.svg",
      srcShort: { vi: "Lấy cảm hứng từ Liar's Bar", en: "Inspired by Liar's Bar" },
      name: { vi: "Bắt Nói Dối", en: "Call the Liar" },
      meta: { vi: "Đấu máy · Online 2-4 người", en: "Vs AI · Online 2-4 players" },
      tagline: { vi: "Úp bài, khai lá bàn, bị bắt nói dối thì bóp cò", en: "Play cards face down; get caught lying and pull the trigger" },
      tags: ["card", "online", "ai"], aliases: ["call the liar", "bat noi doi", "noi doi", "liar", "liars deck", "liar's deck", "liars bar", "liar's bar", "ban sung", "co quay", "roulette", "bluff", "bai"],
    },
    {
      id: "wall-go", status: "live", path: "games/wall-go/", thumb: "assets/thumbs/wall-go.svg",
      name: { vi: "Wall Go", en: "Wall Go" },
      meta: { vi: "Đấu máy · Online 2-4 người", en: "Vs AI · Online 2-4 players" },
      tagline: { vi: "Đi quân, dựng tường, khoanh đất nhiều nhất", en: "Move, build walls, claim the most land" },
      tags: ["strategy", "online", "ai"], aliases: ["wall go", "wallgo", "dung tuong", "xay tuong", "khoanh dat", "chiem dat", "devils plan", "chien thuat", "strategy"],
    },
    {
      id: "wall-go-2", status: "live", path: "games/wall-go-2/", thumb: "assets/thumbs/wall-go-2.svg",
      name: { vi: "Wall Go II", en: "Wall Go II" },
      meta: { vi: "Đấu máy · Online 2-4 người", en: "Vs AI · Online 2-4 players" },
      tagline: { vi: "Quân vuông đi thẳng, quân tròn rẽ góc, dựng tường khoanh đất", en: "Squares go straight, rounds turn corners; wall off the most land" },
      tags: ["strategy", "online", "ai"], aliases: ["wall go 2", "wall go ii", "wallgo 2", "wallgo2", "quan vuong", "quan tron", "dung tuong", "khoanh dat", "devils plan", "chien thuat", "strategy"],
    },
    {
      id: "bagh-chal", status: "live", path: "games/bagh-chal/", thumb: "assets/thumbs/bagh-chal.svg",
      name: { vi: "Bagh Chal", en: "Bagh Chal" },
      meta: { vi: "Đấu máy · Online 2 người", en: "Vs AI · Online 2 players" },
      tagline: { vi: "4 Hổ săn 20 Dê: Hổ ăn 5 con, hay Dê vây kín cả bầy Hổ", en: "4 tigers hunt 20 goats: capture 5, or trap every tiger" },
      tags: ["strategy", "online", "ai", "2p"], aliases: ["bagh chal", "baghchal", "bagh-chal", "tigers and goats", "tiger and goat", "ho va de", "ho de", "con ho", "con de", "nepal", "devils plan", "chien thuat", "strategy"],
    },
    {
      id: "heavy-13", status: "live", path: "games/heavy-13/", thumb: "assets/thumbs/heavy-13.svg",
      name: { vi: "Heavy 13", en: "Heavy 13" },
      meta: { vi: "Đấu máy · Online 3-6 người", en: "Vs AI · Online 3-6 players" },
      tagline: { vi: "Đặt đá lên cân, ai làm cân chạm 13 thì ôm hết đá về", en: "Load the scales; whoever tips one to 13 takes every rock" },
      tags: ["strategy", "online", "ai"], aliases: ["heavy 13", "heavy13", "heavy", "can da", "can 13", "13", "da", "devils plan", "chien thuat", "strategy"],
    },
    {
      id: "equation-traffic-light", status: "live", path: "games/equation-traffic-light/", thumb: "assets/thumbs/equation-traffic-light.svg",
      name: { vi: "Phương trình màu sắc", en: "Equation Traffic Light" },
      meta: { vi: "Đấu AI · Online 2 người", en: "Vs AI · Online 2 players" },
      tagline: { vi: "Đoán phép tính bí mật theo đèn xanh, vàng, đỏ", en: "Crack the secret equation by its green, yellow, red lights" },
      tags: ["puzzle", "online", "ai", "2p"], aliases: ["equation traffic light","phuong trinh mau sac","mau sac","den giao thong","doan phep tinh","phep tinh","den xanh do","do tri","puzzle"],
    },
    {
      id: "knight-tour", status: "live", path: "games/knight-tour/", thumb: "assets/thumbs/knight-tour.svg",
      name: { vi: "Mã đi tuần", en: "Knight's Tour" },
      meta: { vi: "Một mình · Online 2 người", en: "Solo · Online 2 players" },
      tagline: { vi: "Cho quân Mã nhảy qua mọi ô, mỗi ô đúng một lần", en: "Land the knight on every square, once each" },
      tags: ["puzzle", "online", "2p"], aliases: ["knight tour","knights tour","ma di tuan","quan ma","devils plan","do tri","puzzle"],
    },
    {
      id: "cube-count", status: "live", path: "games/cube-count/", thumb: "assets/thumbs/cube-count.svg",
      name: { vi: "Đếm khối lập phương", en: "Cube Count" },
      meta: { vi: "Một mình · Online 2 người", en: "Solo · Online 2 players" },
      tagline: { vi: "Đếm hết khối lập phương, kể cả khối bị che", en: "Count every cube in the stack, hidden ones too" },
      tags: ["puzzle", "online", "2p"], aliases: ["cube count","dem khoi","dem khoi lap phuong","khoi lap phuong","devils plan","do tri","puzzle"],
    },
    {
      id: "box-count", status: "live", path: "games/box-count/", thumb: "assets/thumbs/box-count.svg",
      name: { vi: "Đếm hình chữ nhật", en: "Box Count" },
      meta: { vi: "Một mình · Online 2 người", en: "Solo · Online 2 players" },
      tagline: { vi: "Đếm mọi hình chữ nhật có tổng bằng số đích", en: "Count every rectangle that adds up to the target" },
      tags: ["puzzle", "online", "2p"], aliases: ["box count","dem hinh chu nhat","hinh chu nhat","tong","devils plan","do tri","puzzle"],
    },
    {
      id: "slitherlink", status: "live", path: "games/slitherlink/", thumb: "assets/thumbs/slitherlink.svg",
      name: { vi: "Nối hàng rào", en: "Slitherlink" },
      meta: { vi: "Một mình · Online 2 người", en: "Solo · Online 2 players" },
      tagline: { vi: "Nối các chấm thành một vòng kín, khớp với mọi con số", en: "Join the dots into one loop that fits every number" },
      tags: ["puzzle", "online", "2p"], aliases: ["slitherlink","slither link","noi hang rao","loop fence","noi vong","vong kin","hang rao","devils plan","do tri","puzzle"],
    },
    {
      id: "symmetry-puzzle", status: "live", path: "games/symmetry-puzzle/", thumb: "assets/thumbs/symmetry-puzzle.svg",
      name: { vi: "Xếp hình đối xứng", en: "Symmetry Puzzle" },
      meta: { vi: "Một mình · Online 2 người", en: "Solo · Online 2 players" },
      tagline: { vi: "Ghép hết các mảnh thành một hình gấp đôi trùng khít", en: "Fit every piece into one shape with matching halves" },
      tags: ["puzzle", "online", "2p"], aliases: ["symmetry puzzle","symmetrical puzzle","xep hinh doi xung","xep hinh","doi xung","ghep hinh","manh ghep","devils plan","do tri","puzzle"],
    },
    {
      id: "secret-code", status: "live", path: "games/secret-code/", thumb: "assets/thumbs/secret-code.svg",
      name: { vi: "Mật mã bí mật", en: "Secret Code" },
      meta: { vi: "Một mình · Online 2 người", en: "Solo · Online 2 players" },
      tagline: { vi: "Đọc gợi ý, tìm đúng 4 lá trong 26 lá", en: "Read the clues, find the 4 cards out of 26" },
      tags: ["puzzle", "online", "2p"], aliases: ["secret code","mat ma","mat ma bi mat","ma bi mat","giai ma","the bai","devils plan","do tri","puzzle"],
    },
    {
      id: "flags-around-the-world", status: "live", path: "games/flags-around-the-world/", thumb: "assets/thumbs/flags-around-the-world.svg",
      name: { vi: "Nhớ cờ thế giới", en: "Flags Around the World" },
      meta: { vi: "Một mình · Đề hôm nay · Online 2-6 người", en: "Solo · Daily · Online 2-6 players" },
      tagline: { vi: "Cờ các nước chiếu qua thật nhanh, nhớ rồi chọn lại cho đúng", en: "Flags flash by fast: remember them, then pick them out" },
      tags: ["puzzle", "online"], aliases: ["flags around the world","flags","quoc ky","co cac nuoc","nho co","nho co the gioi","co the gioi","tri nho","memory","devils plan","do tri","puzzle"],
    },
  ];
  const CATS = [
    { id: "all", fill: "blue", icon: "grid" },
    { id: "caro", icon: "xo", ic: "ic-blue" },
    { id: "puzzle", icon: "bulb", ic: "ic-orange" },
    { id: "chess", icon: "pawn", ic: "ic-pink" },   // Cờ đứng sau Cờ ca-rô và Đố trí (chủ game chọn 29/11/2026)
    { id: "card", icon: "cards", ic: "ic-red" },
    { id: "strategy", icon: "wall", ic: "ic-yellow" },
  ];

  /* ---------- ICON (SVG nét, đổi màu theo currentColor) ---------- */
  const S = (d, extra = "") => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${extra}>${d}</svg>`;
  const ICON = {
    search: S('<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>'),
    grid: S('<rect x="3.5" y="3.5" width="7" height="7" rx="2"/><rect x="13.5" y="3.5" width="7" height="7" rx="2"/><rect x="3.5" y="13.5" width="7" height="7" rx="2"/><rect x="13.5" y="13.5" width="7" height="7" rx="2"/>'),
    globe: S('<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.6 2.6 3.8 5.6 3.8 9S14.6 18.4 12 21M12 3C9.4 5.6 8.2 8.6 8.2 12s1.2 6.4 3.8 9"/>'),
    bot: S('<rect x="4" y="8" width="16" height="12" rx="3"/><path d="M12 8V4M9 13v1M15 13v1M9.5 17h5"/><circle cx="12" cy="3.5" r="1" fill="currentColor"/>'),
    clock: S('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
    pawn: S('<circle cx="12" cy="6.5" r="3"/><path d="M9.5 10.5h5l1.5 6h-8zM6.5 20.5h11l-1-4h-9z" fill="currentColor" stroke-width="1.6"/>'),
    xo: S('<path d="m4 4 6 6M10 4 4 10"/><circle cx="17" cy="17" r="3.6"/><path d="M14 4h6M4 17h6" opacity=".5"/>'),
    users: S('<circle cx="9" cy="8" r="3.2"/><path d="M3.5 19.5c.6-3.3 2.8-5 5.5-5s4.9 1.7 5.5 5"/><circle cx="17" cy="9" r="2.6"/><path d="M15.8 14.2c2.4-.3 4.3 1.2 4.9 4.3"/>'),
    bulb: S('<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.6 10.8c.7.5 1.1 1.3 1.1 2.2h5c0-.9.4-1.7 1.1-2.2A6 6 0 0 0 12 3z"/>'),
    cards: S('<rect x="3.5" y="6" width="10" height="14" rx="2" transform="rotate(-10 8.5 13)"/><rect x="10.5" y="4" width="10" height="14" rx="2" transform="rotate(8 15.5 11)"/><path d="M15.5 9v4M13.5 11h4"/>'),
    wall: S('<rect x="3.5" y="3.5" width="17" height="17" rx="2.5"/><path d="M3.5 12h8.5M12 3.5V12M15 12v8.5" stroke-width="3"/>'),
    star: S('<path d="m12 3 2.7 5.6 6.1.8-4.5 4.2 1.1 6-5.4-2.9-5.4 2.9 1.1-6L3.2 9.4l6.1-.8z" fill="currentColor"/>'),
    play: S('<path d="M7 4.5v15l12-7.5z" fill="currentColor"/>'),
    home: S('<path d="M3.5 11 12 4l8.5 7M6 9.5V20h12V9.5"/>'),
    back: S('<path d="M15 5l-7 7 7 7"/>'),
  };
  const MARK = `<svg class="tb-mark" viewBox="0 0 40 40" aria-hidden="true"><g transform="rotate(-12 20 20)"><rect x="4" y="4" width="32" height="32" rx="9" fill="#1d2330"/>
    <rect x="8" y="8" width="11.5" height="11.5" rx="3" fill="#4a6fd8"/><rect x="20.5" y="8" width="11.5" height="11.5" rx="3" fill="#ffc928"/>
    <rect x="8" y="20.5" width="11.5" height="11.5" rx="3" fill="#ef3f5a"/><rect x="20.5" y="20.5" width="11.5" height="11.5" rx="3" fill="#2ea65a"/></g></svg>`;
  const FLAG = {
    vi: '<svg viewBox="0 0 30 30"><rect width="30" height="30" fill="#da251d"/><path d="M15 6.5l2.3 7h7.4l-6 4.3 2.3 7L15 20.5l-6 4.3 2.3-7-6-4.3h7.4z" fill="#ff0"/></svg>',
    en: '<svg viewBox="0 0 30 30"><rect width="30" height="30" fill="#012169"/><path d="M0 0l30 30M30 0L0 30" stroke="#fff" stroke-width="6"/><path d="M0 0l30 30M30 0L0 30" stroke="#c8102e" stroke-width="2.4"/><path d="M15 0v30M0 15h30" stroke="#fff" stroke-width="10"/><path d="M15 0v30M0 15h30" stroke="#c8102e" stroke-width="6"/></svg>',
  };
  /* WORDMARK-START: sinh bằng tools/build-wordmark.mjs, không sửa tay. Nét chữ "Twistboard" của Baloo 2 ExtraBold (SIL OFL 1.1, The Baloo 2 Project Authors), đơn vị phông, trục y hướng lên */
  const WM = {"upem":1000,"asc":1078,"desc":-524,"g":[[551,"M185,466L185,606L518,606Q525,595 531,577Q536,559 536,538Q536,501 520,484Q503,466 475,466L185,466ZM369,606L369,466L36,466Q29,477 24,495Q18,513 18,534Q18,572 35,589Q51,606 79,606L369,606ZM187,493L362,493L362,1Q351,-2 328,-5Q305,-8 281,-8Q229,-8 208,11Q187,29 187,75L187,493Z"],[791,"M400,273Q391,227 377,177Q362,127 349,84Q336,41 329,17Q316,5 292,-2Q267,-10 234,-10Q194,-10 164,2Q133,13 123,34Q114,54 103,91Q92,127 81,175Q69,222 58,274Q47,325 38,374Q29,422 23,461Q37,475 61,486Q84,496 112,496Q147,496 170,481Q192,465 197,427Q207,351 214,301Q221,251 226,221Q230,190 233,173Q235,156 237,146L241,146Q246,168 257,214Q268,259 283,318Q298,377 312,437Q332,448 352,454Q372,460 400,460Q435,460 460,449Q485,438 492,415Q508,357 522,303Q536,249 547,208Q557,167 561,146L566,146Q577,223 588,307Q598,390 607,475Q643,496 685,496Q720,496 743,481Q766,466 766,429Q766,413 761,382Q756,350 748,310Q740,270 730,226Q719,182 709,141Q698,100 689,68Q679,35 672,17Q659,5 630,-2Q600,-10 567,-10Q483,-10 468,32Q460,56 447,96Q434,135 422,182Q409,229 400,273Z"],[282,"M48,621Q48,659 74,685Q100,711 141,711Q182,711 208,685Q234,659 234,621Q234,584 208,558Q182,531 141,531Q100,531 74,558Q48,584 48,621ZM56,264L226,264L226,1Q215,-2 195,-5Q174,-8 150,-8Q101,-8 79,9Q56,26 56,72L56,264ZM226,175L56,175L56,479Q67,482 88,485Q108,488 132,488Q182,488 204,472Q226,455 226,408L226,175Z"],[492,"M462,145Q462,69 405,26Q347,-17 237,-17Q152,-17 98,8Q43,32 43,84Q43,108 53,125Q63,142 77,152Q106,136 144,124Q181,111 230,111Q294,111 294,144Q294,158 282,166Q270,174 242,179L212,185Q126,202 83,239Q40,276 40,343Q40,418 101,460Q162,502 260,502Q309,502 350,493Q390,483 414,463Q438,442 438,410Q438,388 430,371Q421,354 408,343Q397,350 374,357Q350,364 323,369Q296,374 275,374Q242,374 224,367Q206,359 206,343Q206,332 216,325Q226,318 254,312L285,305Q381,283 422,245Q462,206 462,145Z"],[397,"M54,264L222,264L222,167Q222,142 239,131Q255,119 285,119Q300,119 316,122Q332,124 344,128Q353,118 360,104Q366,90 366,71Q366,34 338,10Q309,-15 237,-15Q149,-15 102,25Q54,65 54,155L54,264ZM164,345L164,475L353,475Q359,465 365,448Q370,431 370,411Q370,376 355,361Q339,345 313,345L164,345ZM222,240L54,240L54,599Q65,602 86,606Q106,609 129,609Q178,609 200,592Q222,575 222,529L222,240Z"],[590,"M322,501Q388,501 442,472Q496,443 528,386Q559,329 559,245Q559,162 526,104Q492,45 431,15Q370,-16 288,-16Q222,-16 176,0Q130,16 98,38Q77,53 66,73Q54,93 54,118L54,430L223,430L223,133Q234,127 250,123Q265,118 286,118Q331,118 358,151Q385,183 385,245Q385,309 360,339Q334,368 290,368Q260,368 237,357Q214,346 197,333L197,470Q220,482 252,492Q284,501 322,501ZM224,389L54,389L54,652Q65,655 86,658Q106,661 130,661Q180,661 202,645Q224,628 224,581L224,389Z"],[588,"M555,243Q555,163 523,105Q490,47 432,16Q373,-16 293,-16Q214,-16 155,15Q96,46 64,104Q31,162 31,243Q31,322 64,380Q97,438 156,470Q215,501 293,501Q372,501 431,469Q489,437 522,379Q555,321 555,243ZM293,368Q252,368 229,336Q205,303 205,243Q205,181 228,149Q251,117 293,117Q335,117 358,150Q381,182 381,243Q381,302 358,335Q334,368 293,368Z"],[544,"M260,108Q277,108 298,112Q318,115 328,121L328,201L256,195Q228,193 210,183Q192,173 192,153Q192,133 208,121Q223,108 260,108ZM252,501Q361,501 427,457Q492,412 492,318L492,94Q492,68 478,52Q463,35 443,23Q411,4 365,-6Q319,-16 260,-16Q155,-16 92,25Q28,65 28,147Q28,216 70,253Q111,290 196,299L327,313L327,320Q327,349 302,362Q276,374 228,374Q191,374 155,366Q118,358 89,346Q76,355 67,374Q58,392 58,412Q58,460 109,480Q138,491 178,496Q217,501 252,501Z"],[392,"M222,343L222,229L52,229L52,369Q52,398 68,420Q83,441 108,457Q143,478 190,489Q237,500 287,500Q396,500 396,423Q396,405 391,390Q386,374 379,363Q369,365 355,366Q341,367 324,367Q299,367 271,361Q243,355 222,343ZM52,264L222,264L222,1Q211,-2 191,-5Q170,-8 146,-8Q97,-8 75,9Q52,26 52,72L52,264Z"],[586,"M363,131L363,421L532,421L532,107Q532,82 522,64Q511,46 488,32Q459,13 413,-1Q367,-16 308,-16Q221,-16 159,13Q97,42 64,100Q31,157 31,241Q31,329 65,387Q99,444 158,473Q216,501 288,501Q323,501 349,494Q375,487 392,478L392,340Q379,350 359,359Q338,368 312,368Q278,368 254,354Q229,340 216,312Q203,284 203,241Q203,178 231,148Q258,118 307,118Q325,118 340,123Q355,127 363,131ZM532,389L362,389L362,652Q373,655 394,658Q414,661 438,661Q488,661 510,645Q532,628 532,581L532,389Z"]]};
  /* WORDMARK-END */
  /* Chữ logo "Twistboard" vẽ bằng SVG (nét chữ Baloo 2 lấy sẵn trong WM), không dùng phông tải từ Google: lúc trang mới mở phông chưa sẵn
     thì chữ vẽ tạm bằng phông khác, to ra một nhịp (chủ game báo 29/11/2026). Giữ y cách vẽ cũ bằng chữ: cỡ 1em, line-height 1,
     letter-spacing -.01em, chữ lẻ trong mỗi nhóm (Twist / board) nghiêng -5°, chữ chẵn nghiêng 4° và hạ 1px (theo cỡ 27px), xoay quanh tâm ô chữ. */
  const wordmark = () => {
    const { upem: U, asc: A, desc: D, g } = WM, ls = -.01 * U, mid = -(A + D) / 2, top = -(U + A + D) / 2, px = U / 27;
    let x = 0, h = "";
    g.forEach(([adv, d], i) => {
      const k = i < 5 ? i : i - 5, w = adv + ls, cx = x + w / 2, odd = k % 2 === 0;
      if (i === 0) h += '<g class="a">'; else if (i === 5) h += '</g><g class="b">';
      h += `<path transform="rotate(${odd ? -5 : 4} ${cx.toFixed(1)} ${mid.toFixed(1)})${odd ? "" : ` translate(0 ${px.toFixed(1)})`} translate(${x.toFixed(1)} 0) scale(1 -1)" d="${d}"/>`;
      x += w;
    });
    return `<span class="tb-word"><svg viewBox="0 ${top.toFixed(1)} ${x.toFixed(1)} ${U}" aria-hidden="true">${h}</g></svg></span>`;
  };

  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const fold = s => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d").replace(/[^a-z0-9]+/g, " ").trim();
  const byId = id => GAMES.find(g => g.id === id);

  // favicon dùng chung (trang nào đã có icon riêng, như game, thì giữ icon đó)
  (function () {
    if (document.querySelector('link[rel="icon"]')) return;
    const ic = document.createElement("link"); ic.rel = "icon"; ic.type = "image/svg+xml";
    ic.href = "data:image/svg+xml," + encodeURIComponent(MARK.replace('class="tb-mark" ', 'xmlns="http://www.w3.org/2000/svg" '));
    document.head.appendChild(ic);
  })();

  /* ---------- HEADER ---------- */
  let headerOpt = {};
  function mountHeader(opt = {}) {
    headerOpt = opt;
    const host = document.getElementById("tb-header"); if (!host) return;
    if (opt.page === "game") document.body.classList.add("tb-game");
    host.outerHTML = `<header class="tb-header" id="tb-header"><div class="tb-header-in">
      <a class="tb-logo" href="${link("")}" aria-label="Twistboard">${MARK}${wordmark()}</a>
      <form class="tb-search" role="search"><input type="search" name="q" autocomplete="off" spellcheck="false"><button type="submit">${ICON.search}</button></form>
      <div class="tb-right"><div class="tb-lang">${["vi", "en"].map(l => `<button type="button" data-lang="${l}">${FLAG[l]}<span>${l.toUpperCase()}</span></button>`).join("")}</div></div>
    </div></header>`;
    const form = document.querySelector(".tb-search"), input = form.querySelector("input");
    if (opt.page === "home") {
      input.value = new URLSearchParams(location.search).get("q") || "";
      input.addEventListener("input", () => homeState.onSearch && homeState.onSearch(input.value));
      form.addEventListener("submit", e => { e.preventDefault(); input.blur(); });
    } else {
      form.addEventListener("submit", e => { e.preventDefault(); location.href = link("") + (input.value.trim() ? "?q=" + encodeURIComponent(input.value.trim()) : ""); });
    }
    document.querySelectorAll(".tb-lang button").forEach(b => b.addEventListener("click", () => setLang(b.dataset.lang)));
    paintHeader();
    if (opt.page === "game" && !/room=/.test(location.hash)) earlyStart();
  }
  function paintHeader() {
    const input = document.querySelector(".tb-search input"); if (!input) return;
    document.querySelectorAll(".tb-x").forEach(b => { b.setAttribute("aria-label", t("close")); b.title = t("close"); });
    input.placeholder = t("search_ph"); document.querySelector(".tb-search button").setAttribute("aria-label", t("search_btn"));
    document.querySelectorAll(".tb-lang button").forEach(b => b.classList.toggle("on", b.dataset.lang === LANG));
  }
  /* dòng ghi công chuẩn của mọi game: phần tử có class "tb-credit" (thường ở chân hộp Luật chơi), tự đổi theo ngôn ngữ */
  /* nút chọn bên "Đen (đi trước)": phần trong ngoặc thành dòng phụ. Máy tính: cùng hàng, không ngắt giữa ngoặc;
     điện thoại: xuống hàng dưới, chữ nhỏ, không đậm, bỏ dấu ngoặc (chủ game yêu cầu 29/11/2026). CSS .tb-sub trong platform.css */
  function subParen(h) { return String(h).replace(/\s*\(([^)]*)\)/g, (m, x) => ` <span class="tb-sub"><span class="tb-p">(</span>${x}<span class="tb-p">)</span></span>`); }
  /* tên người chơi dùng chung mọi game (chủ game yêu cầu 29/11/2026): khoá localStorage "tb.name".
     Game đọc lúc nạp PREFS (TB.getName() trả null nếu chưa từng đặt) và ghi lúc bấm bắt đầu; gõ vào ô #myName cũng ghi ngay. */
  const NAME_KEY = "tb.name";
  function getName() { try { const v = localStorage.getItem(NAME_KEY); return v == null ? null : v; } catch (e) { return null; } }
  function setName(n) { try { localStorage.setItem(NAME_KEY, String(n == null ? "" : n).trim().slice(0, 12)); } catch (e) {} }
  document.addEventListener("input", e => { if (e.target && e.target.id === "myName") setName(e.target.value); }, true);
  function paintCredits() {
    document.querySelectorAll(".tb-credit").forEach(e => { e.textContent = t("credit"); });
    /* điện thoại: dòng ghi nguồn dài thay bằng bản ngắn 1 dòng (.tb-src-m, chủ game yêu cầu 29/11/2026). Mặc định "Inspired by The Devil's Plan game";
       game không lấy từ show thì ghi srcShort {vi, en} trong GAMES */
    const g = GAMES.find(x => x.id === (headerOpt && headerOpt.gameId)), sh = g && g.srcShort ? (g.srcShort[LANG] || g.srcShort.en) : t("src_dp");
    document.querySelectorAll(".tb-fcred").forEach(box => {
      let m = box.querySelector(".tb-src-m");
      if (!m) { m = document.createElement("span"); m.className = "note tb-src-m"; const src = box.querySelector(".tb-src"); box.insertBefore(m, src ? src.nextSibling : box.firstChild); }
      m.textContent = sh;
    });
  }
  document.addEventListener("DOMContentLoaded", paintCredits);
  /* logo nhỏ của game đứng trước tên game (chủ game yêu cầu 11/2026). Tên game là ".brand h1" (game thường)
     hoặc "#pkTitle" (game đố, dựng muộn); chữ trong h1 do i18n ghi đè nên logo đặt cạnh h1, không đặt bên trong. */
  const logoDone = { head: false, rules: false };
  function logoImg(g, cls) {
    const img = document.createElement("img");
    img.className = cls; img.src = ROOT + g.thumb; img.alt = ""; img.draggable = false; img.setAttribute("aria-hidden", "true");
    return img;
  }
  function mountGameLogo() {
    const g = GAMES.find(x => x.id === headerOpt.gameId); if (!g || !g.thumb) return true;
    const h1 = !logoDone.head && document.querySelector(".brand h1, #pkTitle");
    if (h1) {
      logoDone.head = true;
      const img = logoImg(g, "tb-glogo");
      if (h1.id === "pkTitle") {   // .pk-top canh 2 đầu nên gói logo + tên vào một khối
        const w = document.createElement("div"); w.className = "tb-gtitle";
        h1.before(w); w.append(img, h1);
      } else { h1.parentElement.classList.add("tb-gbrand"); h1.before(img); }
    }
    // tiêu đề hộp Luật chơi: gói logo + h2 vào một hàng, giữ nguyên khoảng cách trên/dưới của h2 cũ
    const h2 = !logoDone.rules && document.querySelector("#mRules h2, #pkRulesTitle");
    if (h2) {
      logoDone.rules = true;
      const cs = getComputedStyle(h2), w = document.createElement("div");
      w.className = "tb-gtitle tb-rtitle"; w.style.margin = `${cs.marginTop} 0 ${cs.marginBottom}`;
      h2.before(w); w.append(logoImg(g, "tb-rlogo"), h2); h2.style.margin = "0";
      // máy tính: đo chiều cao đầu/chân hộp để thanh cuộn chỉ chạy trong phần nội dung giữa (CSS ::-webkit-scrollbar-track dùng --tb-rt/--tb-rf)
      const card = w.closest(".card"), foot = card && card.querySelector(":scope > .foot");
      if (card && window.ResizeObserver) {
        const ro = new ResizeObserver(() => {
          if (w.offsetHeight) card.style.setProperty("--tb-rt", w.offsetHeight + "px");
          if (foot && foot.offsetHeight) card.style.setProperty("--tb-rf", foot.offsetHeight + "px");
        });
        ro.observe(w); if (foot) ro.observe(foot);
      }
    }
    return logoDone.head && (logoDone.rules || document.readyState === "complete");
  }
  function watchGameLogo() {
    if (headerOpt.page !== "game" || mountGameLogo()) return;
    const mo = new MutationObserver(() => { if (mountGameLogo()) mo.disconnect(); });
    mo.observe(document.body, { childList: true, subtree: true });
    setTimeout(() => mo.disconnect(), 15000);
  }
  document.addEventListener("DOMContentLoaded", watchGameLogo);
  function setLang(l) {
    if (l !== "vi" && l !== "en") return;
    if (l === LANG) { paintHeader(); return; }
    LANG = l; try { localStorage.setItem("lang", l); } catch (e) {}
    document.documentElement.lang = l;
    paintHeader(); paintCredits();
    { const st = document.getElementById("tb-start"); if (st) paintStart(); }
    paintSheetTops();
    for (const cb of listeners) try { cb(l); } catch (e) { console.error(e); }
  }

  /* ---------- TRANG CHỦ ---------- */
  const homeState = { q: "", cat: "all", onSearch: null };
  function renderHome(main) {
    homeState.q = new URLSearchParams(location.search).get("q") || "";
    const draw = () => {
      document.title = t("home_title");
      const q = fold(homeState.q);
      const match = g => (homeState.cat === "all" || g.tags.includes(homeState.cat)) &&
        (!q || [g.name.vi, g.name.en, ...g.aliases].some(s => fold(s).includes(q)));
      const list = GAMES.filter(match);
      const catX = (main.querySelector(".tb-cats") || {}).scrollLeft || 0;   // giữ vị trí cuộn ngang của thanh danh mục (điện thoại) khi vẽ lại
      main.innerHTML = `
        <nav class="tb-card tb-cats" aria-label="categories">${CATS.map(c => {
          const n = c.id === "all" ? GAMES.length : GAMES.filter(g => g.tags.includes(c.id)).length;
          return `<button type="button" class="tb-chip${homeState.cat === c.id ? " on" : ""}" data-cat="${c.id}"><span class="ic ${c.ic || ""}">${ICON[c.icon]}</span>${c.id === "all" ? `<span class="lg">${t("cat_all")}</span><span class="sm">${t("cat_all_s")}</span>` : t("cat_" + c.id)}<span class="n">${n}</span></button>`;
        }).join("")}</nav>
        <section class="tb-section">
          <div class="tb-head"><h2>${homeState.cat === "all" ? t("all_games") : t("cat_" + homeState.cat)}</h2><span class="cnt">${t("games_n", list.length)}</span></div>
          <div class="tb-grid">${list.map(g => `
            <a class="tb-gcard" href="${link(g.path)}" data-id="${g.id}" title="${esc(L(g.meta))}">
              <span class="art"><img src="${ROOT}${g.thumb}" alt="" loading="lazy" draggable="false"></span>
              <span class="txt"><b>${esc(L(g.name))}</b><span>${esc(L(g.tagline) || L(g.meta))}</span></span>
            </a>`).join("")}</div>
          ${list.length ? "" : `<p class="tb-empty">${q ? esc(t("empty", homeState.q)) : t("empty_cat")}</p>`}
        </section>`;
      const nav = main.querySelector(".tb-cats"); nav.scrollLeft = catX;
      const onChip = nav.querySelector(".tb-chip.on");   // mục đang chọn bị khuất thì cuộn cho thấy
      if (onChip) {   // bị khuất (vd. bấm mục ló một nửa ở mép) thì trượt mượt cho mục đó ra giữa thanh (chủ game yêu cầu 29/11/2026)
        const r = onChip.getBoundingClientRect(), nr = nav.getBoundingClientRect();
        if (r.left < nr.left || r.right > nr.right) {   // tự chạy hiệu ứng (scrollTo smooth của trình duyệt có máy không chạy: nhảy thẳng)
          const from = nav.scrollLeft, to = Math.max(0, Math.min(nav.scrollWidth - nav.clientWidth, from + (r.left + r.width / 2) - (nr.left + nr.width / 2))), t0 = performance.now(), D = 300;
          const step = now => { if (!nav.isConnected) return; const k = Math.min(1, (now - t0) / D); nav.scrollLeft = from + (to - from) * (1 - Math.pow(1 - k, 3)); if (k < 1) requestAnimationFrame(step); };
          requestAnimationFrame(step);
        }
      }
      main.querySelectorAll(".tb-chip").forEach(b => b.addEventListener("click", () => { homeState.cat = b.dataset.cat; draw(); }));
    };
    homeState.onSearch = v => {
      homeState.q = v; draw();
      try { history.replaceState(null, "", v.trim() ? "?q=" + encodeURIComponent(v.trim()) : location.pathname); } catch (e) {}
    };
    listeners.push(draw);
    draw();
  }

  /* ---------- TRANG "SẮP RA MẮT" ---------- */
  function renderSoon(main, id) {
    const g = byId(id), live = GAMES.find(x => x.status === "live");
    const draw = () => {
      document.title = L(g.name) + " · Twistboard";
      main.innerHTML = `
        <div class="tb-crumb"><a href="${link("")}">${t("home")}</a><span>›</span><span>${esc(L(g.name))}</span></div>
        <section class="tb-card tb-soon">
          <div class="thumb"><img src="${ROOT}${g.thumb}" alt=""></div>
          <div>
            <span class="tb-pill">${ICON.clock}${t("soon")}</span>
            <h1>${esc(L(g.name))}</h1>
            <p class="sub">${t("soon_dev")}</p>
            <p class="desc${g.desc ? "" : " todo"}">${g.desc ? esc(L(g.desc)) : t("soon_desc_todo")}</p>
            <div class="acts">
              <a class="tb-btn" href="${link("")}">${ICON.back}${t("back_home")}</a>
              ${live ? `<a class="tb-btn primary" href="${link(live.path)}">${ICON.play}${esc(t("try_other", L(live.name)))}</a>` : ""}
            </div>
          </div>
        </section>`;
    };
    listeners.push(draw);
    draw();
  }

  function footer() {
    const f = document.createElement("footer"); f.className = "tb-footer";
    const draw = () => { f.textContent = t("footer"); };
    listeners.push(draw); draw();
    document.body.appendChild(f);
  }

  /* nút × đóng popup ở góc trên phải: map { "#idPopup": "#idNútĐóngSẵnCó" | hàm }.
     Bấm × chạy nút đóng/huỷ sẵn có (để giữ tác dụng phụ như huỷ kết nối online), rồi tắt hẳn mọi popup:
     không quay lại Luật chơi hay bảng Ván mới như nút Huỷ/Đã hiểu (chủ game chọn). Thẻ hết ván trên bàn không bị tắt theo. */
  function closeX(map) {
    for (const [box, act] of Object.entries(map)) {
      const m = document.querySelector(box); if (!m) continue;
      const card = m.querySelector(".card, .go-card") || m;
      if (card.querySelector(":scope > .tb-x")) continue;
      const b = document.createElement("button");
      b.type = "button"; b.className = "tb-x"; b.innerHTML = "&times;";
      b.setAttribute("aria-label", t("close")); b.title = t("close");
      b.addEventListener("click", e => {
        e.stopPropagation();
        if (typeof act === "function") act(); else { const o = document.querySelector(act); if (o) o.click(); }
        m.hidden = true;
        document.querySelectorAll(".modal, .pk-modal").forEach(x => { x.hidden = true; });
      });
      card.insertBefore(b, card.firstChild);
    }
  }

  /* Màn hình bắt đầu của mọi game (chủ game yêu cầu 28/11/2026): bấm vào game là thấy màn này phủ kín vùng game (thanh Twistboard vẫn ở trên):
     logo game, tên game, rồi các nút Chơi game (nền cam) / Hướng dẫn (chỉ game có Thầy Cú, viền cam) / Luật chơi (viền cam) / Thoát (nền đỏ, về trang chủ).
     Game gọi TB.mountStart({ onPlay, onRules, onTutorial }) lúc khởi động (vào bằng link mời thì không gọi). Thiếu onRules / onTutorial thì không có nút đó.
     Chơi game và Hướng dẫn tắt màn này rồi gọi hàm của game; Luật chơi giữ màn này phía dưới (z-index 39, dưới popup 50), nên đóng hộp luật là về lại đây.
     TB.showStart() hiện lại (vd. bấm Huỷ ở bảng chọn chế độ khi chưa chơi ván nào), TB.hideStart(), TB.startOpen(). */
  let startOpt = null;
  function startHTML() {
    const g = GAMES.find(x => x.id === headerOpt.gameId) || {}, o = startOpt || { onTutorial: !!g.tut, onRules: true };   // chưa có lệnh của game: vẽ sẵn theo GAMES (tut) để lúc game gọi mountStart không đổi gì
    const name = g.name ? (g.name[LANG] || g.name.en) : document.title;
    return `<div class="tb-start-in">
      ${g.thumb ? `<img class="tb-start-logo" src="${ROOT + g.thumb}" alt="" draggable="false">` : ""}
      <h1 class="tb-start-name">${name}</h1>
      <div class="tb-start-btns">
        <button type="button" class="tb-sbtn play" data-st="play">${t("st_play")}</button>
        ${o.onTutorial ? `<button type="button" class="tb-sbtn line" data-st="tut">${t("st_tut")}</button>` : ""}
        ${o.onRules ? `<button type="button" class="tb-sbtn line" data-st="rules">${t("st_rules")}</button>` : ""}
        <a class="tb-sbtn exit" data-st="exit" href="${link("")}">${t("st_exit")}</a>
      </div>
    </div>`;
  }
  /* Màn bắt đầu dựng ngay lúc mountHeader chạy (đầu <body>), không chờ script game: trước đây bàn chơi kịp hiện ra một thoáng
     rồi mới bị phủ (chủ game báo 29/11/2026). Nút chưa làm gì cho tới khi game gọi mountStart. Vào bằng link mời (#room=) thì không dựng.
     Game không gọi mountStart (lỗi, hoặc tự bỏ qua) thì tự gỡ sau khi trang tải xong 2 giây. */
  function startEl() {
    let el = document.getElementById("tb-start");
    if (el) return el;
    el = document.createElement("div");
    el.id = "tb-start"; el.className = "tb-start"; el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true");
    document.body.appendChild(el);
    el.addEventListener("click", e => {
      const b = e.target.closest("[data-st]"); if (!b) return;
      const a = b.dataset.st, o = startOpt;
      if (!o) { if (a !== "exit") e.preventDefault(); return; }
      if (a === "play") { hideStart(); o.onPlay && o.onPlay(); }
      else if (a === "tut") { hideStart(); o.onTutorial && o.onTutorial(); }
      else if (a === "rules") o.onRules && o.onRules();
    });
    return el;
  }
  let startDrawn = "";   // HTML đang vẽ: game gọi mountStart với đúng nội dung đã vẽ sẵn thì không vẽ lại (vẽ lại làm logo/nút hiện dần lần nữa)
  function paintStart() { const h = startHTML(); if (h !== startDrawn) { startEl().innerHTML = h; startDrawn = h; } }
  function earlyStart() {
    paintStart();
    showStart();
    window.addEventListener("load", () => setTimeout(() => { if (!startOpt) hideStart(); }, 2000));
  }
  function mountStart(opt = {}) {
    startOpt = opt;
    paintStart();
    showStart();
  }
  function showStart() {
    const el = document.getElementById("tb-start"); if (!el) return;
    document.querySelectorAll(".modal, .pk-modal").forEach(x => { x.hidden = true; });
    const h = document.getElementById("tb-header"); if (h) el.style.paddingTop = h.offsetHeight + 24 + "px";
    el.hidden = false; document.body.classList.add("tb-starting");
  }
  function hideStart() {
    const el = document.getElementById("tb-start"); if (!el) return;
    el.hidden = true; document.body.classList.remove("tb-starting");
  }
  const startOpen = () => { const el = document.getElementById("tb-start"); return !!(el && !el.hidden); };

  /* Điện thoại (≤ 720px): mọi popup thành màn toàn trang (CSS trong platform.css). Ở đây chỉ chèn thanh trên cùng .tb-sheet-top
     (logo game, tên game, nút đổi ngôn ngữ) vào đầu mỗi thẻ popup; game dựng/vẽ lại popup muộn thì MutationObserver chèn lại. Máy tính thanh này ẩn. */
  function sheetTopHTML() {
    const g = GAMES.find(x => x.id === headerOpt.gameId) || {};
    const name = g.name ? (g.name[LANG] || g.name.en) : "";
    return `${g.thumb ? `<img src="${ROOT + g.thumb}" alt="" draggable="false">` : ""}<b>${name}</b>
      <div class="tb-lang">${["vi", "en"].map(l => `<button type="button" data-lang="${l}" class="${l === LANG ? "on" : ""}">${FLAG[l]}<span>${l.toUpperCase()}</span></button>`).join("")}</div>`;
  }
  function mountSheetTops() {
    if (!headerOpt || headerOpt.page !== "game") return;
    document.querySelectorAll(".modal > .card, .pk-modal > .card").forEach(card => {
      if (card.firstElementChild && card.firstElementChild.classList.contains("tb-sheet-top")) return;
      const old = card.querySelector(":scope > .tb-sheet-top"); if (old) old.remove();
      const top = document.createElement("div");
      top.className = "tb-sheet-top"; top.innerHTML = sheetTopHTML();
      top.addEventListener("click", e => { const b = e.target.closest("[data-lang]"); if (b) setLang(b.dataset.lang); });
      card.insertBefore(top, card.firstChild);
    });
  }
  function paintSheetTops() {
    document.querySelectorAll(".tb-sheet-top").forEach(t => { t.innerHTML = sheetTopHTML(); });
  }
  document.addEventListener("DOMContentLoaded", () => {
    mountSheetTops();
    let q = 0;
    new MutationObserver(() => { if (!q) q = requestAnimationFrame(() => { q = 0; mountSheetTops(); }); }).observe(document.body, { childList: true, subtree: true });
  });

  /* Phần trong popup hiện ra / ẩn đi có hiệu ứng (chủ game yêu cầu 29/11/2026), vd. bấm "Chơi online" thì khung phòng online hiện ra:
     hiện = đẩy phần bên dưới xuống (SLIDE_MS) rồi hiện dần (SLIDE_MS); ẩn = mờ dần rồi thu lên. Áp cho mọi phần tử trong popup đang mở
     (.modal / .pk-modal) tự đổi display none <-> có hiện (do hidden, class tb-off/off..., disabled), không cần game làm gì.
     Cách làm: sau mỗi đợt thay đổi DOM trong popup, so trạng thái hiện/ẩn của từng phần tử với lần trước (POPVIS); chỉ chạy hiệu ứng ở phần tử
     ngoài cùng vừa đổi. Lúc popup vừa mở thì chỉ ghi trạng thái, không chạy hiệu ứng.
     Ẩn: phần tử thật ẩn ngay, chạy hiệu ứng trên một BẢN SAO đặt ngay sau nó, mang lại class/hidden/disabled cũ (lấy từ MutationRecord.oldValue)
     để giữ đúng màu lúc còn hiện: game thường gắn kiểu mờ xám (off) cùng lúc với ẩn (tb-off), giữ phần tử thật lại thì nó xám đi (chủ game báo
     29/11/2026). Bản sao không có id, không bấm được (inert), popScan bỏ qua; game cho hiện lại giữa chừng thì bỏ bản sao ngay. */
  const SLIDE_MS = 250;
  let POPVIS = new WeakMap();
  const popLeaving = new WeakMap();   // phần tử thật đang có bản sao chạy hiệu ứng ẩn -> { ghost, anims }
  const ownShown = el => getComputedStyle(el).display !== "none";
  const popCards = () => [...document.querySelectorAll(".modal:not([hidden]) > .card, .pk-modal:not([hidden]) > .card")];
  function slideBox(el) {
    const cs = getComputedStyle(el);
    return { height: cs.height, paddingTop: cs.paddingTop, paddingBottom: cs.paddingBottom, marginTop: cs.marginTop, marginBottom: cs.marginBottom };
  }
  const slideZero = { height: "0px", paddingTop: "0px", paddingBottom: "0px", marginTop: "0px", marginBottom: "0px" };
  function slideIn(el) {
    const box = slideBox(el), ov = el.style.overflow;
    el.style.overflow = "hidden";
    const a1 = el.animate([{ ...slideZero, opacity: 0 }, { ...box, opacity: 0 }], { duration: SLIDE_MS, easing: "ease-out" });
    a1.onfinish = () => {
      el.style.overflow = ov;
      el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: SLIDE_MS, easing: "ease-out" });
    };
  }
  const OLD_ATTRS = ["class", "hidden", "disabled"];
  function slideOut(el, disp, olds) {
    // bản sao với thuộc tính cũ (trước đợt thay đổi vừa rồi) ở el và các phần tử con
    const ghost = el.cloneNode(true), src = [el, ...el.querySelectorAll("*")], dst = [ghost, ...ghost.querySelectorAll("*")];
    src.forEach((n, i) => {
      const o = olds.get(n), g = dst[i]; if (!g) return;
      if (o) for (const k of OLD_ATTRS) if (k in o) { if (o[k] === null) g.removeAttribute(k); else g.setAttribute(k, o[k]); }
      g.removeAttribute("id");
    });
    ghost.setAttribute("data-tb-ghost", ""); ghost.setAttribute("aria-hidden", "true"); ghost.inert = true;
    ghost.style.setProperty("display", disp, "important"); ghost.style.pointerEvents = "none";
    el.after(ghost);
    const box = slideBox(ghost);
    const rec = { ghost, anims: [] };
    popLeaving.set(el, rec);
    const drop = () => { ghost.remove(); if (popLeaving.get(el) === rec) popLeaving.delete(el); };
    rec.drop = drop;
    const a1 = ghost.animate([{ opacity: 1 }, { opacity: 0 }], { duration: SLIDE_MS, easing: "ease-in", fill: "forwards" });
    rec.anims.push(a1);
    a1.onfinish = () => {
      if (!ghost.isConnected) return;
      ghost.style.overflow = "hidden";
      const a2 = ghost.animate([{ ...box, opacity: 0 }, { ...slideZero, opacity: 0 }], { duration: SLIDE_MS, easing: "ease-in", fill: "forwards" });
      rec.anims.push(a2);
      a2.onfinish = drop;
    };
  }
  function popScan(animate, olds) {
    for (const card of popCards()) {
      const els = card.querySelectorAll("*"), changed = [];
      for (const el of els) {
        if (el.closest(".tb-sheet-top, [data-tb-ghost]")) continue;
        const disp = getComputedStyle(el).display, now = disp !== "none", had = POPVIS.has(el), prev = had ? POPVIS.get(el) : null;
        const lv = popLeaving.get(el);
        if (lv && now) { lv.anims.forEach(x => x.cancel()); lv.drop(); }   // đang có bản sao chạy hiệu ứng ẩn mà game cho hiện lại: bỏ bản sao
        if (now) POPVIS.set(el, disp); else POPVIS.set(el, "");
        if (!animate || !had || lv) continue;
        if ((prev !== "") !== now) changed.push([el, now, prev]);
      }
      for (const [el, now, prev] of changed) {
        if (changed.some(([o]) => o !== el && o.contains(el))) continue;   // chỉ phần tử ngoài cùng vừa đổi
        if (!el.isConnected) continue;
        if (now) { if (el.parentElement && el.parentElement.getClientRects().length) slideIn(el); }
        else slideOut(el, prev || "block", olds);
      }
    }
  }
  /* Điện thoại: nút chân popup dài quá bị cắt "..." (khổ 360px) thì hiện chữ ngắn hơn (CSS .tb-short trong platform.css, chỉ ≤720px). Chữ thật của nút giữ nguyên. */
  const SHORT_LBL = { "Bắt đầu ván mới": "Chơi ván mới",
    // nút lúc đang chơi giữa ván (bỏ/đầu hàng ván đang chơi rồi chơi ván mới): điện thoại ghi gọn như nút lúc chưa chơi (chủ game chọn 29/11/2026)
    "Bỏ ván này, chơi ván mới": "Chơi ván mới", "Bỏ trận này, chơi trận mới": "Chơi ván mới", "Đầu hàng và chơi ván mới": "Chơi ván mới",
    "Abandon this game, start new": "Start new game", "Abandon this match, start new": "Start new game", "Forfeit and start new game": "Start new game", "Resign and start new game": "Start new game" };
  function shortLabels() {
    for (const b of document.querySelectorAll(".modal .foot .btn, .pk-modal .foot .btn")) {
      const s = SHORT_LBL[b.textContent.trim()];
      if (s) { if (b.dataset.short !== s) b.dataset.short = s; if (!b.classList.contains("tb-short")) b.classList.add("tb-short"); }
      else if (b.classList.contains("tb-short")) { b.classList.remove("tb-short"); delete b.dataset.short; }
    }
  }
  document.addEventListener("DOMContentLoaded", () => {
    shortLabels();
    let q = 0, openSet = new Set(), olds = new Map();
    const run = () => {
      q = 0;
      const open = new Set(popCards());
      for (const c of open) if (!openSet.has(c)) { for (const el of c.querySelectorAll("*")) { const d = getComputedStyle(el).display; POPVIS.set(el, d === "none" ? "" : d); } }   // popup vừa mở: chỉ ghi trạng thái
      openSet = open;
      shortLabels();
      const o = olds; olds = new Map();
      popScan(true, o);
    };
    const inPop = n => { const e = n.nodeType === 1 ? n : n.parentElement; return !!(e && e.closest && e.closest(".modal, .pk-modal") && !e.closest("[data-tb-ghost]")); };
    new MutationObserver(ms => {
      let hit = false;
      for (const m of ms) {
        if (!inPop(m.target)) continue;
        hit = true;
        if (m.type === "attributes" && OLD_ATTRS.includes(m.attributeName)) {   // giữ giá trị cũ nhất trong đợt (để bản sao mang màu lúc còn hiện)
          let r = olds.get(m.target); if (!r) olds.set(m.target, r = {});
          if (!(m.attributeName in r)) r[m.attributeName] = m.oldValue;
        }
      }
      if (hit && !q) q = requestAnimationFrame(run);
    })   // chỉ quét khi thay đổi nằm trong popup (bàn chơi đổi liên tục thì bỏ qua)
      .observe(document.body, { subtree: true, childList: true, attributes: true, attributeOldValue: true, attributeFilter: ["class", "hidden", "disabled", "open"] });
  });

  /* Tiếng click + hiệu ứng nhún cho mọi nút trên mọi trang (chủ game yêu cầu 29/11/2026).
     - Tiếng: file click chủ game gửi (tools/sfx/click.wav, đã cắt khoảng lặng đầu, còn 16 ms), nhúng base64 giữa CLICK-WAV-START/END
       (node tools/build-sfx.js ghi lại, không sửa tay). Phát ngay lúc nhấn (pointerdown), bấm bằng phím thì lúc click.
       Không phát ở game đã có tiếng nút riêng (game đặt TB.ownButtonSfx = true: 4 game cờ vua/cờ tướng có tiếng "tap") và ở nút
       mà game đã phát tiếng riêng khi bấm (BTN_NOSND: chip màu Heavy 13 có tiếng "tick").
     - Nhún: phóng to rồi thu về (thuộc tính CSS scale nên không phá transform sẵn có của nút), FLICK_MS; hết hiệu ứng mới chạy việc của nút:
       chặn cú click thật ở pha capture trên window (chạy trước mọi listener của game), rồi gọi lại el.click() (click giả, isTrusted = false,
       đi qua bình thường). Click do code gọi (el.click() trong game, closeX) không bị chặn. Bấm nhiều lần thì chạy đủ bấy nhiêu lần.
       Nút bị vẽ lại trong lúc nhún thì tìm nút mới cùng id, hoặc nút cùng chữ ở đúng chỗ đã bấm.
     - Không áp dụng cho quân/ô/lá trong bàn chơi dù là thẻ button (BTN_NOFX) và phần tử có data-nofx. */
  const BTN_SEL = 'button, [role="button"], a.tb-sbtn, a.btn, input[type="button"], input[type="submit"]';
  const BTN_NOFX = '.kt-cell, .sc-card, .ft, [data-pick], [data-nofx]';
  const BTN_NOSND = '.cslot, [data-nosnd]';
  const FLICK_MS = 170;
  const HOVER_MP3 = /* HOVER-START */"SUQzBAAAAAAAI1RTU0UAAAAPAAADTGF2ZjYyLjEyLjEwMAAAAAAAAAAAAAAA//tQwAAAAAAAAAAAAAAAAAAAAAAASW5mbwAAAA8AAAAEAAAEEwBmZmZmZmZmZmZmZmZmZmZmZmZmZmZmZmaZmZmZmZmZmZmZmZmZmZmZmZmZmZmZmZmZzMzMzMzMzMzMzMzMzMzMzMzMzMzMzMzMzP////////////////////////////////8AAAAATGF2YzYyLjI4AAAAAAAAAAAAAAAAJAZzAAAAAAAABBPAapOrAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP/7UMQAAAjYVpo0EwABo59ntylAAAB+AAIAf98Rlk09PTvmECCB4ACMPJk0xwPqcTLnygIDQQE4P0qOA+fB8oGPw//1h+XPlAQCIICcPiD/D6++J/l4fKHPKQwsOiEUCQWgQBgUCAQAgDuF+wNLZ0GACVgZDpmBoB9HwBInPF8FPoGpO+buF1QGlKgYsT/hYuBiw4BQMT//4b+GNBBjln/8TuJ8HwKUC5gcH/+sOUJUiaJFzf//8g7sbEUJwnzf/6QwcRD6YAAAQaolVNXjMMz/+1LEBYAL2NdNPciAAVQR7L2EibahGplTvMBlIJxBwhPgoQpeq5cmHS8bOZDlg2YAvxgmr9cumo1BgESSSS6i6YjcHs8zek7Um/YyLZAU7MvrLxuTt0KXWy9VuySzgGfkhYC8795Uh63kzMARSSWyRyCl96W5bgpdUMx51oiF6CypFeAoIGyN7AfwVPjDNj98sCx4eQujKv0SYaUQrbW7laVAxeyBjlwVI0CWo9iKWdOiX+6enbl1PTF7nU+iFAAAABE1x/vWKCkGxASaWGAmcv/7UsQJgQwgdy+NJLKBOgmjBMywYJHnAzmsAmkCA1OPPUuo9L4BjElnVstcYlIzMa3JXklxNtIa1DWqIgCBW/uNMhoiqHcjQCoKy1wshhVbpMNFZmlz1HkuaWeKpG0x9hHbFU355SB4LDlvDRGWSjsooKpnpeFGAV0kSSiSsiewyKYHYmXK161nrQiCjdBpAdlirlBotKuErlPxKo8Wrdu7ZbW7U//+uVdyp3/8s8ReeqoQFSZWsqOMAgQUMDBBwgscSwMEDR0lllhkoYKCBgg4//tSxA+Dx4xWkEGIaAAAADSAAAAEJmuKCwsLEgELCws3wZFRUVOeoWFm//FWf/////11TEFNRTMuMTAwVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVU="/* HOVER-END */;   // rê chuột vào nút / thẻ game (tools/sfx/hover.mp3, chủ game gửi 29/11/2026)
  const PLAYGAME_MP3 = /* PLAYGAME-START */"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"/* PLAYGAME-END */;   // nút "Chơi game" của màn bắt đầu thay cho tiếng click (tools/sfx/playgame.mp3, chủ game gửi 29/11/2026)
  const GAMECLICK_MP3 = /* GAMECLICK-START */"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"/* GAMECLICK-END */;   // bấm thẻ game ở trang chủ (tools/sfx/gameclick.mp3, chủ game gửi 29/11/2026)
  const CLICK_WAV = /* CLICK-WAV-START */"UklGRqgFAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YYQFAAAAAAAAAAAAAAAAAAAAAAAA/v8BAAAABAAHAA0ADAAQAA4ABgD9/+T/2P+2/5j/i/+m/9//HwBwALMA9AAiAUABDgFpADz/lv3a+136dPlI+SD6+vum/goCywWrCUYNRBCEEuETORQ3E94Q/AyDB5sAaPi070/nCOAu2kfWhtTI1FrX1ts14kzqufNk/vsJDBbvIeQs0TXtO4g+HD3DN7kuoiKBFGEFbvbM6HjdOdWI0KnPYdJj2BrhkusK94wCQQ1SFjkdmyEqIw4ibh7IGHQRNAm0AEn43PCX6unlE+P34a7i5eRm6MXsu/HP9qr7DQCmA2QGFgjXCLcIywdUBoIEegKaAOb+iv25/Fv8nPw4/Vb+wP9IAfUCgATuBQsH2wdaCG0IIwiZB8cGwAW1BJEDgAKRAcMAMQDF/5b/kf+s//T/QgCTAOAALwFTAWgBaQEzAQUBrQBKAOL/cv8L/6/+Z/4o/gz++f39/RX+Pf5s/qP+1v4M/0D/XP9+/4//lP+L/4b/cv9h/07/Nf8w/xv/Jf8g/yv/Ov9L/27/ef+j/7H/z//l/+v/BgD8/wgABQD///z/8v/u/+P/4f/h/9v/1//l/+n/5v/x/wQAAQAKABoAEwAhABsAHwAfABkAFwATABcAAgAKAAgA//8DAPz/CQD+/wAAEAAHAAwAEAASABAAEgAdAA4ADwAaAAkADQASAP7/EAAKAP7/DgD7/woABgD//wwAAQAPAAgACAAKABAADgABABQABgAFAA4ABQAFAAcABgADAAMABwAFAP//CgACAAAACwD+/wgACQD+/w0ABgD//wkABQABAAMABwACAAIABAAFAAUAAwADAAIABgADAAQAAQAGAP3/AAALAPn/AgAIAPv/AgAKAPn/BAAEAP3/AgABAAMA/P8HAAAAAgD//wEACAD+/wMAAAAIAPv/AQAJAPr/BAADAPz/AAAIAP3//f8DAAEABAD9/wEABQAAAP//BgAEAP7/AQADAP///v8FAPz///8CAP7/BgD+/wEAAwABAP//BwD+/wAACAD5/wcA+f8CAAcA+P8DAP7/AgAAAPj/CAD8//r/CwD2/wQAAAD8/woA9f8GAAEA+v8GAAAA/f8AAAAAAAAAAAAA/v8BAAQA+v8GAP7//v8DAP////8AAAIA+/8CAAAAAAAAAAAAAAAAAAIAAAD//wIAAAD9/wgA+v8BAAMA/P8DAP7/BAD8/wAAAwD+/wAAAQD9/wIAAQD8/wUA/f8CAP//AQABAP3/BAD+/wEA/v8CAP7/AAAAAP7/BQD5/wQA///+/wQA/f8CAP7/AAABAP7/AgAAAP7/AgAAAAAAAAAAAAAA//8DAP7/AAABAP3/BAD/////AAABAAAA/P8EAP3/AgAAAPz/BAD/////AAAAAP//AAAAAP//AwD+/wAAAQD+/wIAAAD+/wEAAQD+/wEA/////wMA/v8AAAAAAAAAAP//AwD8/wAAAQD+/wIA/f8AAAAAAAAAAAAAAAD//wEAAAABAP//AAAAAP7/AQAAAAAAAAAAAAAAAQD+/wEAAAD//wIA//8AAP//AQABAP//AAAAAAAAAAAAAAAA//8CAP7/AQAAAP7/AgD//wAAAAAAAAAAAAAAAP//AgD+/wAAAAD//wEA//8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA//8CAAAA//8BAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=="/* CLICK-WAV-END */;
  let uiAC = null;
  const uiBuf = {};
  function uiAudio() {
    if (uiAC) return;
    try { uiAC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { uiAC = null; return; }
    for (const [k, b64] of [["click", CLICK_WAV], ["game", GAMECLICK_MP3], ["play", PLAYGAME_MP3], ["hover", HOVER_MP3]]) {
      if (!b64) continue;
      const bin = atob(b64), u = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
      new Promise((ok, no) => { const p = uiAC.decodeAudioData(u.buffer, ok, no); if (p && p.catch) p.catch(no); }).then(b => { uiBuf[k] = b; }, () => {});
    }
  }
  function playUi(k, vol) {
    if (!uiAC || !uiBuf[k]) return;
    try {
      if (uiAC.state !== "running") uiAC.resume().catch(() => {});
      const src = uiAC.createBufferSource(), g = uiAC.createGain();
      g.gain.value = vol; src.buffer = uiBuf[k]; src.connect(g); g.connect(uiAC.destination); src.start();
    } catch (e) {}
  }
  const playClick = el => el && el.matches('#tb-start [data-st="play"]') ? playUi("play", .4) : playUi("click", .7);   // nút Chơi game: chủ game giảm còn một nửa (29/11/2026)
  const btnOf = t => { const el = t && t.closest ? t.closest(BTN_SEL) : null; return el && !el.disabled && !el.closest(BTN_NOFX) ? el : null; };
  const PLATFORM_UI = "#tb-start, #tb-header, .tb-sheet-top";   // nút của platform luôn kêu tiếng chung, kể cả ở game tự có tiếng nút (game đó bỏ qua vùng này)
  const wantSnd = el => !!el.closest(PLATFORM_UI) || !(window.TB && TB.ownButtonSfx) && !el.closest(BTN_NOSND);
  function flick(el) {
    try { el.animate([{ scale: "1" }, { scale: "1.1", offset: .4 }, { scale: ".97", offset: .75 }, { scale: "1" }], { duration: FLICK_MS, easing: "ease-out" }); } catch (e) {}
  }
  // chuột: phát ngay lúc nhấn; cảm ứng: chờ click (chạm để cuộn trang cũng có pointerdown, không được kêu)
  let downSnd = null;   // nút vừa kêu lúc pointerdown (để click không kêu lần nữa)
  window.addEventListener("pointerdown", e => {
    if (!e.isTrusted || e.button !== 0 || e.pointerType === "touch") return;
    const el = btnOf(e.target); if (el && wantSnd(el)) { playClick(el); downSnd = { el, t: performance.now() }; }
  }, true);
  /* Rê chuột vào nút bấm được hoặc thẻ game ở trang chủ: tiếng hover (chủ game yêu cầu 29/11/2026). Chỉ chuột (cảm ứng không có hover),
     mỗi lần đi vào một nút kêu 1 lần (đi qua phần tử con bên trong nút không kêu lại), 2 tiếng cách nhau ít nhất 60 ms.
     Trình duyệt chỉ cho phát tiếng sau cú bấm/phím đầu tiên trên trang, nên trước đó rê chuột chưa có tiếng. */
  let hoverEl = null, hoverT = 0;
  const hoverOf = t => t && t.closest ? (t.closest("a.tb-gcard") || btnOf(t)) : null;
  window.addEventListener("pointerover", e => {
    if (e.pointerType !== "mouse") return;
    const el = hoverOf(e.target);
    if (el === hoverEl) return;
    hoverEl = el;
    if (!el) return;
    const now = performance.now(); if (now - hoverT < 60) return;
    hoverT = now; playUi("hover", .044);   // chủ game hạ 3 lần, mỗi lần còn một nửa (29/11/2026)
  }, true);
  document.addEventListener("pointerleave", () => { hoverEl = null; });

  /* Thẻ game ở trang chủ (chủ game yêu cầu 29/11/2026): bấm thì phát tiếng gameclick, thẻ thu nhỏ một chút (GCARD_MS) rồi mới chuyển trang.
     Ctrl/Cmd/Shift/Alt + bấm (mở tab mới) thì để trình duyệt tự xử lý. Quay lại bằng nút Back (trang lấy từ bfcache) thì trả thẻ về cỡ cũ. */
  const GCARD_MS = 170;
  window.addEventListener("click", e => {
    if (!e.isTrusted || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target.closest && e.target.closest("a.tb-gcard, a.tb-logo"); if (!a || !a.href) return;   // logo Twistboard trên thanh đầu trang cũng vậy (chủ game yêu cầu 29/11/2026)
    e.preventDefault(); e.stopImmediatePropagation();
    if (a.dataset.going) return;
    a.dataset.going = "1";
    playUi("game", .8);
    try {
      // logo Twistboard: không có hiệu ứng (chủ game báo nhún bị giật, bảo tắt 29/11/2026), chỉ kêu tiếng và chờ GCARD_MS cho tiếng kịp phát
      if (!a.classList.contains("tb-logo")) a.animate([{ scale: "1" }, { scale: ".94" }], { duration: GCARD_MS, easing: "cubic-bezier(.3,.7,.4,1)", fill: "forwards" });
    } catch (err) {}
    setTimeout(() => { location.href = a.href; }, GCARD_MS + 20);
  }, true);
  window.addEventListener("pageshow", e => {
    if (e.persisted) document.querySelectorAll("a.tb-gcard, a.tb-logo").forEach(a => { delete a.dataset.going; a.getAnimations().forEach(x => x.cancel()); });
  });
  window.addEventListener("click", e => {
    if (!e.isTrusted || e.button !== 0) return;
    const el = btnOf(e.target); if (!el) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (!(downSnd && downSnd.el === el && performance.now() - downSnd.t < 2000) && wantSnd(el)) playClick(el);   // bàn phím (Enter/Space) hoặc cảm ứng: chưa kêu lúc pointerdown
    downSnd = null;
    flick(el);
    const id = el.id, txt = el.textContent, x = e.clientX, y = e.clientY;
    setTimeout(() => {
      let t = el;
      if (!t.isConnected) {
        t = id ? document.getElementById(id) : null;
        if (!t && e.detail) { const p = btnOf(document.elementFromPoint(x, y)); if (p && p.textContent === txt) t = p; }
      }
      if (t && !t.disabled) t.click();
    }, FLICK_MS);
  }, true);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", uiAudio); else uiAudio();

  /* Âm thanh dạng file dùng chung (chủ game gửi 11/2026): chip = đặt chip (cược, ante), pot = đẩy hết chip vào pot, check = gõ bàn khi check.
     File gốc ở tools/sfx/*.mp3, đóng gói thành assets/sfx.js (base64, `node tools/build-sfx.js`) và nạp bằng thẻ <script> lúc game gọi
     TB.preloadSfx, nên chạy được cả khi mở game trực tiếp bằng file:// (trình duyệt chặn fetch file mp3 khi mở như vậy; lỗi chủ game đã gặp).
     TB.playSfx(ac, tên, lúc) phát và trả true; chưa nạp xong thì trả false để game phát tiếng tổng hợp thay.
     skip: bỏ khoảng lặng đầu file để tiếng khớp đúng lúc chip chạm chỗ; vol: file chuẩn hoá tới 0 dB nên hạ xuống cho cân với tiếng khác. */
  const SFX_FILES = { chip: { skip: .022, vol: .4 }, pot: { skip: .028, vol: .4 }, check: { skip: 0, vol: 1 }, dice: { skip: 0, vol: 1 } };   // check: 2 tiếng gõ bàn (cắt từ file 3 tiếng chủ game gửi); dice: lắc xúc xắc ~2,3 giây (Poker Xúc Xắc, chủ game gửi 28/11/2026)
  const sfxCache = new WeakMap();   // AudioContext -> { tên: AudioBuffer | "loading" | "fail" }
  let sfxData = null;   // Promise của window.TB_SFX (nạp assets/sfx.js một lần)
  const loadSfxData = () => sfxData || (sfxData = new Promise((ok, no) => {
    if (window.TB_SFX) return ok(window.TB_SFX);
    const s = document.createElement("script");
    s.src = ROOT + "assets/sfx.js"; s.async = true;
    s.onload = () => window.TB_SFX ? ok(window.TB_SFX) : no();
    s.onerror = () => { sfxData = null; no(); };   // lỗi mạng thì lần gọi sau thử lại
    document.head.appendChild(s);
  }));
  function preloadSfx(ac, names = Object.keys(SFX_FILES)) {
    if (!ac) return;
    let c = sfxCache.get(ac);
    if (!c) { c = {}; sfxCache.set(ac, c); }
    names = names.filter(n => SFX_FILES[n] && !c[n]);
    if (!names.length) return;
    names.forEach(n => { c[n] = "loading"; });
    loadSfxData().then(data => {
      for (const n of names) {
        if (!data[n]) { c[n] = "fail"; continue; }
        const bin = atob(data[n]), u = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
        new Promise((ok, no) => { const p = ac.decodeAudioData(u.buffer, ok, no); if (p && p.catch) p.catch(no); })
          .then(buf => { c[n] = buf; }, () => { c[n] = "fail"; });
      }
    }, () => { names.forEach(n => { delete c[n]; }); });
  }
  function playSfx(ac, name, when) {
    const c = ac && sfxCache.get(ac), buf = c && c[name], d = SFX_FILES[name];
    if (!buf || typeof buf === "string") return false;
    try {
      const src = ac.createBufferSource(), g = ac.createGain();
      g.gain.value = d.vol; src.buffer = buf; src.connect(g); g.connect(ac.destination);
      src.start(when || ac.currentTime, d.skip);
      return true;
    } catch (e) { return false; }
  }

  document.documentElement.lang = LANG;
  window.TB = {
    closeX, paintCredits, subParen, getName, setName, preloadSfx, playSfx, mountStart, showStart, hideStart, startOpen,
    get lang() { return LANG; }, setLang, onLang: cb => listeners.push(cb), t, GAMES, ROOT,
    mountHeader,
    mountHome() { document.body.classList.add("tb-home"); renderHome(document.getElementById("tb-main")); footer(); },
    mountSoon(id) { renderSoon(document.getElementById("tb-main"), id); footer(); },
  };
})();
