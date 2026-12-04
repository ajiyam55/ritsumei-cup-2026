const LEAGUE_SHEETS = {
  A: "Aリーグ",
  B: "Bリーグ",
  C: "Cリーグ"
};
// 出場できる人数と枠数の上限。枠128 = 7回戦(1〜5回戦・準々決勝・準決勝)まで。普段は大きくしても動作は変わらない
const MAX_PARTICIPANTS = 128;
const BRACKET_SIZE = 128;
const REPRESENTATIVE_RESULT_COLUMN = 5; // F列(「残り0試合」など)
const REPRESENTATIVE_NAME_COLUMN = 6;   // G列(代表の名前)
const REPRESENTATIVE_LABEL_COLUMN = 4;  // E列(「第Nブロック代表」の表記)。この列だけを見て判定する

// 今回のトーナメントで使わないブロック番号(シートに残っている予備・テスト用の行など)。
// 通常は下のBLOCK_COUNT_SOURCEから自動で読み取るブロック数で足りているはずだが、
// それでも取得できなかったとき(セルが空など)の保険として残しておく。
const IGNORED_BLOCK_IDS = { 14: true };

// 「機体一覧」シートに用意されている、リーグごとの試合数の自動集計セル。
// 3人total当たり総当たり3試合になる形式なので、試合数÷3 = ブロック数として、
// リーグ表の上から「その数ぶんだけ」ブロックを読み取る(ブロック14のような余りの行は
// 自動的に無視される)。
const BLOCK_COUNT_SOURCE_SHEET = "機体一覧";
// 1ブロック(総当たり)の試合数。3人の総当たり = 3試合。ブロック数 = 試合数 ÷ この値。
const MATCHES_PER_BLOCK = 3;
// 1機体が出る試合の数の上限。「機体一覧」の試合番号の列(試合番号・2戦目・3戦目…)を
// 左から最大この数だけ読む。使っていない列(空白)は無視されるので、今は2戦目までで問題ない。
const MAX_MATCHES_PER_ROBOT = 5;
// 今まで通り固定で読む試合番号の列(E列・F列 = 0始まりで4と5)。見出しで見つかった列は、これに足される。
const LEGACY_MATCH_COLUMNS = [4, 5];

// 出場者の取得元。このシートがあって、リーグ(A/B/C)の列が見つかればこちらを使い、
// 無ければ従来どおり「Aリーグ」などのシートから代表を読む。
//   1行目: 見出し(A / B / C をそれぞれの名前の列に書く。右隣の列にそのコートの人数(ブロック数)を
//          「14」「14人」のように書く。それより後ろの枠は使わない。書かなければ全部使う。
//          「全42試合」のように試合数で書いても読める(÷3で人数にする))
//   2行目以降の右隣の列: 「残り3試合」などの備考
//   A列   : 枠の番号(1,2,3…)。空欄や数字でなければ上から順に番号を振る
//   名前の列: 出場者の名前。「第3ブロック代表」のような名前や「未定」は代表未定の枠、
//            空欄・「-」・#N/A などは枠なしとして扱う
//   ・名前の列が「第3ブロック代表」のままで、右隣に名前があれば、右隣を出場者の名前として使う
//   ・その2つ右の列の見出しが「機体番号」なら、そこから機体番号を読む(無ければ「機体一覧」から名前で探す)
// ブロックを使わず、トーナメントだけやるときは、ここに名前を並べるだけでよい。
const ENTRANT_SHEET_NAME = "トーナメント出場者";
// true のとき、「機体一覧」にブロック数(試合数)があれば、それより後ろの枠は使わない(今年の余り行の対策)。
// ブロックなしで使う年は false にする。
const LIMIT_ENTRANTS_BY_BLOCK_COUNT = true;
const BLOCK_COUNT_SOURCE_CELLS = { A: "G2", B: "H2", C: "I2" };
// true  : 上のセルに「人数(ブロック数)」がそのまま入っている(試合数÷3をセル側で計算済み)
// false : 上のセルに「試合数」が入っている(こちらで ÷ MATCHES_PER_BLOCK して人数にする)
const BLOCK_COUNT_CELLS_HOLD_PEOPLE = true;
const SCORE_SHEET_NAME = "FinalTournament";
// トーナメントの並び(誰がどの枠か)を手で入れ替えたときの保存先。PropertiesServiceに保存するので、
// スプレッドシート側には何も残らない。形: { "A": [ブロック番号 or null, ...(枠の順)], ... }
const BRACKET_LAYOUT_PROPERTY = "bracketLayout";
// 更新のたびに1行ずつ追記していく記録用シート(動画編集などの後作業で、
// 「何時何分にどのスコアが入ったか」を振り返れるようにするための履歴)。
// FinalTournament シートは保存のたびに書き換わるが、こちらは追記のみで消さない。
const HISTORY_SHEET_NAME = "更新履歴";
const HISTORY_HEADERS = [
  "保存日時", "league", "round", "match",
  "redNumber", "redName", "redScore",
  "blueNumber", "blueName", "blueScore", "winner"
];
// 管理画面のパスワード。必ず推測されにくいものに変更してください。
const ADMIN_TOKEN = "RRST";
// 閲覧者が多いので、同じリーグの結果は少しの間キャッシュして返す(秒)
const CACHE_SECONDS = 20;
// 「現在の試合」はcall.html/index.html/banner.htmlが頻繁にポーリングする一番アクセスが多いAPIなので、
// 短めにキャッシュしてスプレッドシートへの直接アクセス回数を減らす(秒)
const CURRENT_MATCH_CACHE_SECONDS = 10;
const CURRENT_MATCH_CACHE_KEY = "current_match";

// 「次の試合」欄の対戦カード(機体一覧シートから取ってきた名前・番号)を、
// 試合開始前・終了後は伏せられるようにするためのオン/オフ。管理者ページの
// 「呼び出し画面」タブにあるボタンで切り替える。PropertiesServiceに保存するので、
// スプレッドシート側には何も残らない。
const NEXT_MATCH_VISIBLE_PROPERTY = "nextMatchNamesVisible";
const TOURNAMENT_PUBLISHED_PROPERTY = "tournamentPublished"; // トーナメント表の公開/非公開(未設定なら非公開)
const ENTRY_OPEN_PROPERTY = "entryOpen"; // 応募の公開/非公開(未設定なら非公開)。サイト公開後に管理画面から切り替える
const SEATS_VISIBLE_PROPERTY = "seatsVisible"; // 座席表の表示/非表示(未設定なら非表示=準備中)
const WITHDRAWN_PROPERTY = "withdrawn"; // 棄権した機体番号のリスト(JSON)。出場機体の表に灰色の「棄」が出る
const MAX_WITHDRAWN = 200;
const RESULTS_PUBLISHED_PROPERTY = "resultsPublished"; // 結果発表の公開/非公開(未設定なら非公開)
const RESULTS_PROPERTY = "results";                    // 結果発表の中身(1〜3位と企業賞)をJSONで保存
const MAX_RECIPIENTS = 20; // 1つの賞の受賞者の上限
const MAX_AWARDS = 30;
const FLAGS_CACHE_KEY = "site_flags";
const FLAGS_CACHE_SECONDS = 7200; // 2時間。切り替え・結果の保存時は clearFlagsCache() で即クリアされるので反映は遅れない

// ---------------------------------------------------------------
// バナー画面(banner.html)の「試合が切り替わったタイミング」の記録
//   banner.html にはログイン画面が無く、ページのソース(token含む)が
//   誰でも見える状態なので、スコアを書き換えられる ADMIN_TOKEN とは
//   別の、ログを1行追記することしかできない控えめな合言葉を使う。
// ---------------------------------------------------------------
const MATCHLOG_SHEET_NAME = "試合記録";
const MATCHLOG_HEADERS = [
  "記録日時", "コート", "ブロック", "試合番号",
  "赤番号", "赤名前", "青番号", "青名前", "経過(分)"
];
// 経過時間(分)は、「試合記録」シートの最初の記録(=最初の試合が始まった時刻)を0分として数えます。
// 開始時刻をここに書く必要はありません。リハーサルの記録が残っていると、そこが0分になるので、
// 本番の前に「試合記録」シートの2行目以降を消してください。
// banner.html専用の、ログ追記だけができる合言葉。ADMIN_TOKENとは必ず別の値にする。
const BANNER_TOKEN = "banner-log-2026";

// スコア保存シートの列。league 列を追加して、A/B/C を別々に管理する。
const SCORE_HEADERS = [
  "league", "round", "match",
  "redNumber", "redName", "redScore",
  "blueNumber", "blueName", "blueScore",
  "winner"
];

function doGet(event) {
  const mode = event && event.parameter && event.parameter.mode;

  if (mode === "tournament") {
    return getTournamentData(event);
  }

  if (mode === "final") {
    return getFinalData();
  }

  if (mode === "flags") {
    return getSiteFlags();
  }

  if (mode === "qualifiers") {
    return getQualifiers(Boolean(event.parameter && event.parameter.alive === "1"));
  }

  if (mode === "banners") {
    return getBannerMatches(event);
  }

  if (mode === "matchlog") {
    return getMatchLog(event);
  }

  return getCurrentMatchData();
}

function normalizeLeague(value) {
  return String(value || "A").trim().toUpperCase();
}

function cacheKey(league) {
  return `tournament_${league}`;
}

function putCache(league, payload) {
  try {
    const text = JSON.stringify(payload);
    // CacheService は 1 キー 100KB まで
    if (text.length < 90000) {
      CacheService.getScriptCache().put(cacheKey(league), text, CACHE_SECONDS);
    }
  } catch (ignore) { /* キャッシュできなくても動く */ }
}

// ---------------------------------------------------------------
// 最終決戦(A・B・Cの代表3人の総当たり)のスコアと、三すくみのときの手動順位
//   FinalTournament シートに league = FINAL / PODIUM として保存する
//   FINAL : round=0, match=1..3 がスコア
//   PODIUM: round=順位(1〜3), redNumber/redName=その順位の選手
// ---------------------------------------------------------------

const FINAL_LEAGUES = ["FINAL", "PODIUM"];

