/* ============================================================
   TWISTBOARD: phần dùng chung (header, ngôn ngữ, danh sách game, trang chủ, trang "sắp ra mắt")
   Trang nào cũng: <html data-tb-root="đường dẫn tới thư mục gốc">, nạp platform.css + platform.js trong <head>,
   rồi đặt <div id="tb-header"></div><script>TB.mountHeader(...)</script> ngay đầu <body>.
   Thêm game mới: thêm 1 mục vào GAMES (và ảnh vuông trong assets/thumbs/).
   ============================================================ */
(function () {
  "use strict";
  try { if (!document.querySelector('link[href*="Be+Vietnam"]')) { const l = document.createElement("link"); l.rel = "stylesheet"; l.href = "https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@600;700&display=swap"; document.head.appendChild(l); } } catch (e) {}   // tên game ở màn bắt đầu dùng Be Vietnam Pro như thẻ trang chủ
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
      home_title: "Twistboard · Game cờ biến thể", search_ph: "Nhập tên game...", search_btn: "Tìm", sov_sugg: "Game gợi ý", cat_all_f: "Tất cả game", fx_games: "Trò chơi", fx_help: "Trợ giúp & hỗ trợ", fx_contact: "Liên hệ", fx_helpc: "Trung tâm trợ giúp", fx_social: "Mạng xã hội", fx_soon: "Sắp có", fx_tag: "Game cờ và trò chơi trí tuệ, chơi ngay trên trình duyệt", fx_copy: "© 2026 Twistboard. Game được làm bởi Gary Duc Nguyen", top_games: "Game hay nhất", explore: "Khám phá theo thể loại", close: "Đóng", credit: "Game được làm bởi Gary Duc Nguyen", src_dp: "Lấy cảm hứng từ The Devil's Plan", st_play: "Chơi game", st_tut: "Hướng dẫn", st_rules: "Luật chơi", st_exit: "Thoát",
      u_btn: "Tài khoản", u_profile: "Hồ sơ", u_played: "Game đã chơi", u_time: "Tổng thời gian chơi", u_time_m: "Thời gian chơi", u_recent: "Game chơi gần đây", u_recent_empty: "Chơi một game để mở phần này", u_lt1: "<1 phút", u_h: "giờ", u_m: "phút", u_name: "Đổi tên", u_av: "Đổi avatar", u_set: "Cài đặt", u_back: "Quay lại", u_save: "Lưu", u_done: "Xong", you: "bạn",
      u_name_lbl: "Tên của bạn", u_name_hint: "Tối đa {0} ký tự, hiện cho người chơi khác khi chơi online", u_rand: "Tên ngẫu nhiên",
      hero_tag: "Game cờ và bàn chơi biến thể, chơi ngay trên trình duyệt", s_snow: "Tuyết rơi", s_snow_d: "Hiệu ứng tuyết rơi nhè nhẹ ở trang chủ", s_dark: "Giao diện tối", s_dark_d: "Đổi nền sang màu tối cho đỡ chói mắt", s_btn: "Tiếng nút", s_btn_d: "Tiếng khi bấm và rê chuột lên nút", s_game: "Tiếng trong game", s_game_d: "Tiếng đi quân, lật bài, chip...", s_vol: "Âm lượng",
      all_games: "Tất cả game", games_n: "{0} game", empty: "Không tìm thấy game nào khớp với “{0}”.", empty_cat: "Chưa có game nào trong mục này.",
      play: "Chơi ngay", home: "Trang chủ", soon: "Sắp ra mắt", soon_dev: "Game đang được phát triển",
      soon_desc_todo: "Mô tả luật chơi sẽ được cập nhật sớm.", back_home: "Về trang chủ", try_other: "Trong lúc chờ, thử {0}",
      footer: "Twistboard · Game được làm bởi Gary Duc Nguyen",
      classic_t: "Trò chơi cổ điển", cat_all: "Tất cả", cat_all_s: "Tất cả", cat_online: "Chơi online", cat_ai: "Đấu với máy", cat_soon: "Sắp ra mắt", cat_chess: "Cờ", cat_caro: "Cờ ca-rô", cat_puzzle: "Đố trí", cat_card: "Poker", cat_strategy: "Chiến thuật", cat_bluff: "Đánh lừa", cat_math: "Toán & Logic", cat_multi: "Nhiều người", cat_single: "Một mình", cat_memory: "Trí nhớ", cat_know: "Kiến thức", cat_2p: "2 người",
    },
    en: {
      home_title: "Twistboard · Board games with a twist", search_ph: "Search games...", search_btn: "Search", sov_sugg: "Suggested games", cat_all_f: "All Games", fx_games: "Games", fx_help: "Help & Support", fx_contact: "Get in Touch", fx_helpc: "Help center", fx_social: "Social", fx_soon: "Coming soon", fx_tag: "Board and brain games with a twist, right in your browser", fx_copy: "© 2026 Twistboard. Game made by Gary Duc Nguyen", top_games: "Top Games", explore: "Explore by Categories", close: "Close", credit: "Game made by Gary Duc Nguyen", src_dp: "Inspired by The Devil's Plan game", st_play: "Play game", st_tut: "Tutorials", st_rules: "Rules", st_exit: "Exit",
      u_btn: "Account", u_profile: "Profile", u_played: "Games played", u_time: "Total playtime", u_time_m: "Playtime", u_recent: "Recently played", u_recent_empty: "Play a game to unlock this section", u_lt1: "<1 min", u_h: "h", u_m: "min", u_name: "Change name", u_av: "Change avatar", u_set: "Settings", u_back: "Back", u_save: "Save", u_done: "Done", you: "you",
      u_name_lbl: "Your name", u_name_hint: "Up to {0} characters, shown to other players online", u_rand: "Random name",
      hero_tag: "Board games with a twist, right in your browser", s_snow: "Snowfall", s_snow_d: "A gentle falling-snow effect on the home page", s_dark: "Dark mode", s_dark_d: "Switch to a dark theme that is easier on the eyes", s_btn: "Button sounds", s_btn_d: "Sounds when you click or hover over buttons", s_game: "Game sounds", s_game_d: "Moves, cards, chips...", s_vol: "Volume",
      all_games: "All games", games_n: "{0} games", empty: "No games match “{0}”.", empty_cat: "No games in this category yet.",
      play: "Play now", home: "Home", soon: "Coming soon", soon_dev: "This game is in development",
      soon_desc_todo: "The rules will be announced soon.", back_home: "Back to home", try_other: "Meanwhile, try {0}",
      footer: "Twistboard · Games made by Gary Duc Nguyen",
      classic_t: "Classic Games", cat_all: "All games", cat_all_s: "All", cat_online: "Online", cat_ai: "Vs AI", cat_soon: "Coming soon", cat_chess: "Chess", cat_caro: "Gomoku", cat_puzzle: "Puzzles", cat_card: "Poker", cat_strategy: "Strategy", cat_bluff: "Bluff", cat_math: "Math & Logic", cat_multi: "Multiplayer", cat_single: "Single Player", cat_memory: "Memory", cat_know: "Knowledge", cat_2p: "2 players",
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
      id: "checkers", status: "live", path: "games/checkers/", thumb: "assets/thumbs/checkers.svg",
      name: { vi: "Cờ Đam", en: "Checkers" },
      meta: { vi: "Đấu máy · Online 2 người", en: "Vs AI · Online 2 players" },
      tagline: { vi: "Nhảy chéo ăn quân, bắt buộc ăn, lên Vua ở hàng cuối bàn", en: "Jump to capture, captures are mandatory, crown a king on the far row" },
      srcShort: { vi: "Cờ đam luật Mỹ", en: "American checkers rules" },
      tags: ["chess", "online", "ai", "2p"], aliases: ["checkers", "checker", "draughts", "english draughts", "american checkers", "co dam", "dam", "co dame", "8x8", "chess"],
    },
    {
      id: "card-janggi", status: "live", path: "games/card-janggi/", thumb: "assets/thumbs/card-janggi.svg",
      name: { vi: "Cờ Tướng Thẻ Bài", en: "Card Janggi" },
      meta: { vi: "Đấu máy · Online", en: "Vs AI · Online" },
      tagline: { vi: "5 thẻ con vật xếp úp quyết định nước đi: ăn Vua hoặc đưa Vua về đích", en: "Five face-down animal cards decide your moves: take the king or reach its square" },
      tags: ["chess", "online", "ai", "2p"], aliases: ["card janggi", "cardjanggi", "janggi", "co tuong the bai", "co tuong", "the bai", "the con vat", "chuot ngua khi voi huou", "devils plan", "chess"],
    },
    {
      id: "reversi", status: "live", path: "games/reversi/", thumb: "assets/thumbs/reversi.svg",
      name: { vi: "Cờ Lật", en: "Reversi" },
      meta: { vi: "Đấu máy · Online 2 người", en: "Vs AI · Online 2 players" },
      tagline: { vi: "Kẹp quân đối thủ để lật sang màu mình, hết ván ai nhiều quân hơn thắng", en: "Sandwich your opponent's discs to flip them, most discs wins" },
      srcShort: { vi: "Trò Reversi (Othello) cổ điển", en: "Classic Reversi (Othello)" },
      tags: ["chess", "online", "ai", "2p"], aliases: ["reversi", "othello", "co lat", "cờ lật", "lat quan", "co den trang", "chess"],
    },
    {
      id: "connect-4", status: "live", path: "games/connect-4/", thumb: "assets/thumbs/connect-4.svg",
      name: { vi: "Connect 4", en: "Connect 4" },
      meta: { vi: "Đấu máy · Online 2 người", en: "Vs AI · Online 2 players" },
      tagline: { vi: "Thả quân vào cột, nối 4 quân liền hàng trước đối thủ", en: "Drop discs into columns and connect four in a row first" },
      srcShort: { vi: "Trò Connect 4 (nối 4) cổ điển", en: "The classic Connect 4 game" },
      tags: ["caro", "online", "ai", "2p"], aliases: ["connect 4", "connect4", "connect four", "four in a row", "4 in a row", "noi 4", "nối 4", "noi bon", "bon quan", "pop out", "caro"],
    },
    {
      id: "o-an-quan", status: "live", path: "games/o-an-quan/", thumb: "assets/thumbs/o-an-quan.svg",
      name: { vi: "Ô Ăn Quan", en: "O An Quan" },
      meta: { vi: "Đấu máy · Online 2 người", en: "Vs AI · Online 2 players" },
      tagline: { vi: "Bốc sỏi rải vòng, gặp ô trống thì ăn quân, trò dân gian Việt Nam", en: "Sow pebbles around the board and capture when you reach an empty square" },
      srcShort: { vi: "Trò chơi dân gian Việt Nam", en: "Traditional Vietnamese game" },
      tags: ["chess", "online", "ai", "2p"], aliases: ["o an quan", "ô ăn quan", "an quan", "quan", "mancala", "viet nam", "dan gian", "tro dan gian", "bốc sỏi", "chess"],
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
      tags: ["card", "online", "ai", "math", "multi"], aliases: ["equation hi-lo", "equation hilo", "poker phep tinh", "math poker", "poker toan", "poker", "phep tinh", "devils plan", "bai"],
    },
    {
      id: "hit-stay", tut: true, status: "live", path: "games/hit-stay/", thumb: "assets/thumbs/hit-stay.svg",
      name: { vi: "Hit, Stay", en: "Hit, Stay" },
      meta: { vi: "Đấu máy · Online 2-5 người", en: "Vs AI · Online 2-5 players" },
      tagline: { vi: "Sát giới hạn nhất mà không vượt thì ăn cả pot", en: "Get closest to the limit without going over" },
      tags: ["card", "online", "ai", "bluff", "multi"], aliases: ["hit stay", "hit, stay", "hitstay", "hit or stay", "rut bai", "gioi han", "xuc xac", "devils plan", "bai"],
    },
    {
      id: "memory-poker", status: "live", path: "games/memory-poker/", thumb: "assets/thumbs/memory-poker.svg",
      name: { vi: "Poker Trí Nhớ", en: "Memory Poker" },
      meta: { vi: "Đấu máy · Luyện tập · Online 2 người", en: "Vs AI · Practice · Online 2 players" },
      tagline: { vi: "Nhớ 16 lá trong 30 giây, lật đúng 2 lá ghép tay poker mạnh nhất", en: "Memorize 16 cards in 30 seconds, then flip 2 for the best poker hand" },
      tags: ["card", "online", "ai", "2p", "memory"], aliases: ["memory poker", "poker tri nho", "tri nho", "ghi nho", "nho bai", "lat bai", "poker", "devils plan", "bai"],
    },
    {
      id: "bau-cua", status: "live", path: "games/bau-cua/", thumb: "assets/thumbs/bau-cua.svg",
      srcShort: { vi: "Trò dân gian ngày Tết của Việt Nam", en: "Traditional Vietnamese Tet game" },
      name: { vi: "Bầu Cua Tôm Cá", en: "Bau Cua Tom Ca" },
      meta: { vi: "Chơi một mình · Online 2-6 người", en: "Solo · Online 2-6 players" },
      tagline: { vi: "Đặt chip vào con vật, ra mấy lần ăn mấy lần", en: "Bet on the animals, win as many times as they show" },
      tags: ["card", "online", "multi"], aliases: ["bau cua", "bau cua tom ca", "bau cua ca cop", "lac bau cua", "xuc xac", "tet", "dice", "poker"],
    },
    {
      id: "poker-dice", tut: true, status: "live", path: "games/poker-dice/", thumb: "assets/thumbs/poker-dice.svg",
      srcShort: { vi: "Theo Poker Dice cổ điển", en: "Based on classic Poker Dice" },
      name: { vi: "Poker Xúc Xắc", en: "Poker Dice" },
      meta: { vi: "Đấu máy · Online 2-5 người", en: "Vs AI · Online 2-5 players" },
      tagline: { vi: "Đổ 5 xúc xắc ghép tay poker, viên giữ lại phải lật ngửa", en: "Roll five dice into a poker hand; the dice you keep go face up" },
      tags: ["card", "online", "ai", "multi"], aliases: ["poker dice", "poker xuc xac", "xuc xac", "do xuc xac", "dice poker", "dice", "poker", "bai"],
    },
    {
      id: "sniper-holdem", tut: true, status: "live", path: "games/sniper-holdem/", thumb: "assets/thumbs/sniper-holdem.svg",
      name: { vi: "Poker Bắn Tỉa", en: "Sniper Hold'em" },
      meta: { vi: "Đấu máy · Online 2-5 người", en: "Vs AI · Online 2-5 players" },
      tagline: { vi: "Tay mạnh nhất thắng, trừ khi bị bắn tỉa trúng", en: "The best hand wins, unless it gets sniped" },
      tags: ["card", "online", "ai", "bluff", "multi"], aliases: ["sniper holdem", "sniper hold'em", "snipe holdem", "snipe hold'em", "poker ban tia", "ban tia", "sniper", "hold em", "holdem", "poker", "devils plan", "bai"],
    },
    {
      id: "texas-holdem", tut: true, status: "live", path: "games/texas-holdem/", thumb: "assets/thumbs/texas-holdem.svg",
      srcShort: { vi: "Theo luật Texas Hold'em chuẩn", en: "Based on standard Texas Hold'em" },
      name: { vi: "Poker Truyền Thống", en: "Texas Hold'em" },
      meta: { vi: "Đấu máy · Online 2-5 người", en: "Vs AI · Online 2-5 players" },
      tagline: { vi: "Tay mạnh nhất ăn pot, blind tăng dần", en: "The best hand takes the pot, blinds keep rising" },
      tags: ["card", "online", "ai", "bluff", "multi"], aliases: ["poker truyen thong", "texas holdem", "holdem", "hold em", "poker"],
    },
    {
      id: "call-the-liar", status: "live", path: "games/call-the-liar/", thumb: "assets/thumbs/call-the-liar.svg",
      srcShort: { vi: "Lấy cảm hứng từ Liar's Bar", en: "Inspired by Liar's Bar" },
      name: { vi: "Bắt Nói Dối", en: "Call the Liar" },
      meta: { vi: "Đấu máy · Online 2-4 người", en: "Vs AI · Online 2-4 players" },
      tagline: { vi: "Úp bài, khai lá bàn, bị bắt nói dối thì bóp cò", en: "Play cards face down; get caught lying and pull the trigger" },
      tags: ["card", "online", "ai", "bluff", "multi"], aliases: ["call the liar", "bat noi doi", "noi doi", "liar", "liars deck", "liar's deck", "liars bar", "liar's bar", "ban sung", "co quay", "roulette", "bluff", "bai"],
    },
    {
      id: "wall-go", status: "live", path: "games/wall-go/", thumb: "assets/thumbs/wall-go.svg",
      name: { vi: "Wall Go", en: "Wall Go" },
      meta: { vi: "Đấu máy · Online 2-4 người", en: "Vs AI · Online 2-4 players" },
      tagline: { vi: "Đi quân, dựng tường, khoanh đất nhiều nhất", en: "Move, build walls, claim the most land" },
      tags: ["strategy", "online", "ai", "multi"], aliases: ["wall go", "wallgo", "dung tuong", "xay tuong", "khoanh dat", "chiem dat", "devils plan", "chien thuat", "strategy"],
    },
    {
      id: "wall-go-2", status: "live", path: "games/wall-go-2/", thumb: "assets/thumbs/wall-go-2.svg",
      name: { vi: "Wall Go II", en: "Wall Go II" },
      meta: { vi: "Đấu máy · Online 2-4 người", en: "Vs AI · Online 2-4 players" },
      tagline: { vi: "Quân vuông đi thẳng, quân tròn rẽ góc, dựng tường khoanh đất", en: "Squares go straight, rounds turn corners; wall off the most land" },
      tags: ["strategy", "online", "ai", "multi"], aliases: ["wall go 2", "wall go ii", "wallgo 2", "wallgo2", "quan vuong", "quan tron", "dung tuong", "khoanh dat", "devils plan", "chien thuat", "strategy"],
    },
    {
      id: "bagh-chal", status: "live", path: "games/bagh-chal/", thumb: "assets/thumbs/bagh-chal.svg",
      name: { vi: "Bagh Chal", en: "Bagh Chal" },
      meta: { vi: "Đấu máy · Online 2 người", en: "Vs AI · Online 2 players" },
      tagline: { vi: "4 Hổ săn 20 Dê: Hổ ăn 5 con, hay Dê vây kín cả bầy Hổ", en: "4 tigers hunt 20 goats: capture 5, or trap every tiger" },
      tags: ["strategy", "online", "ai", "2p"], aliases: ["bagh chal", "baghchal", "bagh-chal", "tigers and goats", "tiger and goat", "ho va de", "ho de", "con ho", "con de", "nepal", "devils plan", "chien thuat", "strategy"],
    },
    {
      id: "battleship", status: "live", path: "games/battleship/", thumb: "assets/thumbs/battleship.svg",
      name: { vi: "Battleship", en: "Battleship" },
      meta: { vi: "Đấu máy · Online 2 người", en: "Vs AI · Online 2 players" },
      tagline: { vi: "Giấu 5 tàu, gọi toạ độ để bắn chìm hạm đội đối phương trước", en: "Hide 5 ships, call your shots and sink the enemy fleet first" },
      tags: ["strategy", "online", "ai", "2p"], aliases: ["battleship", "battle ship", "hai chien", "ban tau", "chien ham", "tau chien", "sink the ship", "naval", "chien thuat", "strategy"],
    },
    {
      id: "heavy-13", status: "live", path: "games/heavy-13/", thumb: "assets/thumbs/heavy-13.svg",
      name: { vi: "Heavy 13", en: "Heavy 13" },
      meta: { vi: "Đấu máy · Online 3-6 người", en: "Vs AI · Online 3-6 players" },
      tagline: { vi: "Đặt đá lên cân, ai làm cân chạm 13 thì ôm hết đá về", en: "Load the scales; whoever tips one to 13 takes every rock" },
      tags: ["strategy", "online", "ai", "bluff", "multi"], aliases: ["heavy 13", "heavy13", "heavy", "can da", "can 13", "13", "da", "devils plan", "chien thuat", "strategy"],
    },
    {
      id: "piggy-bank", status: "live", path: "games/piggy-bank/", thumb: "assets/thumbs/piggy-bank.svg",
      name: { vi: "Heo Đất", en: "Piggy Bank" },
      meta: { vi: "Đấu máy · Online 4 người", en: "Vs AI · Online 4 players" },
      tagline: { vi: "Nhớ số xu trong từng con heo, bắt người khai sai", en: "Remember the coins in every pig, catch wrong answers" },
      tags: ["strategy", "online", "ai", "bluff", "multi", "memory"], aliases: ["heo dat", "heo", "piggy bank", "piggy", "ong heo", "xu", "nho", "memory", "devils plan", "chien thuat", "strategy"],
    },
    {
      id: "russian-roulette", status: "live", path: "games/russian-roulette/", thumb: "assets/thumbs/russian-roulette.svg",
      name: { vi: "Cò Quay Nga", en: "Russian Roulette" },
      meta: { vi: "Đấu AI · Online 6 người", en: "vs AI · Online 6 players" },
      tagline: { vi: "6 ổ đạn, 2 viên: dò ổ, xoay nòng, lén đổi đạn để sống sót", en: "6 chambers, 2 rounds: inspect, turn, swap in secret, survive" },
      tags: ["strategy", "online", "ai", "bluff", "multi"], aliases: ["russian roulette", "roulette", "co quay nga", "co quay", "sung", "o dan", "revolver", "devils plan", "chien thuat", "strategy"],
    },
    {
      id: "color-link", status: "live", path: "games/color-link/", thumb: "assets/thumbs/color-link.svg",
      name: { vi: "Nối màu", en: "Color Link" },
      meta: { vi: "Đấu máy · Online 2 người", en: "Vs AI · Online 2 players" },
      tagline: { vi: "Đặt viên màu sao cho mọi cặp vẫn nối được, bắt lỗi thì hô Không thể!", en: "Place colored stones so every pair stays linkable; catch a broken board and call Impossible!" },
      tags: ["strategy", "online", "ai", "2p"], aliases: ["color link", "colour link", "color link duel", "colorlink", "noi mau", "noi day", "numberlink", "flow", "khong the", "impossible", "devils plan", "chien thuat", "strategy"],
    },
    {
      id: "equation-traffic-light", status: "live", path: "games/equation-traffic-light/", thumb: "assets/thumbs/equation-traffic-light.svg",
      name: { vi: "Phương trình màu sắc", en: "Equation Traffic Light" },
      meta: { vi: "Đấu AI · Online 2 người", en: "Vs AI · Online 2 players" },
      tagline: { vi: "Đoán phép tính bí mật theo đèn xanh, vàng, đỏ", en: "Crack the secret equation by its green, yellow, red lights" },
      tags: ["puzzle", "online", "ai", "2p", "math"], aliases: ["equation traffic light","phuong trinh mau sac","mau sac","den giao thong","doan phep tinh","phep tinh","den xanh do","do tri","puzzle"],
    },
    {
      id: "knight-tour", status: "live", path: "games/knight-tour/", thumb: "assets/thumbs/knight-tour.svg",
      name: { vi: "Mã đi tuần", en: "Knight's Tour" },
      meta: { vi: "Một mình · Online 2 người", en: "Solo · Online 2 players" },
      tagline: { vi: "Cho quân Mã nhảy qua mọi ô, mỗi ô đúng một lần", en: "Land the knight on every square, once each" },
      tags: ["puzzle", "online", "2p", "single"], aliases: ["knight tour","knights tour","ma di tuan","quan ma","devils plan","do tri","puzzle"],
    },
    {
      id: "cube-count", status: "live", path: "games/cube-count/", thumb: "assets/thumbs/cube-count.svg",
      name: { vi: "Đếm khối lập phương", en: "Cube Count" },
      meta: { vi: "Một mình · Online 2 người", en: "Solo · Online 2 players" },
      tagline: { vi: "Đếm hết khối lập phương, kể cả khối bị che", en: "Count every cube in the stack, hidden ones too" },
      tags: ["puzzle", "online", "2p", "math", "single"], aliases: ["cube count","dem khoi","dem khoi lap phuong","khoi lap phuong","devils plan","do tri","puzzle"],
    },
    {
      id: "box-count", status: "live", path: "games/box-count/", thumb: "assets/thumbs/box-count.svg",
      name: { vi: "Đếm hình chữ nhật", en: "Box Count" },
      meta: { vi: "Một mình · Online 2 người", en: "Solo · Online 2 players" },
      tagline: { vi: "Đếm mọi hình chữ nhật có tổng bằng số đích", en: "Count every rectangle that adds up to the target" },
      tags: ["puzzle", "online", "2p", "math", "single"], aliases: ["box count","dem hinh chu nhat","hinh chu nhat","tong","devils plan","do tri","puzzle"],
    },
    {
      id: "slitherlink", status: "live", path: "games/slitherlink/", thumb: "assets/thumbs/slitherlink.svg",
      name: { vi: "Nối hàng rào", en: "Slitherlink" },
      meta: { vi: "Một mình · Online 2 người", en: "Solo · Online 2 players" },
      tagline: { vi: "Nối các chấm thành một vòng kín, khớp với mọi con số", en: "Join the dots into one loop that fits every number" },
      tags: ["puzzle", "online", "2p", "math", "single"], aliases: ["slitherlink","slither link","noi hang rao","loop fence","noi vong","vong kin","hang rao","devils plan","do tri","puzzle"],
    },
    {
      id: "symmetry-puzzle", status: "live", path: "games/symmetry-puzzle/", thumb: "assets/thumbs/symmetry-puzzle.svg",
      name: { vi: "Xếp hình đối xứng", en: "Symmetry Puzzle" },
      meta: { vi: "Một mình · Online 2 người", en: "Solo · Online 2 players" },
      tagline: { vi: "Ghép hết các mảnh thành một hình gấp đôi trùng khít", en: "Fit every piece into one shape with matching halves" },
      tags: ["puzzle", "online", "2p", "single"], aliases: ["symmetry puzzle","symmetrical puzzle","xep hinh doi xung","xep hinh","doi xung","ghep hinh","manh ghep","devils plan","do tri","puzzle"],
    },
    {
      id: "secret-code", status: "live", path: "games/secret-code/", thumb: "assets/thumbs/secret-code.svg",
      name: { vi: "Mật mã bí mật", en: "Secret Code" },
      meta: { vi: "Một mình · Online 2 người", en: "Solo · Online 2 players" },
      tagline: { vi: "Đọc gợi ý, tìm đúng 4 lá trong 26 lá", en: "Read the clues, find the 4 cards out of 26" },
      tags: ["puzzle", "online", "2p", "math", "single", "memory"], aliases: ["secret code","mat ma","mat ma bi mat","ma bi mat","giai ma","the bai","devils plan","do tri","puzzle"],
    },
    {
      id: "tower-of-hanoi", status: "live", path: "games/tower-of-hanoi/", thumb: "assets/thumbs/tower-of-hanoi.svg",
      name: { vi: "Tháp Hà Nội", en: "Tower of Hanoi" },
      meta: { vi: "Một mình · Online 2 người", en: "Solo · Online 2 players" },
      tagline: { vi: "Chuyển cả chồng đĩa sang cọc xanh, đĩa lớn không đè đĩa nhỏ", en: "Move the whole stack to the green peg, never big on small" },
      srcShort: { vi: "Bài toán cổ điển của Édouard Lucas", en: "Classic puzzle by Édouard Lucas" },
      tags: ["puzzle", "online", "2p", "math", "single"], aliases: ["tower of hanoi","towers of hanoi","hanoi","thap ha noi","thap hanoi","ha noi","chong dia","dia","do tri","puzzle"],
    },
    {
      id: "flags-around-the-world", status: "live", path: "games/flags-around-the-world/", thumb: "assets/thumbs/flags-around-the-world.svg",
      name: { vi: "Nhớ cờ thế giới", en: "Flags Around the World" },
      meta: { vi: "Một mình · Đề hôm nay · Online 2-6 người", en: "Solo · Daily · Online 2-6 players" },
      tagline: { vi: "Cờ các nước chiếu qua thật nhanh, nhớ rồi chọn lại cho đúng", en: "Flags flash by fast: remember them, then pick them out" },
      tags: ["puzzle", "online", "multi", "single", "know", "memory"], aliases: ["flags around the world","flags","quoc ky","co cac nuoc","nho co","nho co the gioi","co the gioi","tri nho","memory","devils plan","do tri","puzzle"],
    },
    {
      id: "hidden-word", startExtra: { vi: "Thử độ giống", en: "Similarity test" }, status: "live", path: "games/hidden-word/", thumb: "assets/thumbs/hidden-word.svg",
      name: { vi: "Đoán Từ Ẩn", en: "Hidden Word" },
      meta: { vi: "Đấu AI · Online 2-6 người", en: "vs AI · Online 2-6 players" },
      tagline: { vi: "Gợi ý đủ gần mà không lộ từ, đoán từ đối thủ qua % giống", en: "Hint close without giving it away; guess theirs from similarity" },
      tags: ["puzzle", "online", "ai", "multi", "know"], aliases: ["hidden word","doan tu an","tu an","doan tu","word","goi y","semantle","devils plan","do tri","puzzle"],
    },
    {
      id: "minesweeper", status: "live", path: "games/minesweeper/", thumb: "assets/thumbs/minesweeper.svg",
      name: { vi: "Dò mìn", en: "Classic Minesweeper" },
      meta: { vi: "Một mình · Đề hôm nay", en: "Solo · Daily" },
      tagline: { vi: "Mở hết ô an toàn, tránh mìn, có nút gợi ý bóng đèn", en: "Open every safe cell, dodge the mines, light-bulb hints" },
      srcShort: { vi: "Trò Dò mìn cổ điển", en: "Classic Minesweeper" },
      tags: ["puzzle", "single"], aliases: ["minesweeper","classic minesweeper","do min","dò mìn","min","bom","mine","tim min","do mìn co dien","co dien","do tri","puzzle"],
    },
    {
      id: "solitaire", status: "live", path: "games/solitaire/", thumb: "assets/thumbs/solitaire.jpg",
      name: { vi: "Solitaire", en: "Solitaire" },
      meta: { vi: "Một mình · Klondike", en: "Solo · Klondike" },
      tagline: { vi: "Xếp đủ 52 lá lên 4 chồng đích, ván nào cũng thắng được", en: "Build all 52 cards onto the foundations, every deal is winnable" },
      srcShort: { vi: "Trò Solitaire (Klondike) cổ điển", en: "Classic Solitaire (Klondike)" },
      tags: ["puzzle", "single"], aliases: ["solitaire","klondike","patience","xep bai","bai solitaire","bai","card","cards","do tri","puzzle"],
    },
    {
      id: "tien-len", status: "live", path: "games/tien-len/", thumb: "assets/thumbs/tien-len.webp",
      name: { vi: "Tiến Lên Miền Nam", en: "Tien Len Mien Nam" },
      meta: { vi: "Đấu máy · Online 2-4 người", en: "Vs AI · Online 2-4 players" },
      tagline: { vi: "Đánh hết 13 lá trước, chặt heo, nhiều ván cộng điểm", en: "Shed your 13 cards first, chop 2s, points add up over games" },
      srcShort: { vi: "Trò Tiến lên miền Nam cổ điển", en: "Classic Tien Len" },
      tags: ["card", "online", "ai", "multi"], aliases: ["tien len","tien len mien nam","tienlen","tlmn","bai","danh bai","card","cards","chat heo","thoi heo","poker","game bai"],
    },
    {
      id: "phom", status: "live", path: "games/phom/", thumb: "assets/thumbs/phom.webp",
      name: { vi: "Phỏm", en: "Phom" },
      meta: { vi: "Đấu máy · Online 2-4 người", en: "Vs AI · Online 2-4 players" },
      tagline: { vi: "Gom phỏm, ăn bài, ù trước, ít điểm lẻ nhất thắng", en: "Build melds, eat cards, go out first, fewest loose points wins" },
      srcShort: { vi: "Trò Phỏm (Tá lả) cổ điển", en: "Classic Phom" },
      tags: ["card", "online", "ai", "multi"], aliases: ["phom","phỏm","ta la","tá lả","tala","u","ù","an bai","ăn bài","gui bai","bai","danh bai","card","cards","game bai","rummy","vietnamese rummy"],
    },
    {
      id: "domino", status: "live", path: "games/domino/", thumb: "assets/thumbs/domino.svg",
      name: { vi: "Domino", en: "Dominoes" },
      meta: { vi: "Đấu máy · Online 2-4 người", en: "Vs AI · Online 2-4 players" },
      tagline: { vi: "Nối quân cùng số chấm, hết quân trước thắng; có luật Bốc, All Fives, Chặn", en: "Match the pips, go out first; Draw, All Fives and Block rules" },
      srcShort: { vi: "Trò Domino cổ điển", en: "Classic Dominoes" },
      tags: ["strategy", "online", "ai", "multi"], aliases: ["domino", "dominoes", "domino game", "co domino", "bai domino", "quan domino", "all fives", "block", "draw", "nối chấm", "noi cham", "chien thuat", "strategy"],
    },
    {
      // dev: chờ chủ game xác nhận giấy phép bộ ảnh lá bài + quyết định tên UNO (nhãn hiệu Mattel) trước khi hiện trên mạng
      id: "uno", status: "live", dev: true, path: "games/uno/", thumb: "assets/thumbs/uno.png",
      name: { vi: "UNO", en: "UNO" },
      meta: { vi: "Đấu máy · Online 2-4 người", en: "Vs AI · Online 2-4 players" },
      tagline: { vi: "Hết bài trước: khớp màu hoặc số, +2, +4, đổi màu", en: "Empty your hand first: match colour or number, +2, +4, wild" },
      srcShort: { vi: "Trò bài UNO cổ điển", en: "Classic UNO card game" },
      tags: ["card", "online", "ai", "multi"], aliases: ["uno","bai uno","danh bai","card","cards","game bai","doi mau","mau","+4","+2"],
    },
    {
      // dev: đang làm, dữ liệu câu hỏi chưa lên máy chủ: trang chủ trên mạng chưa hiện game này
      id: "road-to-olympia", status: "live", path: "games/road-to-olympia/", thumb: "assets/thumbs/road-to-olympia.jpg",
      srcShort: { vi: "Câu hỏi từ wiki Olympia trên Fandom", en: "Questions from the Olympia Fandom wiki" },
      name: { vi: "Đường lên đỉnh Olympia", en: "Road to Olympia" },
      meta: { vi: "Đấu AI · Online 4 người", en: "vs AI · Online 4 players" },
      tagline: { vi: "Bấm chuông giành quyền trả lời, leo lên đỉnh Olympia", en: "Buzz first, answer right, climb to the summit" },
      tags: ["puzzle", "online", "ai", "multi", "know"], aliases: ["duong len dinh olympia","olympia","road to olympia","do vui","doan chu","kien thuc","quiz","trivia","bam chuong","puzzle"],
    },
  ];
  const DEV_HOST = location.protocol === "file:" || /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
  const CATS = [
    { id: "all", fill: "blue", icon: "grid" },   // không vẽ thành ô (chỉ để nhớ trạng thái Tất cả)
    { id: "chess", icon: "pawn", ic: "ic-pink" },
    { id: "caro", icon: "xo", ic: "ic-blue" },
    { id: "strategy", icon: "wall", ic: "ic-yellow" },
    { id: "card", icon: "cards", ic: "ic-red" },
    { id: "bluff", icon: "mask" },
    { id: "puzzle", icon: "bulb", ic: "ic-orange" },
    { id: "math", icon: "math" },
    { id: "memory", icon: "grid" },
    { id: "know", icon: "grid" },
    { id: "single", icon: "grid" },
    { id: "multi", icon: "crowd" },
  ];   // thứ tự (chủ game nhờ sắp lại 2/12/2026): game cờ/bàn → bài/đánh lừa → đố trí/tư duy → cách chơi (một mình / nhiều người). Icon thật nằm trong CATICON

  /* ---------- ICON (SVG nét, đổi màu theo currentColor) ---------- */
  const S = (d, extra = "") => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${extra}>${d}</svg>`;
  /* icon hai màu cho ô "Khám phá theo thể loại": nét chính theo màu chữ (trắng ở giao diện tối), phần .a màu cam (chủ game yêu cầu 2/12/2026) */
  const CATICON = {
    caro: S('<path d="m4 4 6 6M10 4 4 10"/><circle class="a" cx="17" cy="17" r="3.6"/><path d="M14 4h6M4 17h6" opacity=".5"/>'),
    puzzle: S('<path d="M12 3a6 6 0 0 0-3.6 10.8c.7.5 1.1 1.3 1.1 2.2h5c0-.9.4-1.7 1.1-2.2A6 6 0 0 0 12 3z"/><path class="a" d="M9 18h6M10 21h4"/>'),
    chess: S('<circle class="a" cx="12" cy="6.5" r="3"/><path d="M9.5 10.5h5l1.5 6h-8zM6.5 20.5h11l-1-4h-9z" fill="currentColor" stroke-width="1.6"/>'),
    card: S('<rect x="3.5" y="6" width="10" height="14" rx="2" transform="rotate(-10 8.5 13)"/><rect x="10.5" y="4" width="10" height="14" rx="2" transform="rotate(8 15.5 11)"/><path class="a" d="M15.5 9v4M13.5 11h4"/>'),
    strategy: S('<rect x="3.5" y="3.5" width="17" height="17" rx="2.5"/><path class="a" d="M3.5 12h8.5M12 3.5V12M15 12v8.5" stroke-width="3"/>'),
    bluff: S('<path d="M4 5h16v6a8 8 0 0 1-16 0z"/><path class="a" d="M8 10h2M14 10h2M9 15c1.5 1.2 4.5 1.2 6 0"/>'),
    math: S('<path d="M5 6h6M8 3v6M14 6h6"/><path class="a" d="M5 17h6M5 20h6M14 15.5l6 6M20 15.5l-6 6"/>'),
    single: S('<circle cx="12" cy="8" r="3.5"/><path class="a" d="M5 20c0-4 3-6.5 7-6.5s7 2.5 7 6.5"/>'),
    memory: S('<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect class="a" x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>'),
    know: S('<path d="M3 9l9-4.5L21 9l-9 4.5z"/><path class="a" d="M7 11.5V16c0 1.5 2.2 3 5 3s5-1.5 5-3v-4.5"/>'),
    multi: S('<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.5 2.7-6 6-6s6 2.5 6 6"/><circle class="a" cx="17" cy="9" r="2.6"/><path class="a" d="M17 14c2.6 0 4.5 2 4.5 5"/>'),
  };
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
    mask: S('<path d="M4 5h16v6a8 8 0 0 1-16 0z"/><path d="M8 10h2M14 10h2M9 15c1.5 1.2 4.5 1.2 6 0"/>'),
    math: S('<path d="M5 6h6M8 3v6M14 6h6M5 17h6M5 20h6M14 15.5l6 6M20 15.5l-6 6"/>'),
    crowd: S('<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.5 2.7-6 6-6s6 2.5 6 6"/><circle cx="17" cy="9" r="2.6"/><path d="M17 14c2.6 0 4.5 2 4.5 5"/>'),
    wall: S('<rect x="3.5" y="3.5" width="17" height="17" rx="2.5"/><path d="M3.5 12h8.5M12 3.5V12M15 12v8.5" stroke-width="3"/>'),
    star: S('<path d="m12 3 2.7 5.6 6.1.8-4.5 4.2 1.1 6-5.4-2.9-5.4 2.9 1.1-6L3.2 9.4l6.1-.8z" fill="currentColor"/>'),
    play: S('<path d="M7 4.5v15l12-7.5z" fill="currentColor"/>'),
    home: S('<path d="M3.5 11 12 4l8.5 7M6 9.5V20h12V9.5"/>'),
    back: S('<path d="M15 5l-7 7 7 7"/>'),
  };
  const MARK = `<svg class="tb-mark" viewBox="0 0 40 40" aria-hidden="true"><g transform="rotate(-12 20 20)"><rect x="4" y="4" width="32" height="32" rx="9" style="fill:var(--tb-mark)"/>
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
  // icon "Thêm vào Màn hình chính" của iPhone (Safari đọc lúc bấm thêm) + tên dưới icon, cho mọi trang (trang chủ có sẵn trong HTML).
  // Ảnh sinh bằng tools/build-touch-icon.js (chủ game yêu cầu 29/11/2026)
  (function () {
    if (!document.querySelector('link[rel="apple-touch-icon"]')) { const l = document.createElement("link"); l.rel = "apple-touch-icon"; l.href = ROOT + "assets/apple-touch-icon.png"; document.head.appendChild(l); }
    if (!document.querySelector('meta[name="apple-mobile-web-app-title"]')) { const m = document.createElement("meta"); m.name = "apple-mobile-web-app-title"; m.content = "Twistboard"; document.head.appendChild(m); }
  })();

  /* ---------- HEADER ---------- */
  /* Logo game ở màn bắt đầu (máy tính lẫn điện thoại) rộng đúng bằng ảnh thẻ game ở trang chủ (chủ game yêu cầu 29/11/2026: trước đây logo 150px nhỏ hơn thẻ ~227px).
     Tính theo đúng lưới trang chủ (.tb-main tối đa 1240px, lề 16px, 5/4/3 cột ở >1100/>900/>720px, khe 18px), ghi vào biến CSS --tb-slogo trên <html>. */
  /* Khung "Classic games" bên phải trang chủ (chỉ máy tính, theo khung "Football Fever" của now.gg; chủ game yêu cầu 2/12/2026). Không có điểm đánh giá thật nên chip dưới tên ghi danh mục. */
  const CLASSIC = ["road-to-olympia", "original-chess", "chinese-chess", "texas-holdem", "tower-of-hanoi", "minesweeper", "solitaire", "tien-len"];
  function classicAside() {
    const rows = CLASSIC.map(id => {
      const g = GAMES.find(x => x.id === id); if (!g) return "";
      const tag = g.tags.find(x => ["chess", "caro", "puzzle", "card", "strategy"].includes(x));
      return `<a class="tb-gcard tb-arow" href="${link(g.path)}" data-id="${g.id}" title="${esc(L(g.meta))}"><span class="art"><img src="${ROOT}${g.thumb}" alt="" loading="lazy" draggable="false"></span><span class="txt"><b>${esc(L(g.name))}</b>${tag ? `<i class="tb-atag">${t("cat_" + tag)}</i>` : ""}</span></a>`;
    }).join("");
    return `<aside class="tb-aside" aria-label="${esc(t("classic_t"))}"><div class="tb-aglow"><i class="o"></i><i class="b"></i><i class="p"></i></div><div class="tb-ah"><h3>${t("classic_t")}</h3></div><div class="tb-al">${rows}</div></aside>`;
  }
  /* Banner đầu trang chủ (chỉ máy tính > 720px; chủ game yêu cầu 2/12/2026): logo Twistboard ở giữa, phía sau là các vật thể nhỏ của từng game (quân cờ, lá bài, xúc xắc, tàu, cờ...) vẽ nét mờ trôi nhẹ. */
  const HERO_ICONS = {
    pawn: '<circle cx="12" cy="6.5" r="3"/><path d="M10.2 9.2 9 13h6l-1.2-3.8M8 13h8M7 21h10M9 21c0-3 .4-5 1-8M15 21c0-3-.4-5-1-8"/>',
    xq: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="6.3"/><path d="M9.2 12h5.6M12 9.2v5.6"/>',
    card: '<rect x="5.5" y="3" width="13" height="18" rx="2"/><path d="M12 8c-2 2.6-4 3.4-4 5.4a2 2 0 0 0 3.2 1.5c-.2 1-.6 1.6-1.2 2h4c-.6-.4-1-1-1.2-2A2 2 0 0 0 16 13.4C16 11.4 14 10.6 12 8z"/>',
    dice: '<rect x="4" y="4" width="16" height="16" rx="3"/><circle cx="9" cy="9" r="1"/><circle cx="15" cy="9" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="9" cy="15" r="1"/><circle cx="15" cy="15" r="1"/>',
    flag: '<path d="M7 21V4M7 4h11l-2.5 3.5L18 11H7"/>',
    ship: '<path d="M3 15h18l-3 5H6zM8 15v-4h7v4M11.5 11V6.5"/>',
    hanoi: '<path d="M12 3v15M4 20h16M8 17h8M9.5 14h5M10.8 11h2.4"/>',
    ttt: '<path d="M9 4v16M15 4v16M4 9h16M4 15h16M5.2 5.2l2.6 2.6M7.8 5.2 5.2 7.8"/><circle cx="18" cy="18" r="1.6"/>',
    stones: '<circle cx="9" cy="10" r="5"/><circle cx="16" cy="15" r="5"/>',
    bulb: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.6 10.8c.4.4.6.8.6 1.2h6c0-.4.2-.8.6-1.2A6 6 0 0 0 12 3z"/>',
    key: '<circle cx="8" cy="12" r="4"/><path d="M12 12h9M18 12v3.5M15 12v2.5"/>',
    diamond: '<path d="M12 3l7 9-7 9-7-9z"/>',
    puzzle: '<rect x="4" y="4" width="7" height="7" rx="1.2"/><rect x="13" y="4" width="7" height="7" rx="1.2"/><rect x="4" y="13" width="7" height="7" rx="1.2"/><path d="M13 16.5h7M16.5 13v7"/>',
    mine: '<circle cx="12" cy="12" r="5"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1"/>',
    wall: '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M4 12h9M13 12v8M13 4v5"/>'
  };
  // [vật thể, x%, y%, cỡ px, xoay°, trôi x px, trôi y px, giây, trễ giây]
  const HERO_LAYOUT = [
    ["pawn", 4, 18, 54, -12, 10, 14, 17, 0], ["card", 13, 62, 64, 14, -12, 10, 21, -4], ["dice", 22, 14, 46, 18, 12, -10, 19, -8], ["bulb", 27, 70, 50, -8, 8, 12, 23, -2],
    ["ship", 1, 82, 56, 6, 14, -8, 20, -11], ["xq", 33, 34, 40, 0, -8, 12, 18, -6], ["hanoi", 40, 8, 44, -6, 10, 10, 22, -13],
    ["flag", 60, 78, 46, 8, -10, -10, 18, -3], ["stones", 66, 10, 50, 0, 12, 12, 24, -9], ["key", 74, 62, 52, -22, -14, 8, 21, -5],
    ["ttt", 82, 14, 56, 10, -10, 14, 19, -1], ["diamond", 91, 56, 46, 12, 8, -12, 17, -12], ["puzzle", 88, 80, 50, -10, -12, -8, 23, -7],
    ["mine", 49, 84, 38, 0, 10, -8, 20, -10], ["wall", 52, 4, 40, 12, -8, 10, 25, -14], ["card", 96, 22, 44, -16, -6, 12, 22, -15]
  ];
  function heroBanner() {
    const HERO_M = [0, 2, 3, 4, 5, 6, 8, 10, 11, 12, 13];   // 11 vật thể hiện ở điện thoại, mỗi vật một ô cố định (CSS .hi[data-m]), có ô nằm sát mép chỉ hiện nửa icon
    const ic = HERO_LAYOUT.map(([k, x, y, z, r, dx, dy, d, dl], i) => `<svg class="hi" data-m="${HERO_M.indexOf(i)}" viewBox="0 0 24 24" style="left:${x}%;--mx:${x < 50 ? (x * 0.2).toFixed(1) : (86 + (x - 50) * 0.18).toFixed(1)}%;top:${y}%;width:${z}px;height:${z}px;--r:${r}deg;--dx:${Math.round(dx * 1.7)}px;--dy:${Math.round(dy * 1.7)}px;animation-duration:${(d * 0.32).toFixed(1)}s;animation-delay:${dl}s" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${HERO_ICONS[k]}</svg>`).join("");
    return `<section class="tb-hero" aria-label="Twistboard" role="link" tabindex="0" onclick="location.reload()" onkeydown="if(event.key==='Enter')location.reload()"><div class="tb-hero-bg">${ic}</div><div class="tb-hero-c"><div class="tb-hero-logo">${MARK}${wordmark()}</div><p>${t("hero_tag")}</p></div></section>`;
  }
  function classicCarousel() {   // điện thoại (≤720px): khung Classic Games dạng băng chuyền như Football Fever của now.gg (chủ game yêu cầu 2/12/2026)
    const slides = CLASSIC.map(id => {
      const g = GAMES.find(x => x.id === id); if (!g) return "";
      return `<a class="tb-gcard tb-cslide" href="${link(g.path)}" data-id="${g.id}" title="${esc(L(g.meta))}"><span class="art"><img src="${ROOT}${g.thumb}" alt="" loading="lazy" draggable="false"></span><span class="txt"><b>${esc(L(g.name))}</b></span></a>`;
    }).filter(Boolean);
    return `<section class="tb-section tb-cm" aria-label="${esc(t("classic_t"))}"><div class="tb-cmbox"><div class="tb-aglow"><i class="o"></i><i class="b"></i><i class="p"></i></div><div class="tb-cmh"><h3>${t("classic_t")}</h3></div><div class="tb-cmtrack">${slides.join("")}</div><div class="tb-cmdots">${slides.map((_, i) => `<i${i ? "" : " class=\"on\""}></i>`).join("")}</div></div></section>`;
  }
  function setStartLogo() {   // logo màn bắt đầu luôn rộng 200px, bấm thẻ ở đâu cũng vậy, cả máy tính lẫn điện thoại (chủ game yêu cầu 2/12/2026; trước đó tính theo bề ngang thẻ vừa bấm). Màn thấp thì CSS tự thu nhỏ cho vừa 4 nút (.tb-start-logo)
    document.documentElement.style.setProperty("--tb-slogo", "200px");
  }
  let sbW = -1;
  function scrollbarW() {
    if (sbW < 0 && document.body) { const d = document.createElement("div"); d.style.cssText = "position:absolute;top:-99px;width:60px;height:60px;overflow:scroll"; document.body.appendChild(d); sbW = d.offsetWidth - d.clientWidth; d.remove(); }
    return Math.max(0, sbW);
  }
  addEventListener("resize", setStartLogo);
  addEventListener("load", setStartLogo);
  let headerOpt = {};
  function mountHeader(opt = {}) {
    headerOpt = opt;
    setStartLogo();
    const host = document.getElementById("tb-header"); if (!host) return;
    if (opt.page === "game") document.body.classList.add("tb-game");
    if (opt.page === "game" && opt.gameId) trackPlay(opt.gameId);
    host.outerHTML = `<header class="tb-header" id="tb-header"><div class="tb-header-in">
      <a class="tb-logo" href="${link("")}" aria-label="Twistboard">${MARK}${wordmark()}</a>
      <form class="tb-search" role="search"><input type="search" name="q" autocomplete="off" spellcheck="false"><button type="submit">${ICON.search}</button></form>
      <div class="tb-right">${opt.page === "home" ? `<button type="button" class="tb-sbtn-m" aria-label="${esc(t("search_btn"))}">${ICON.search}</button>` : ""}<div class="tb-lang">${["vi", "en"].map(l => `<button type="button" data-lang="${l}">${FLAG[l]}<span>${l.toUpperCase()}</span></button>`).join("")}</div>${userBtnHTML()}</div>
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
    if (opt.page === "home") mountSearchOverlay();
    paintHeader();
    if (opt.page === "game") { const z = zoomGet("in"); zoomSet(null); if (!/room=/.test(location.hash)) earlyStart(z); }
    if (opt.page === "home") zoomEarly();
  }

  /* Điện thoại: không có ô tìm kiếm trên thanh, chỉ có nút kính lúp; bấm thì mở màn tìm kiếm toàn màn hình (kiểu now.gg, chủ game yêu cầu 2/12/2026): logo + nút × ở trên, ô nhập, danh sách game khớp ngay bên dưới. Enter = lọc lưới trang chủ theo chữ đã gõ. */
  function mountSearchOverlay() {
    const btn = document.querySelector(".tb-sbtn-m"); if (!btn) return;
    const ov = document.createElement("div"); ov.id = "tb-sov"; ov.hidden = true;
    ov.innerHTML = `<div class="tb-sov-top"><a class="tb-logo" href="${link("")}" aria-label="Twistboard">${MARK}${wordmark()}</a><button type="button" class="tb-sov-x"><svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M5 5l14 14M19 5L5 19"/></svg></button></div>
      <div class="tb-sov-wrap"><form class="tb-sov-box" role="search"><span class="ic">${ICON.search}</span><input type="search" autocomplete="off" spellcheck="false"></form><div class="tb-sov-list"></div></div>`;
    document.body.appendChild(ov);
    const inp = ov.querySelector("input"), list = ov.querySelector(".tb-sov-list");
    const draw = () => {
      const q = fold(inp.value), sh = GAMES.filter(g => !g.dev || DEV_HOST);
      const res = q ? sh.filter(g => [g.name.vi, g.name.en, ...(g.aliases || [])].some(s => fold(s).includes(q))) : sh.slice(0, 6);
      list.innerHTML = (q ? "" : `<div class="lbl">${esc(t("sov_sugg"))}</div>`) + (res.length ? res.map(g => `<a class="it" href="${link(g.path)}"><img src="${ROOT}${g.thumb}" alt="" draggable="false"><span>${esc(L(g.name))}</span></a>`).join("") : `<div class="lbl">${t("empty", esc(inp.value))}</div>`);
    };
    const open = () => { inp.value = homeState.q || ""; inp.placeholder = t("search_ph"); draw(); ov.hidden = false; document.documentElement.classList.add("tb-sopen"); requestAnimationFrame(() => inp.focus()); };
    const close = () => { ov.hidden = true; document.documentElement.classList.remove("tb-sopen"); inp.blur(); };
    btn.addEventListener("click", open);
    ov.querySelector(".tb-sov-x").addEventListener("click", close);
    inp.addEventListener("input", draw);
    ov.querySelector("form").addEventListener("submit", e => { e.preventDefault(); if (homeState.onSearch) homeState.onSearch(inp.value); close(); });
    addEventListener("keydown", e => { if (e.key === "Escape" && !ov.hidden) close(); });
    listeners.push(() => { inp.placeholder = t("search_ph"); if (!ov.hidden) draw(); });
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
  /* ---------- NGƯỜI CHƠI: tên, avatar, cài đặt âm thanh (chủ game yêu cầu 29/11/2026) ----------
     Tên dùng chung mọi game: khoá localStorage "tb.name", tối đa NAME_MAX ký tự. Lần đầu vào site tự gán tên ngẫu nhiên (tính từ + con vật,
     tiếng Anh) và 1 avatar ngẫu nhiên ("tb.avatar" = số thứ tự trong AVATARS). Người chơi đổi ở màn User (nút avatar trên thanh đầu trang).
     Game lấy bằng TB.getName() / TB.getAvatar() (luôn có giá trị), vẽ avatar bằng TB.avatar(id) (id "bot" = robot của máy),
     nghe đổi bằng TB.onUser(cb). Tên/avatar nhận từ đối thủ online phải qua TB.cleanName / TB.cleanAv rồi mới dùng (TB.esc khi chèn HTML). */
  const NAME_KEY = "tb.name", AV_KEY = "tb.avatar", SET_KEY = "tb.settings", NAME_MAX = 10;
  const lsGet = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
  const NAME_ADJ = ["Lucky", "Brave", "Sly", "Swift", "Happy", "Calm", "Bold", "Wild", "Cool", "Witty", "Jolly", "Sunny", "Fuzzy", "Quick", "Merry", "Zippy", "Royal", "Noble", "Silly", "Tiny", "Super", "Magic"];
  const NAME_ANI = ["Fox", "Owl", "Panda", "Tiger", "Koala", "Otter", "Lynx", "Wolf", "Bear", "Hawk", "Cat", "Duck", "Frog", "Seal", "Moose", "Raven", "Gecko", "Bunny", "Puma", "Yak", "Lion", "Mole"];
  function randomName() {
    const pick = a => a[Math.random() * a.length | 0];
    let n; do n = pick(NAME_ADJ) + pick(NAME_ANI); while (n.length > NAME_MAX);
    if (n.length <= NAME_MAX - 2) n += 10 + (Math.random() * 90 | 0);   // tên ngắn thì thêm 2 số cho đỡ trùng: SlyOwl27
    return n;
  }
  const cleanName = s => String(s == null ? "" : s).replace(/[\u0000-\u001f<>]/g, "").replace(/\s+/g, " ").trim().slice(0, NAME_MAX);

  /* Bộ avatar tự vẽ (SVG 64×64, khung tròn do CSS .tb-av cắt): 8 người + 8 con vật, và robot cho máy. */
  const avPerson = (bg, skin, hair, shirt, style, extra = "") => {
    const back = { long: `<path d="M18.5 31c0-12 6-18.5 13.5-18.5S45.5 19 45.5 31v19h-27z" fill="${hair}"/>`,
      puff: `<circle cx="32" cy="20" r="15" fill="${hair}"/>` }[style] || "";
    const front = {
      short: `<path d="M20.4 29c-1.2-9.6 4.6-15.6 11.6-15.6S44.8 19.4 43.6 29c-1.4-4.2-3.8-6.6-6.8-7.4-3.4 2-9.2 2.6-13.4 1.6-1.4 1.6-2.4 3.6-3 5.8z" fill="${hair}"/>`,
      long: `<path d="M20.5 30c-.6-9.6 5-15.5 11.5-15.5S44.1 20.4 43.5 30c-2.6-5.4-7.6-8-13.6-8-3.6.8-6.8 3.4-9.4 8z" fill="${hair}"/>`,
      bun: `<circle cx="32" cy="12.5" r="5.6" fill="${hair}"/><path d="M20.5 29c-.8-9 4.6-14.6 11.5-14.6S44.3 20 43.5 29c-2-4.6-6.4-7.4-11.5-7.4S22.5 24.4 20.5 29z" fill="${hair}"/>`,
      curly: `<g fill="${hair}"><circle cx="22" cy="23" r="5"/><circle cx="26" cy="17.5" r="5.2"/><circle cx="32.5" cy="15.5" r="5.4"/><circle cx="39" cy="17.5" r="5.2"/><circle cx="42.5" cy="23" r="5"/></g>`,
      puff: `<path d="M20.6 28c.4-6 5-10.4 11.4-10.4S43 22 43.4 28c-3-3.4-7-5-11.4-5s-8.4 1.6-11.4 5z" fill="${hair}"/>`,
      cap: `<path d="M20.5 28c-.6-8.4 4.6-14 11.5-14s12.1 5.6 11.5 14z" fill="${hair}"/><path d="M19.4 24.5c1-7.6 6-11.8 12.6-11.8s11.6 4.2 12.6 11.8z" fill="#e8473e"/><path d="M30 23.6h20.5c1.4 0 1.4 2.6 0 2.6H30z" fill="#c4352d"/>`,
    }[style];
    return `<rect width="64" height="64" fill="${bg}"/>${back}<path d="M8 66c1-12.4 10-19.4 24-19.4S55 53.6 56 66z" fill="${shirt}"/>
      <path d="M27 38h10v9.5H27z" fill="${skin}"/><path d="M27 40.5h10v3c-3 1.6-7 1.6-10 0z" fill="#000" opacity=".13"/>
      <circle cx="20.6" cy="30.5" r="2.6" fill="${skin}"/><circle cx="43.4" cy="30.5" r="2.6" fill="${skin}"/>
      <ellipse cx="32" cy="29.5" rx="11.5" ry="13" fill="${skin}"/>${front}
      <circle cx="27.4" cy="30.6" r="1.6" fill="#2b2b33"/><circle cx="36.6" cy="30.6" r="1.6" fill="#2b2b33"/>
      <path d="M28.6 35.6q3.4 2.6 6.8 0" stroke="#2b2b33" stroke-width="1.5" fill="none" stroke-linecap="round"/>${extra}`;
  };
  const AV_EYES = (y, r = 2.4) => `<circle cx="25" cy="${y}" r="${r}" fill="#2b2b33"/><circle cx="39" cy="${y}" r="${r}" fill="#2b2b33"/><circle cx="25.8" cy="${y - .8}" r="${r * .35}" fill="#fff"/><circle cx="39.8" cy="${y - .8}" r="${r * .35}" fill="#fff"/>`;
  const AVATARS = [
    avPerson("#dfe3ea", "#f1c7a5", "#5a3a22", "#3bb6b0", "short"),
    avPerson("#ffd9c2", "#e9b48e", "#2b1d14", "#ef5a7a", "long"),
    avPerson("#cfe6ff", "#8d5a3b", "#1c1c1c", "#ffb020", "curly"),
    avPerson("#e3dcff", "#f6d3b8", "#e0a93c", "#7a5cff", "bun"),
    avPerson("#d4f2dc", "#c68a5f", "#3a2618", "#2e8bdc", "cap"),
    avPerson("#fff0b8", "#f3cdb0", "#c4482b", "#2fae6a", "long"),
    avPerson("#ffe0ea", "#5e3a26", "#17110e", "#ff8a3d", "puff"),
    avPerson("#dff4f7", "#f3cfb0", "#a3a9b2", "#5b6b8a", "short",
      `<g fill="none" stroke="#2b2b33" stroke-width="1.4"><circle cx="27.4" cy="30.6" r="3.6"/><circle cx="36.6" cy="30.6" r="3.6"/><path d="M31 30.6h2"/></g>`),
    // mèo
    `<rect width="64" height="64" fill="#ffe7c7"/><path d="M13 27 17 7l12 11zM51 27 47 7 35 18z" fill="#f39a3c"/><path d="M16.5 22 18.5 12l6 6zM47.5 22l-2-10-6 6z" fill="#ffc9a0"/>
      <ellipse cx="32" cy="35" rx="20" ry="17" fill="#f39a3c"/><path d="M29 19.5h6l-1 6h-4zM22 21l4 1-1 4zM42 21l-4 1 1 4z" fill="#d97a22"/>
      <ellipse cx="32" cy="42" rx="9" ry="6" fill="#fff3e6"/>${AV_EYES(33)}<path d="M30 38.4h4l-2 2.4z" fill="#e0607e"/>
      <g stroke="#7a4a20" stroke-width="1" stroke-linecap="round"><path d="M20 41h-9M20 44l-8 2M44 41h9M44 44l8 2"/></g>`,
    // chó
    `<rect width="64" height="64" fill="#d9ecff"/><ellipse cx="15" cy="34" rx="6.5" ry="13" transform="rotate(14 15 34)" fill="#8a5a36"/><ellipse cx="49" cy="34" rx="6.5" ry="13" transform="rotate(-14 49 34)" fill="#8a5a36"/>
      <ellipse cx="32" cy="35" rx="16.5" ry="17.5" fill="#d9a066"/><ellipse cx="39" cy="29" rx="5.5" ry="6" fill="#b9814c"/>
      <ellipse cx="32" cy="43" rx="9.5" ry="7.5" fill="#f6e1c4"/>${AV_EYES(31)}<ellipse cx="32" cy="39" rx="3.6" ry="2.6" fill="#2b2b33"/>
      <path d="M32 41.6v2.4M28.6 44q3.4 2.6 6.8 0" stroke="#2b2b33" stroke-width="1.3" fill="none" stroke-linecap="round"/><path d="M30.4 45.6h3.2v3a1.6 1.6 0 0 1-3.2 0z" fill="#ef5a7a"/>`,
    // cáo
    `<rect width="64" height="64" fill="#e2f4dc"/><path d="M12 8l14 14-12 8zM52 8 38 22l12 8z" fill="#f07b2c"/><path d="M15 14l7 8-6 4zM49 14l-7 8 6 4z" fill="#4a2e22"/>
      <path d="M11 24q21-10 42 0-2 16-21 30Q13 40 11 24z" fill="#f07b2c"/><path d="M14 33q9 2 18 15 9-13 18-15-4 12-18 20-14-8-18-20z" fill="#fff"/>
      ${AV_EYES(32)}<circle cx="32" cy="48.5" r="2.4" fill="#2b2b33"/>`,
    // gấu trúc
    `<rect width="64" height="64" fill="#cfeedd"/><circle cx="16" cy="19" r="7.5" fill="#26262e"/><circle cx="48" cy="19" r="7.5" fill="#26262e"/>
      <ellipse cx="32" cy="36" rx="19.5" ry="17.5" fill="#fff"/><ellipse cx="24" cy="34" rx="5.2" ry="6.8" transform="rotate(-28 24 34)" fill="#26262e"/><ellipse cx="40" cy="34" rx="5.2" ry="6.8" transform="rotate(28 40 34)" fill="#26262e"/>
      <circle cx="24.6" cy="33.4" r="1.9" fill="#fff"/><circle cx="39.4" cy="33.4" r="1.9" fill="#fff"/><ellipse cx="32" cy="42" rx="3.2" ry="2.2" fill="#26262e"/>
      <path d="M28.8 45.2q3.2 2.4 6.4 0" stroke="#26262e" stroke-width="1.4" fill="none" stroke-linecap="round"/>`,
    // gấu nâu
    `<rect width="64" height="64" fill="#fde3d0"/><circle cx="16" cy="20" r="7.5" fill="#8b5a3c"/><circle cx="48" cy="20" r="7.5" fill="#8b5a3c"/><circle cx="16" cy="20" r="3.6" fill="#c48a64"/><circle cx="48" cy="20" r="3.6" fill="#c48a64"/>
      <circle cx="32" cy="36" r="18.5" fill="#8b5a3c"/><ellipse cx="32" cy="43" rx="8.5" ry="6.5" fill="#d9a982"/>${AV_EYES(33)}
      <ellipse cx="32" cy="40" rx="3.2" ry="2.3" fill="#2b2b33"/><path d="M29 44.6q3 2.2 6 0" stroke="#2b2b33" stroke-width="1.3" fill="none" stroke-linecap="round"/>`,
    // thỏ
    `<rect width="64" height="64" fill="#e3e9ff"/><ellipse cx="24" cy="15" rx="5.5" ry="14" transform="rotate(-8 24 15)" fill="#fff"/><ellipse cx="40" cy="15" rx="5.5" ry="14" transform="rotate(8 40 15)" fill="#fff"/>
      <ellipse cx="24" cy="16" rx="2.6" ry="10" transform="rotate(-8 24 16)" fill="#ffc4d2"/><ellipse cx="40" cy="16" rx="2.6" ry="10" transform="rotate(8 40 16)" fill="#ffc4d2"/>
      <ellipse cx="32" cy="40" rx="16.5" ry="14.5" fill="#fff"/><circle cx="21.5" cy="44" r="3.2" fill="#ffc4d2"/><circle cx="42.5" cy="44" r="3.2" fill="#ffc4d2"/>${AV_EYES(38)}
      <path d="M30.2 42.6h3.6L32 44.6z" fill="#ef5a7a"/><path d="M32 44.6v1.6M29 46.4q1.5 1.4 3-.2 1.5 1.6 3 .2" stroke="#2b2b33" stroke-width="1.2" fill="none" stroke-linecap="round"/>`,
    // cú
    `<rect width="64" height="64" fill="#fff1c9"/><path d="M14 18l9 6-7 6zM50 18l-9 6 7 6z" fill="#6e5238"/><ellipse cx="32" cy="40" rx="20" ry="21" fill="#8a6a4a"/>
      <ellipse cx="32" cy="50" rx="11" ry="10" fill="#e9d2a8"/><circle cx="24" cy="34" r="8" fill="#fff"/><circle cx="40" cy="34" r="8" fill="#fff"/>
      <circle cx="24.6" cy="34.6" r="3.8" fill="#2b2b33"/><circle cx="39.4" cy="34.6" r="3.8" fill="#2b2b33"/><circle cx="25.6" cy="33.4" r="1.2" fill="#fff"/><circle cx="40.4" cy="33.4" r="1.2" fill="#fff"/>
      <path d="M29.6 40.6h4.8L32 45z" fill="#f5a524"/>`,
    // ếch
    `<rect width="64" height="64" fill="#ffe4ec"/><circle cx="21" cy="23" r="8.5" fill="#5cbf5c"/><circle cx="43" cy="23" r="8.5" fill="#5cbf5c"/>
      <ellipse cx="32" cy="39" rx="22" ry="16" fill="#5cbf5c"/><circle cx="21" cy="23" r="5" fill="#fff"/><circle cx="43" cy="23" r="5" fill="#fff"/>
      <circle cx="21.6" cy="23.6" r="2.6" fill="#2b2b33"/><circle cx="42.4" cy="23.6" r="2.6" fill="#2b2b33"/><circle cx="17.5" cy="41" r="3.2" fill="#ff9fb4" opacity=".8"/><circle cx="46.5" cy="41" r="3.2" fill="#ff9fb4" opacity=".8"/>
      <path d="M22 41q10 8 20 0" stroke="#2c6e2c" stroke-width="1.8" fill="none" stroke-linecap="round"/><circle cx="29" cy="34" r="1" fill="#2c6e2c"/><circle cx="35" cy="34" r="1" fill="#2c6e2c"/>`,
  ];
  const AV_BOT = `<rect width="64" height="64" fill="#e3e7ee"/><path d="M32 7v9" stroke="#7c8799" stroke-width="2.4"/><circle cx="32" cy="7" r="3.4" fill="#ff9418"/>
    <rect x="9" y="26" width="6" height="12" rx="2.5" fill="#7c8799"/><rect x="49" y="26" width="6" height="12" rx="2.5" fill="#7c8799"/>
    <path d="M10 66c1-9 9-14 22-14s21 5 22 14z" fill="#7c8799"/><rect x="14" y="15" width="36" height="32" rx="9" fill="#a9b4c6"/>
    <rect x="19" y="21" width="26" height="18" rx="5.5" fill="#2c3446"/><circle cx="26" cy="29.5" r="3.2" fill="#5ee0ff"/><circle cx="38" cy="29.5" r="3.2" fill="#5ee0ff"/>
    <rect x="27" y="34.6" width="10" height="2" rx="1" fill="#5ee0ff"/><rect x="24" y="42" width="16" height="2.2" rx="1.1" fill="#7c8799"/>`;
  const cleanAv = v => { if (v === "bot") return "bot"; const n = parseInt(v, 10); return n >= 0 && n < AVATARS.length ? n : 0; };
  /* TB.avatar(id, cls): <span class="tb-av ..."> chứa hình; cỡ do CSS của chỗ dùng đặt (mặc định 1em... xem .tb-av trong platform.css) */
  const avatar = (id, cls = "") => `<span class="tb-av${cls ? " " + cls : ""}" aria-hidden="true"><svg viewBox="0 0 64 64">${cleanAv(id) === "bot" ? AV_BOT : AVATARS[cleanAv(id)]}</svg></span>`;

  let USER = { name: "", av: 0 };
  {
    let n = cleanName(lsGet(NAME_KEY));
    if (!n) n = randomName();
    lsSet(NAME_KEY, n);
    const a = parseInt(lsGet(AV_KEY), 10), ok = a >= 0 && a < AVATARS.length;
    USER = { name: n, av: ok ? a : Math.random() * AVATARS.length | 0 };
    if (!ok) lsSet(AV_KEY, String(USER.av));
  }
  const userListeners = [];
  function fireUser() { paintUserUI(); for (const cb of userListeners) try { cb({ ...USER }); } catch (e) { console.error(e); } }
  function getName() { return USER.name; }
  function setName(n) { n = cleanName(n); if (!n || n === USER.name) return; USER.name = n; lsSet(NAME_KEY, n); fireUser(); }
  function getAvatar() { return USER.av; }
  function setAvatar(a) { a = cleanAv(a); if (a === "bot" || a === USER.av) return; USER.av = a; lsSet(AV_KEY, String(a)); fireUser(); }
  window.addEventListener("storage", e => {   // đổi ở tab khác thì tab này cập nhật theo
    if (e.key === NAME_KEY || e.key === AV_KEY) { const n = cleanName(lsGet(NAME_KEY)), a = cleanAv(lsGet(AV_KEY)); if (n) USER.name = n; if (a !== "bot") USER.av = a; fireUser(); }
  });

  /* Cài đặt âm thanh: btn = tiếng nút (click, rê chuột, bấm thẻ game), game = mọi tiếng trong game, vol = âm lượng chung 0-100 (áp cho cả hai). */
  let SET = { btn: true, game: true, vol: 100, dark: true, snow: true };
  try { const s = JSON.parse(lsGet(SET_KEY) || "null"); if (s) SET = { btn: s.btn !== false, game: s.game !== false, vol: typeof s.vol === "number" && s.vol >= 0 ? Math.min(100, s.vol) : 100, dark: s.dark !== false, snow: s.snow !== false }; } catch (e) {}
  /* Giao diện tối: data-theme="dark" trên <html>, đặt ngay lúc nạp (platform.js nằm trong <head>, trước khi body vẽ nên không lóe sáng). Game vẽ canvas/màu bằng JS nghe TB.onTheme(cb) (cb nhận true khi tối). */
  const themeListeners = [];
  function applyTheme() { document.documentElement.setAttribute("data-theme", SET.dark ? "dark" : "light"); try { const m = document.querySelector("meta[name=theme-color]"); if (m) m.content = SET.dark ? "#14171f" : "#f2f4f8"; } catch (e) {} }
  applyTheme();
  const gameGain = () => SET.game ? SET.vol / 100 : 0;
  /* Tiếng trong game: mọi game tự tạo AudioContext và nối tiếng vào ac.destination. Ở đây (platform.js nạp trước script game) chặn connect/disconnect
     để nút nào nối thẳng vào loa thì đi qua một nút âm lượng chung của context đó (TB tự quản), nên tắt tiếng / chỉnh âm lượng áp cho mọi game
     mà không phải sửa từng game. Context tiếng nút của platform (uiAC) không qua đây, có cài đặt riêng. Thẻ <audio> (dự phòng của game cờ) cũng theo. */
  const AUDIO_MASTERS = new Set(), masterOf = new WeakMap();
  if (window.AudioNode && window.AudioDestinationNode) {
    const oc = AudioNode.prototype.connect, od = AudioNode.prototype.disconnect;
    const route = dst => {
      if (!(dst instanceof AudioDestinationNode) || dst.context === uiAC) return dst;
      let g = masterOf.get(dst.context);
      if (!g) { g = dst.context.createGain(); g.gain.value = gameGain(); oc.call(g, dst); masterOf.set(dst.context, g); AUDIO_MASTERS.add(g); }
      return g;
    };
    AudioNode.prototype.connect = function (dst, ...a) { return oc.call(this, route(dst), ...a); };
    AudioNode.prototype.disconnect = function (...a) { if (a.length && a[0] instanceof AudioNode) a[0] = route(a[0]); return od.apply(this, a); };
  }
  if (window.HTMLMediaElement) {
    const op = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
      try { if (this.__tbVol == null) this.__tbVol = this.volume; this.volume = Math.min(1, this.__tbVol * gameGain()); } catch (e) {}
      return op.apply(this, arguments);
    };
  }
  function setSettings(p) {
    const was = SET.dark; SET = { ...SET, ...p }; lsSet(SET_KEY, JSON.stringify(SET));
    if (was !== SET.dark) { applyTheme(); themeListeners.forEach(cb => { try { cb(SET.dark); } catch (e) {} }); }
    for (const g of AUDIO_MASTERS) try { g.gain.value = gameGain(); } catch (e) {}
    snowSync();
  }
  /* Tuyết rơi nhè nhẹ ở trang chủ (chủ game yêu cầu 2/12/2026); tắt được trong Cài đặt (khoá tb.settings.snow, mặc định bật). Canvas phủ toàn màn, không chặn chuột, nằm dưới thanh đầu trang và popup. */
  let snowCv = null, snowRaf = 0, snowOff = null;
  function snowSync() { if (SET.snow && document.body && document.body.classList.contains("tb-home")) snowStart(); else if (snowOff) snowOff(); }
  function snowStart() {
    if (snowCv) return;
    const cv = document.createElement("canvas"); cv.id = "tb-snow"; cv.setAttribute("aria-hidden", "true");
    cv.style.cssText = "position:fixed;left:0;top:0;width:100%;height:100%;pointer-events:none;z-index:30";
    document.body.appendChild(cv); snowCv = cv;
    const x = cv.getContext("2d"); let W = 0, H = 0, flakes = [], last = performance.now();
    const mk = (top) => { const r = .8 + Math.random() * 2.2; return { x: Math.random() * W, y: top ? -10 - Math.random() * 40 : Math.random() * H, r, v: 16 + r * 9, ph: Math.random() * 6.28, sw: 8 + Math.random() * 16, sp: .35 + Math.random() * .7, o: .35 + Math.random() * .5 }; };
    const size = () => { const dpr = Math.min(2, devicePixelRatio || 1); W = innerWidth; H = innerHeight; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); x.setTransform(dpr, 0, 0, dpr, 0, 0); const n = Math.round(Math.min(80, Math.max(26, W / 18))); while (flakes.length < n) flakes.push(mk(false)); flakes.length = n; };
    size(); addEventListener("resize", size);
    const frame = now => {
      const dt = Math.min(.1, (now - last) / 1000); last = now; x.clearRect(0, 0, W, H);
      x.fillStyle = SET.dark ? "#fff" : "#8fb0dc";   // nền sáng: bông tuyết xanh nhạt để còn thấy
      for (const f of flakes) {
        f.y += f.v * dt; f.ph += f.sp * dt;
        if (f.y > H + 10) Object.assign(f, mk(true));
        x.globalAlpha = SET.dark ? f.o : f.o * .8; x.beginPath(); x.arc(f.x + Math.sin(f.ph) * f.sw, f.y, f.r, 0, 6.2832); x.fill();
      }
      x.globalAlpha = 1; snowRaf = requestAnimationFrame(frame);
    };
    snowRaf = requestAnimationFrame(frame);
    snowOff = () => { cancelAnimationFrame(snowRaf); removeEventListener("resize", size); cv.remove(); snowCv = null; snowOff = null; };
  }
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
    paintSheetTops(); paintUserUI(); paintUserPop();
    for (const cb of listeners) try { cb(l); } catch (e) { console.error(e); }
  }

  /* ---------- TRANG CHỦ ---------- */
  const TOP_IDS = ["equation-hilo", "road-to-olympia", "hit-stay", "cube-count", "box-count", "slitherlink", "hidden-word", "wall-go-2", "sliding-tictactoe"];   // mục "Game hay nhất" ở trang chủ, đúng thứ tự này (chủ game chọn 2/12/2026)
  const homeState = { q: "", cat: "all", onSearch: null };
  function renderHome(main) {
    homeState.q = new URLSearchParams(location.search).get("q") || "";
    const draw = () => {
      document.title = t("home_title");
      const q = fold(homeState.q);
      const match = g => (homeState.cat === "all" || g.tags.includes(homeState.cat)) &&
        (!q || [g.name.vi, g.name.en, ...g.aliases].some(s => fold(s).includes(q)));
      const SHOWN = GAMES.filter(g => !g.dev || DEV_HOST);   // dev: true = game đang làm, chỉ hiện khi chạy ở máy (localhost/file)
      const list = SHOWN.filter(match);
      main.classList.add("tb-has-aside");
      main.innerHTML = `<div class="tb-col">
        ${homeState.cat === "all" && !q ? heroBanner() : ""}
        ${homeState.cat === "all" && !q ? `<section class="tb-section tb-top">
          <div class="tb-head"><h2>${t("top_games")}</h2></div>
          <div class="tb-grid">${TOP_IDS.map(id => SHOWN.find(g => g.id === id)).filter(Boolean).map(g => `
            <a class="tb-gcard" href="${link(g.path)}" data-id="${g.id}" title="${esc(L(g.meta))}">
              <span class="art"><img src="${ROOT}${g.thumb}" alt="" loading="lazy" draggable="false"></span>
              <span class="txt"><b>${esc(L(g.name))}</b></span>
            </a>`).join("")}</div>
        </section>` : ""}
        ${homeState.cat === "all" && !q ? classicCarousel() : ""}
        <section class="tb-section tb-explore">
          <div class="tb-head"><h2>${t("explore")}</h2></div>
          <nav class="tb-cats" aria-label="categories">${CATS.filter(c => c.id !== "all").map(c => `<button type="button" class="tb-cat${homeState.cat === c.id ? " on" : ""}" data-cat="${c.id}"><span class="ic">${CATICON[c.id]}</span><span class="nm">${t("cat_" + c.id)}</span></button>`).join("")}</nav>
        </section>
        <section class="tb-section">
          ${homeState.cat === "all" ? `<div class="tb-head"><h2>${t("all_games")}</h2></div>` : ""}
          <div class="tb-grid">${list.map(g => `
            <a class="tb-gcard" href="${link(g.path)}" data-id="${g.id}" title="${esc(L(g.meta))}">
              <span class="art"><img src="${ROOT}${g.thumb}" alt="" loading="lazy" draggable="false"></span>
              <span class="txt"><b>${esc(L(g.name))}</b></span>
            </a>`).join("")}</div>
          ${list.length ? "" : `<p class="tb-empty">${q ? esc(t("empty", homeState.q)) : t("empty_cat")}</p>`}
        </section></div>${classicAside()}`;
      const cmt = main.querySelector(".tb-cmtrack");
      if (cmt) {   // chấm tròn theo vị trí cuộn (lá rộng hẹp khác nhau): lá có đầu gần mép trái nhất; cuộn tới đáy thì chấm cuối; bấm chấm thì cuộn tới lá đó
        const sl = [...cmt.querySelectorAll(".tb-cslide")], dots = [...main.querySelectorAll(".tb-cmdots i")];
        const padL = parseFloat(getComputedStyle(cmt).paddingLeft) || 0;
        const sync = () => {
          let k = 0;
          if (cmt.scrollLeft >= cmt.scrollWidth - cmt.clientWidth - 2) k = sl.length - 1;
          else { let best = 1e9; sl.forEach((e, i) => { const d = Math.abs(e.offsetLeft - padL - cmt.scrollLeft); if (d < best) { best = d; k = i; } }); }
          dots.forEach((d, i) => d.classList.toggle("on", i === k));
        };
        cmt.addEventListener("scroll", sync, { passive: true });
        dots.forEach((d, i) => d.addEventListener("click", () => cmt.scrollTo({ left: sl[i].offsetLeft - padL, behavior: "smooth" })));
      }
      homeState.setCat = c => { homeState.cat = c; draw(); window.scrollTo(0, 0); };
      main.querySelectorAll(".tb-cat").forEach(b => b.addEventListener("click", () => { homeState.cat = homeState.cat === b.dataset.cat ? "all" : b.dataset.cat; draw(); window.scrollTo(0, 0); }));   // trang ngắn lại (mục Game hay nhất ẩn) mà vẫn cuộn dở thì khung Original Games bị đẩy lệch lên: về đầu trang. Khung dính top:80px = đúng vị trí tự nhiên (thanh 64 + đệm 16), 84px cũ làm nó nhảy 4px lúc trang dài/ngắn   // bấm lại thể loại đang chọn thì về Tất cả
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

  /* Footer trang chủ kiểu now.gg (chủ game yêu cầu 2/12/2026): logo + cột Trò chơi (Tất cả + các thể loại, bấm là lọc rồi về đầu trang) + dòng bản quyền. Chưa có trang Giới thiệu / Liên hệ / mạng xã hội / điều khoản nên chưa có cột đó (không làm link giả). */
  const FOOTER_LINKS = { contact: "", help: "", youtube: "", discord: "" };   // điền địa chỉ thật vào đây (mailto:..., https://...); để trống thì mục hiện mờ, chưa bấm được
  const YT_SVG = '<svg viewBox="0 0 28 20" width="28" height="20"><rect width="28" height="20" rx="5" fill="#ff0000"/><path d="M11 6l7 4-7 4z" fill="#fff"/></svg>';
  const DC_SVG = '<svg viewBox="0 0 24 24" width="28" height="28"><path fill="#5865f2" d="M20.317 4.3698a19.7913 19.7913 0 00-4.8851-1.5152.0741.0741 0 00-.0785.0371c-.211.3753-.4447.8648-.6083 1.2495-1.8447-.2762-3.68-.2762-5.4868 0-.1636-.3933-.4058-.8742-.6177-1.2495a.077.077 0 00-.0785-.037 19.7363 19.7363 0 00-4.8852 1.515.0699.0699 0 00-.0321.0277C.5334 9.0458-.319 13.5799.0992 18.0578a.0824.0824 0 00.0312.0561c2.0528 1.5076 4.0413 2.4228 5.9929 3.0294a.0777.0777 0 00.0842-.0276c.4616-.6304.8731-1.2952 1.226-1.9942a.076.076 0 00-.0416-.1057c-.6528-.2476-1.2743-.5495-1.8722-.8923a.077.077 0 01-.0076-.1277c.1258-.0943.2517-.1923.3718-.2914a.0743.0743 0 01.0776-.0105c3.9278 1.7933 8.18 1.7933 12.0614 0a.0739.0739 0 01.0785.0095c.1202.099.246.1981.3728.2924a.077.077 0 01-.0066.1276 12.2986 12.2986 0 01-1.873.8914.0766.0766 0 00-.0407.1067c.3604.698.7719 1.3628 1.225 1.9932a.076.076 0 00.0842.0286c1.961-.6067 3.9495-1.5219 6.0023-3.0294a.077.077 0 00.0313-.0552c.5004-5.177-.8382-9.6739-3.5485-13.6604a.061.061 0 00-.0312-.0286zM8.02 15.3312c-1.1825 0-2.1569-1.0857-2.1569-2.419 0-1.3332.9555-2.4189 2.157-2.4189 1.2108 0 2.1757 1.0952 2.1568 2.419 0 1.3332-.9555 2.4189-2.1569 2.4189zm7.9748 0c-1.1825 0-2.1569-1.0857-2.1569-2.419 0-1.3332.9554-2.4189 2.1569-2.4189 1.2108 0 2.1757 1.0952 2.1568 2.419 0 1.3332-.946 2.4189-2.1568 2.4189z"/></svg>';
  const fxItem = (key, label, ico) => { const u = FOOTER_LINKS[key]; const inner = (ico ? `<span class="fi">${ico}</span>` : "") + esc(label); return u ? `<a class="tb-fl${ico ? " soc" : ""}" href="${esc(u)}" target="_blank" rel="noopener">${inner}</a>` : `<span class="tb-fl off${ico ? " soc" : ""}" title="${esc(t("fx_soon"))}">${inner}</span>`; };
  function footer(full) {
    const f = document.createElement("footer"); f.className = "tb-footer";
    if (!full) { const draw = () => { f.textContent = t("footer"); }; listeners.push(draw); draw(); document.body.appendChild(f); return; }
    f.classList.add("tb-fx");
    const draw = () => {
      const cats = CATS.map(c => `<a href="#" class="tb-fl" data-cat="${c.id}">${c.id === "all" ? t("cat_all_f") : t("cat_" + c.id)}</a>`).join("");
      f.innerHTML = `<div class="tb-fx-in"><div class="tb-fx-top">
        <div class="tb-fx-brand"><a class="tb-logo" href="${link("")}" aria-label="Twistboard">${MARK}${wordmark()}</a><p>${esc(t("fx_tag"))}</p></div>
        <div class="tb-fx-col"><h4>${esc(t("fx_games"))}</h4><div class="tb-fx-links">${cats}</div></div>
        <div class="tb-fx-col tb-fx-side"><h4>${esc(t("fx_help"))}</h4><div class="tb-fx-list">${fxItem("contact", t("fx_contact"))}${fxItem("help", t("fx_helpc"))}</div>
          <h4 class="gap">${esc(t("fx_social"))}</h4><div class="tb-fx-list">${fxItem("youtube", "YouTube", YT_SVG)}${fxItem("discord", "Discord", DC_SVG)}</div></div>
      </div><div class="tb-fx-bot"><span>${esc(t("fx_copy"))}</span></div></div>`;
      f.querySelectorAll("a.tb-fl[data-cat]").forEach(a => a.addEventListener("click", e => { e.preventDefault(); if (homeState.setCat) homeState.setCat(a.dataset.cat); }));
    };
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
     Game gọi TB.mountStart({ onPlay, onRules, onTutorial, onExtra }) lúc khởi động (vào bằng link mời thì không gọi). Thiếu onRules / onTutorial thì không có nút đó.
     Nút phụ (viền cam, sau Hướng dẫn, trước Luật chơi): game khai chữ ở GAMES.startExtra {vi, en} (để vẽ sẵn lúc mountHeader) và truyền onExtra; đang dùng: Đoán Từ Ẩn "Thử độ giống".
     Chơi game và Hướng dẫn tắt màn này rồi gọi hàm của game; Luật chơi giữ màn này phía dưới (z-index 39, dưới popup 50), nên đóng hộp luật là về lại đây.
     TB.showStart() hiện lại (vd. bấm Huỷ ở bảng chọn chế độ khi chưa chơi ván nào), TB.hideStart(), TB.startOpen(). */
  let startOpt = null;
  function startHTML(gid = headerOpt.gameId) {
    const g = GAMES.find(x => x.id === gid) || {}, o = gid === headerOpt.gameId && startOpt || { onTutorial: !!g.tut, onRules: true, onExtra: !!g.startExtra };   // chưa có lệnh của game: vẽ sẵn theo GAMES (tut) để lúc game gọi mountStart không đổi gì
    const name = g.name ? (g.name[LANG] || g.name.en) : document.title;
    return `<div class="tb-start-in">
      ${g.thumb ? `<img class="tb-start-logo" src="${ROOT + g.thumb}" alt="" draggable="false">` : ""}
      <h1 class="tb-start-name">${name}</h1>
      <div class="tb-start-btns">
        <button type="button" class="tb-sbtn play" data-st="play">${t("st_play")}</button>
        ${o.onTutorial ? `<button type="button" class="tb-sbtn line" data-st="tut">${t("st_tut")}</button>` : ""}
        ${o.onExtra && g.startExtra ? `<button type="button" class="tb-sbtn line" data-st="extra">${g.startExtra[LANG] || g.startExtra.en}</button>` : ""}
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
      if (a === "exit" && cameFromHome()) { e.preventDefault(); history.back(); return; }   // về đúng trang chủ cũ (giữ vị trí cuộn, danh mục) để màn thu về đúng thẻ
      if (!o) { if (a !== "exit") e.preventDefault(); return; }
      if (a === "play") { hideStart(); o.onPlay && o.onPlay(); }
      else if (a === "tut") { hideStart(); o.onTutorial && o.onTutorial(); }
      else if (a === "rules") o.onRules && o.onRules();
      else if (a === "extra") o.onExtra && o.onExtra();   // nút phụ của game (GAMES.startExtra), mở popup đè lên màn này như Luật chơi
    });
    return el;
  }
  let startDrawn = "";   // HTML đang vẽ: game gọi mountStart với đúng nội dung đã vẽ sẵn thì không vẽ lại (vẽ lại làm logo/nút hiện dần lần nữa)
  function paintStart() { const h = startHTML(); if (h !== startDrawn) { startEl().innerHTML = h; startDrawn = h; } }
  function earlyStart(z) {
    paintStart();
    if (z && z.dir === "in" && z.id === headerOpt.gameId) startEl().classList.add("tb-noanim");   // vào từ hiệu ứng thẻ nở ở trang chủ: màn đã hiện đủ ở trang trước, không hiện dần lần nữa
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
    if (headerOpt.page === "game" && liveGame(headerOpt.gameId)) zoomSet({ id: headerOpt.gameId, dir: "out" });   // rời trang lúc màn này đang mở thì trang chủ chạy hiệu ứng thu về thẻ
  }
  function hideStart() {
    const el = document.getElementById("tb-start"); if (!el) return;
    el.hidden = true; document.body.classList.remove("tb-starting");
    if (headerOpt.page === "game") zoomSet(null);
  }
  const startOpen = () => { const el = document.getElementById("tb-start"); return !!(el && !el.hidden); };

  /* ---------- MÀN USER (nút avatar bên phải nút đổi ngôn ngữ, chủ game yêu cầu 29/11/2026) ----------
     Máy tính: màn phủ dưới thanh Twistboard giống màn bắt đầu game (avatar, tên, Đổi tên / Đổi avatar / Cài đặt viền cam, Quay lại nền đỏ);
     bấm lại avatar cũng đóng. Điện thoại (≤ 720px): bảng nền tối rộng ~70% trượt vào từ phải, đẩy cả trang sang trái;
     bấm "< Quay lại" hoặc chạm phần trang còn ló bên trái thì trượt về. Mỗi nút mở popup riêng (#tb-umod), Quay lại ở popup thì về màn User. */
  const isPhone = () => window.matchMedia("(max-width:720px)").matches;
  const UPANEL_MS = 300;
  const userBtnHTML = () => `<button type="button" class="tb-user" data-tb-user aria-label="${esc(t("u_btn"))}" title="${esc(USER.name)}">${avatar(USER.av)}</button>`;
  const U_ITEMS = [["name", "u_name"], ["av", "u_av"], ["set", "u_set"]];
  let userView = null;   // "screen" | "panel" | null
  function userScreenEl() {
    let el = document.getElementById("tb-user");
    if (!el) {
      el = document.createElement("div");
      el.id = "tb-user"; el.className = "tb-start tb-user-screen"; el.hidden = true;
      el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true");
      el.innerHTML = `<div class="tb-start-in"><span class="tb-ubig"></span><h1 class="tb-start-name"></h1><div class="tb-start-btns">
        ${U_ITEMS.map(([k]) => `<button type="button" class="tb-sbtn line" data-u="${k}"></button>`).join("")}
        <button type="button" class="tb-sbtn exit" data-u="close"></button></div></div>`;
    }
    document.body.appendChild(el);   // luôn ở cuối body: nằm trên màn bắt đầu game (cùng z-index)
    return el;
  }
  function userPanelEl() {
    let el = document.getElementById("tb-upanel");
    if (!el) {
      el = document.createElement("div");
      el.id = "tb-upanel"; el.className = "tb-upanel"; el.hidden = true;
      el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true");
      el.innerHTML = `<button type="button" class="tb-up-back tb-up-close" data-u="close" aria-label="close"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg><span hidden></span></button>
        ${dpBody()}`;
      const scrim = document.createElement("div");
      el.addEventListener("click", e => { const b = e.target.closest("[data-dp]"); if (b) el.classList.toggle("tb-dp-sub", b.dataset.dp === "recent"); });
      scrim.className = "tb-uscrim"; scrim.id = "tb-uscrim"; scrim.hidden = true;
      scrim.addEventListener("click", closeUser);
      document.body.append(el, scrim);
    }
    return el;
  }
  /* Thống kê chơi, lưu ngay trên máy (localStorage "tb.stats", chủ game chọn 2/12/2026): thời gian = số giây trang game đang mở VÀ đang hiện trên màn; "Games played" = số game KHÁC NHAU đã bắt đầu ít nhất 1 ván (chủ game chốt 2/12/2026): bấm nút Bắt đầu ván mới (#modeStart, #pkModeStart: mọi game đều có) trong trang game thì ghi game vào danh sách đã chơi và đưa lên đầu "gần đây"; bấm tạo/vào phòng online cũng tính dù chưa vào được ván. Không đồng bộ giữa các máy/trình duyệt. */
  const STATS_KEY = "tb.stats";
  const readStats = () => { try { const o = JSON.parse(localStorage.getItem(STATS_KEY)); if (o && typeof o === "object") return { games: Array.isArray(o.games) ? o.games.filter(x => typeof x === "string") : [], ms: +o.ms || 0, recent: Array.isArray(o.recent) ? o.recent.filter(x => typeof x === "string").slice(0, 24) : [] }; } catch (e) {} return { games: [], ms: 0, recent: [] }; };
  const writeStats = st => { try { localStorage.setItem(STATS_KEY, JSON.stringify(st)); } catch (e) {} };
  function trackPlay(gid) {
    let last = Date.now(), dirty = 0;
    const flush = () => { if (!dirty) return; const st = readStats(); st.ms += dirty; dirty = 0; writeStats(st); };   // đọc lại mỗi lần ghi để nhiều tab cùng chơi không đè nhau
    const tick = () => {
      const now = Date.now(), dt = Math.min(now - last, 3000); last = now;
      if (document.visibilityState !== "visible") return;
      dirty += dt;
      if (dirty >= 5000) flush();
    };
    setInterval(tick, 1000);
    window.addEventListener("click", e => {
      if (!e.target.closest || !e.target.closest("#modeStart, #pkModeStart")) return;
      const st = readStats(); if (!st.games.includes(gid)) st.games.push(gid);
      st.recent = [gid, ...st.recent.filter(x => x !== gid)].slice(0, 24); writeStats(st);
    }, true);
    document.addEventListener("visibilitychange", () => { tick(); flush(); last = Date.now(); });
    window.addEventListener("pagehide", () => { tick(); flush(); });
  }
  const fmtPlay = ms => { const m = Math.floor(ms / 60000); if (m < 1) return t("u_lt1"); const h = Math.floor(m / 60); return h ? h + " " + t("u_h") + " " + (m % 60) + " " + t("u_m") : m + " " + t("u_m"); };
  const dpBody = () => `        <h2 class="tb-dp-h"></h2>
        <button type="button" class="tb-dp-gear" data-u="set"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h0a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51h0a1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v0a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg></button>
        <div class="tb-dp-me"><span class="tb-dp-av"></span><div class="tb-dp-who"><b></b><div class="tb-dp-btns"><button type="button" class="tb-dp-b" data-u="name"></button><button type="button" class="tb-dp-b" data-u="av"></button></div></div></div>
        <div class="tb-dp-stats"><div><small data-k="u_played"></small><b class="n"></b></div><div><small data-k="u_time"></small><b class="tm"></b></div></div>
        <button type="button" class="tb-dp-sec" data-dp="recent"><span data-k="u_recent"></span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></button>
        <div class="tb-dp-recent"></div>
        <div class="tb-dp-foot"><a href="${ROOT}index.html"></a></div>
        <div class="tb-dp-subv"><button type="button" class="tb-dp-back" data-dp="back"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg><span data-k="u_recent"></span></button><div class="tb-dp-grid"></div></div>`;   // thân menu Hồ sơ dùng chung máy tính (#tb-dpanel) và điện thoại (#tb-upanel)
  function userDeskEl() {   // máy tính: bảng bên phải trượt vào như menu hồ sơ của now.gg (chủ game yêu cầu 2/12/2026)
    let el = document.getElementById("tb-dpanel");
    if (!el) {
      el = document.createElement("div");
      el.id = "tb-dpanel"; el.className = "tb-dpanel"; el.hidden = true;
      el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true");
      el.innerHTML = `<button type="button" class="tb-dp-x" data-u="close" aria-label="close"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
        ${dpBody()}`;
      el.addEventListener("click", e => { const b = e.target.closest("[data-dp]"); if (b) el.classList.toggle("tb-dp-sub", b.dataset.dp === "recent"); });
      const scrim = document.createElement("div");
      scrim.className = "tb-uscrim tb-dscrim"; scrim.id = "tb-dscrim"; scrim.hidden = true;
      scrim.addEventListener("click", closeUser);
      document.body.append(el, scrim);
    }
    return el;
  }
  function paintUserUI() {
    for (const dp of [document.getElementById("tb-dpanel"), document.getElementById("tb-upanel")]) {
      if (!dp) continue;
      dp.querySelector(".tb-dp-h").textContent = t("u_profile");
      dp.querySelector(".tb-dp-av").innerHTML = avatar(USER.av);
      dp.querySelector(".tb-dp-who b").textContent = USER.name;
      dp.querySelector("[data-u=name]").textContent = t("u_name"); dp.querySelector("[data-u=av]").textContent = t("u_av");
      dp.querySelector(".tb-dp-gear").title = t("u_set"); dp.querySelector(".tb-dp-gear").setAttribute("aria-label", t("u_set"));
      const st = readStats();
      dp.querySelectorAll("[data-k]").forEach(e => { e.textContent = t(dp.id === "tb-upanel" && e.dataset.k === "u_time" ? "u_time_m" : e.dataset.k); });   // bảng điện thoại: nhãn ngắn để vừa 1 dòng
      dp.querySelector(".tb-dp-stats .n").textContent = st.games.filter(id => GAMES.some(x => x.id === id)).length; dp.querySelector(".tb-dp-stats .tm").textContent = fmtPlay(st.ms);
      const all = st.recent.map(id => GAMES.find(x => x.id === id && x.status === "live")).filter(Boolean), games = all.slice(0, 8);
      const ico = g => `<a class="tb-dp-g" href="${link(g.path)}" title="${esc(L(g.name))}" aria-label="${esc(L(g.name))}"><img src="${ROOT}${g.thumb}" alt="" draggable="false"></a>`;
      dp.querySelector(".tb-dp-grid").innerHTML = all.length ? all.map(ico).join("") : `<div class="tb-dp-empty">${esc(t("u_recent_empty"))}</div>`;
      dp.querySelector(".tb-dp-recent").innerHTML = games.length ? games.map(ico).join("") : `<div class="tb-dp-empty">${esc(t("u_recent_empty"))}</div>`;
      dp.querySelector(".tb-dp-foot a").textContent = t("all_games");
    }
    document.querySelectorAll("[data-tb-user]").forEach(b => { b.innerHTML = avatar(USER.av); b.title = USER.name; b.setAttribute("aria-label", t("u_btn")); });
    const s = document.getElementById("tb-user");
    if (s) {
      s.querySelector(".tb-ubig").innerHTML = avatar(USER.av);
      s.querySelector(".tb-start-name").textContent = USER.name;
      s.querySelectorAll("[data-u]").forEach(b => { b.textContent = t(b.dataset.u === "close" ? "u_back" : U_ITEMS.find(x => x[0] === b.dataset.u)[1]); });
    }
    const p = document.getElementById("tb-upanel");
    if (p) p.querySelector(".tb-up-back span").textContent = t("u_back");
  }
  let upTimer = 0;
  function openUser() {
    if (userView) return;
    clearTimeout(upTimer);
    const root = document.documentElement;
    if (isPhone()) {
      const p = userPanelEl(); paintUserUI();
      p.hidden = false; document.getElementById("tb-uscrim").hidden = false;
      root.classList.add("tb-uanim");
      void p.offsetWidth;   // vẽ vị trí ban đầu (ngoài mép phải) trước khi trượt vào
      root.classList.add("tb-upush");
      userView = "panel";
    } else {
      const p = userDeskEl(); paintUserUI();
      p.hidden = false; document.getElementById("tb-dscrim").hidden = false;
      void p.offsetWidth;   // vẽ vị trí ban đầu (ngoài mép phải) trước khi trượt vào
      root.classList.add("tb-dopen");
      userView = "dpanel";
    }
  }
  function closeUser() {
    if (!userView) return;
    closeUserPop();
    const root = document.documentElement;
    if (userView === "panel") {
      root.classList.remove("tb-upush");
      upTimer = setTimeout(() => {
        root.classList.remove("tb-uanim");
        const p = document.getElementById("tb-upanel"), sc = document.getElementById("tb-uscrim");
        if (p) { p.hidden = true; p.classList.remove("tb-dp-sub"); } if (sc) sc.hidden = true;
      }, UPANEL_MS);
    } else {
      root.classList.remove("tb-dopen");
      upTimer = setTimeout(() => {
        const p = document.getElementById("tb-dpanel"), sc = document.getElementById("tb-dscrim");
        if (p) { p.hidden = true; p.classList.remove("tb-dp-sub"); } if (sc) sc.hidden = true;
      }, UPANEL_MS);
    }
    userView = null;
  }
  const userOpen = () => !!userView;

  /* popup Đổi tên / Đổi avatar / Cài đặt. Máy tính: hộp giữa màn; điện thoại: màn toàn trang, tiêu đề là thanh trên cùng, nút dính đáy (giống popup game). */
  const DICE = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="3.5" width="17" height="17" rx="4"/><g fill="currentColor" stroke="none"><circle cx="8.5" cy="8.5" r="1.5"/><circle cx="15.5" cy="8.5" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="8.5" cy="15.5" r="1.5"/><circle cx="15.5" cy="15.5" r="1.5"/></g></svg>`;
  let uPop = null;   // { kind, draft }
  function userPopEl() {
    let m = document.getElementById("tb-umod");
    if (m) return m;
    m = document.createElement("div");
    m.id = "tb-umod"; m.className = "tb-umod"; m.hidden = true;
    m.innerHTML = `<div class="tb-ucard" role="dialog" aria-modal="true"><h2 class="tb-uh"></h2><div class="tb-ubody"></div><div class="tb-ufoot"></div></div>`;
    document.body.appendChild(m);
    m.addEventListener("mousedown", e => { if (e.target === m) closeUserPop(); });   // máy tính: bấm ra ngoài hộp thì đóng
    m.addEventListener("keydown", e => {
      e.stopPropagation();   // phím gõ trong popup không lọt xuống game (vd. phím tắt của bàn cờ)
      if (e.key === "Enter" && e.target.id === "tb-uname") { e.preventDefault(); userPopOk(); }
    });
    m.addEventListener("input", e => {
      if (e.target.id === "tb-uname") { uPop.draft = e.target.value; paintNameHint(); }
      else if (e.target.dataset.s === "vol") { setSettings({ vol: +e.target.value }); m.querySelector(".tb-uvol").textContent = SET.vol + "%"; }
    });
    m.addEventListener("change", e => { if (e.target.dataset.s === "vol" && SET.btn) playUi("click", .91); });   // thả thanh kéo: nghe thử âm lượng
    m.addEventListener("click", e => {
      const b = e.target.closest("[data-m], [data-av], button[data-s]"); if (!b) return;   // chỉ công tắc là button; thanh kéo âm lượng (input data-s="vol") xử lý ở sự kiện input, trước đây bấm vào nó bị coi là bật/tắt nên âm lượng thành false = tắt hết tiếng (chủ game báo 29/11/2026)
      if (b.dataset.av != null) { uPop.draft = +b.dataset.av; m.querySelectorAll("[data-av]").forEach(x => { const on = +x.dataset.av === uPop.draft; x.classList.toggle("on", on); x.setAttribute("aria-pressed", on); }); return; }
      if (b.dataset.s) { const k = b.dataset.s; setSettings({ [k]: !SET[k] }); b.setAttribute("aria-checked", SET[k]); return; }
      const a = b.dataset.m;
      if (a === "back") closeUserPop();
      else if (a === "ok") userPopOk();
      else if (a === "rand") { const inp = m.querySelector("#tb-uname"); inp.value = uPop.draft = randomName(); paintNameHint(); }
    });
    return m;
  }
  function paintNameHint() {
    const m = document.getElementById("tb-umod"), inp = m && m.querySelector("#tb-uname"); if (!inp) return;
    const n = cleanName(inp.value);
    m.querySelector(".tb-ucount").textContent = `${[...inp.value].length}/${NAME_MAX}`;
    const ok = m.querySelector('[data-m="ok"]'); if (ok) ok.disabled = !n;
  }
  function paintUserPop() {
    const m = document.getElementById("tb-umod"); if (!m || !uPop) return;
    const k = uPop.kind, card = m.querySelector(".tb-ucard"), body = m.querySelector(".tb-ubody");
    card.dataset.kind = k;
    m.querySelector(".tb-uh").textContent = t({ name: "u_name", av: "u_av", set: "u_set" }[k]);
    if (k === "name") {
      body.innerHTML = `<label class="tb-ulbl" for="tb-uname">${t("u_name_lbl")}</label>
        <div class="tb-urow"><input id="tb-uname" class="tb-uinput" maxlength="${NAME_MAX}" autocomplete="off" spellcheck="false">
        <button type="button" class="tb-udice" data-m="rand" title="${esc(t("u_rand"))}" aria-label="${esc(t("u_rand"))}">${DICE}</button></div>
        <div class="tb-uhint"><span>${t("u_name_hint", NAME_MAX)}</span><span class="tb-ucount"></span></div>`;
      body.querySelector("#tb-uname").value = uPop.draft;
    } else if (k === "av") {
      body.innerHTML = `<div class="tb-ugrid">${AVATARS.map((_, i) => `<button type="button" class="tb-uavb${i === uPop.draft ? " on" : ""}" data-av="${i}" aria-pressed="${i === uPop.draft}">${avatar(i)}</button>`).join("")}</div>`;
    } else {
      const sw = k => `<button type="button" class="tb-sw" role="switch" data-s="${k}" aria-checked="${SET[k]}"><i></i></button>`;
      body.innerHTML = `<div class="tb-uset"><div><b>${t("s_dark")}</b><small>${t("s_dark_d")}</small></div>${sw("dark")}</div>
        <div class="tb-uset"><div><b>${t("s_snow")}</b><small>${t("s_snow_d")}</small></div>${sw("snow")}</div>
        <div class="tb-uset"><div><b>${t("s_btn")}</b><small>${t("s_btn_d")}</small></div>${sw("btn")}</div>
        <div class="tb-uset"><div><b>${t("s_game")}</b><small>${t("s_game_d")}</small></div>${sw("game")}</div>
        <div class="tb-uset col"><div class="tb-uvolh"><b>${t("s_vol")}</b><span class="tb-uvol">${SET.vol}%</span></div>
        <input type="range" class="tb-urange" data-s="vol" min="0" max="100" step="5" value="${SET.vol}" aria-label="${esc(t("s_vol"))}"></div>`;
    }
    m.querySelector(".tb-ufoot").innerHTML = k === "set"
      ? `<button type="button" class="tb-ubtn primary" data-m="back">${t("u_done")}</button>`
      : `<button type="button" class="tb-ubtn line" data-m="back">${t("u_back")}</button><button type="button" class="tb-ubtn primary" data-m="ok">${t("u_save")}</button>`;
    paintNameHint();
  }
  function openUserPop(kind) {
    const m = userPopEl();
    uPop = { kind, draft: kind === "name" ? USER.name : kind === "av" ? USER.av : null };
    paintUserPop();
    clearTimeout(uPopT); m.classList.toggle("tb-uout", false);
    document.body.appendChild(m);
    m.hidden = false;
    if (kind === "name" && !isPhone()) { const inp = m.querySelector("#tb-uname"); inp.focus(); inp.select(); }
  }
  /* điện thoại: popup trượt từ dưới lên khi mở, trượt xuống khi đóng, mỗi chiều UPOP_MS (CSS .tb-umod / .tb-uout, chủ game yêu cầu 29/11/2026); máy tính đóng ngay */
  const UPOP_MS = 250;
  let uPopT = 0;
  function closeUserPop() {
    const m = document.getElementById("tb-umod");
    uPop = null;
    if (!m || m.hidden) return;
    clearTimeout(uPopT);
    if (!isPhone()) { m.hidden = true; return; }
    m.classList.toggle("tb-uout", true);
    uPopT = setTimeout(() => { m.hidden = true; m.classList.toggle("tb-uout", false); }, UPOP_MS);
  }
  function userPopOk() {
    if (!uPop) return;
    if (uPop.kind === "name") { const n = cleanName(uPop.draft); if (!n) return; setName(n); }
    else if (uPop.kind === "av") setAvatar(uPop.draft);
    closeUserPop();
  }
  document.addEventListener("click", e => {
    const t0 = e.target; if (!t0 || !t0.closest) return;
    if (t0.closest("[data-tb-user]")) { userView ? closeUser() : openUser(); return; }
    const u = t0.closest("#tb-user [data-u], #tb-upanel [data-u], #tb-dpanel [data-u]");
    if (u) { if (u.dataset.u === "close") closeUser(); else openUserPop(u.dataset.u); }
  });
  window.addEventListener("keydown", e => {
    if (e.key !== "Escape" || !userView) return;
    e.stopImmediatePropagation(); e.preventDefault();
    if (uPop) closeUserPop(); else closeUser();
  }, true);
  /* Vuốt ngang trên điện thoại (chủ game yêu cầu 2/12/2026): ở trang chủ vuốt sang trái mở bảng Hồ sơ, đang mở thì vuốt sang phải đóng (đang ở màn con Recently played thì lùi về màn chính trước). Bỏ qua cú vuốt bắt đầu trong chỗ tự cuộn ngang (băng chuyền Classic, hàng Recently played), trong ô nhập, khi màn tìm kiếm / popup đang mở, khi chụm 2 ngón; phải vuốt ngang rõ (≥ 60px, ngang gấp 1,6 lần dọc) nên cuộn dọc không bật nhầm. */
  let swp = null;
  const swipeBlocked = el => !el || !el.closest || el.closest(".tb-cmtrack, .tb-dp-recent, input, textarea, select, #tb-sov, .tb-umod");
  document.addEventListener("touchstart", e => {
    if (e.touches.length !== 1 || !isPhone() || uPop) { swp = null; return; }
    const sov = document.getElementById("tb-sov"), home = headerOpt.page === "home" && !(sov && !sov.hidden);
    if (!userView && !home) { swp = null; return; }
    if (swipeBlocked(e.target)) { swp = null; return; }
    const p = e.touches[0]; swp = { x: p.clientX, y: p.clientY };
  }, { passive: true });
  document.addEventListener("touchend", e => {
    if (!swp) return; const p = e.changedTouches[0], dx = p.clientX - swp.x, dy = p.clientY - swp.y; swp = null;
    if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.6) return;
    if (!userView && dx < 0) openUser();
    else if (userView === "panel" && dx > 0) { const pn = document.getElementById("tb-upanel"); if (pn && pn.classList.contains("tb-dp-sub")) pn.classList.remove("tb-dp-sub"); else closeUser(); }
  }, { passive: true });
  document.addEventListener("touchcancel", () => { swp = null; }, { passive: true });
  // đổi khổ màn qua lại mốc 720px lúc đang mở (xoay máy tính bảng...): đóng cho khỏi lệch kiểu hiển thị
  window.addEventListener("resize", () => { if (userView && (userView === "panel") !== isPhone()) closeUser(); });

  /* Thanh 2 người chơi cho game đấu 1v1: TB.vsBar(host, { left: {name, av, sub, me, turn}, right: {...} }).
     left là mình, right là đối thủ (máy: av "bot", name "AI"). sub là HTML do game tự dựng (màu quân, mức sao...), name tự được escape. */
  const vsSide = (p, side) => `<div class="tb-vp ${side}${p.turn ? " turn" : ""}">${avatar(p.av)}<div class="tb-vn"><b><span>${esc(cleanName(p.name) || "?")}</span>${p.me ? `<i>(${t("you")})</i>` : ""}</b>${p.sub ? `<small>${p.sub}</small>` : ""}</div></div>`;
  function vsBar(host, o) {
    if (typeof host === "string") host = document.querySelector(host);
    if (!host || !o) return;
    host.classList.add("tb-vs");
    const foot = host.querySelector(":scope > .tb-vfoot");   // hàng phụ dưới tên do game tự dựng (vd. quân đã ăn của 4 game cờ trên điện thoại): giữ lại khi vẽ lại
    host.innerHTML = vsSide(o.left || {}, "l") + `<span class="tb-vsx">VS</span>` + vsSide(o.right || {}, "r");
    if (foot) host.appendChild(foot);
    vsFit(host);
  }
  /* Tên/dòng phụ trong thanh 2 người chơi không vừa nửa thanh thì thu nhỏ chữ bên đó (--vk, mỗi bước 4%, nhỏ nhất 70%) thay vì hiện "..."
     (chủ game yêu cầu 29/11/2026). Hai bên vẫn chia đôi. Chỉ tên dài bất thường (vd. toàn chữ W) mới còn "..." ở mức nhỏ nhất. */
  const vsOver = vp => [...vp.querySelectorAll(".tb-vn b span, .tb-vn small")].some(e => e.scrollWidth > e.clientWidth + .5);
  function vsFit(host) {
    for (const vp of host.querySelectorAll(".tb-vp")) {
      vp.style.removeProperty("--vk");
      if (!vp.getClientRects().length) continue;
      for (let k = .96; k >= .7 && vsOver(vp); k -= .04) vp.style.setProperty("--vk", k.toFixed(2));
    }
  }
  let vsRz = 0;
  const vsFitAll = () => document.querySelectorAll(".tb-vs").forEach(vsFit);
  addEventListener("resize", () => { if (!vsRz) vsRz = requestAnimationFrame(() => { vsRz = 0; vsFitAll(); }); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(vsFitAll);   // phông tải xong thì bề ngang chữ đổi, đo lại

  /* Điện thoại (≤ 720px): mọi popup thành màn toàn trang (CSS trong platform.css). Ở đây chỉ chèn thanh trên cùng .tb-sheet-top
     (logo game, tên game, nút đổi ngôn ngữ) vào đầu mỗi thẻ popup; game dựng/vẽ lại popup muộn thì MutationObserver chèn lại. Máy tính thanh này ẩn. */
  function sheetTopHTML() {
    const g = GAMES.find(x => x.id === headerOpt.gameId) || {};
    const name = g.name ? (g.name[LANG] || g.name.en) : "";
    return `${g.thumb ? `<img src="${ROOT + g.thumb}" alt="" draggable="false">` : ""}<b>${name}</b>
      <div class="tb-lang">${["vi", "en"].map(l => `<button type="button" data-lang="${l}" class="${l === LANG ? "on" : ""}">${FLAG[l]}<span>${l.toUpperCase()}</span></button>`).join("")}</div>${userBtnHTML()}`;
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
    new MutationObserver(() => { if (!q) q = requestAnimationFrame(() => { q = 0; mountSheetTops(); watchCards(); }); }).observe(document.body, { childList: true, subtree: true });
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
  const popCards = () => [...document.querySelectorAll(".modal:not([hidden]):not([data-tb-ghost]) > .card, .pk-modal:not([hidden]):not([data-tb-ghost]) > .card")];
  function slideBox(el) {
    const cs = getComputedStyle(el);
    return { height: cs.height, paddingTop: cs.paddingTop, paddingBottom: cs.paddingBottom, marginTop: cs.marginTop, marginBottom: cs.marginBottom };
  }
  const slideZero = { height: "0px", paddingTop: "0px", paddingBottom: "0px", marginTop: "0px", marginBottom: "0px" };
  function slideIn(el) {
    const box = slideBox(el), ov = el.style.overflow;
    el.style.overflow = "hidden";
    const a1 = el.animate([{ ...slideZero, opacity: 0 }, { ...box, opacity: 0 }], { duration: SLIDE_MS, easing: "ease-out" });
    slideTrack(a1, el);
    a1.onfinish = () => {
      el.style.overflow = ov;
      el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: SLIDE_MS, easing: "ease-out" });
    };
  }
  /* hiệu ứng trượt đang chạy (để cardResize không chồng hiệu ứng co giãn lên khi chiều cao popup đang đổi dần theo phần tử trượt) */
  const SLIDING = new Set();
  function slideTrack(a, el) {
    const r = [a, el]; SLIDING.add(r);
    const done = () => { SLIDING.delete(r); if (!SLIDING.size) requestAnimationFrame(hRecord); };   // hết hiệu ứng: ghi lại chiều cao thật (innerGrow)
    a.addEventListener("finish", done); a.addEventListener("cancel", done);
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
    rec.anims.push(a1); slideTrack(a1, ghost);
    a1.onfinish = () => {
      if (!ghost.isConnected) return;
      ghost.style.overflow = "hidden";
      const a2 = ghost.animate([{ ...box, opacity: 0 }, { ...slideZero, opacity: 0 }], { duration: SLIDE_MS, easing: "ease-in", fill: "forwards" });
      rec.anims.push(a2); slideTrack(a2, ghost);
      a2.onfinish = drop;
    };
  }
  function popScan(animate, olds) {
    for (const card of popCards()) {
      const els = card.querySelectorAll("*"), changed = [];
      for (const el of els) {
        if (el.closest(".tb-sheet-top, [data-tb-ghost], [data-tb-nopop]")) continue;   // data-tb-nopop: game tự lo (vd. danh sách gợi ý nổi), không trượt/mờ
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
  /* Nhóm 4 nút trong popup tự xuống dòng thành 3+1 (vd. Màu bàn cờ của game cờ ở khổ ~450-590px) thì xếp lại 2+2 (chủ game yêu cầu 29/11/2026,
     mọi game kể cả game làm sau). Nhóm vừa 4 nút một hàng thì giữ nguyên. Đánh dấu bằng thuộc tính data-tb-2x2 (CSS trong platform.css);
     dùng data-* chứ không dùng class vì MutationObserver popup theo dõi class, đổi class ở đây sẽ tự kích lại chính nó. */
  function fix4Rows() {
    for (const card of popCards()) {
      for (const g of card.querySelectorAll("*")) {
        if (g.closest("[data-tb-ghost], .tb-sheet-top, .foot")) continue;
        const kids = [...g.children].filter(k => k.getClientRects().length);
        const was = g.hasAttribute("data-tb-2x2");
        if (kids.length !== 4 || !kids.every(k => k.matches("button, [role=button], a.btn"))) { if (was) g.removeAttribute("data-tb-2x2"); continue; }
        if (!getComputedStyle(g).flexWrap.startsWith("wrap")) continue;
        if (was) g.removeAttribute("data-tb-2x2");
        const t = kids.map(k => Math.round(k.getBoundingClientRect().top));
        if (t[0] === t[1] && t[1] === t[2] && t[3] > t[2]) g.setAttribute("data-tb-2x2", "");   // 3+1
      }
    }
  }
  /* Máy tính: popup đổi chiều cao vì nội dung đổi (vd. Bắt Nói Dối chọn Cơ bản/Quỷ thì dòng mô tả 1 dòng <-> 3 dòng) thì co giãn mượt
     từ cỡ cũ sang cỡ mới (CARD_MS) thay vì nhảy cục (chủ game yêu cầu 29/11/2026, mọi game, game mới không phải làm gì).
     ResizeObserver chạy sau khi tính bố cục, trước khi vẽ, nên khung hình đầu đã là cỡ cũ, không lóe cỡ mới.
     Bỏ qua: điện thoại (popup toàn màn, cao cố định), popup vừa mở (cỡ cũ = 0), lúc đổi cỡ cửa sổ, lúc phần tử bên trong đang trượt
     hiện/ẩn (SLIDING: chiều cao đã đổi dần theo hiệu ứng đó). Đang co giãn mà nội dung đổi tiếp thì nối tiếp từ cỡ đang hiện. */
  const CARD_MS = 220;
  const CARD_H = new WeakMap(), CARD_ANIM = new WeakMap();
  let winResizeT = 0;
  addEventListener("resize", () => { winResizeT = performance.now(); });
  const cardRO = typeof ResizeObserver === "function" ? new ResizeObserver(ents => {
    for (const { target: card } of ents) {
      const run = CARD_ANIM.get(card);
      if (run) { run.dirty = true; continue; }   // đổi cỡ do chính hiệu ứng: chờ hết rồi kiểm lại
      const h = card.offsetHeight, old = CARD_H.get(card);
      CARD_H.set(card, h);
      if (!old || !h || Math.abs(h - old) < 2) continue;
      if (innerWidth <= 720 || performance.now() - winResizeT < 400) continue;
      if (!card.parentElement || card.parentElement.hidden) continue;
      if ([...SLIDING].some(([, el]) => card.contains(el))) continue;
      cardGrow(card, old, h);
    }
  }) : null;
  function cardGrow(card, from, to) {
    const ov = card.style.overflow;
    card.style.overflow = "hidden";
    const a = card.animate([{ height: from + "px" }, { height: to + "px" }], { duration: CARD_MS, easing: "cubic-bezier(.2,.7,.3,1)" });
    const rec = { a, dirty: false };
    CARD_ANIM.set(card, rec);
    const end = () => {
      if (CARD_ANIM.get(card) !== rec) return;
      CARD_ANIM.delete(card); card.style.overflow = ov;
      const h = card.offsetHeight; CARD_H.set(card, h);
      if (rec.dirty && Math.abs(h - to) >= 2 && innerWidth > 720) cardGrow(card, to, h);   // nội dung đổi tiếp trong lúc co giãn
    };
    a.onfinish = end; a.oncancel = end;
  }
  /* Nội dung trong popup đổi chiều cao (đoạn chữ 1 dòng -> 3 dòng, danh sách vẽ lại ít/nhiều hàng...) thì chính phần đó trượt chiều cao
     từ cỡ cũ sang cỡ mới (CARD_MS), các phần bên dưới dịch xuống/lên mượt theo thay vì nhảy (chủ game yêu cầu 29/11/2026, mọi game,
     cả điện thoại). Cách làm: nhớ chiều cao mọi phần tử trong popup (HC); sau mỗi đợt thay đổi DOM so lại, chạy hiệu ứng ở phần tử
     trong cùng có chiều cao đổi. Bỏ qua phần tử vừa hiện/ẩn (popScan đã trượt) và phần tử đang/chứa phần tử đang trượt.
     Đang trượt mà đổi tiếp thì nối từ cỡ đang hiện. Đổi cỡ cửa sổ / phông tải xong thì chỉ ghi lại, không chạy. */
  const HC = new WeakMap(), HRUN = new Map(), HOVF = new WeakMap();
  let hcStale = true;
  addEventListener("resize", () => { hcStale = true; });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { hcStale = true; });
  const hMeasurable = el => {
    if (el.closest(".tb-sheet-top, [data-tb-ghost], [data-tb-nopop]")) return false;
    const d = getComputedStyle(el).display;
    return d !== "none" && d !== "contents" && d !== "inline";
  };
  function hRecord() {
    if (SLIDING.size) return;
    for (const card of popCards()) for (const el of card.querySelectorAll("*")) if (hMeasurable(el)) HC.set(el, el.offsetHeight);
  }
  function growEl(el, a, b) {
    if (!HOVF.has(el)) HOVF.set(el, el.style.overflow);
    el.style.overflow = "hidden";
    const an = el.animate([{ height: a + "px" }, { height: b + "px" }], { duration: CARD_MS, easing: "cubic-bezier(.2,.7,.3,1)" });
    HRUN.set(el, an); slideTrack(an, el);
    const end = () => {
      if (HRUN.get(el) === an) HRUN.delete(el);
      if (!HRUN.has(el) && HOVF.has(el)) { el.style.overflow = HOVF.get(el); HOVF.delete(el); }
    };
    an.onfinish = end; an.oncancel = end;
  }
  function innerGrow(card, recordOnly) {
    const from = new Map();
    for (const [el, an] of [...HRUN]) if (card.contains(el)) { from.set(el, el.offsetHeight); HRUN.delete(el); an.cancel(); }
    const all = [...card.querySelectorAll("*")];
    const els = all.filter(hMeasurable), now = new Map(els.map(e => [e, e.offsetHeight]));
    if (!recordOnly && !hcStale) {
      const toggled = all.filter(el => POPVIS.has(el) && ((POPVIS.get(el) !== "") !== (getComputedStyle(el).display !== "none")));
      const busy = [...SLIDING].map(([, el]) => el).filter(el => card.contains(el) && !HRUN.has(el));
      const changed = els.filter(e => {
        const o = from.has(e) ? from.get(e) : HC.get(e), n = now.get(e);
        return o > 0 && n > 0 && Math.abs(o - n) >= 2 && !popLeaving.has(e);
      });
      const touches = (e, list) => list.some(t => t === e || e.contains(t) || t.contains(e));
      for (const e of changed) {
        if (changed.some(x => x !== e && e.contains(x))) continue;   // chỉ phần tử trong cùng
        if (touches(e, toggled) || touches(e, busy)) continue;
        growEl(e, from.has(e) ? from.get(e) : HC.get(e), now.get(e));
      }
    }
    for (const [e, h] of now) HC.set(e, h);
  }
  function watchCards() {
    if (!cardRO) return;
    for (const c of document.querySelectorAll(".modal > .card, .pk-modal > .card")) if (!CARD_H.has(c)) { CARD_H.set(c, 0); cardRO.observe(c); }
  }
  document.addEventListener("DOMContentLoaded", () => {
    shortLabels();
    watchCards();
    let q = 0, openSet = new Set(), olds = new Map();
    const run = () => {
      q = 0;
      const open = new Set(popCards()), prevOpen = openSet;
      for (const c of open) if (!openSet.has(c)) { for (const el of c.querySelectorAll("*")) { const d = getComputedStyle(el).display; POPVIS.set(el, d === "none" ? "" : d); } }   // popup vừa mở: chỉ ghi trạng thái
      openSet = open;
      shortLabels();
      fix4Rows();
      for (const c of open) innerGrow(c, !prevOpen.has(c));   // trước popScan (cần POPVIS cũ để biết phần tử nào vừa hiện/ẩn)
      hcStale = false;
      const o = olds; olds = new Map();
      popScan(true, o);
    };
    let rq = 0;
    addEventListener("resize", () => { if (!rq) rq = requestAnimationFrame(() => { rq = 0; fix4Rows(); }); });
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
       Mọi game dùng chung tiếng này (4 game cờ trước đây có tiếng "tap" riêng, đã bỏ 29/11/2026 cho đồng nhất; TB.ownButtonSfx còn giữ nhưng không game nào đặt).
       Không phát ở game đặt TB.ownButtonSfx = true và ở nút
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
  const GAMECLICK_MP3 = /* GAMECLICK-START */"SUQzBAAAAAAAI1RTU0UAAAAPAAADTGF2ZjYyLjEyLjEwMAAAAAAAAAAAAAAA//tQwAAAAAAAAAAAAAAAAAAAAAAASW5mbwAAAA8AAAAHAAAGhgA/Pz8/Pz8/Pz8/Pz8/P19fX19fX19fX19fX19ff39/f39/f39/f39/f3+fn5+fn5+fn5+fn5+fn5+/v7+/v7+/v7+/v7+/v9/f39/f39/f39/f39/f//////////////////8AAAAATGF2YzYyLjI4AAAAAAAAAAAAAAAAJAJgAAAAAAAABoY2QaNXAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP/7UMQAAAkIUTRUlIABlrAxtx5QAwABdcjC4bJ0hQSRIBQKEEJo0ero5znOeqCttQUMLhcnUAGBsn0QQTHAgXPg+9cu8MLP1+JwfHB8o4Hy4Pn/E58uD//4P///B/7/fW72CbS56rN+ERiwSjMdNiGt0r68e8WtnG0TaEYSDQJifcCEDxsehDRwfHuvSRiESQl18hG6iYuU+SZsjeLlA7qJvfzE/v/nD4v/9X/tHB8XE3YlyE//+Rumd7RcOCjo5rYeAtLrY1Y4VbbNLUAALLD/+1LEBoAMMROHuMgAAXEZbX+egAAGOX+WY1486cXTAmdNNbIkwuAdhWTSPEDOKYirpOQ1ajg0Uc31mKaZsarTbUtlspB5xM1QWi6X1Hrrot///Rmpc///IaiiYrLp1knPM8t8OJPKBoFSaGUlUTKNJtBYzBMgqmFAQTQUjCg+hR5Lz+OyrssIZqDylu2xojB0PscKyqz97NF1/2q0nPA2q64rleeLuvu5vjv2tKuM58i3WtIqAjR7T/Pf/0kSoilWCG6sNaIG6RIBFAAAKmwA4f/7UsQFgAt4l2GmMGfBfJ+qZPYM+HuDtxlYeWyEclUuIKHAW2MUpkUC91g8LZqbqQPkxVFDH6ECglPYpZkRrK1sIwoYDEDqCKAxVR0kwJEgMSWGXTt/oDgieCTP/+//TtetdWEmpB1EAAFLOkCADeipZOJN0WieuDQehK+N0ajsThxcCklK4FT9kNxMAEdFqkteqZRfkBPyHjdCHyXVWn9rkmql7SF/sCbQ8yaeR/6n6kZgq8Ex7Pw6dPMlOe/47UVdezRVBZkAVAaYYZ8DTW1b//tSxAYBC6T5TyywR8F3H2nphIj41536rkoUIaELjkQ0x8T1J2hIzjbx1WV7IYaPOaCujg0KYYjICibtOapF5+vWVVb0KqOV/M5jtpX9/zgkaHBEGjDkz8jDzU0lXrp/NXUW5H7Xg/EkgEOARQ71g75OPm/EDAMAqYWJQ6KyIQFyIbMmTP2cqat7KqqWWR4O7JVwsppZCVWYqvLZtElpW/dP1sVk6XZK7fvYzkDDD1H1KaKhESHXqepqX62uc2KrNKvR0CiMKZAy2BcNiDLZU3D/+1LEBoAL8P9IrKRrQXaV6OWTDaCBYDdyC2llQJs+cGA8YVSDTcSuZ9SckuXrXWsBYAfueKYpC9C47k5UHMrNkSbUu9mZQ+T6Rnyff/z+IeQqAaCXD80Vegi7kr+tm96PUoq7GRSqkZRRIAQEDNGzUtJR97Xxep5pWw5K52ok3kDHaOEjiOgoOAEng7BKYU5cpVeED8jmraI5W57O0Lwa8++cM2iUSTGEFCI3WqL21qoTe1do1FF+hpBeum5zVorGrrd29NUBJgGUBYxiJNs8gP/7UsQFgAtseUUsMMOBWBGnZPYNaIEVANg+VFErDyWTgtGIkryme+8lo+RMwcPowHxv6Oukkr+/dxzl7tWa5hARLhoDGirkryphCM6E+gs6uZhNYypsxyJLHb9BUQmTjAlc25SSQHdTTdSgroCKQEvBlK4nSOdHKaJktBMqXHy2y1kxdlbU5vh0+YsLmcr7CtmPCiZYZLrVgVVi0uiVQGgakQE0SgqdljUKHmHQkdngKWK54GvW7WlT/qHqkAVEdaF+0cU4BUK5WYumTmpk+60Q//tSxAqDSQBLFiwwY0EyoJoAgI45EcNdVY/wqGAmEhKRxEPOnoSDpWIiU8/LESW2PlnSPDSGVHssPO6l9bpXUPLeV7KxlT+WB0wPr1VrvXvhiblYiMjMmsmf+cjXQouUJENNCNQkwhJ/xZyGhZyfS9gtQUpFOT1nPZxMfjb//GZvfJ4sIUVx3//MVdf5YspM2VFUSK1MQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVU="/* GAMECLICK-END */;   // bấm thẻ game ở trang chủ (tools/sfx/gameclick.mp3, chủ game gửi 29/11/2026)
  const CLICK_WAV = /* CLICK-WAV-START */"UklGRqgFAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YYQFAAAAAAAAAAAAAAAAAAAAAAAA/v8BAAAABAAHAA0ADAAQAA4ABgD9/+T/2P+2/5j/i/+m/9//HwBwALMA9AAiAUABDgFpADz/lv3a+136dPlI+SD6+vum/goCywWrCUYNRBCEEuETORQ3E94Q/AyDB5sAaPi070/nCOAu2kfWhtTI1FrX1ts14kzqufNk/vsJDBbvIeQs0TXtO4g+HD3DN7kuoiKBFGEFbvbM6HjdOdWI0KnPYdJj2BrhkusK94wCQQ1SFjkdmyEqIw4ibh7IGHQRNAm0AEn43PCX6unlE+P34a7i5eRm6MXsu/HP9qr7DQCmA2QGFgjXCLcIywdUBoIEegKaAOb+iv25/Fv8nPw4/Vb+wP9IAfUCgATuBQsH2wdaCG0IIwiZB8cGwAW1BJEDgAKRAcMAMQDF/5b/kf+s//T/QgCTAOAALwFTAWgBaQEzAQUBrQBKAOL/cv8L/6/+Z/4o/gz++f39/RX+Pf5s/qP+1v4M/0D/XP9+/4//lP+L/4b/cv9h/07/Nf8w/xv/Jf8g/yv/Ov9L/27/ef+j/7H/z//l/+v/BgD8/wgABQD///z/8v/u/+P/4f/h/9v/1//l/+n/5v/x/wQAAQAKABoAEwAhABsAHwAfABkAFwATABcAAgAKAAgA//8DAPz/CQD+/wAAEAAHAAwAEAASABAAEgAdAA4ADwAaAAkADQASAP7/EAAKAP7/DgD7/woABgD//wwAAQAPAAgACAAKABAADgABABQABgAFAA4ABQAFAAcABgADAAMABwAFAP//CgACAAAACwD+/wgACQD+/w0ABgD//wkABQABAAMABwACAAIABAAFAAUAAwADAAIABgADAAQAAQAGAP3/AAALAPn/AgAIAPv/AgAKAPn/BAAEAP3/AgABAAMA/P8HAAAAAgD//wEACAD+/wMAAAAIAPv/AQAJAPr/BAADAPz/AAAIAP3//f8DAAEABAD9/wEABQAAAP//BgAEAP7/AQADAP///v8FAPz///8CAP7/BgD+/wEAAwABAP//BwD+/wAACAD5/wcA+f8CAAcA+P8DAP7/AgAAAPj/CAD8//r/CwD2/wQAAAD8/woA9f8GAAEA+v8GAAAA/f8AAAAAAAAAAAAA/v8BAAQA+v8GAP7//v8DAP////8AAAIA+/8CAAAAAAAAAAAAAAAAAAIAAAD//wIAAAD9/wgA+v8BAAMA/P8DAP7/BAD8/wAAAwD+/wAAAQD9/wIAAQD8/wUA/f8CAP//AQABAP3/BAD+/wEA/v8CAP7/AAAAAP7/BQD5/wQA///+/wQA/f8CAP7/AAABAP7/AgAAAP7/AgAAAAAAAAAAAAAA//8DAP7/AAABAP3/BAD/////AAABAAAA/P8EAP3/AgAAAPz/BAD/////AAAAAP//AAAAAP//AwD+/wAAAQD+/wIAAAD+/wEAAQD+/wEA/////wMA/v8AAAAAAAAAAP//AwD8/wAAAQD+/wIA/f8AAAAAAAAAAAAAAAD//wEAAAABAP//AAAAAP7/AQAAAAAAAAAAAAAAAQD+/wEAAAD//wIA//8AAP//AQABAP//AAAAAAAAAAAAAAAA//8CAP7/AQAAAP7/AgD//wAAAAAAAAAAAAAAAP//AgD+/wAAAAD//wEA//8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA//8CAAAA//8BAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=="/* CLICK-WAV-END */;
  let uiAC = null;
  const uiBuf = {};
  function uiAudio() {
    if (uiAC) return;
    try { uiAC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { uiAC = null; return; }
    for (const [k, b64] of [["click", CLICK_WAV], ["game", GAMECLICK_MP3], ["hover", HOVER_MP3]]) {
      if (!b64) continue;
      const bin = atob(b64), u = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
      new Promise((ok, no) => { const p = uiAC.decodeAudioData(u.buffer, ok, no); if (p && p.catch) p.catch(no); }).then(b => { uiBuf[k] = b; }, () => {});
    }
  }
  function playUi(k, vol) {
    if (!uiAC || !uiBuf[k] || !SET.btn || !SET.vol) return;   // tắt tiếng nút / âm lượng 0 trong Cài đặt
    vol *= SET.vol / 100;
    try {
      if (uiAC.state !== "running") uiAC.resume().catch(() => {});
      const src = uiAC.createBufferSource(), g = uiAC.createGain();
      g.gain.value = vol; src.buffer = uiBuf[k]; src.connect(g); g.connect(uiAC.destination); src.start();
    } catch (e) {}
  }
  const playClick = el => playUi("click", .91);   // mọi nút cùng tiếng click, kể cả Chơi game (chủ game bỏ tiếng riêng playgame.mp3, 30/11/2026); tiếng click .7 -> .91 (chủ game tăng 30%, 29/11/2026)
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

  /* Thẻ game nở thành màn bắt đầu (chủ game yêu cầu 29/11/2026, cả máy tính lẫn điện thoại). Chiều vào: sau cú nhún GCARD_MS, trang chủ phủ
     một bản sao màn bắt đầu của game (#tb-zoom, cùng HTML/CSS với màn thật) rồi chạy ZOOM_MS: khung lớn từ ô thẻ ra kín màn (clip-path),
     nền luôn là màu nền chung --tb-bg, ảnh thẻ (cắt 4:3) bay + co thành logo vuông, tên + nút hiện dần ở cuối; xong mới chuyển trang. Trang game thấy cờ
     "in" trong sessionStorage thì vẽ màn bắt đầu không hiện dần, nên chỗ nối hai trang không thấy. Chiều về: trang game giữ cờ "out" trong lúc
     màn bắt đầu đang mở; rời trang lúc đó (Thoát, Back, logo Twistboard) thì trang chủ (lấy lại từ bfcache hoặc tải mới) phủ màn đó rồi chạy ngược, thu về
     đúng thẻ. Thoát dùng history.back() khi trang trước là trang chủ, để giữ vị trí cuộn và danh mục.
     Chỉ game "live" (game sắp ra mắt không có màn bắt đầu). */
  const ZOOM_MS = 400, ZOOM_KEY = "tb.zoom", ZOOM_EASE = "cubic-bezier(.3,.75,.25,1)";
  const LOGO_SH = "0 10px 30px rgba(20,30,60,.16)", NO_SH = "0 0 0 rgba(20,30,60,0)";
  function zoomSet(v) { try { v ? sessionStorage.setItem(ZOOM_KEY, JSON.stringify(Object.assign({ t: Date.now() }, v))) : sessionStorage.removeItem(ZOOM_KEY); } catch (e) {} }
  /* cờ "in": trang chủ ghi ngay trước khi chuyển trang, chỉ có hiệu lực 15 giây. Cờ "out": trang game ghi lúc hiện màn bắt đầu, xoá lúc tắt màn
     (không ghi lúc pagehide: Back về trang lấy từ bfcache thì pageshow của trang chủ chạy trước pagehide của trang game, đã thử) */
  function zoomGet(dir) { try { const v = JSON.parse(sessionStorage.getItem(ZOOM_KEY) || "null"); return v && v.dir === dir && (dir === "out" || Date.now() - v.t < 15000) ? v : null; } catch (e) { return null; } }
  /* không xét prefers-reduced-motion: Windows tắt "Animation effects" (nhiều máy tắt cho nhanh) là Chrome báo reduce, hiệu ứng mất hẳn (máy chủ game bị, 29/11/2026); các hiệu ứng khác của site cũng không xét */
  function noMotion() { return false; }
  function liveGame(id) { const g = GAMES.find(x => x.id === id); return g && g.status === "live" ? g : null; }
  function cameFromHome() {
    try {
      if (history.length < 2) return false;
      // mở bằng file:// thì trình duyệt không cho biết trang trước (referrer rỗng): dựa vào dấu thẻ game vừa bấm ở trang chủ (tb.homePos ghi id game)
      if (!document.referrer) { const p = homePos(); return !!(p && p.id && p.id === headerOpt.gameId); }
      const r = new URL(document.referrer), h = new URL(link(""), location.href), p = u => u.pathname.replace(/index\.html$/, "");
      return r.origin === h.origin && p(r) === p(h);
    } catch (e) { return false; }
  }
  /* chiều cao thanh Twistboard của trang game: điện thoại trang chủ có thêm hàng ô tìm kiếm (cao ~106px, trang game 56px). Bản sao màn bắt đầu
     dựng theo thanh của trang game để logo/nút trùng khít lúc chuyển trang; màn phủ nằm trên thanh (z-index 41) nhưng cắt bỏ phần trên cùng cao
     bằng thanh trang game, nên hàng logo vẫn thấy còn hàng ô tìm kiếm bị màn phủ lên. */
  function gameHeaderH() {
    const h = document.getElementById("tb-header"); if (!h) return 0;
    if (document.body.classList.contains("tb-game")) return h.offsetHeight;
    document.body.classList.add("tb-game"); const v = h.offsetHeight; document.body.classList.remove("tb-game");
    return v;
  }
  /* #tb-zveil: lớp màu nền chung nằm ngay dưới màn phủ, không bị cắt theo khung: phần trang chủ ngoài khung mờ dần trong lúc khung nở
     (chủ game không muốn mép khung cắt ngang các thẻ, 29/11/2026); chiều về thì hiện dần lại. Gỡ cùng màn phủ (zoomKill). */
  function zoomKill() {
    for (const id of ["tb-zoom", "tb-zveil"]) { const e = document.getElementById(id); if (e) e.remove(); }
    document.body.classList.remove("tb-starting");
  }
  const zoomVeil = () => document.getElementById("tb-zveil");
  function zoomEl(gid) {   // bản sao màn bắt đầu của game gid, phủ kín trang chủ (dưới thanh Twistboard)
    let z = document.getElementById("tb-zoom");
    if (z && z.dataset.id !== gid) { zoomKill(); z = null; }
    if (!z) {
      z = document.createElement("div");
      z.id = "tb-zoom"; z.className = "tb-start tb-zoom"; z.dataset.id = gid; z.setAttribute("aria-hidden", "true");   // không inert: inert thì chuột xuyên qua, thẻ bên dưới bị rê (nhấc lên) giữa hiệu ứng
      z.innerHTML = startHTML(gid) + '<i class="tb-zshade"></i>';   // tb-zshade: đường kẻ 1px dưới thanh Twistboard (màn phủ che mất đường kẻ của thanh)
      const v = zoomVeil() || document.createElement("div");
      v.id = "tb-zveil"; v.className = "tb-zveil";
      document.body.append(v, z);
    }
    const gh = gameHeaderH();
    z.style.paddingTop = gh + 24 + "px"; z.style.setProperty("--tb-zh", gh + "px"); z.dataset.gh = gh;
    const v = zoomVeil(); if (v) v.style.clipPath = `inset(${gh}px 0px 0px 0px)`;   // không phủ thanh Twistboard (điện thoại: phủ cả hàng ô tìm kiếm như màn phủ)
    return z;
  }
  const HOME_POS = "tb.homePos";
  function homePos() { try { return JSON.parse(sessionStorage.getItem(HOME_POS) || "null"); } catch (e) { return null; } }
  function zoomEarly() {   // trang chủ tải mới khi quay về từ màn bắt đầu: phủ màn đó ngay từ khung hình đầu, pageshow mới chạy thu về
    // phông Baloo 2 (tên game, nút) trang chủ chưa dùng tới nên chưa tải: tải sẵn, không thì lần bấm thẻ đầu tiên tên game hiện bằng phông thay thế rồi mới đổi (đã gặp)
    window.addEventListener("load", () => { try { ["700", "800"].forEach(w => document.fonts.load(w + ' 20px "Baloo 2"', "Aa Ờờ Ăă Ââ Đđ Êê Ôô Ơơ Ưư")); } catch (e) {} });
    const v = zoomGet("out");
    let back = false; try { back = performance.getEntriesByType("navigation")[0].type === "back_forward"; } catch (e) {}
    if (back && !(v && liveGame(v.id))) {   // quay lại bằng Back/logo nhưng trình duyệt tải lại trang chủ (không có bfcache): về đúng danh mục cũ, trình duyệt tự cuộn về chỗ cũ
      const p = homePos(); if (p && CATS.some(c => c.id === p.cat)) homeState.cat = p.cat;
    }
    if (v && liveGame(v.id) && !noMotion()) {
      const p = homePos(); if (p && CATS.some(c => c.id === p.cat)) homeState.cat = p.cat;   // tải mới: về đúng danh mục lúc bấm thẻ để thẻ còn trên lưới
      zoomEl(v.id);
    }
  }
  function zoomGeo(z, a) {   // các mốc: ô thẻ, ô ảnh trong thẻ, ô logo trên màn bắt đầu
    const zr = z.getBoundingClientRect(), c = a.getBoundingClientRect(), gh = +z.dataset.gh || 0, hb = Math.max(gh, (document.getElementById("tb-header") || z).getBoundingClientRect().bottom), art = (a.querySelector(".art") || a).getBoundingClientRect();
    const logo = z.querySelector(".tb-start-logo"), cs = getComputedStyle(a), rad = parseFloat(cs.borderTopLeftRadius) || 0, artRad = parseFloat(getComputedStyle(a.querySelector(".art") || a).borderTopLeftRadius) || 0;
    return {
      logo, art, rad, artRad, lr: logo.getBoundingClientRect(), lrad: (parseFloat(getComputedStyle(logo).borderTopLeftRadius) || 0) + "px",
      clipCard: `inset(${Math.max(c.top, hb) - zr.top}px ${zr.right - c.right}px ${zr.bottom - c.bottom}px ${c.left - zr.left}px round ${rad}px)`,   // phần thẻ khuất dưới thanh Twistboard không vẽ
      clipFull: `inset(${gh}px 0px 0px 0px round 0px)`,
    };
  }
  function zoomFly(z, g, from, to, radFrom, radTo, shFrom, shTo, opt) {   // ảnh bay giữa ô ảnh của thẻ và ô logo
    const f = document.createElement("div");
    f.className = "tb-zfly";
    f.innerHTML = `<img src="${g.logo.getAttribute("src")}" alt="" draggable="false">`;
    z.appendChild(f);
    const box = (r, rad, sh) => ({ left: r.left + "px", top: r.top + "px", width: r.width + "px", height: r.height + "px", borderRadius: rad, boxShadow: sh });
    f.animate([box(from, radFrom, shFrom), box(to, radTo, shTo)], opt);
    return f;
  }
  // mốc offset tính theo thời gian thật (easing tổng là linear, đường cong đặt trong từng đoạn): chữ + nút hiện khi logo đã gần tới chỗ (không đè lên tên game)
  const FADE_IN = [{ opacity: 0, transform: "translateY(10px)" }, { opacity: 0, transform: "translateY(10px)", offset: .5, easing: "ease-out" }, { opacity: 1, transform: "none" }];
  const FADE_OUT = [{ opacity: 1, transform: "none", easing: "ease-in" }, { opacity: 0, transform: "translateY(10px)", offset: .22 }, { opacity: 0, transform: "translateY(10px)" }];
  function zoomOpen(a, gid, go) {
    const z = zoomEl(gid);
    document.body.classList.add("tb-starting");
    const g = zoomGeo(z, a), opt = { duration: ZOOM_MS, easing: ZOOM_EASE, fill: "forwards" };
    g.logo.style.visibility = "hidden";
    const zan = z.animate([{ clipPath: g.clipCard }, { clipPath: g.clipFull }], opt);
    const v = zoomVeil(); if (v) v.animate([{ opacity: 0 }, { opacity: 1 }], { duration: ZOOM_MS, easing: "ease-in-out", fill: "forwards" });   // nền giữ đúng màu nền chung --tb-bg suốt hiệu ứng (chủ game bỏ kiểu chuyển trắng -> xám vì giữa chừng lệch màu với nền trang, 29/11/2026)
    const f = zoomFly(z, g, g.art, g.lr, `${g.artRad}px`, g.lrad, NO_SH, LOGO_SH, opt);
    z.querySelectorAll(".tb-start-name, .tb-start-btns").forEach(el => el.animate(FADE_IN, Object.assign({}, opt, { easing: "linear" })));
    zan.finished.then(() => { g.logo.style.visibility = ""; f.remove(); go(); }, go);   // theo đúng lúc hiệu ứng xong (không dùng setTimeout: máy chậm/tab bị nhường thì lệch)
  }
  function zoomClose(gid) {
    let src = "grid"; try { src = sessionStorage.getItem("tb.zsrc") || "grid"; } catch (e) {}   // thẻ đã bấm nằm ở lưới hay ở khung Classic games bên phải: thu về đúng thẻ đó (chủ game yêu cầu 2/12/2026)
    const seen = el => el && el.getClientRects().length > 0;
    const inAside = src === "aside" ? document.querySelector(`.tb-aside a.tb-gcard[data-id="${gid}"]`) : null;
    const inCm = src === "cm" ? document.querySelector(`.tb-cm a.tb-gcard[data-id="${gid}"]`) : null;   // điện thoại: bấm ở băng chuyền Classic games thì thu về đúng lá đó (trước đây nhảy xuống thẻ ở All games)
    const inTop = src === "top" ? document.querySelector(`.tb-top a.tb-gcard[data-id="${gid}"]`) : null;
    const inAll = document.querySelector(`.tb-section:not(.tb-top) .tb-grid a.tb-gcard[data-id="${gid}"]`);   // bấm ở "All games" thì thu về thẻ ở All games, không về nhầm thẻ cùng game ở "Game hay nhất"
    const z = zoomEl(gid), a = (seen(inAside) && inAside) || (seen(inCm) && inCm) || (seen(inTop) && inTop) || (seen(inAll) && inAll) || document.querySelector(`.tb-grid a.tb-gcard[data-id="${gid}"]`) || document.querySelector(`a.tb-gcard[data-id="${gid}"]`);
    const end = zoomKill, v = zoomVeil();
    z.getAnimations({ subtree: true }).forEach(x => x.cancel());
    if (v) v.getAnimations().forEach(x => x.cancel());
    z.querySelectorAll(".tb-zfly").forEach(x => x.remove());
    if (!a) { if (v) v.remove(); z.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: "forwards" }).onfinish = end; return; }
    a.getAnimations().forEach(x => x.cancel()); delete a.dataset.going;
    const img = a.querySelector("img"); if (img) img.loading = "eager";
    const c = a.getBoundingClientRect(), hh = (document.getElementById("tb-header") || {}).offsetHeight || 0;
    if (c.top < hh || c.bottom > innerHeight) a.scrollIntoView({ block: "center", inline: "center" });
    else if (c.left < 0 || c.right > innerWidth) a.scrollIntoView({ block: "nearest", inline: "center" });   // lá băng chuyền nằm ngoài khung ngang (trang chủ tải mới, băng chuyền về lá đầu): trượt ngang cho lá hiện ra   // thẻ đang khuất (trang tải mới ở đầu trang...): đưa ra giữa, màn còn phủ nên không thấy nhảy
    document.body.classList.add("tb-starting");
    const g = zoomGeo(z, a), opt = { duration: ZOOM_MS, easing: ZOOM_EASE, fill: "forwards" };
    g.logo.style.visibility = "hidden";
    // tới 80% khung đã về đúng ô thẻ, 20% cuối mờ dần để lộ thẻ thật (có tên, mô tả) bên dưới
    const zan = z.animate([{ clipPath: g.clipFull, opacity: 1, easing: ZOOM_EASE }, { clipPath: g.clipCard, opacity: 1, offset: .8 }, { clipPath: g.clipCard, opacity: 0 }], Object.assign({}, opt, { easing: "linear" }));
    if (v) v.animate([{ opacity: 1, easing: "ease-in-out" }, { opacity: 0, offset: .8 }, { opacity: 0 }], { duration: ZOOM_MS, easing: "linear", fill: "forwards" });   // trang chủ hiện lại hẳn trước lúc khung chạm thẻ
    zoomFly(z, g, g.lr, g.art, g.lrad, `${g.artRad}px`, LOGO_SH, NO_SH, Object.assign({}, opt, { duration: ZOOM_MS * .8 }));
    z.querySelectorAll(".tb-start-name, .tb-start-btns").forEach(el => el.animate(FADE_OUT, Object.assign({}, opt, { easing: "linear" })));
    zan.finished.then(end, end);
  }

  /* Thẻ game ở trang chủ (chủ game yêu cầu 29/11/2026): bấm thì phát tiếng gameclick, thẻ thu nhỏ một chút (GCARD_MS), rồi thẻ nở thành màn bắt đầu
     (zoomOpen ở trên) rồi mới chuyển trang. Ctrl/Cmd/Shift/Alt + bấm (mở tab mới) thì để trình duyệt tự xử lý. Quay lại bằng nút Back (trang lấy từ bfcache)
     thì trả thẻ về cỡ cũ, hoặc chạy hiệu ứng thu về nếu rời game từ màn bắt đầu. */
  const GCARD_MS = 170;
  window.addEventListener("click", e => {
    if (!e.isTrusted || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target.closest && e.target.closest("a.tb-gcard, a.tb-logo"); if (!a || !a.href) return;   // logo Twistboard trên thanh đầu trang cũng vậy (chủ game yêu cầu 29/11/2026)
    e.preventDefault(); e.stopImmediatePropagation();
    if (a.dataset.going) return;
    a.dataset.going = "1";
    playUi("game", .8);
    const gid = a.classList.contains("tb-gcard") ? a.dataset.id : "", zoom = !!(gid && liveGame(gid) && !noMotion());
    if (zoom) { const l = document.createElement("link"); l.rel = "prefetch"; l.href = a.href; document.head.appendChild(l); }   // tải trước trang game trong lúc chạy hiệu ứng
    try {
      // logo Twistboard: không có hiệu ứng (chủ game báo nhún bị giật, bảo tắt 29/11/2026), chỉ kêu tiếng và chờ GCARD_MS cho tiếng kịp phát
      if (!a.classList.contains("tb-logo")) a.animate([{ scale: "1" }, { scale: ".94" }], { duration: GCARD_MS, easing: "cubic-bezier(.3,.7,.4,1)", fill: "forwards" });
    } catch (err) {}
    setTimeout(() => {
      if (!zoom) {
        // logo Twistboard trong trang game, vào game từ trang chủ: quay lại đúng trang chủ cũ (giữ vị trí cuộn + danh mục) như nút Thoát (chủ game yêu cầu 29/11/2026)
        if (a.classList.contains("tb-logo") && headerOpt.page !== "home" && cameFromHome()) history.back(); else location.href = a.href;
        return;
      }
      try { sessionStorage.setItem(HOME_POS, JSON.stringify({ y: scrollY, cat: homeState.cat, id: gid })); } catch (err) {}
      try { try { sessionStorage.setItem("tb.zsrc", a.closest(".tb-aside") ? "aside" : a.closest(".tb-cm") ? "cm" : a.closest(".tb-top") ? "top" : "grid"); } catch (e) {} zoomOpen(a, gid, () => { zoomSet({ id: gid, dir: "in" }); location.href = a.href; }); }
      catch (err) { console.error(err); location.href = a.href; }
    }, GCARD_MS + 20);
  }, true);
  window.addEventListener("pageshow", e => {
    const v = headerOpt.page === "home" ? zoomGet("out") : null;
    if (e.persisted) document.querySelectorAll("a.tb-gcard, a.tb-logo").forEach(a => { delete a.dataset.going; a.getAnimations().forEach(x => x.cancel()); });
    if (v && liveGame(v.id) && !noMotion()) {
      zoomSet(null);
      zoomEl(v.id);   // bfcache: màn phủ còn nguyên từ lúc vào game; thiếu thì dựng ngay, trước khung hình đầu
      const p = homePos(); if (!e.persisted && p) window.scrollTo(0, p.y);   // trang chủ tải lại: cuộn về chỗ cũ (màn còn phủ nên không thấy)
      requestAnimationFrame(() => {
        try { zoomClose(v.id); }
        catch (err) { console.error(err); zoomKill(); }
      });
    } else if (headerOpt.page === "home") {   // quay lại trang chủ khi đang giữa ván: bỏ màn phủ cũ, không chạy hiệu ứng
      zoomSet(null);
      if (document.getElementById("tb-zoom")) zoomKill();
    }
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
      if (t && !t.disabled) {
        popOpener = { el: t, rect: t.getBoundingClientRect(), t: performance.now() };   // popOpener: popup mở ra từ nút này (popWatch bên dưới)
        const pm = (t.id === "modeStart" || t.id === "pkModeStart") && innerWidth > 720 && t.closest(".modal, .pk-modal");
        if (pm && popIsOpen(pm)) popHoldStart(pm, t); else t.click();
      }
    }, FLICK_MS);
  }, true);

  /* Popup phóng to từ nút đã bấm, đóng thì thu về nút đó (chủ game yêu cầu 29/11/2026; chỉ máy tính > 720px, điện thoại popup là màn toàn trang;
     mọi popup .modal / .pk-modal / .tb-umod của mọi game, game mới không phải làm gì). POP_MS 300 ms.
     - Nút: xử lý nhún ở trên ghi popOpener (nút + vị trí lúc chạy việc). Popup nào hiện ra trong 400 ms sau đó thì thẻ popup phóng từ nút
       (dời tâm + thu nhỏ bằng bề ngang nút, mờ -> rõ), nền tối hiện dần. Popup tự bật lên không do bấm nút (hết ván, online) thì hiện như cũ.
     - Đóng: popup thật ẩn ngay (game không phải chờ), hiệu ứng chạy trên bản sao ([data-tb-ghost], không bấm được) thu về nút đã mở nó
       nếu nút còn thấy trên màn (vd. về lại màn bắt đầu), không thì thu nhỏ tại chỗ rồi mờ đi.
     - Đổi từ popup này sang popup khác trong cùng một lần bấm: popup cũ tắt ngay, popup mới phóng từ nút. Ngược lại (popup con đóng, popup
       cha hiện lại, vd. Luật chơi mở từ bảng Ván mới): popup con thu về nút trong popup cha, popup cha hiện ngay. */
  const POP_MS = 300, POP_SEL = ".modal, .pk-modal, .tb-umod";
  const POP_IN = "cubic-bezier(.2,.8,.25,1)", POP_OUTE = "cubic-bezier(.45,0,.6,1)";
  let popOpener = null;
  const POP_FROM = new WeakMap(), POP_SCROLL = new WeakMap();
  const popCardOf = m => m.querySelector(":scope > .card, :scope > .tb-ucard");
  const popIsOpen = m => !m.hidden && !m.hasAttribute("data-tb-ghost") && m.isConnected && getComputedStyle(m).display !== "none";
  const popOpenNow = () => new Set([...document.querySelectorAll(POP_SEL)].filter(popIsOpen));
  const clearBg = c => c.replace(/rgba?\(([^)]*)\)/, (_, v) => { const p = v.split(","); return `rgba(${p[0]},${p[1]},${p[2]},0)`; });
  function popVisible(el) {
    if (!el || !el.isConnected) return null;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth && getComputedStyle(el).visibility !== "hidden" ? r : null;
  }
  const toRect = (c, r) => {   // transform đưa thẻ (ô c) về tâm ô r, bề ngang bằng r
    const s = Math.max(.04, Math.min(1, r.width / c.width));
    return `translate(${(r.left + r.width / 2) - (c.left + c.width / 2)}px, ${(r.top + r.height / 2) - (c.top + c.height / 2)}px) scale(${s})`;
  };
  function popOpen(m, r) {
    const card = popCardOf(m); if (!card) return;
    const c = card.getBoundingClientRect(); if (!c.width) return;
    card.animate([{ transform: toRect(c, r), opacity: 0, easing: POP_IN }, { opacity: 1, offset: .35 }, { transform: "none", opacity: 1 }], { duration: POP_MS, easing: "linear" });
    const bg = getComputedStyle(m).backgroundColor;
    if (bg && bg !== "transparent") m.animate([{ backgroundColor: clearBg(bg) }, { backgroundColor: bg }], { duration: POP_MS, easing: "ease-out" });
  }
  function popClose(m, el, oa) {
    const card0 = popCardOf(m); if (!card0) return;
    const g = m.cloneNode(true);
    if (oa && "class" in oa) { if (oa.class == null) g.removeAttribute("class"); else g.setAttribute("class", oa.class); }
    if (oa && "style" in oa) { if (oa.style == null) g.removeAttribute("style"); else g.setAttribute("style", oa.style); }
    g.hidden = false; g.setAttribute("data-tb-ghost", ""); g.setAttribute("aria-hidden", "true"); g.inert = true; g.style.pointerEvents = "none"; g.style.animation = "none";
    if (m.isConnected) m.after(g); else document.body.appendChild(g);
    if (getComputedStyle(g).display === "none") { g.remove(); return; }
    const gc = popCardOf(g); gc.scrollTop = POP_SCROLL.get(card0) || 0;   // giữ chỗ đang cuộn (popup thật đã ẩn nên không đọc được nữa)
    const c = gc.getBoundingClientRect(), r = popVisible(el);
    gc.animate([{ transform: "none", opacity: 1, easing: POP_OUTE }, { opacity: 1, offset: .6 }, { transform: r ? toRect(c, r) : "scale(.85)", opacity: 0 }], { duration: POP_MS, easing: "linear", fill: "forwards" });
    const bg = getComputedStyle(g).backgroundColor;
    const a = g.animate([{ backgroundColor: bg }, { backgroundColor: clearBg(bg) }], { duration: POP_MS, easing: "ease-in", fill: "forwards" });
    a.finished.then(() => g.remove(), () => g.remove());
  }
  /* Nút "Bắt đầu ván mới" (#modeStart mọi game, #pkModeStart game đố) trên máy tính: popup thu nhỏ trước (POP_MS), xong mới chạy việc của nút, để hiệu ứng mở ván
     (chia bài, xếp quân...) bắt đầu sau khi popup đã tắt hẳn (chủ game yêu cầu 29/11/2026; trước đây ván chạy ngay lúc popup còn đang thu).
     Trong lúc chờ popup thật chỉ bị ẩn bằng visibility (game vẫn đọc được lựa chọn), bản sao chạy hiệu ứng thu. Game bấm xong mà vẫn giữ
     popup (vd. báo lỗi mã phòng) thì popup hiện lại. */
  const POP_SKIP = new WeakSet();
  function popHoldStart(m, btn) {
    try { popClose(m, POP_FROM.get(m), null); } catch (e) { console.error(e); }
    POP_SKIP.add(m); m.style.visibility = "hidden";
    setTimeout(() => {
      m.style.visibility = "";
      if (popOpener) popOpener.t = performance.now();   // popup mở tiếp theo (vd. phòng online) phóng từ chỗ nút này
      if (btn.isConnected && !btn.disabled) btn.click();
      if (popIsOpen(m)) POP_SKIP.delete(m);
    }, POP_MS);
  }
  document.addEventListener("scroll", e => { const t = e.target; if (t && t.closest && t.closest(POP_SEL)) POP_SCROLL.set(t, t.scrollTop); }, true);
  function popWatch() {
    let openSet = popOpenNow();
    new MutationObserver(ms => {
      let hit = false; const old = new Map();
      for (const m of ms) {
        const t = m.target;
        if (m.type === "attributes") {
          if (!(t.matches && t.matches(POP_SEL)) || t.hasAttribute("data-tb-ghost")) continue;
          hit = true;
          let r = old.get(t); if (!r) old.set(t, r = {});
          if (!(m.attributeName in r)) r[m.attributeName] = m.oldValue;
        } else if (!hit) {
          for (const n of [...m.addedNodes, ...m.removedNodes]) if (n.nodeType === 1 && !n.hasAttribute("data-tb-ghost") && (n.matches(POP_SEL) || n.querySelector(POP_SEL))) { hit = true; break; }
        }
      }
      if (!hit) return;
      const now = popOpenNow(), opened = [...now].filter(m => !openSet.has(m)), closed = [...openSet].filter(m => !now.has(m));
      openSet = now;
      if (innerWidth <= 720 || (!opened.length && !closed.length)) return;
      const o = popOpener && performance.now() - popOpener.t < 400 ? popOpener : null;
      const backTo = new Set();
      const closing = closed.map(m => { const f = POP_FROM.get(m), back = f && opened.find(x => x.contains(f)); if (back) backTo.add(back); return { m, f, back: !!back }; });
      for (const c of closing) if (POP_SKIP.has(c.m)) POP_SKIP.delete(c.m); else if (c.back || !opened.length) { try { popClose(c.m, c.f, old.get(c.m)); } catch (e) { console.error(e); } }
      for (const m of opened) {
        if (backTo.has(m)) continue;   // popup cha hiện lại: giữ nút đã mở nó từ trước
        if (!o || m.contains(o.el)) { POP_FROM.delete(m); continue; }
        POP_FROM.set(m, o.el); popOpener = null;
        try { popOpen(m, o.rect); } catch (e) { console.error(e); }
      }
    }).observe(document.body, { subtree: true, childList: true, attributes: true, attributeOldValue: true, attributeFilter: ["hidden", "class", "style"] });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", popWatch); else popWatch();
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", uiAudio); else uiAudio();

  /* Âm thanh dạng file dùng chung (chủ game gửi 11/2026): chip = đặt chip (cược, ante), pot = đẩy hết chip vào pot, check = gõ bàn khi check.
     File gốc ở tools/sfx/*.mp3, đóng gói thành assets/sfx.js (base64, `node tools/build-sfx.js`) và nạp bằng thẻ <script> lúc game gọi
     TB.preloadSfx, nên chạy được cả khi mở game trực tiếp bằng file:// (trình duyệt chặn fetch file mp3 khi mở như vậy; lỗi chủ game đã gặp).
     TB.playSfx(ac, tên, lúc) phát và trả true; chưa nạp xong thì trả false để game phát tiếng tổng hợp thay.
     skip: bỏ khoảng lặng đầu file để tiếng khớp đúng lúc chip chạm chỗ; vol: file chuẩn hoá tới 0 dB nên hạ xuống cho cân với tiếng khác. */
  const SFX_FILES = { chip: { skip: .022, vol: .4 }, pot: { skip: .028, vol: .4 }, check: { skip: 0, vol: 1 }, dice: { skip: 0, vol: 1 }, hit: { skip: 0, vol: .9 }, place: { skip: 0, vol: .9 }, take: { skip: 0, vol: .45 }, fold: { skip: 0, vol: .8 } };   // fold: ai đó bỏ bài (mọi game poker; "freesound_community-carddrop2", chỉ lấy tiếng thả lá thứ hai từ 0,34 giây (chủ game chỉ vạch đỏ trên sóng âm), còn ~0,09 giây, mono 32 kHz 64 kbps)   // take: nhấc 1 lá chuyển giữa các cột (Solitaire; "oxidvideos-taking-playing-card-2", bỏ 0,2 giây im đầu, cắt 0,24 giây, nâng âm lượng vì file gốc nhỏ)   // place: đặt 1 lá xuống (Solitaire đi bài, lên ô đích; "oxidvideos-placing-playing-card", cắt 0,24 giây, mono 32 kHz 64 kbps)   // hit: lật 1 lá từ chồng úp (Solitaire rút bài, Hit Stay lấy lá; chủ game gửi "hit card.mp3" 2/12/2026, cắt 0,3 giây, mono 32 kHz 64 kbps)   // check: 2 tiếng gõ bàn (cắt từ file 3 tiếng chủ game gửi); dice: lắc xúc xắc ~2,3 giây (Poker Xúc Xắc, chủ game gửi 28/11/2026)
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

  /* Màu thanh thời gian lượt đi: chuyển dần từ xanh lá (--tb-green, còn đủ giờ) qua vàng/cam về đỏ (#e5453b, hết giờ) theo phần thời gian
     còn lại f (0..1) (chủ game yêu cầu 29/11/2026; trước đây xanh rồi nhảy thẳng sang đỏ lúc còn ít giây). Trộn trong không gian oklch. Trình duyệt không hỗ trợ color-mix thì trả "" (game giữ màu cũ theo class .low).
     Dùng: bar.style.background = TB.timeColor(left / total). Đang dùng ở Cờ Ca-rô Mù, Sliding Tic Tac Toe, Wall Go / Wall Go II. */
  const TIME_MIX = !!(window.CSS && CSS.supports && CSS.supports("color", "color-mix(in oklch, red 50%, blue)"));
  const timeColor = f => {   // 3 mốc: xanh lá (đủ giờ) -> vàng --tb-yellow (còn nửa) -> đỏ (hết giờ); trộn thẳng xanh với đỏ thì giữa chừng ra màu nâu xỉn
    if (!TIME_MIX) return "";
    f = Math.max(0, Math.min(1, f));
    return f >= .5 ? `color-mix(in oklch, var(--tb-green) ${Math.round((f - .5) * 200)}%, var(--tb-yellow))` : `color-mix(in oklch, var(--tb-yellow) ${Math.round(f * 200)}%, #e5453b)`;
  };

  /* Trang chủ không cho phóng to/thu nhỏ trên điện thoại (chủ game yêu cầu 29/11/2026). Chrome Android: maximum-scale=1 trong viewport của index.html
     + touch-action pan-x pan-y (platform.css). Safari iPhone bỏ qua cả hai (vì trợ năng) nên chặn thêm cử chỉ chụm: gesturestart/gesturechange
     (chỉ Safari có) và touchmove nhiều ngón. Chỉ trang chủ; trong game vẫn chụm phóng to được như trước. */
  function noPinch() {
    const stop = e => { if (e.cancelable) e.preventDefault(); };
    for (const t of ["gesturestart", "gesturechange", "gestureend"]) document.addEventListener(t, stop, { passive: false });
    document.addEventListener("touchmove", e => { if (e.touches && e.touches.length > 1) stop(e); }, { passive: false });
  }

  document.documentElement.lang = LANG;
  window.TB = {
    timeColor,
    closeX, paintCredits, subParen, getName, setName, getAvatar, setAvatar, avatar, cleanName, cleanAv, esc, vsBar, vsFit, NAME_MAX,
    me: () => ({ name: USER.name, av: USER.av }), onUser: cb => userListeners.push(cb), onTheme: cb => themeListeners.push(cb), get dark() { return SET.dark; }, openUser, closeUser, userOpen,
    preloadSfx, playSfx, mountStart, showStart, hideStart, startOpen,
    get lang() { return LANG; }, setLang, onLang: cb => listeners.push(cb), t, GAMES, ROOT,
    mountHeader,
    mountHome() { document.body.classList.add("tb-home"); noPinch(); snowSync(); renderHome(document.getElementById("tb-main")); footer(true); },
    mountSoon(id) { renderSoon(document.getElementById("tb-main"), id); footer(); },
  };
})();
