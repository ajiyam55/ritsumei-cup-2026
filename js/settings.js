// 大会設定の読み込み(全ページ共通)
// documents/settings.txt(静的ファイル)を読むだけで、Apps Script(API)は使いません。
// ファイルが無い・壊れているときは、下の DEFAULTS(初期値)で動きます。
// 設定の作り方は管理者ページの「大会設定」タブを見てください。
// ※ 応募の表示/非表示は、サイト公開後に切り替えたいので、このファイルではなくAPI(管理者ページの
//    「大会設定」→「公開・表示の管理」)に保存されています。data-show-if="entryOpen" の要素は、
//    下の loadFlags() がAPIから読んで出し入れします(読めないときは隠したままです)。
(function () {
  var SETTINGS_PATH = "documents/settings.txt"; // 設定ファイルの場所(変わったらここだけ直す)

  var ROUND_KEYS = ["1回戦", "2回戦", "3回戦", "4回戦", "5回戦", "準々決勝", "準決勝", "最終戦"];
  var DEFAULTS = {
    eventDate: "2026-12-05", // 開催日(YYYY-MM-DD)
    edition: 17,             // 第何回(「今年で17回目」などの表示に使う)。書かなければ 開催年−2009 で自動
    courts: 3,               // コート数(2 または 3)
    mode: "league",          // "league" = リーグ戦→トーナメント / "tournamentOnly" = リーグ無し(出場者を手で決めたトーナメントだけ)
    apiUrl: "",              // API(Apps Script のウェブアプリURL。次の試合・呼び出し・トーナメント表など全部これ1つ)
    entryFormUrl: "",        // 応募フォーム(Googleフォーム)のURL
    rules: null,             // ルール説明(null = index.html に直接書いた文章のまま)。形は normalize() を見る
    wins: { "1回戦": 1, "2回戦": 2, "3回戦": 2, "4回戦": 2, "5回戦": 2, "準々決勝": 2, "準決勝": 2, "最終戦": 2 }
  };
  var FALLBACK_WINS = 2; // 設定に無い回戦は、この本数先取

  function clone(value) { return JSON.parse(JSON.stringify(value)); }

  // ルール説明。書かれていなければ null(index.html の文章をそのまま使う)
  //   intro: 最初の文章(1行=1段落) / heading: 変更点の見出し / changes: 変更点(1行=1項目)
  //   どれも **太字**、[改行] が使える。「第31回」「2026年大会」などの年や回も、ここに直接書く(自動では変わらない)
  function normalizeRules(raw) {
    if (!raw || typeof raw !== "object") return null;
    function lines(list, max) {
      var out = [];
      if (Array.isArray(list)) list.slice(0, 50).forEach(function (item) {
        if (typeof item === "string" && item.trim()) out.push(item.trim().slice(0, max));
      });
      return out;
    }
    return {
      intro: lines(raw.intro, 300),
      heading: typeof raw.heading === "string" ? raw.heading.trim().slice(0, 200) : "",
      changes: lines(raw.changes, 500)
    };
  }

  // 変な値が入っていても、使える値だけを取り出す
  function normalize(raw) {
    var out = clone(DEFAULTS);
    if (!raw || typeof raw !== "object") return out;
    if (typeof raw.eventDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(raw.eventDate)) {
      out.eventDate = raw.eventDate;
    }
    out.edition = Number(out.eventDate.slice(0, 4)) - 2009; // 書いてなければ開催年から自動(2026年=17回目)
    var edition = Number(raw.edition);
    if (Number.isInteger(edition) && edition >= 1 && edition <= 999) out.edition = edition;
    if (typeof raw.apiUrl === "string" && /^https:\/\/script\.google\.com\/\S+$/.test(raw.apiUrl.trim())) out.apiUrl = raw.apiUrl.trim();
    if (typeof raw.entryFormUrl === "string" && /^https?:\/\/\S+$/.test(raw.entryFormUrl.trim())) out.entryFormUrl = raw.entryFormUrl.trim();
    out.rules = normalizeRules(raw.rules);
    if (raw.mode === "league" || raw.mode === "tournamentOnly") out.mode = raw.mode;
    var courts = Number(raw.courts);
    if (courts === 2 || courts === 3) out.courts = courts;
    if (raw.wins && typeof raw.wins === "object") {
      ROUND_KEYS.forEach(function (key) {
        var wins = Number(raw.wins[key]);
        if (Number.isInteger(wins) && wins >= 0 && wins <= 9 /* 0 = その回戦は使わない(なし) */) out.wins[key] = wins;
      });
    }
    return out;
  }

  var WEEKDAYS = ["日", "月", "火", "水", "木", "金", "土"];

  // 開催日を表示用の文字にする。style: "dot" → 2026.12.5(土) / "long" → 2026年12月5日（土） / "year" → 2026 / "edition" → 17(第何回か)
  function formatDate(iso, style) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || "");
    if (!m) return "";
    var y = Number(m[1]), mo = Number(m[2]), d = Number(m[3]);
    var date = new Date(y, mo - 1, d); // 端末のタイムゾーンのまま扱う(日付がずれない)
    if (date.getMonth() !== mo - 1) return ""; // 2月30日などは無効
    var wd = WEEKDAYS[date.getDay()];
    if (style === "dot") return y + "." + mo + "." + d + "(" + wd + ")";
    if (style === "long") return y + "年" + mo + "月" + d + "日（" + wd + "）";
    if (style === "year") return String(y);
    if (style === "edition") return String(y - 2009); // 第何回か(2026年=17回目)
    return "";
  }

  function escapeText(text) {
    return String(text).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  // 文章を安全にHTMLへ。**太字** と [改行] だけ使える
  function richText(text) {
    return escapeText(text).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>").replace(/\[改行\]/g, "<br>");
  }

  // <div id="rules-dynamic"> の中身を、settings.txt の rules から作る。rules が無いときは何もしない(HTMLの文章のまま)
  // 一番下の注意書きは、毎年同じなのでここに固定で入れてある
  var RULES_NOTICE = "※ 予告なくルール・内容の変更がある場合がございます。予めご了承下さい。";
  function renderRules(settings) {
    var host = document.getElementById("rules-dynamic");
    var rules = settings.rules;
    if (!host || !rules) return;
    var html = rules.intro.map(function (line) { return "<p>" + richText(line) + "</p>"; }).join("");
    if (rules.heading) html += "<h3>" + richText(rules.heading) + "</h3>";
    if (rules.changes.length) {
      html += "<ul>" + rules.changes.map(function (item) { return "<li>" + richText(item) + "</li>"; }).join("") + "</ul>";
    }
    html += "<h4>" + escapeText(RULES_NOTICE) + "</h4>";
    host.innerHTML = html;
  }

  // 座席表が「準備中」のとき、data-seats-link の付いたリンクを押せなくして文字を変える(APIの seatsVisible。大会設定で切り替え)
  function applySeats(seatsVisible) {
    if (seatsVisible) return;
    var links = document.querySelectorAll("[data-seats-link]");
    for (var i = 0; i < links.length; i++) {
      links[i].removeAttribute("href");
      links[i].removeAttribute("target");
      links[i].style.opacity = "0.55";
      links[i].style.pointerEvents = "none";
      links[i].style.cursor = "default";
      var label = links[i].querySelector(".text");
      if (label) label.textContent = "座席表は準備中です";
    }
  }

  // <span data-setting="date-dot"></span> のような目印のある場所に、設定の値を入れる
  function applyToPage(settings) {
    renderRules(settings);
    // ページのタイトル・画像の説明に入っている「立命杯2026」の年は、開催日の年に自動で合わせる
    var yearText = formatDate(settings.eventDate, "year");
    if (yearText) {
      var yearPattern = /(立命杯\s?)20\d\d/;
      if (yearPattern.test(document.title)) document.title = document.title.replace(yearPattern, "$1" + yearText);
      var imgs = document.querySelectorAll("img[alt]");
      for (var k = 0; k < imgs.length; k++) {
        var alt = imgs[k].getAttribute("alt");
        if (yearPattern.test(alt)) imgs[k].setAttribute("alt", alt.replace(yearPattern, "$1" + yearText));
      }
    }
    // data-href-setting="entryFormUrl" の付いたリンクは、設定のURLに差し替える
    var links = document.querySelectorAll("[data-href-setting]");
    for (var h = 0; h < links.length; h++) {
      var url = settings[links[h].getAttribute("data-href-setting")];
      if (url) links[h].setAttribute("href", url);
    }
    // data-show-mode="league" の要素は、リーグ戦ありの年だけ表示(tournamentOnly の年は隠す)。"tournamentOnly" ならその逆
    var modeNodes = document.querySelectorAll("[data-show-mode]");
    for (var k = 0; k < modeNodes.length; k++) {
      if (modeNodes[k].getAttribute("data-show-mode") !== settings.mode) modeNodes[k].style.display = "none";
    }
    var nodes = document.querySelectorAll("[data-setting]");
    for (var i = 0; i < nodes.length; i++) {
      var key = nodes[i].getAttribute("data-setting");
      var text = "";
      if (key === "date-dot") text = formatDate(settings.eventDate, "dot");
      else if (key === "date-long") text = formatDate(settings.eventDate, "long");
      else if (key === "year") text = formatDate(settings.eventDate, "year");
      else if (key === "edition") text = String(settings.edition);
      if (text) nodes[i].textContent = text;
    }
  }

  // 前回読んだ公開設定(flags)をブラウザに覚えておき、次に開いたときはまずそれで表示する(読み込み待ちのちらつきを防ぐ)。
  // 本物の値がAPIから届いたら、すぐに上書きする。覚えておくのは、同じAPIのURLのものだけ(30日まで)。
  var FLAGS_CACHE_KEY = "rrst-flags";
  var FLAGS_CACHE_MAX_AGE = 30 * 24 * 60 * 60 * 1000;
  function readFlagsCache(apiUrl) {
    try {
      var saved = JSON.parse(localStorage.getItem(FLAGS_CACHE_KEY) || "null");
      if (saved && saved.api === apiUrl && saved.flags && typeof saved.t === "number" && Date.now() - saved.t < FLAGS_CACHE_MAX_AGE) return saved.flags;
    } catch (ignore) { /* 使えないブラウザ(プライベート表示など)では覚えない */ }
    return null;
  }
  function writeFlagsCache(apiUrl, flags) {
    try { localStorage.setItem(FLAGS_CACHE_KEY, JSON.stringify({ api: apiUrl, t: Date.now(), flags: flags })); } catch (ignore) { /* 覚えられなくても動く */ }
  }

  // data-show-if="entryOpen" の付いた要素(HTMLには display:none を付けておく)を、公開設定に合わせて出し入れする。
  // そういう要素があるページだけ、軽いAPI(mode=flags。シートは読まない)を1回呼ぶ。
  function loadFlags(settings) {
    var shows = document.querySelectorAll("[data-show-if]");
    var needsFlags = shows.length || document.querySelector("[data-seats-link], [data-needs-flags]");
    if (!needsFlags || !settings.apiUrl) return;
    function apply(flags) {
      applySeats(flags && flags.seatsVisible === true); // 読めない・未設定のときは準備中
      for (var j = 0; j < shows.length; j++) {
        shows[j].style.display = flags && flags[shows[j].getAttribute("data-show-if")] === true ? "" : "none";
      }
    }
    var cached = readFlagsCache(settings.apiUrl);
    if (cached) { window.RRST_FLAGS_CACHED = cached; apply(cached); } // 先に前回の状態で表示
    var url = settings.apiUrl + (settings.apiUrl.indexOf("?") >= 0 ? "&" : "?") + "mode=flags";
    window.RRST_FLAGS_READY = fetch(url)
      .then(function (res) { return res.json(); })
      .then(function (flags) {
        window.RRST_FLAGS = flags || {};
        apply(flags);
        if (flags && typeof flags === "object" && !flags.error) writeFlagsCache(settings.apiUrl, flags);
      })
      .catch(function (err) { console.warn("公開設定(flags)を読めなかったので、前回の状態(なければ非表示)のままです:", err); });
  }

  window.RRST_DEFAULT_SETTINGS = clone(DEFAULTS);
  window.RRST_ROUND_KEYS = ROUND_KEYS.slice();
  window.RRST_FALLBACK_WINS = FALLBACK_WINS;
  window.RRST_normalizeSettings = normalize;
  window.RRST_formatDate = formatDate;
  window.RRST_SETTINGS = clone(DEFAULTS); // 読み込みが終わるまでは初期値
  window.RRST_SETTINGS_LOADED = false;

  // 読み込み完了で解決される。失敗しても必ず(初期値で)解決するので、待っていてもページは止まらない
  window.RRST_SETTINGS_READY = fetch(SETTINGS_PATH, { cache: "no-cache" })
    .then(function (res) {
      if (!res.ok) throw new Error("HTTP " + res.status);
      return res.text();
    })
    .then(function (text) {
      window.RRST_SETTINGS = normalize(JSON.parse(text.replace(/^\uFEFF/, "")));
      window.RRST_SETTINGS_LOADED = true; // settings.txt を読めた
    })
    .catch(function (err) {
      console.warn("settings.txt を読めなかったので初期値で動きます:", err);
    })
    .then(function () {
      var run = function () { applyToPage(window.RRST_SETTINGS); loadFlags(window.RRST_SETTINGS); };
      if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", run);
      } else {
        run();
      }
      return window.RRST_SETTINGS;
    });
})();