function buildFinalPayload(spreadsheet) {
  const sheet = spreadsheet.getSheetByName(SCORE_SHEET_NAME);
  const rows = sheet ? readScoreRows(sheet) : [];

  return {
    generatedAt: Date.now(),
    rows: rows
      .filter(row => row.league === "FINAL")
      .map(row => ({
        match: row.match,
        redNumber: row.redNumber,
        redName: row.redName,
        redScore: row.redScore,
        blueNumber: row.blueNumber,
        blueName: row.blueName,
        blueScore: row.blueScore
      })),
    podium: rows
      .filter(row => row.league === "PODIUM")
      .map(row => ({ rank: row.round, number: row.redNumber, name: row.redName }))
  };
}

function getFinalData() {
  const cached = CacheService.getScriptCache().get(cacheKey("FINAL"));
  if (cached) {
    return ContentService.createTextOutput(cached).setMimeType(ContentService.MimeType.JSON);
  }

  const payload = buildFinalPayload(SpreadsheetApp.getActiveSpreadsheet());
  putCache("FINAL", payload);
  return jsonOutput(payload);
}

// ---------------------------------------------------------------
// バナー画面用:試合切り替えのタイミング記録(読み出し)
// ---------------------------------------------------------------

function getMatchLog(event) {
  const court = event && event.parameter && event.parameter.court
    ? String(event.parameter.court).trim().toUpperCase()
    : "";

  const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = spreadsheet.getSheetByName(MATCHLOG_SHEET_NAME);
  const rows = sheet ? readMatchLogRows(sheet) : [];
  const filtered = court ? rows.filter(row => row.court === court) : rows;

  return jsonOutput({ rows: filtered });
}

function readMatchLogRows(sheet) {
  const values = sheet.getDataRange().getDisplayValues();
  if (values.length < 2) return [];

  const headers = values[0].map(header => String(header).trim());
  return values
    .slice(1)
    .filter(row => row.some(value => String(value).trim() !== ""))
    .map(row => {
      const record = rowToObject(headers, row);
      return {
        time: record["記録日時"] || "",
        court: String(record["コート"] || "").trim().toUpperCase(),
        block: record["ブロック"] || "",
        matchNum: record["試合番号"] || "",
        redNumber: record["赤番号"] || "",
        redName: record["赤名前"] || "",
        blueNumber: record["青番号"] || "",
        blueName: record["青名前"] || "",
        elapsedMinutes: record["経過(分)"] || ""
      };
    });
}

function getTournamentData(event) {
  const league = normalizeLeague(event && event.parameter && event.parameter.league);
  if (!LEAGUE_SHEETS[league]) {
    return jsonOutput({ error: `Sheet not found for league: ${league}` });
  }

  // 公開/非公開はキャッシュに入れず、毎回いまの値を付ける
  const published = isTournamentPublished();
  const cached = CacheService.getScriptCache().get(cacheKey(league));
  if (cached) {
    try {
      const cachedPayload = JSON.parse(cached);
      cachedPayload.published = published;
      return jsonOutput(cachedPayload);
    } catch (error) {
      // 壊れたキャッシュは使わず、作り直す
    }
  }

  const payload = buildTournamentPayload(SpreadsheetApp.getActiveSpreadsheet(), league);
  if (!payload.error) putCache(league, payload);
  payload.published = published;
  return jsonOutput(payload);
}

// トーナメント進出者(出場者シートで名前が決まっている人)の一覧。出場機体の一覧(静的ファイル)で
// 色を付けるのに使う。シートは出場者の列と「機体一覧」しか読まない軽いAPIで、短くキャッシュする。
const QUALIFIERS_CACHE_KEY = "qualifiers";
const QUALIFIERS_CACHE_SECONDS = 20;

// aliveOnly=false: 「トーナメント出場者」に載っている人(=リーグ勝者)を返す。
// aliveOnly=true : 負けていない人だけを返す(リーグ無し・トーナメントだけの年に、勝ち残りに色をつける用)。
//                  「負け」= 勝敗がついた試合で勝たなかった側。まだ試合をしていない人は残っている扱い。
function getQualifiers(aliveOnly) {
  const cacheKey = aliveOnly ? QUALIFIERS_CACHE_KEY + "_alive" : QUALIFIERS_CACHE_KEY;
  const cached = CacheService.getScriptCache().get(cacheKey);
  if (cached) {
    return ContentService.createTextOutput(cached).setMimeType(ContentService.MimeType.JSON);
  }

  const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  const entrants = [];
  Object.keys(LEAGUE_SHEETS).forEach(league => {
    if (aliveOnly) {
      const result = buildTournamentPayload(spreadsheet, league);
      if (!result || result.error) return;
      const lost = {};
      const key = team => String(team.number || "") || team.name;
      result.matches.forEach(match => {
        if (!match.winner) return;
        [match.red, match.blue].forEach(team => { if (team && !team.winner) lost[key(team)] = true; });
      });
      const seen = {};
      result.matches.filter(match => match.round === 0).forEach(match => {
        [match.red, match.blue].forEach(team => {
          if (!team || team.pending || lost[key(team)] || seen[key(team)]) return;
          seen[key(team)] = true;
          entrants.push({ league, number: String(team.number || ""), name: team.name });
        });
      });
      return;
    }
    const blockCount = getBlockCountFromSource(spreadsheet, league);
    const source = readEntrantSheet(spreadsheet, league, LIMIT_ENTRANTS_BY_BLOCK_COUNT ? blockCount : null) ||
      readLeagueSheet(spreadsheet.getSheetByName(LEAGUE_SHEETS[league]), blockCount);
    if (!source) return;
    source.entrants.forEach(entrant => {
      if (entrant.pending) return; // 代表がまだ決まっていない枠は含めない
      entrants.push({ league, number: String(entrant.number || ""), name: entrant.name });
    });
  });

  // 棄権 = 大会設定で手入力した機体 + 「機体一覧」の試合番号がすべて空の機体(自動)
  const withdrawn = readWithdrawn();
  readAbsentRobots(spreadsheet).forEach(number => { if (withdrawn.indexOf(number) === -1) withdrawn.push(number); });
  const payload = { generatedAt: Date.now(), alive: Boolean(aliveOnly), entrants, withdrawn };
  try { CacheService.getScriptCache().put(cacheKey, JSON.stringify(payload), QUALIFIERS_CACHE_SECONDS); } catch (ignore) { /* キャッシュできなくても動く */ }
  return jsonOutput(payload);
}

// サイトの「公開・表示」の切り替え3つをまとめて返す(シートは読まない軽いAPI。index.html の応募表示や、
// 設定画面の「公開・表示の管理」が使う)。アクセスが多くても大丈夫なよう、短くキャッシュする。
function getSiteFlags() {
  const cached = CacheService.getScriptCache().get(FLAGS_CACHE_KEY);
  if (cached) {
    return ContentService.createTextOutput(cached).setMimeType(ContentService.MimeType.JSON);
  }
  const payload = {
    entryOpen: isEntryOpen(),
    tournamentPublished: isTournamentPublished(),
    namesVisible: isNextMatchVisible(),
    resultsPublished: isResultsPublished(),
    seatsVisible: isSeatsVisible()
  };
  // 結果発表の中身は、公開中のときだけ一緒に返す(index が1回のAPI呼び出しで済むように、ここに同梱)
  if (payload.resultsPublished) payload.results = readResults();
  try { CacheService.getScriptCache().put(FLAGS_CACHE_KEY, JSON.stringify(payload), FLAGS_CACHE_SECONDS); } catch (ignore) { /* キャッシュできなくても動く */ }
  return jsonOutput(payload);
}

function clearFlagsCache() {
  CacheService.getScriptCache().remove(FLAGS_CACHE_KEY);
}

function isEntryOpen() {
  return PropertiesService.getScriptProperties().getProperty(ENTRY_OPEN_PROPERTY) === "true"; // 一度も切り替えていないときは非公開
}

function setEntryOpen(open) {
  PropertiesService.getScriptProperties().setProperty(ENTRY_OPEN_PROPERTY, open ? "true" : "false");
  clearFlagsCache();
}

function isSeatsVisible() {
  return PropertiesService.getScriptProperties().getProperty(SEATS_VISIBLE_PROPERTY) === "true"; // 未設定なら準備中
}

function setSeatsVisible(visible) {
  PropertiesService.getScriptProperties().setProperty(SEATS_VISIBLE_PROPERTY, visible ? "true" : "false");
  clearFlagsCache();
}

// ---------------------------------------------------------------
// 結果発表(1〜3位・企業賞)。大会設定の画面から入力して、サイト(index)に出す
// ---------------------------------------------------------------

function isResultsPublished() {
  return PropertiesService.getScriptProperties().getProperty(RESULTS_PUBLISHED_PROPERTY) === "true"; // 未設定なら非公開
}

function setResultsPublished(published) {
  PropertiesService.getScriptProperties().setProperty(RESULTS_PUBLISHED_PROPERTY, published ? "true" : "false");
  clearFlagsCache();
}

function cleanText(value, max) {
  return String(value === undefined || value === null ? "" : value).trim().slice(0, max || 80);
}

// 保存してある内容を { podium: [{number,name} ×3], awards: [{title, recipients:[{number,name}…]}…] } の形で返す
// 「機体一覧」で、試合番号の列(E・F列と、見出しが「N戦目」などの列)がすべて空の機体の番号 = どの試合にも出ない=欠場。
// ほかの機体には試合番号が入っているのに、その機体だけ空のときだけ。全員が空(リーグ無しの年など)なら、誰も欠場にしない。
function readAbsentRobots(spreadsheet) {
  try {
    const sheet = spreadsheet.getSheetByName("機体一覧");
    if (!sheet) return [];
    const values = sheet.getDataRange().getValues();
    const matchColumns = findMatchColumns(values[0] || []);
    let anyHasMatch = false;
    const noMatch = [];
    values.slice(1).forEach(row => {
      const number = normalizeText(row[0]);
      const name = normalizeText(row[1]);
      if (!number && !name) return; // 空の行
      const hasMatch = matchColumns.some(column => normalizeText(row[column]) !== "");
      if (hasMatch) anyHasMatch = true;
      else if (number) noMatch.push(number);
    });
    return anyHasMatch ? noMatch : [];
  } catch (ignore) {
    return []; // 読めなくても、出場機体の表は止めない
  }
}

// 棄権した機体番号。文字列の配列で、重複なし
function readWithdrawn() {
  try {
    const list = JSON.parse(PropertiesService.getScriptProperties().getProperty(WITHDRAWN_PROPERTY) || "[]");
    return Array.isArray(list) ? list.map(item => cleanText(item, 10)).filter(Boolean) : [];
  } catch (ignore) {
    return [];
  }
}

// numbers は配列でも「3, 12 27」のような文字列でもよい(カンマ・空白・読点で区切る)
function saveWithdrawn(numbers) {
  const source = Array.isArray(numbers) ? numbers : String(numbers || "").split(/[\s,、，]+/);
  const seen = {};
  const list = [];
  source.forEach(item => {
    const number = cleanText(item, 10);
    if (number && !seen[number]) { seen[number] = true; list.push(number); }
  });
  const saved = list.slice(0, MAX_WITHDRAWN);
  PropertiesService.getScriptProperties().setProperty(WITHDRAWN_PROPERTY, JSON.stringify(saved));
  try { CacheService.getScriptCache().removeAll([QUALIFIERS_CACHE_KEY, QUALIFIERS_CACHE_KEY + "_alive"]); } catch (ignore) { /* 消せなくても20秒で切れる */ }
  return saved;
}

function readResults() {
  let stored = {};
  try { stored = JSON.parse(PropertiesService.getScriptProperties().getProperty(RESULTS_PROPERTY) || "{}") || {}; } catch (ignore) { stored = {}; }
  return normalizeResults(stored);
}

function normalizeResults(raw) {
  const podium = [0, 1, 2].map(index => {
    const item = (raw && Array.isArray(raw.podium) && raw.podium[index]) || {};
    return { number: cleanText(item.number, 10), name: cleanText(item.name, 80) };
  });
  // 賞ごとに受賞者は何人でもよい(recipients)。古い形({title, number, name})で保存されていたものも読める
  const awards = (raw && Array.isArray(raw.awards) ? raw.awards : []).slice(0, MAX_AWARDS).map(item => {
    const source = item && Array.isArray(item.recipients) ? item.recipients : [item || {}];
    const recipients = source.slice(0, MAX_RECIPIENTS)
      .map(person => ({ number: cleanText(person && person.number, 10), name: cleanText(person && person.name, 80) }))
      .filter(person => person.number || person.name);
    return { title: cleanText(item && item.title, 60), recipients };
  }).filter(item => item.title || item.recipients.length);
  return { podium, awards };
}

function saveResults(raw) {
  const results = normalizeResults(raw);
  PropertiesService.getScriptProperties().setProperty(RESULTS_PROPERTY, JSON.stringify(results));
  clearFlagsCache();
  return results;
}

// 最終決戦の結果から、1〜3位を求める(tournament.html の finalStandings と同じルール)。
//   3コート: A・B・Cの代表の総当たり。2勝=1位、1勝=2位、0勝=3位。全員1勝1敗なら、運営が決めた順位(PODIUM)を使う。
//   2コート: 決勝の勝者=1位・敗者=2位。各コートの準決勝で敗れた側どうしの3位決定戦の勝者=3位。
// まだ決まっていなければ status が "waiting"、三すくみで運営の順位が未入力なら "tie"。
function computePodium(spreadsheet) {
  const courts = Object.keys(LEAGUE_SHEETS)
    .map(league => ({ league, data: buildTournamentPayload(spreadsheet, league) }))
    .filter(court => court.data && !court.data.error);
  const qualifiers = courts.map(court => (court.data.qualifier && court.data.qualifier.name ? court.data.qualifier : null));
  if (courts.length < 2 || qualifiers.some(qualifier => !qualifier)) return { status: "waiting" };

  const finalPayload = buildFinalPayload(spreadsheet);
  const key = team => String(team.number || "") + "|" + team.name;
  const brief = team => ({ number: String(team.number || ""), name: String(team.name) });
  const empty = value => value === "" || value === null || value === undefined;

  // 保存済みのスコアで、その試合の勝者を返す(まだ・同点・対戦カードが変わっていれば null)
  function winnerOf(matchNumber, red, blue) {
    const saved = finalPayload.rows.filter(row => row.match === matchNumber)[0];
    if (!saved || saved.redName !== red.name || saved.blueName !== blue.name) return null;
    if (empty(saved.redScore) || empty(saved.blueScore)) return null;
    const redScore = Number(saved.redScore), blueScore = Number(saved.blueScore);
    if (isNaN(redScore) || isNaN(blueScore) || redScore === blueScore) return null;
    return redScore > blueScore ? red : blue;
  }

  if (courts.length === 2) {
    const first = winnerOf(1, qualifiers[0], qualifiers[1]);
    if (!first) return { status: "waiting" };
    const second = key(first) === key(qualifiers[0]) ? qualifiers[1] : qualifiers[0];
    const runnerUps = courts.map(court => {
      const finalRound = Math.log2(court.data.bracketSize || 2) - 1;
      const match = (court.data.matches || []).filter(item => item.round === finalRound)[0];
      if (!match || !match.winner) return null;
      const loser = match.red && match.red.winner ? match.blue : match.red;
      return loser && loser.name ? loser : null;
    });
    if (!runnerUps[0] || !runnerUps[1]) return { status: "waiting" };
    const third = winnerOf(2, runnerUps[0], runnerUps[1]);
    if (!third) return { status: "waiting" };
    return { status: "decided", order: [first, second, third].map(brief) };
  }

  if (courts.length !== 3) return { status: "waiting" };
  const pairs = [[qualifiers[0], qualifiers[1]], [qualifiers[1], qualifiers[2]], [qualifiers[2], qualifiers[0]]];
  const winners = pairs.map((pair, index) => winnerOf(index + 1, pair[0], pair[1]));
  if (winners.some(winner => !winner)) return { status: "waiting" };
  const wins = {};
  qualifiers.forEach(team => { wins[key(team)] = 0; });
  winners.forEach(winner => { wins[key(winner)] += 1; });
  const distinct = qualifiers.map(team => wins[key(team)]).filter((value, index, all) => all.indexOf(value) === index).length === 3;
  if (distinct) {
    return { status: "decided", order: qualifiers.slice().sort((left, right) => wins[key(right)] - wins[key(left)]).map(brief) };
  }
  // 三すくみ: 運営が決めた順位(PODIUM)を使う
  const byRank = {};
  finalPayload.podium.forEach(item => { byRank[item.rank] = item; });
  const manual = [1, 2, 3].map(rank => {
    const item = byRank[rank];
    return item && qualifiers.filter(team => key(team) === String(item.number || "") + "|" + item.name)[0];
  });
  if (manual.every(Boolean) && manual.map(key).filter((value, index, all) => all.indexOf(value) === index).length === 3) {
    return { status: "decided", order: manual.map(brief), source: "manual" };
  }
  return { status: "tie" };
}

// 機体番号から機体名を引く(「機体一覧」シートの A列=番号、B列=名前)。numbers は番号の配列
function lookupRobotNames(numbers) {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName("機体一覧");
  const names = {};
  if (!sheet) return names;
  const wanted = {};
  (Array.isArray(numbers) ? numbers : []).forEach(number => { wanted[String(number).trim()] = true; });
  sheet.getDataRange().getValues().slice(1).forEach(row => {
    const number = String(row[0]).trim();
    if (wanted[number] && !(number in names)) names[number] = String(row[1]).trim();
  });
  return names;
}

function isTournamentPublished() {
  const stored = PropertiesService.getScriptProperties().getProperty(TOURNAMENT_PUBLISHED_PROPERTY);
  return stored === "true"; // 一度も切り替えていないときは非公開
}

function setTournamentPublished(published) {
  PropertiesService.getScriptProperties().setProperty(TOURNAMENT_PUBLISHED_PROPERTY, published ? "true" : "false");
  clearFlagsCache();
}

// 「機体一覧」シートの自動集計セル(試合数)から、このリーグのブロック数を読み取る。
// 取得できない(シートが無い/セルが空・数値でない)場合はnullを返し、呼び出し側で
// 従来通りシートを上から全部スキャンする方式にフォールバックする。
function getBlockCountFromSource(spreadsheet, league) {
  const cellRef = BLOCK_COUNT_SOURCE_CELLS[league];
  if (!cellRef) return null;

  const sourceSheet = spreadsheet.getSheetByName(BLOCK_COUNT_SOURCE_SHEET);
  if (!sourceSheet) return null;

  const matchCount = Number(sourceSheet.getRange(cellRef).getValue());
  if (!Number.isFinite(matchCount) || matchCount <= 0) return null;

  return Math.floor(BLOCK_COUNT_CELLS_HOLD_PEOPLE ? matchCount : matchCount / MATCHES_PER_BLOCK);
}

function buildTournamentPayload(spreadsheet, league) {
  const sheet = spreadsheet.getSheetByName(LEAGUE_SHEETS[league]);
  const entrantSheetReady = Boolean(spreadsheet.getSheetByName(ENTRANT_SHEET_NAME));
  if (!sheet && !entrantSheetReady) {
    return { error: `Sheet not found for league: ${league}` };
  }

  // 1. リーグシートから組み合わせ(1回戦)を作る
  // ブロック数は「機体一覧」の自動集計セルを優先。取れなければ従来通りシートから判定する。
  const blockCountOverride = getBlockCountFromSource(spreadsheet, league);
  // 「トーナメント出場者」シートがあればそこから、無ければ従来のリーグシートから出場者を読む
  const diag = {};
  const source = readEntrantSheet(
    spreadsheet, league, LIMIT_ENTRANTS_BY_BLOCK_COUNT ? blockCountOverride : null, diag
  ) || readLeagueSheet(sheet, blockCountOverride);
  if (!source) {
    return { error: `出場者を読めませんでした(「${ENTRANT_SHEET_NAME}」に ${league} の列が無く、${LEAGUE_SHEETS[league]}シートも無い)` };
  }
  const result = buildBracketResult(source, getBracketLayout(league));
  if (source.sourceSheet !== ENTRANT_SHEET_NAME && diag.reason) result.entrantSheetNote = diag.reason; // 確認用: 出場者シートを使えなかった理由

  // 2. FinalTournament シートから「このリーグの」スコアだけ読む
  const scoreSheet = spreadsheet.getSheetByName(SCORE_SHEET_NAME);
  const scoreRows = scoreSheet
    ? readScoreRows(scoreSheet).filter(row => row.league === league)
    : [];

  // 3. スコアを反映して、勝者を次の試合へ自動で進める
  result.league = league;
  result.matches = applyScores(result.matches, scoreRows, result.bracketSize);
  result.qualifier = findQualifier(result.matches, result.bracketSize);
  result.generatedAt = Date.now();
  return result;
}

// ---------------------------------------------------------------
// スコア反映 + 勝ち上がり
// ---------------------------------------------------------------

function cloneTeam(team) {
  return team ? { ...team } : null;
}

// 次の試合に進めるときは、スコアと勝敗フラグを引き継がない
function advanceTeam(team) {
  const copy = { ...team };
  delete copy.score;
  delete copy.winner;
  return copy;
}

function applyScores(baseMatches, scoreRows, bracketSize) {
  const totalRounds = Math.log2(bracketSize);
  const matches = baseMatches.map(match => ({
    ...match,
    red: cloneTeam(match.red),
    blue: cloneTeam(match.blue),
    winner: false,
    bye: false
  }));

  function findMatch(round, number) {
    return matches.find(match => match.round === round && match.match === number);
  }

  // 先に、トーナメントの形だけから各試合の種類を決める。
  //   real = 2チームが戦う試合 / pass = 片方の枠が空きで、勝ち上がりをそのまま通過させる(シード)
  //   dead = 誰も来ない空きの枠(描かない)
  // 1回戦に限らず、2回戦以降でも「前の試合が片方だけ」なら pass になるので、
  // 2回戦でシード(スキップ)になる人も同じ仕組みで表せる。
  const kind = {};
  for (let round = 0; round < totalRounds; round += 1) {
    matches
      .filter(match => match.round === round)
      .forEach(match => {
        let alive;
        if (round === 0) {
          alive = (match.red ? 1 : 0) + (match.blue ? 1 : 0);
        } else {
          alive = [2 * match.match - 1, 2 * match.match]
            .filter(number => kind[`${round - 1}-${number}`] !== "dead").length;
        }
        kind[`${round}-${match.match}`] = alive === 2 ? "real" : (alive === 1 ? "pass" : "dead");
        match.bye = alive === 1;   // シード(通過)の試合。画面には描かない
        match.dead = alive === 0;  // 空き枠。画面には描かない
      });
  }

  for (let round = 0; round < totalRounds; round += 1) {
    matches
      .filter(match => match.round === round)
      .forEach(match => {
        const matchKind = kind[`${round}-${match.match}`];
        let advancing = "";

        if (matchKind === "real") {
          const hasBoth = Boolean(match.red && match.blue);
          const hasPending = Boolean(
            (match.red && match.red.pending) || (match.blue && match.blue.pending)
          );

          if (hasBoth && hasPending) {
            // 代表がまだ決まっていないブロックがある試合は、勝敗を付けない
          } else if (hasBoth) {
            const row = scoreRows.find(item =>
              item.round === match.round && item.match === match.match
            );

            // 保存時と対戦カードが変わっていたら、古いスコアは無視する
            const sameCard = row &&
              row.redName === match.red.name &&
              row.blueName === match.blue.name;

            if (sameCard) {
              match.red.score = row.redScore;
              match.blue.score = row.blueScore;
              const winnerColor = winnerFromScores(row.redScore, row.blueScore);
              if (winnerColor) {
                match.winner = true;
                match[winnerColor].winner = true;
                advancing = winnerColor;
              }
            }
          }
        } else if (matchKind === "pass") {
          // 相手のいない枠(シード)は、チームが来たらそのまま次へ進める
          const only = match.red ? "red" : (match.blue ? "blue" : "");
          if (only) {
            advancing = only;
            if (!match[only].pending) match[only].winner = true;
          }
        }

        if (advancing && round < totalRounds - 1) {
          const next = findMatch(round + 1, Math.ceil(match.match / 2));
          const slot = match.match % 2 === 1 ? "red" : "blue";
          if (next) next[slot] = advanceTeam(match[advancing]);
        }
      });
  }

  // 試合番号: シード(通過)と空き枠は数えず、1回戦から順に連番にする
  let counter = 0;
  for (let round = 0; round < totalRounds; round += 1) {
    matches
      .filter(match => match.round === round)
      .sort((left, right) => left.match - right.match)
      .forEach(match => {
        match.number = (match.bye || match.dead) ? null : (counter += 1);
      });
  }

  return matches;
}

// 決勝の勝者 = このリーグの代表
function findQualifier(matches, bracketSize) {
  const finalRound = Math.log2(bracketSize) - 1;
  const finalMatch = matches.find(match =>
    match.round === finalRound && match.match === 1
  );

  if (!finalMatch) return null;
  // 決勝が「通過」(参加が1人だけ)のときは、その人が代表
  if (finalMatch.bye) {
    const only = finalMatch.red || finalMatch.blue;
    return only && !only.pending ? advanceTeam(only) : null;
  }
  if (!finalMatch.winner) return null;
  const team = finalMatch.red && finalMatch.red.winner ? finalMatch.red : finalMatch.blue;
  return advanceTeam(team);
}

// ---------------------------------------------------------------
// 現在の試合(既存のまま)
// ---------------------------------------------------------------

// ---------------------------------------------------------------
// 現在の試合番号の自動判定
// 「まだ判定されていない試合」のうち一番小さい番号を、コートごとに選ぶ。
//  - 判定済み: リーグシートの総当たり表(C:E列のチェックボックス)の、2機体の交点のどちらかがONの試合
//  - 自動スキップ: 機体一覧でその試合番号を持つ機体が2つ未満(相手が棄権・欠場)の試合
// 判定できないとき(リーグシートがない・表が読めない)は null を返し、セルの値をそのまま使う
// ---------------------------------------------------------------

const AUTO_CURRENT_MATCH = true;

function isCheckedCell(value) {
  return value === true || normalizeText(value).toUpperCase() === "TRUE";
}

// リーグシートを読み、機体番号・名前から「ブロック番号と席(0〜2)」を引ける形にする
function readLeagueBlocks(leagueSheet) {
  const values = leagueSheet.getDataRange().getValues();
  const blocks = [];
  for (let r = 0; r < values.length; r += 1) {
    const header = (values[r] || []).slice(0, 2);
    if (!header.some(isBlockHeader)) continue;
    const players = [];
    for (let i = 0; i < MATCHES_PER_BLOCK; i += 1) {
      const row = values[r + 2 + i];
      if (!row) break;
      players.push({
        number: normalizeText(row[0]),
        name: normalizeText(row[1]),
        grid: [row[2], row[3], row[4]]
      });
    }
    if (players.length === MATCHES_PER_BLOCK) blocks.push(players);
  }
  return blocks;
}

function locateInBlocks(blocks, robot) {
  for (let b = 0; b < blocks.length; b += 1) {
    for (let p = 0; p < blocks[b].length; p += 1) {
      const player = blocks[b][p];
      if (robot.number && player.number === robot.number) return { block: b, pos: p };
    }
  }
  for (let b = 0; b < blocks.length; b += 1) {
    for (let p = 0; p < blocks[b].length; p += 1) {
      if (robot.name && blocks[b][p].name === robot.name) return { block: b, pos: p };
    }
  }
  return null;
}

function computeAutoCurrentMatches(spreadsheet, dataValues) {
  const result = { A: null, B: null, C: null };
  try {
    const matchColumns = findMatchColumns(dataValues[0] || []);
    const robots = dataValues.slice(1).map(row => ({
      number: normalizeText(row[0]),
      name: normalizeText(row[1]),
      ring: String(row[3] === undefined ? "" : row[3]).trim(),
      matches: matchColumns
        .map(column => Number(String(row[column] === undefined ? "" : row[column]).trim()))
        .filter(n => n > 0)
    })).filter(robot => robot.number || robot.name);

    Object.keys(LEAGUE_SHEETS).forEach(ring => {
      const sheet = spreadsheet.getSheetByName(LEAGUE_SHEETS[ring]);
      if (!sheet) return;
      const blocks = readLeagueBlocks(sheet);
      if (!blocks.length) return;

      const byMatch = {};
      robots.filter(robot => robot.ring === ring).forEach(robot => {
        robot.matches.forEach(n => { (byMatch[n] = byMatch[n] || []).push(robot); });
      });
      const numbers = Object.keys(byMatch).map(Number).sort((a, b) => a - b);

      let current = "";
      for (let i = 0; i < numbers.length; i += 1) {
        const pair = byMatch[numbers[i]]
          .slice()
          .sort((a, b) => Number(a.number) - Number(b.number))
          .slice(0, 2);
        if (pair.length < 2) continue; // 相手がいない試合は自動スキップ
        const first = locateInBlocks(blocks, pair[0]);
        const second = locateInBlocks(blocks, pair[1]);
        let judged = false;
        if (first && second && first.block === second.block && first.pos !== second.pos) {
          const grid = blocks[first.block];
          judged = isCheckedCell(grid[first.pos].grid[second.pos]) ||
                   isCheckedCell(grid[second.pos].grid[first.pos]);
        }
        if (!judged) { current = numbers[i]; break; }
      }
      result[ring] = current;
    });
  } catch (ignore) { /* 判定できなければセルの値をそのまま使う */ }
  return result;
}

// 自動判定の結果を「現在の試合番号」シートのB2:B4に反映(変わったときだけ書く)。戻り値は各コートの現在の試合番号
function syncCurrentMatchCells(spreadsheet, statusSheet, dataValues) {
  const cells = { A: "B2", B: "B3", C: "B4" };
  const out = {};
  const auto = AUTO_CURRENT_MATCH ? computeAutoCurrentMatches(spreadsheet, dataValues) : {};
  Object.keys(cells).forEach(ring => {
    const range = statusSheet.getRange(cells[ring]);
    const now = range.getValue();
    if (auto[ring] === null || auto[ring] === undefined) { out[ring] = now; return; }
    if (String(now) !== String(auto[ring])) range.setValue(auto[ring]);
    out[ring] = auto[ring];
  });
  return out;
}

// シートを編集したら(チェックを入れたときなど)すぐ再計算する。使えない場合でも、アクセス時に再計算される
function onEdit() {
  try {
    CacheService.getScriptCache().remove(CURRENT_MATCH_CACHE_KEY);
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const dataSheet = ss.getSheetByName("機体一覧");
    const statusSheet = ss.getSheetByName("現在の試合番号");
    if (dataSheet && statusSheet) syncCurrentMatchCells(ss, statusSheet, dataSheet.getDataRange().getValues());
  } catch (ignore) { /* 編集の邪魔をしない */ }
}

// forAdmin=true(管理者ページ用): 伏せ字にせず本当の名前を返し、キャッシュも使わない・書かない
function getCurrentMatchData(forAdmin) {
  // 100人規模が同時にポーリングしても毎回シートを読みに行かないよう、短時間キャッシュする
  const cached = forAdmin ? null : CacheService.getScriptCache().get(CURRENT_MATCH_CACHE_KEY);
  if (cached) {
    return ContentService.createTextOutput(cached).setMimeType(ContentService.MimeType.JSON);
  }

  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const dataSheet = ss.getSheetByName("機体一覧");
  const statusSheet = ss.getSheetByName("現在の試合番号");

  if (!dataSheet || !statusSheet) {
    return jsonOutput({
      error: "Missing sheet: 機体一覧 or 現在の試合番号"
    });
  }

  const values = dataSheet.getDataRange().getValues();
  const currentNow = syncCurrentMatchCells(ss, statusSheet, values);
  const currentA = currentNow.A;
  const currentB = currentNow.B;
  const currentC = currentNow.C;
  const rows = values.slice(1);

  function teamInfo(row) {
    return row
      ? { num: String(row[0]), name: String(row[1]) }
      : { num: "", name: "未設定" };
  }

  // 試合番号の列: 従来のE・F列に、見出しが「試合…」「N戦目」「N試合目」の列を足して、左から最大5つ
  const matchColumns = findMatchColumns(values[0] || []);

  function findMatch(ring, matchNumber) {
    const found = rows.filter(row => {
      const rowRing = String(row[3]).trim();
      if (rowRing !== ring) return false;
      return matchColumns.some(column => {
        const cell = String(row[column] === undefined ? "" : row[column]).trim();
        return cell !== "" && Number(cell) === matchNumber;
      });
    });

    found.sort((left, right) => left[0] - right[0]);
    return { red: teamInfo(found[0]), blue: teamInfo(found[1]) };
  }

  function trioMatchNumbers(trioIndex) {
    const base = (trioIndex - 1) * MATCHES_PER_BLOCK;
    const numbers = [];
    for (let i = 1; i <= MATCHES_PER_BLOCK; i += 1) numbers.push(base + i);
    return numbers;
  }

  function buildCourt(ring, current) {
    if (current === "" || current === null || current === undefined) {
      return {
        currentNum: "",
        matches: [],
        trioRoster: [],
        waitingRoster: [],
        waitingMatches: []
      };
    }

    const cur = Number(current);
    const trioIndex = Math.ceil(cur / MATCHES_PER_BLOCK);
    const currentNumbers = trioMatchNumbers(trioIndex);
    const nextNumbers = trioMatchNumbers(trioIndex + 1);
    const matches = currentNumbers.map(number => {
      const match = findMatch(ring, number);
      return {
        num: String(number),
        red: match.red,
        blue: match.blue,
        current: number === cur
      };
    });

    const currentMatch = matches.find(match => match.current);
    const activeNumbers = currentMatch
      ? [currentMatch.red.num, currentMatch.blue.num]
      : [];
    const trioRosterSeen = {};
    const trioRoster = [];

    matches.forEach(match => {
      [match.red, match.blue].forEach(team => {
        if (team.name && team.name !== "未設定" && !trioRosterSeen[team.num]) {
          trioRosterSeen[team.num] = true;
          trioRoster.push({
            num: team.num,
            name: team.name,
            active: activeNumbers.indexOf(team.num) !== -1
          });
        }
      });
    });

    const waitingMatches = nextNumbers.map(number => {
      const match = findMatch(ring, number);
      return { num: String(number), red: match.red, blue: match.blue };
    });
    const rosterSeen = {};
    const waitingRoster = [];

    waitingMatches.forEach(match => {
      [match.red, match.blue].forEach(team => {
        if (team.name && team.name !== "未設定" && !rosterSeen[team.num]) {
          rosterSeen[team.num] = true;
          waitingRoster.push(`${team.num}番 ${team.name}`);
        }
      });
    });

    return {
      currentNum: String(cur),
      matches,
      trioRoster,
      waitingRoster,
      waitingMatches
    };
  }

  const namesVisible = isNextMatchVisible();
  const payload = {
    namesVisible,
    courts: {
      A: redactCourtIfNeeded(buildCourt("A", currentA), namesVisible || forAdmin),
      B: redactCourtIfNeeded(buildCourt("B", currentB), namesVisible || forAdmin),
      C: redactCourtIfNeeded(buildCourt("C", currentC), namesVisible || forAdmin)
    }
  };

  if (forAdmin) return jsonOutput(payload);

  try {
    const text = JSON.stringify(payload);
    if (text.length < 90000) {
      CacheService.getScriptCache().put(CURRENT_MATCH_CACHE_KEY, text, CURRENT_MATCH_CACHE_SECONDS);
    }
  } catch (ignore) { /* キャッシュできなくても動く */ }

  return jsonOutput(payload);
}

// バナー画像づくり用: そのコートの全試合(1試合目から最後まで)の対戦カードを返す。
// 次の試合の名前を伏せる設定(namesVisible)に関係なく本当の名前を返すので、BANNER_TOKEN が合うときだけ。
// 1回呼ぶだけで全部返し、バナーページは自動更新しない(呼ぶのは、ページを開いたとき・開き直したときだけ)。
function getBannerMatches(event) {
  const params = (event && event.parameter) || {};
  if (params.token !== BANNER_TOKEN) return jsonOutput({ error: "Unauthorized" });
  const court = normalizeLeague(params.court);

  const dataSheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName("機体一覧");
  if (!dataSheet) return jsonOutput({ error: "Missing sheet: 機体一覧" });

  const values = dataSheet.getDataRange().getValues();
  const matchColumns = findMatchColumns(values[0] || []);
  const byNumber = {}; // 試合番号 => そのコートでその試合に出る機体の行
  values.slice(1).forEach(row => {
    if (String(row[3]).trim() !== court) return;
    matchColumns.forEach(column => {
      const cell = String(row[column] === undefined ? "" : row[column]).trim();
      const number = Number(cell);
      if (cell === "" || !(number >= 1)) return;
      (byNumber[number] = byNumber[number] || []).push(row);
    });
  });

  const team = row => (row ? { num: String(row[0]), name: String(row[1]) } : { num: "", name: "未設定" });
  const matches = Object.keys(byNumber).map(Number).sort((a, b) => a - b).map(number => {
    const rows = byNumber[number].sort((left, right) => left[0] - right[0]);
    return {
      num: number,
      block: Math.ceil(number / MATCHES_PER_BLOCK),
      red: team(rows[0]),
      blue: team(rows[1])
    };
  });
  return jsonOutput({ court, matches });
}

// 「機体一覧」の見出し行から、試合番号の列の位置を返す(0始まり、左から最大 MAX_MATCHES_PER_ROBOT 個)。
// 従来のE・F列は見出しに関係なく必ず読む。3戦目以降は見出しが「3戦目」「3試合目」などの列を読む。
function findMatchColumns(headerRow) {
  const columns = LEGACY_MATCH_COLUMNS.slice();
  headerRow.forEach((header, index) => {
    const text = normalizeText(header);
    if (/^試合番号/.test(text) || /^\d+(戦目|試合目)$/.test(text)) {
      if (columns.indexOf(index) === -1) columns.push(index);
    }
  });
  return columns.sort((left, right) => left - right).slice(0, MAX_MATCHES_PER_ROBOT);
}

// 機体一覧シートの値(名前・番号)だけを伏せ字にする。第Nブロック・試合番号などの
// 構造自体は変えない(「試合が始まる前と終わった後だけ名前を隠したい」という用途のため)。
function redactCourtIfNeeded(court, namesVisible) {
  if (namesVisible) return court;
  if (!court || !court.currentNum) return court;

  // 試合番号・ブロック番号・機体番号・名前は1つも返さない(hidden:true だけ。画面は線と「待機」の文字だけを出す)
  return { hidden: true, currentNum: null, matches: [], trioRoster: [], waitingRoster: [], waitingMatches: [] };
}

function isNextMatchVisible() {
  const stored = PropertiesService.getScriptProperties().getProperty(NEXT_MATCH_VISIBLE_PROPERTY);
  // 未設定のとき(まだ一度も切り替えていないとき)は、今まで通り表示する
  return stored === null ? true : stored === "true";
}

function setNextMatchVisible(visible) {
  PropertiesService.getScriptProperties().setProperty(NEXT_MATCH_VISIBLE_PROPERTY, visible ? "true" : "false");
  // 次のポーリングですぐ反映されるよう、短時間キャッシュを消しておく
  CacheService.getScriptCache().remove(CURRENT_MATCH_CACHE_KEY);
  clearFlagsCache();
}

// ---------------------------------------------------------------
// スコア保存
// ---------------------------------------------------------------

function doPost(event) {
  const lock = LockService.getScriptLock();
  let locked = false;

  try {
    const body = JSON.parse(event.postData.contents);

    // バナー画面からの「試合が切り替わった」ログは、ADMIN_TOKENとは別の
    // 控えめな合言葉で認証する(banner.htmlにはログイン画面が無いため)。
    if (body.action === "logMatch") {
      return appendMatchLog(body);
    }

    if (body.token !== ADMIN_TOKEN) {
      return jsonOutput({ error: "Unauthorized" });
    }

    // ログイン時のパスワード確認だけ
    if (body.action === "verify") {
      return jsonOutput({ ok: true });
    }

    // 管理者ページの「次の試合」: 伏せ字の設定に関係なく、いつも本当の名前を返す(ログイン必須)
    if (body.action === "getCurrentMatchAdmin") {
      return getCurrentMatchData(true);
    }

    // 「次の試合」欄の対戦カード(名前・番号)の表示/非表示切り替え
    if (body.action === "setNextMatchVisible") {
      setNextMatchVisible(Boolean(body.visible));
      return jsonOutput({ ok: true, visible: Boolean(body.visible) });
    }

    // 応募の公開/非公開
    if (body.action === "setEntryOpen") {
      setEntryOpen(Boolean(body.open));
      return jsonOutput({ ok: true, entryOpen: Boolean(body.open) });
    }

    // 座席表の表示/準備中
    if (body.action === "setSeatsVisible") {
      setSeatsVisible(Boolean(body.visible));
      return jsonOutput({ ok: true, seatsVisible: Boolean(body.visible) });
    }

    // 結果発表の公開/非公開
    if (body.action === "setResultsPublished") {
      setResultsPublished(Boolean(body.published));
      return jsonOutput({ ok: true, published: Boolean(body.published) });
    }

    // 棄権した機体の一覧(読む/保存)
    if (body.action === "getWithdrawn") {
      return jsonOutput({ ok: true, withdrawn: readWithdrawn() });
    }
    if (body.action === "setWithdrawn") {
      return jsonOutput({ ok: true, withdrawn: saveWithdrawn(body.numbers) });
    }

    // 結果発表の中身(管理画面で編集する用に、公開前でも読める)
    if (body.action === "getResults") {
      return jsonOutput({ ok: true, results: readResults() });
    }

    // 結果発表の中身を保存
    if (body.action === "setResults") {
      return jsonOutput({ ok: true, results: saveResults(body.results) });
    }

    // 最終決戦の結果から1〜3位を求める(結果発表の入力で「1〜3位を入れる」ボタンが使う)
    if (body.action === "loadPodium") {
      return jsonOutput(Object.assign({ ok: true }, computePodium(SpreadsheetApp.getActiveSpreadsheet())));
    }

    // 機体番号 → 機体名(結果発表の入力で「名前を呼び出す」ボタンが使う)
    if (body.action === "lookupRobots") {
      return jsonOutput({ ok: true, names: lookupRobotNames(body.numbers) });
    }

    // トーナメント表の公開/非公開
    if (body.action === "setTournamentPublished") {
      setTournamentPublished(Boolean(body.published));
      return jsonOutput({ ok: true, published: Boolean(body.published) });
    }

    // トーナメントの並び(誰がどの枠か)の入れ替えを保存する。layout が無ければ標準の並びに戻す。
    if (body.action === "setBracketLayout") {
      const targetLeague = normalizeLeague(body.league);
      if (!LEAGUE_SHEETS[targetLeague]) {
        return jsonOutput({ error: `Unknown league: ${targetLeague}` });
      }
      let layout = null;
      if (Array.isArray(body.layout)) {
        layout = body.layout.map(value => (value === null || value === "" ? null : Number(value)));
        const invalid = layout.length > BRACKET_SIZE ||
          layout.some(value => value !== null && !Number.isInteger(value));
        if (invalid) return jsonOutput({ error: "Invalid layout" });
      }
      setBracketLayout(targetLeague, layout);
      CacheService.getScriptCache().remove(cacheKey(targetLeague));
      const layoutPayload = buildTournamentPayload(SpreadsheetApp.getActiveSpreadsheet(), targetLeague);
      if (!layoutPayload.error) putCache(targetLeague, layoutPayload);
      return jsonOutput({ ok: true, league: targetLeague, data: layoutPayload });
    }

    // ここまでに当てはまらない action は、スコア保存として扱わずに断る
    // (古いCode.gsのままだと、新しい画面の操作がスコア保存と取り違えられるため)
    if (body.action) {
      return jsonOutput({ error: `Unknown action: ${body.action}` });
    }

    const league = normalizeLeague(body.league);
    const isFinalData = FINAL_LEAGUES.indexOf(league) !== -1;
    if (!isFinalData && !LEAGUE_SHEETS[league]) {
      return jsonOutput({ error: `Unknown league: ${league}` });
    }

    lock.waitLock(10000);
    locked = true;

    const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = spreadsheet.getSheetByName(SCORE_SHEET_NAME) ||
      spreadsheet.insertSheet(SCORE_SHEET_NAME);
    const matches = Array.isArray(body.matches) ? body.matches : [];

    writeScoreSheet(sheet, league, matches);
    appendHistory(spreadsheet, league, matches);
    SpreadsheetApp.flush();

    if (isFinalData) {
      const finalPayload = buildFinalPayload(spreadsheet);
      CacheService.getScriptCache().remove(cacheKey("FINAL"));
      putCache("FINAL", finalPayload);
      return jsonOutput({ ok: true, league, saved: matches.length, data: finalPayload });
    }

    // 保存直後の最新データを返し、閲覧側のキャッシュも入れ替える
    const payload = buildTournamentPayload(spreadsheet, league);
    CacheService.getScriptCache().remove(cacheKey(league));
    if (!payload.error) putCache(league, payload);

    return jsonOutput({ ok: true, league, saved: matches.length, data: payload });
  } catch (error) {
    return jsonOutput({ error: error.message });
  } finally {
    if (locked) lock.releaseLock();
  }
}

// バナー画面から送られてくる「試合が切り替わった」ログを1行追記する。
// ADMIN_TOKENとは別のBANNER_TOKENで認証し、スコアには一切触れない。
function appendMatchLog(body) {
  if (body.token !== BANNER_TOKEN) {
    return jsonOutput({ error: "Unauthorized" });
  }

  const lock = LockService.getScriptLock();
  let locked = false;

  try {
    lock.waitLock(10000);
    locked = true;

    const court = String(body.court || "").trim().toUpperCase();
    if (!court) return jsonOutput({ error: "court is required" });

    const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = spreadsheet.getSheetByName(MATCHLOG_SHEET_NAME) ||
      spreadsheet.insertSheet(MATCHLOG_SHEET_NAME);
    if (sheet.getLastRow() === 0) {
      sheet.getRange(1, 1, 1, MATCHLOG_HEADERS.length).setValues([MATCHLOG_HEADERS]);
    }

    // 直前の記録と同じコート・同じ試合番号なら、二重に追記しない
    // (複数タブを開いていたり、ポーリングのタイミングが重なった場合の対策)
    const lastRow = sheet.getLastRow();
    if (lastRow > 1) {
      const last = sheet.getRange(lastRow, 1, 1, MATCHLOG_HEADERS.length).getDisplayValues()[0];
      if (String(last[1]).trim().toUpperCase() === court &&
          String(last[3]).trim() === String(body.matchNum || "").trim()) {
        return jsonOutput({ ok: true, skipped: true });
      }
    }

    const now = new Date();
    const timestamp = Utilities.formatDate(now, Session.getScriptTimeZone(), "yyyy-MM-dd HH:mm:ss");
    const elapsedMinutes = elapsedMinutesSinceFirstRecord(now, sheet);

    const row = [
      timestamp,
      court,
      blankIfEmpty(body.block),
      blankIfEmpty(body.matchNum),
      blankIfEmpty(body.redNumber),
      blankIfEmpty(body.redName),
      blankIfEmpty(body.blueNumber),
      blankIfEmpty(body.blueName),
      elapsedMinutes
    ];

    sheet.getRange(sheet.getLastRow() + 1, 1, 1, MATCHLOG_HEADERS.length)
      .setNumberFormat("@")
      .setValues([row]);
    SpreadsheetApp.flush();

    return jsonOutput({ ok: true, elapsedMinutes });
  } catch (error) {
    return jsonOutput({ error: error.message });
  } finally {
    if (locked) lock.releaseLock();
  }
}

// 「試合記録」シートの最初の記録を0分とした経過分数。最初の記録のときは0。
// (追記する前に呼ぶので、シートに記録が無ければ今回が最初の記録になる)
function elapsedMinutesSinceFirstRecord(now, sheet) {
  if (sheet.getLastRow() < 2) return 0;
  const firstText = String(sheet.getRange(2, 1).getDisplayValue()).trim(); // 例: 2026-12-05 10:21:03
  const first = new Date(firstText.replace(" ", "T"));
  if (isNaN(first.getTime())) return "";
  return Math.round((now.getTime() - first.getTime()) / 60000);
}

// 保存のたびに、その時刻とスコアを履歴シートへ1行ずつ追記する(消さずに積み上げる)
function appendHistory(spreadsheet, league, matches) {
  const timestamp = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "yyyy-MM-dd HH:mm:ss");
  const rows = matches
    // 赤・青どちらのスコアも空の行(まだ何も入れていない枠)は記録しない
    .filter(match => blankIfEmpty(match.redScore) !== "" || blankIfEmpty(match.blueScore) !== "")
    .map(match => [timestamp, ...scoreRowValues(league, match)]);
  if (!rows.length) return;

  const sheet = spreadsheet.getSheetByName(HISTORY_SHEET_NAME) || spreadsheet.insertSheet(HISTORY_SHEET_NAME);
  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, HISTORY_HEADERS.length).setValues([HISTORY_HEADERS]);
  }
  sheet.getRange(sheet.getLastRow() + 1, 1, rows.length, HISTORY_HEADERS.length)
    .setNumberFormat("@")
    .setValues(rows);
}

function blankIfEmpty(value) {
  return value === undefined || value === null ? "" : String(value);
}

function scoreRowValues(league, match) {
  const redScore = blankIfEmpty(match.redScore);
  const blueScore = blankIfEmpty(match.blueScore);
  return [
    league,
    match.round,
    match.match,
    blankIfEmpty(match.redNumber),
    blankIfEmpty(match.redName),
    redScore,
    blankIfEmpty(match.blueNumber),
    blankIfEmpty(match.blueName),
    blueScore,
    winnerFromScores(redScore, blueScore)
  ];
}

// 指定リーグの行だけを置き換える(他リーグのスコアは消さない)
function writeScoreSheet(sheet, league, matches) {
  const keptRows = readScoreRows(sheet)
    .filter(row => row.league !== league)
    .map(row => scoreRowValues(row.league, row));
  const newRows = matches.map(match => scoreRowValues(league, match));
  const rows = keptRows.concat(newRows);

  sheet.clearContents();
  sheet.getRange(1, 1, 1, SCORE_HEADERS.length).setValues([SCORE_HEADERS]);
  if (rows.length) {
    // 日付などに自動変換されないよう、文字列として書き込む
    sheet.getRange(2, 1, rows.length, SCORE_HEADERS.length)
      .setNumberFormat("@")
      .setValues(rows);
  }
}

function readScoreRows(sheet) {
  const values = sheet.getDataRange().getDisplayValues();
  if (values.length < 2) return [];

  const headers = values[0].map(header => String(header).trim());
  return values
    .slice(1)
    .filter(row => row.some(value => String(value).trim() !== ""))
    .map(row => {
      const record = rowToObject(headers, row);
      return {
        // league 列が無い古いデータは A リーグ扱い(以前は A しか保存できなかったため)
        league: normalizeLeague(record.league),
        round: Number(record.round),
        match: Number(record.match),
        redNumber: record.redNumber || "",
        redName: record.redName || "",
        redScore: record.redScore || "",
        blueNumber: record.blueNumber || "",
        blueName: record.blueName || "",
        blueScore: record.blueScore || ""
      };
    });
}

function winnerFromScores(redScore, blueScore) {
  if (redScore === "" || blueScore === "") return "";
  const red = Number(redScore);
  const blue = Number(blueScore);
  if (Number.isNaN(red) || Number.isNaN(blue) || red === blue) return "";
  return red > blue ? "red" : "blue";
}

function rowToObject(headers, row) {
  return headers.reduce((record, header, index) => {
    record[header] = String(row[index] || "").trim();
    return record;
  }, {});
}

// ---------------------------------------------------------------
// リーグシートの解析
// ---------------------------------------------------------------

// 従来の取得元: 「Aリーグ」などのシートから、ブロックごとの代表を読む
function readLeagueSheet(sheet, blockCountOverride) {
  if (!sheet) return null;
  const values = sheet.getDataRange().getDisplayValues();
  const blocks = [];

  values.forEach((row, rowIndex) => {
    const blockCell = row.find(value => isBlockHeader(value));
    if (!blockCell) return;

    const blockNumber = Number(normalizeText(blockCell).match(/第(\d+)ブロック/)[1]);

    // ブロック数が「機体一覧」から分かっているときは、その数より後ろのブロックは
    // (余り・テスト用の行があっても)読み取らない。分からないときだけ従来通り
    // IGNORED_BLOCK_IDSで個別に除外する。
    if (blockCountOverride) {
      if (blockNumber > blockCountOverride) return;
    } else if (IGNORED_BLOCK_IDS[blockNumber]) {
      return; // 使わないブロックは読み取らない
    }

    const representativeRowIndex = findRepresentativeRow(values, rowIndex, blockNumber);
    const participantEnd = representativeRowIndex >= 0
      ? representativeRowIndex
      : findNextBlockRow(values, rowIndex);
    const participants = values
      .slice(rowIndex + 2, participantEnd)
      .map((participantRow, index) => participantFromRow(participantRow, index))
      .filter(Boolean)
      .slice(0, MAX_PARTICIPANTS);
    const representative = representativeRowIndex >= 0
      ? representativeFromRow(values[representativeRowIndex], blockNumber)
      : { name: "", confirmed: false };
    const winnerName = representative.name;
    const winnerCandidate = participants.find(participant => participant.name === winnerName) ||
      participantFromName(winnerName, participants);
    const winnerConfirmed = representativeRowIndex >= 0 && representative.confirmed;

    blocks.push({
      id: blockNumber,
      name: `第${blockNumber}ブロック`,
      participants,
      winnerCandidate,
      winnerConfirmed
    });
  });

  // 枠数・シードは「代表が取れた人数」ではなく「ブロック数」で決める。
  // 代表が未定のブロックも枠は確保し(pending)、後から決まっても位置がずれない。
  const blockById = {};
  blocks.forEach(block => { blockById[block.id] = block; });
  // 機体一覧から取れていればそれを正とする(シートにまだ代表行すら無いブロックも
  // 枠としては確保できる)。取れていなければ、見つかった中で一番大きいブロック番号を使う。
  // 機体一覧の数字(42試合など)が大きすぎても、リーグシートに実際にあるブロックの数を超えて枠を増やさない
  const foundMax = blocks.reduce((max, block) => Math.max(max, block.id), 0);
  const blockCount = blockCountOverride
    ? (foundMax > 0 ? Math.min(blockCountOverride, foundMax) : blockCountOverride)
    : foundMax;
  const entrants = [];
  const pendingBlocks = [];

  for (let id = 1; id <= blockCount; id += 1) {
    const block = blockById[id];
    if (block && block.winnerCandidate && block.winnerCandidate.name) {
      entrants.push({ ...block.winnerCandidate, seed: id });
    } else {
      pendingBlocks.push(id);
      entrants.push({
        number: "",
        seed: id,
        name: `第${id}ブロック代表(未定)`,
        wins: "",
        pending: true
      });
    }
  }

  return {
    sourceSheet: sheet.getName(),
    // 確認用: どのブロックから代表が取れているか
    blocks: blocks.map(block => ({
      id: block.id,
      name: block.name,
      representative: block.winnerCandidate ? block.winnerCandidate.name : "",
      confirmed: block.winnerConfirmed
    })),
    blockCount,
    pendingBlocks,
    entrants
  };
}

// 取得元(どちらでも同じ形)から、トーナメントの形(枠・1回戦の組み合わせ)を作る
//   source = { sourceSheet, blocks, blockCount, pendingBlocks, entrants }
function buildBracketResult(source, layout) {
  const entrants = source.entrants;
  const pendingBlocks = source.pendingBlocks;
  const limited = entrants.slice(0, MAX_PARTICIPANTS);
  const bracketSize = nextBracketSize(limited.length);

  // 枠の並び: 標準の並び(初期)か、手で入れ替えて保存した並び(合っているときだけ使う)
  const defaultSlots = seedEntrants(limited, bracketSize);
  const customSlots = applyBracketLayout(defaultSlots, bracketSize, layout);
  const slots = customSlots || defaultSlots;
  const seedOf = slot => (slot ? slot.seed : null);

  return {
    sourceSheet: source.sourceSheet,
    blocks: source.blocks,
    blockCount: source.blockCount,
    pendingBlocks,
    entryCount: limited.length - pendingBlocks.length,
    bracketSize,
    // 1回戦の組み合わせ。スコア反映・勝ち上がりは buildTournamentPayload で行う
    matches: buildBracketMatches(slots, bracketSize),
    layout: slots.map(seedOf),               // 今の並び(枠の順に、ブロック番号。空き枠はnull)
    defaultLayout: defaultSlots.map(seedOf), // 標準の並び
    layoutApplied: Boolean(customSlots),     // 手で入れ替えた並びを使っているか
    layoutStale: Boolean(layout) && !customSlots, // 保存済みの並びが今の人数と合わず、使えなかった
    qualifier: null
  };
}

// 新しい取得元: 「トーナメント出場者」シート。シートが無い・そのリーグの列が無い・
// 出場者が1人もいないときは null を返し、従来のリーグシートに任せる。
function readEntrantSheet(spreadsheet, league, limit, diag) {
  const note = text => { if (diag) diag.reason = text; };
  const sheet = spreadsheet.getSheetByName(ENTRANT_SHEET_NAME);
  if (!sheet) { note(`シート「${ENTRANT_SHEET_NAME}」が見つからない`); return null; }

  const values = sheet.getDataRange().getDisplayValues();

  // 見出し(上から5行以内)から、このリーグの列を探す。「A」「Aリーグ」どちらでもよい
  let headerRow = -1;
  let column = -1;
  for (let r = 0; r < Math.min(values.length, 5) && column < 0; r += 1) {
    for (let c = 0; c < values[r].length; c += 1) {
      // 「A」「Aリーグ」「Aコート」「A組」「Aブロック」「Aリーグ出場者」なども同じ見出しとして読む
      const text = normalizeText(values[r][c]).toUpperCase().replace(/(リーグ|コート|組|ブロック|出場者|出場|枠)+$/, "");
      if (text === league) { headerRow = r; column = c; break; }
    }
  }
  if (column < 0) { note(`上から5行に、${league} の見出しが見つからない`); return null; }

  // 見出しの右隣に人数(14 / 14人 / 14枠)があれば、それより後ろの枠は使わない。
  // 「全42試合」のように試合数で書いてあれば、÷ MATCHES_PER_BLOCK(42 → 14)で人数にする。
  // 書いていなければ、引数で渡された値(機体一覧のブロック数)を使う。
  const headerCount = parseCountText(values[headerRow][column + 1]);
  if (headerCount > 0) limit = headerCount;

  // 名前の列の2つ右の見出しが「機体番号」なら、その列から機体番号を読む(無ければ「機体一覧」から名前で探す)
  const numberColumn = /機体番号|番号/.test(normalizeText(values[headerRow][column + 2])) ? column + 2 : -1;

  const numberByName = robotNumbersByName(spreadsheet);
  const rows = [];
  for (let r = headerRow + 1; r < values.length; r += 1) {
    let name = String(values[r][column] || "").trim();
    if (isEmptyEntrantCell(name)) continue;
    // 名前の列が「第3ブロック代表」のままで、右隣に名前が入っているときは、右隣を出場者の名前として使う
    // (右隣が「残り3試合」「確定」などの備考や、空欄・エラーのときは、今まで通り代表未定の枠)
    const nextCell = String(values[r][column + 1] || "").trim();
    const nextIsName = Boolean(nextCell) && !isEmptyEntrantCell(nextCell) &&
      !/^残り/.test(normalizeText(nextCell)) && !isConfirmed(nextCell) &&
      !/^\d+$/.test(normalizeText(nextCell));
    const named = pendingLabelFor(name) && nextIsName;
    if (named) name = nextCell;
    // 備考の列が #N/A などのエラーの行は、その枠が使われていないという意味(例: ブロック数の少ないコートの余り行)
    const statusText = String(values[r][column + 1] || "").trim();
    if (!named && /^#/.test(statusText) && isEmptyEntrantCell(statusText)) continue;
    const seedText = column > 0 ? normalizeText(values[r][0]) : "";
    const numberText = numberColumn >= 0 ? normalizeText(values[r][numberColumn]) : "";
    rows.push({
      seed: /^\d+$/.test(seedText) ? Number(seedText) : null,
      number: /^\d+$/.test(numberText) ? numberText : "",
      name,
      status: named ? "確定" : String(values[r][column + 1] || "").trim()
    });
  }
  if (!rows.length) { note(`${league} の見出しは見つかったが、その列の下に名前が1つも無い(空欄・エラーのみ)`); return null; }

  // 枠の番号が全部そろっていて重複もないときだけ、A列の番号を使う。そうでなければ上から順に振る
  const seeds = rows.map(row => row.seed);
  const seedsUsable = seeds.every(seed => seed !== null && seed > 0) &&
    new Set(seeds).size === seeds.length;
  rows.forEach((row, index) => { row.seed = seedsUsable ? row.seed : index + 1; });

  const kept = limit ? rows.filter(row => row.seed <= limit) : rows;
  kept.sort((left, right) => left.seed - right.seed);

  const entrants = [];
  const pendingBlocks = [];
  const blocks = [];

  kept.forEach(row => {
    const pendingLabel = pendingLabelFor(row.name);
    if (pendingLabel) {
      pendingBlocks.push(row.seed);
      entrants.push({ number: "", seed: row.seed, name: pendingLabel, wins: "", pending: true });
      blocks.push({ id: row.seed, name: `第${row.seed}ブロック`, representative: "", confirmed: false });
    } else {
      entrants.push({ number: row.number || numberByName[row.name] || "", seed: row.seed, name: row.name, wins: "" });
      blocks.push({ id: row.seed, name: `第${row.seed}ブロック`, representative: row.name, confirmed: isConfirmed(row.status) });
    }
  });
  if (!entrants.length) return null;

  return {
    sourceSheet: ENTRANT_SHEET_NAME,
    blocks,
    blockCount: entrants.length,
    pendingBlocks,
    entrants
  };
}

// 見出しの横のセルから人数を読む。「14」「全14人」「14枠」「14ブロック」→ 14、「全42試合」→ 14(÷3)。読めなければ 0
function parseCountText(value) {
  const text = normalizeText(value);
  if (!text || text.length > 14) return 0; // 長い文章の中の数字は人数として読まない
  const matches = text.match(/^全?(\d+)試合$/);
  if (matches) return Math.floor(Number(matches[1]) / MATCHES_PER_BLOCK);
  // 「14」「全14人」「14名」「14枠」「14チーム」「14機体」「14ブロック」「14人分」など、数字が1つだけのもの
  const people = text.match(/^(?:全|計|合計)?(\d+)(?:人|名|枠|チーム|機体|台|ブロック)?(?:分|まで)?$/);
  if (people) return Number(people[1]);
  return 0;
}

// 空欄・「-」・#N/A などのエラー表示は「枠なし」
function isEmptyEntrantCell(name) {
  if (!name) return true;
  if (/^[-ー−―—–]+$/.test(name)) return true;
  return /^#(N\/A|REF!|VALUE!|NAME\?|DIV\/0!|NUM!|NULL!|ERROR!)/i.test(name);
}

// 「第3ブロック代表」「未定」などは、代表が決まっていない枠。表示用の名前を返す(決まっていれば空文字)
function pendingLabelFor(name) {
  const text = normalizeText(name);
  const block = text.match(/^第(\d+)ブロック代表(\(未定\))?$/);
  if (block) return `第${block[1]}ブロック代表(未定)`;
  if (text === "未定" || text.toUpperCase() === "TBD") return "未定";
  return "";
}

// 「機体一覧」から、名前 → 機体番号 の対応表を作る(出場者シートには名前しか無いため)
function robotNumbersByName(spreadsheet) {
  const map = {};
  const sheet = spreadsheet.getSheetByName(BLOCK_COUNT_SOURCE_SHEET);
  if (!sheet) return map;
  sheet.getDataRange().getDisplayValues().slice(1).forEach(row => {
    const number = String(row[0] || "").trim();
    const name = String(row[1] || "").trim();
    if (name && /^\d+$/.test(number) && !map[name]) map[name] = number;
  });
  return map;
}

function representativeFromRow(row, blockNumber) {
  // E列の表記だけを基準にする(ほかの列にたまたま同じ文字が入っていても代表とは判定しない)
  const label = `第${blockNumber}ブロック代表`;
  const labelExists = normalizeText(row[REPRESENTATIVE_LABEL_COLUMN]).includes(label);
  if (!labelExists) return { name: "", confirmed: false };

  const name = (row[REPRESENTATIVE_NAME_COLUMN] || "").trim();
  const result = (row[REPRESENTATIVE_RESULT_COLUMN] || "").trim();

  return {
    name,
    confirmed: Boolean(name) && isConfirmed(result)
  };
}

function buildBracketMatches(entrants, bracketSize) {
  const matches = [];
  for (let round = 0; round < Math.log2(bracketSize); round += 1) {
    const matchCount = bracketSize / (2 ** (round + 1));
    for (let index = 0; index < matchCount; index += 1) {
      matches.push({
        round,
        match: index + 1,
        red: round === 0 ? entrants[index * 2] || null : null,
        blue: round === 0 ? entrants[index * 2 + 1] || null : null,
        winner: false
      });
    }
  }
  return matches;
}

// 枠の数。リーグの代表(ブロック数)は2人ずつ最初の試合で必ず当たり、
// その勝者が2回戦以降のトーナメントに入る。なので「最初の試合の数」を2の累乗にそろえ、
// 足りない分は空き枠にする(空き枠の相手になった人が、2回戦でシード=スキップになる)。
// 例: 12ブロック → 最初の試合6つ → 8に切り上げ → 枠16。2試合分が空き枠なので、2回戦のシードが2人。
function nextBracketSize(entryCount) {
  const firstRoundMatches = Math.max(1, Math.ceil(entryCount / 2));
  let size = 1;
  while (size < firstRoundMatches && size * 2 < BRACKET_SIZE) size *= 2;
  return size * 2;
}

// 大会でよく使われる「1位vs最下位、2位vs下から2番目…」という標準的な配置。
// 不戦勝(シード)になる枠が、できるだけ分かれて配置されるので、
// シード(不戦勝)どうしが2回戦でいきなり当たることを避けられる。
function seedPositions(bracketSize) {
  if (bracketSize === 1) return [1];
  const prev = seedPositions(bracketSize / 2);
  const positions = [];
  prev.forEach(seed => {
    positions.push(seed);
    positions.push(bracketSize + 1 - seed);
  });
  return positions; // 添字(0始まり)がトーナメント表の枠番号、値が何番目の代表(1始まり)か
}

// 代表をブロック番号の若い順に2人ずつ組にして、最初の試合(1回戦)に当てる。
// 試合の並びは標準の配置にして、空き枠(シード)ができる試合がばらけるようにする。
function seedEntrants(entrants, bracketSize) {
  const ordered = [...entrants].sort((left, right) => {
    return Number(left.seed || 999) - Number(right.seed || 999);
  });
  const order = seedPositions(bracketSize / 2); // 何番目の組が、上から何番目の試合に入るか
  const slots = Array(bracketSize).fill(null);

  order.forEach((rank, matchIndex) => {
    slots[matchIndex * 2] = ordered[(rank - 1) * 2] || null;
    slots[matchIndex * 2 + 1] = ordered[(rank - 1) * 2 + 1] || null;
  });

  return slots;
}

// 手で入れ替えた並び(枠の順のブロック番号)が、今の代表と過不足なく合っているときだけ使う。
// ブロック数が変わった・重複があるなど、合わないときはnullを返して標準の並びに戻す。
function applyBracketLayout(defaultSlots, bracketSize, layout) {
  if (!Array.isArray(layout) || layout.length !== bracketSize) return null;
  const bySeed = {};
  defaultSlots.forEach(slot => { if (slot) bySeed[slot.seed] = slot; });

  const used = {};
  const slots = [];
  for (let index = 0; index < layout.length; index += 1) {
    const id = layout[index];
    if (id === null || id === undefined) {
      slots.push(null);
      continue;
    }
    const entrant = bySeed[id];
    if (!entrant || used[id]) return null;
    used[id] = true;
    slots.push(entrant);
  }
  if (Object.keys(used).length !== Object.keys(bySeed).length) return null;
  return slots;
}

function getBracketLayout(league) {
  try {
    const text = PropertiesService.getScriptProperties().getProperty(BRACKET_LAYOUT_PROPERTY);
    const all = text ? JSON.parse(text) : {};
    return Array.isArray(all[league]) ? all[league] : null;
  } catch (ignore) {
    return null;
  }
}

function setBracketLayout(league, layout) {
  const properties = PropertiesService.getScriptProperties();
  let all = {};
  try { all = JSON.parse(properties.getProperty(BRACKET_LAYOUT_PROPERTY) || "{}") || {}; } catch (ignore) { all = {}; }
  if (layout) all[league] = layout;
  else delete all[league];
  properties.setProperty(BRACKET_LAYOUT_PROPERTY, JSON.stringify(all));
}

// 全角数字・全角スペースなどの揺れを吸収する(「第１３ ブロック」も認識できる)
function normalizeText(value) {
  return String(value === undefined || value === null ? "" : value)
    .normalize("NFKC")
    .replace(/\s+/g, "");
}

function findRepresentativeRow(values, startIndex, blockNumber) {
  // E列の表記だけを基準にする(他の列の文字列とは照合しない)
  const label = `第${blockNumber}ブロック代表`;
  for (let rowIndex = startIndex + 1; rowIndex < values.length; rowIndex += 1) {
    if (normalizeText(values[rowIndex][REPRESENTATIVE_LABEL_COLUMN]).includes(label)) return rowIndex;
    if (rowIndex > startIndex + 1 && values[rowIndex].some(value => isBlockHeader(value))) break;
  }
  return -1;
}

function findNextBlockRow(values, startIndex) {
  for (let rowIndex = startIndex + 1; rowIndex < values.length; rowIndex += 1) {
    if (values[rowIndex].some(value => isBlockHeader(value))) return rowIndex;
  }
  return values.length;
}

function isBlockHeader(value) {
  const text = normalizeText(value);
  return /第\d+ブロック/.test(text) && !text.includes("代表");
}

function isConfirmed(value) {
  const normalized = normalizeText(value);
  return ["確定", "確定済", "TRUE", "true", "○"].includes(normalized) ||
    normalized.includes("残り0試合");
}

function participantFromRow(row, index) {
  const number = row[0].trim();
  const name = row[1].trim();
  if (!name || (number && !/^\d+$/.test(number))) return null;
  return {
    number: number || String(index + 1),
    seed: number ? Number(number) : index + 1,
    name,
    wins: row[5].trim()
  };
}

function participantFromName(name, participants) {
  if (!name) return null;
  return participants.find(participant => participant.name === name) || {
    number: "",
    seed: null,
    name,
    wins: ""
  };
}

function jsonOutput(value) {
  return ContentService
    .createTextOutput(JSON.stringify(value))
    .setMimeType(ContentService.MimeType.JSON);
}
