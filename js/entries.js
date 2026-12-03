// 出場機体一覧: CSVファイル1つを読み込んで、index.html の <div id="entry-list"> に表で表示する。
// CSVは同じサイト内の静的ファイルを読むだけなので、Apps Script(API)は使わない。
// 列(あるものだけ表示): コート, ブロック, 機体番号, 機体名, フリガナ, 操縦者名, 所属, 試合番号(見出しが「試合」で始まる列・「2戦目」「2試合目」のような列・そのすぐ右の見出しが空の列は、1つの欄に並べて表示)。意気込みは表示しない
//   ・1行目が見出し(上の名前)なら、列の順番が違っても自動で合わせる
//   ・見出しが無ければ、上の順番どおりとして読む
//   ・文字コードはUTF-8でもExcel標準のShift_JISでも自動判定。"..." で囲んだ項目内のカンマ・改行もOK
//   ・CSVが無い/空のときは、セクションごと非表示
(function () {
  // ===== 設定 =====
  const CSV_PATH = "documents/entries.csv"; // CSVの場所(index.htmlからの相対パス。変わったらここだけ直す)
  const MOBILE_TABLE_WIDTH_PX = 640;        // スマホでの表の幅(枠より広いと横スクロール)
  const FRAME_MAX_HEIGHT = "75vh";          // 枠の高さ
  // =================

  const FIELDS = [
    { key: "num", label: "出場番号", names: ["機体番号", "出場番号", "番号", "No", "No.", "ナンバー"] },
    { key: "robot", label: "出場機体", names: ["機体名", "出場機体", "機体"] },
    { key: "kana", label: "フリガナ", names: ["出場機体のフリガナ", "機体のフリガナ", "機体名フリガナ", "フリガナ", "ふりがな", "ヨミ"] },
    { key: "pilot", label: "操縦者名", names: ["操縦者名", "操縦者", "操縦者氏名", "名前", "氏名"] },
    { key: "team", label: "所属団体", names: ["所属団体", "所属", "団体", "チーム"] },
    { key: "msg", label: "意気込み", names: ["意気込み", "コメント", "一言"] },
    { key: "court", label: "コート", names: ["コート名", "コート", "出場コート"] },
    { key: "block", label: "ブロック", names: ["ブロック", "ブロック番号", "リーグ"] },
    { key: "match", label: "試合番号", names: ["試合番号", "試合", "第一試合", "初戦"] } // 「試合」で始まる列は全部使う
  ];

  const root = document.getElementById("entry-list");
  if (!root) return;
  const section = root.closest("section") || root;
  section.hidden = true;

  const style = document.createElement("style");
  style.textContent = `
    .entries-frame{max-height:${FRAME_MAX_HEIGHT};overflow:auto;overscroll-behavior:contain;border:1px solid #d4cdd0;border-radius:10px;background:#fff;-webkit-overflow-scrolling:touch}
    .entries-frame:focus-visible{outline:2px solid #7b1e24}
    .entries-table{--ez:1;border-collapse:collapse;width:max(100%,calc(${MOBILE_TABLE_WIDTH_PX}px * var(--ez)));font-size:calc(.9rem * var(--ez));line-height:1.5}
    .entries-table th,.entries-table td{padding:.55em .65em;border-bottom:1px solid #eee;text-align:left;vertical-align:top;overflow-wrap:anywhere}
    .entries-table thead th{position:sticky;top:0;background:#f4f0ee;color:#7b1e24;z-index:1;white-space:nowrap}
    .entries-table td.num{font-weight:bold;white-space:nowrap;text-align:center}
    .entries-table .kana{display:block;font-size:.72rem;color:#777176}
    .entries-table .robot{font-weight:bold}
    .entries-table .robotcol{min-width:18em}
    .entries-table td.msg{white-space:pre-wrap}
    @media (max-width:767px){
      .entries-table td.team{white-space:nowrap;overflow-wrap:normal}
    }
    .entries-table .match-sep{display:inline-block;margin:0 .5em;color:#a89fa3}
    .entries-table tbody tr.grp-start:not(:first-child) td{border-top:2px solid #b8aab0}
    .entries-table td.blk{border-right:1px solid #d4cdd0}
    .entries-table .narrow{width:1%;white-space:nowrap;text-align:center}
    /* トーナメント進出者: 行を薄い黄色にして、機体番号の前にオレンジの二重丸をつける */
    .entries-table tbody tr.qualified td{background:#fff8d6}
    /* 印は、番号と同じ文字(◯)として入れる。番号と同じ大きさで拡大・縮小され、縦位置も文字なので番号と同じになる */
    .qual-mark{color:#ee7d00;font-weight:bold;font-size:.9em;margin-right:.4em}
    /* 棄権: 行を薄い灰色にして、機体番号の前に灰色の「棄」(小さめ。番号の高さの真ん中に合わせる) */
    .entries-table tbody tr.withdrawn td{background:#eeeeee}
    .qual-mark.withdraw-mark{color:#8a8a8a;font-size:.7em;vertical-align:.15em;margin-right:.6em}
    .entries-legend{display:flex;flex-wrap:wrap;align-items:center;margin:0 0 6px;font-size:.8rem;line-height:1.4;color:#555}
    .entries-legend .qual-mark{flex:none;margin:0 .3em 0 0}
    @media (min-width:768px){
      .entries-frame{overflow-x:hidden}
      .entries-table{width:100%}
    }
    .entries-table.wide{width:max(100%,calc(${MOBILE_TABLE_WIDTH_PX + 60}px * var(--ez)))}
    .entries-head{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:0 0 8px}
    .entries-head h2{margin:0}
    .entries-head .entries-zoom{margin:0}
    .entries-zoom{display:flex;align-items:center;justify-content:flex-end;gap:6px;margin:0 0 6px;font-size:.8rem;color:#555}
    .entries-zoom button{min-width:38px;height:32px;padding:0 10px;border:1px solid #c9c0c3;border-radius:8px;background:#fff;color:#7b1e24;font:inherit;font-weight:bold;font-size:1rem;line-height:1;cursor:pointer}
    .entries-zoom button:disabled{opacity:.35;cursor:default}
    .entries-zoom .zoom-label{min-width:3.2em;text-align:center}
    @media (min-width:768px){
      .entries-table.wide{width:100%}
      .entries-zoom{display:none}
      .entries-table{--ez:1!important;font-size:.9rem}
    }
  `;
  style.textContent += "#entries[hidden]{display:none!important}";
  document.head.appendChild(style);

  // バイト列 → 文字列(UTF-8として読めなければShift_JIS)
  function decode(buffer) {
    try {
      return new TextDecoder("utf-8", { fatal: true }).decode(buffer).replace(/^﻿/, "");
    } catch (e) {
      return new TextDecoder("shift_jis").decode(buffer);
    }
  }

  // CSV解析("..."内のカンマ・改行・"" に対応)
  function parseCsv(text) {
    const rows = [];
    let row = [], cell = "", inQuotes = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (inQuotes) {
        if (c === '"') {
          if (text[i + 1] === '"') { cell += '"'; i++; } else inQuotes = false;
        } else cell += c;
      } else if (c === '"') inQuotes = true;
      else if (c === ",") { row.push(cell); cell = ""; }
      else if (c === "\n" || c === "\r") {
        if (c === "\r" && text[i + 1] === "\n") i++;
        row.push(cell); cell = "";
        rows.push(row); row = [];
      } else cell += c;
    }
    if (cell !== "" || row.length) { row.push(cell); rows.push(row); }
    return rows.filter((r) => r.some((v) => v.trim() !== ""));
  }

  // 見出し行から「どの列が何か」を決める。見出しが無ければ既定の順番。
  function mapColumns(rows) {
    const norm = (s) => s.trim().replace(/\s+/g, "");
    const head = rows[0].map(norm);
    const map = {};
    FIELDS.forEach((f) => {
      const idx = head.findIndex((h) => f.names.map(norm).includes(h));
      if (idx >= 0) map[f.key] = idx;
    });
    // 「試合」で始まる見出しの列と、そのすぐ右にある見出しが空の列は、まとめて1つの「試合番号」欄にする
    const matchCols = [];
    const matchNames = FIELDS.find((f) => f.key === "match").names.map(norm);
    head.forEach((h, i) => {
      if (h.startsWith("試合") || /^[0-9０-９]+(戦目|試合目)$/.test(h) || matchNames.includes(h)) {
        matchCols.push(i);
        for (let j = i + 1; j < head.length && head[j] === ""; j++) matchCols.push(j);
      }
    });
    if (matchCols.length) map.match = matchCols[0];
    if (Object.keys(map).length >= 2) return { map, body: rows.slice(1), matchCols, matchHeads: [] }; // 見出しあり
    const fallback = {};
    FIELDS.forEach((f, i) => { fallback[f.key] = i; });
    return { map: fallback, body: rows, matchCols: [], matchHeads: [] };
  }

  function td(className, text) {
    const el = document.createElement("td");
    if (className) el.className = className;
    el.textContent = text;
    return el;
  }

  function render(rows) {
    const { map, body, matchCols, matchHeads } = mapColumns(rows);
    const get = (r, key) => (map[key] === undefined ? "" : (r[map[key]] || "").trim());
    const items = body.map((r) => ({
      num: get(r, "num"), robot: get(r, "robot"), kana: get(r, "kana"),
      pilot: get(r, "pilot"), team: get(r, "team"), msg: get(r, "msg"),
      court: get(r, "court"), block: get(r, "block"), match: get(r, "match"),
      matches: matchCols.map((i) => (r[i] || "").trim()).filter((v) => v !== "")
    })).filter((it) => it.num || it.robot || it.pilot);
    if (items.length === 0) return;

    // 出場番号が数字なら番号順に並べる(CSVの並びが違っても揃う)
    items.sort((a, b) => {
      const x = parseFloat(a.num), y = parseFloat(b.num);
      return Number.isNaN(x) || Number.isNaN(y) ? 0 : x - y;
    });

    // CSVに入っている列だけ表示する(例: フリガナ・操縦者・意気込みが空なら列ごと出さない)
    const has = (key) => items.some((it) => it[key] !== "");
    const showKana = has("kana"), showPilot = has("pilot"), showTeam = has("team"), showMsg = false, showNum = has("num"); // 意気込みは表示しない
    const showCourt = has("court"), showBlock = has("block");
    // コートとブロックは、どちらかが変わった行にだけ出す(同じブロックの2行目・3行目は空白)
    let prevCourt = null, prevBlock = null;
    items.forEach((it) => {
      const same = it.court === prevCourt && it.block === prevBlock;
      it.courtShown = same ? "" : it.court;
      it.blockShown = it.block;
      it.groupStart = !same;
      prevCourt = it.court; prevBlock = it.block;
    });
    const showMatch = items.some((it) => it.matches.length > 0);

    const table = document.createElement("table");
    table.className = "entries-table" + (showCourt || showBlock || showMatch ? " wide" : "");
    const thead = document.createElement("thead");
    const hr = document.createElement("tr");
    const heads = [];
    if (showCourt) heads.push("コート");
    if (showBlock) heads.push("ブロック");
    if (showNum) heads.push("機体番号");
    heads.push("機体名");
    if (showPilot) heads.push("操縦者名");
    if (showTeam) heads.push("所属");
    if (showMatch) heads.push("試合番号");
    if (showMsg) heads.push("意気込み");
    heads.forEach((t) => {
      const th = document.createElement("th");
      if (t === "コート" || t === "ブロック" || t === "機体番号" || t === "試合番号") th.className = "narrow";
      if (t === "機体名") th.className = "robotcol";
      th.textContent = t;
      hr.appendChild(th);
    });
    thead.appendChild(hr);
    table.appendChild(thead);

    const tbody = document.createElement("tbody");
    items.forEach((it) => {
      const tr = document.createElement("tr");
      if (it.groupStart) tr.className = "grp-start";
      tr.dataset.num = it.num;          // トーナメント進出者の目印をつけるときに使う
      tr.dataset.robot = it.robot;
      if (showCourt) tr.appendChild(td("narrow", it.courtShown));
      if (showBlock) tr.appendChild(td("narrow blk", it.blockShown));
      if (showNum) tr.appendChild(td("num narrow", it.num));
      const robotCell = document.createElement("td");
      robotCell.className = "robotcol";
      if (showKana && it.kana) {
        const k = document.createElement("span");
        k.className = "kana";
        k.textContent = it.kana;
        robotCell.appendChild(k);
      }
      const r = document.createElement("span");
      r.className = "robot";
      r.textContent = it.robot;
      robotCell.appendChild(r);
      tr.appendChild(robotCell);
      if (showPilot) tr.appendChild(td("", it.pilot));
      if (showTeam) tr.appendChild(td("team", it.team));
      if (showMatch) {
        // 2つあるときは「3 ｜ 12」のように、区切りの左右に余白をあけて並べる
        const matchTd = document.createElement("td");
        matchTd.className = "narrow";
        it.matches.forEach((v, i) => {
          if (i) {
            const sep = document.createElement("span");
            sep.className = "match-sep";
            sep.textContent = "｜";
            matchTd.appendChild(sep);
          }
          matchTd.appendChild(document.createTextNode(v));
        });
        tr.appendChild(matchTd);
      }
      if (showMsg) tr.appendChild(td("msg", it.msg));
      tbody.appendChild(tr);
    });
    table.appendChild(tbody);

    // スマホ用の拡大・縮小ボタン(まとめて見たいときは縮小、読みたいときは拡大)
    // 表示の倍率(%)。100% = 実際の 0.85 倍(最初の大きさ)。55% まで縮小、150% まで拡大できる
    const ZOOM_PERCENTS = [55, 65, 75, 85, 100, 125, 150];
    const ZOOM_BASE = 0.85;
    let zoomIndex = ZOOM_PERCENTS.indexOf(100); // 最初は100%
    const zoomBar = document.createElement("div");
    zoomBar.className = "entries-zoom";
    const zoomOut = document.createElement("button");
    zoomOut.type = "button"; zoomOut.textContent = "－"; zoomOut.setAttribute("aria-label", "縮小");
    const zoomLabel = document.createElement("span");
    zoomLabel.className = "zoom-label";
    const zoomIn = document.createElement("button");
    zoomIn.type = "button"; zoomIn.textContent = "＋"; zoomIn.setAttribute("aria-label", "拡大");
    function applyZoom() {
      table.style.setProperty("--ez", String(ZOOM_PERCENTS[zoomIndex] / 100 * ZOOM_BASE));
      zoomLabel.textContent = ZOOM_PERCENTS[zoomIndex] + "%";
      zoomOut.disabled = zoomIndex === 0;
      zoomIn.disabled = zoomIndex === ZOOM_PERCENTS.length - 1;
    }
    zoomOut.addEventListener("click", () => { if (zoomIndex > 0) { zoomIndex--; applyZoom(); } });
    zoomIn.addEventListener("click", () => { if (zoomIndex < ZOOM_PERCENTS.length - 1) { zoomIndex++; applyZoom(); } });
    zoomBar.append(zoomOut, zoomLabel, zoomIn);
    applyZoom();
    // 見出し「出場機体」と同じ行(同じ高さ)の右端にボタンを置く。見出しが見つからなければ表の上に置く
    const heading = section.querySelector("h2");
    if (heading && heading.parentNode === section) {
      const headRow = document.createElement("div");
      headRow.className = "entries-head";
      heading.parentNode.insertBefore(headRow, heading);
      headRow.append(heading, zoomBar);
    } else {
      root.appendChild(zoomBar);
    }

    const frame = document.createElement("div");
    frame.className = "entries-frame";
    frame.tabIndex = 0;
    frame.setAttribute("role", "region");
    frame.setAttribute("aria-label", "出場機体一覧");
    frame.appendChild(table);
    root.appendChild(frame);
    section.hidden = false;
    markQualifiers(table, frame);
  }

  // トーナメント進出者に目印をつける。進出者の一覧はAPI(mode=qualifiers。シートの出場者の列だけを読む軽いもの)から
  // 取るので、表は先に出しておき、取れたら後から色をつける。取れなかったとき(APIが未設定など)は何もしない。
  function markQualifiers(table, frame) {
    let LEGEND_TEXT = "トーナメント進出"; // リーグ無しの年は、設定の読み込み後に「勝ち残り」へ変わる
    // 説明は、色がつく前(試合が始まる前)から出しておく
    const legend = document.createElement("p");
    legend.className = "entries-legend";
    legend.innerHTML = '<span class="qual-mark">◯</span><span class="legend-text"></span>';
    const legendText = legend.querySelector(".legend-text");
    legendText.textContent = "= " + LEGEND_TEXT;
    if (frame.parentNode) frame.parentNode.insertBefore(legend, frame);
    Promise.resolve(window.RRST_SETTINGS_READY).then(() => {
      if (window.RRST_SETTINGS.mode === "tournamentOnly") {
        LEGEND_TEXT = "勝ち残り";
        legendText.textContent = "= " + LEGEND_TEXT;
      }
    });
    // 棄権した機体。行を灰色にして「棄」の印をつける。進出の印がついていたら外す
    function setWithdrawnRow(tr) {
      if (tr.classList.contains("withdrawn")) return false;
      tr.classList.remove("qualified");
      tr.classList.add("withdrawn");
      const numTd = tr.querySelector("td.num");
      if (numTd) {
        const old = numTd.querySelector(".qual-mark");
        if (old) old.remove();
        const mark = document.createElement("span");
        mark.className = "qual-mark withdraw-mark";
        mark.textContent = "棄";
        mark.title = "棄権";
        numTd.insertBefore(mark, numTd.firstChild);
      }
      return true;
    }

    function showWithdrawLegend() {
      if (!legend.querySelector(".legend-withdraw")) {
        legend.insertAdjacentHTML("beforeend", '<span class="legend-withdraw" style="display:inline-flex;align-items:center;margin-left:1.2em"><span class="qual-mark withdraw-mark" style="margin-right:.3em">棄</span>= 棄権</span>');
      }
    }

    // 大会設定で入力した番号(API)
    function markWithdrawn(numbers) {
      const set = new Set(numbers.map((n) => String(n).trim()).filter(Boolean));
      let found = 0;
      table.querySelectorAll("tbody tr").forEach((tr) => {
        const num = (tr.dataset.num || "").trim();
        if (!num || !set.has(num)) return;
        setWithdrawnRow(tr);
        found += 1;
      });
      if (found) showWithdrawLegend();
    }

    Promise.resolve(window.RRST_SETTINGS_READY).then(() => {
      const api = window.RRST_SETTINGS && window.RRST_SETTINGS.apiUrl;
      if (!api) return null;
      // リーグ無しの年(mode: tournamentOnly)は全員が出場者なので、「負けていない人」だけに色をつける
      const aliveOnly = window.RRST_SETTINGS.mode === "tournamentOnly";
      return fetch(api + (api.indexOf("?") >= 0 ? "&" : "?") + "mode=qualifiers" + (aliveOnly ? "&alive=1" : "")).then((res) => res.json());
    }).then((data) => {
      if (!data) return;
      markWithdrawn(Array.isArray(data.withdrawn) ? data.withdrawn : []);
      if (!Array.isArray(data.entrants)) return;
      const numbers = new Set(data.entrants.map((e) => String(e.number || "").trim()).filter(Boolean));
      const names = new Set(data.entrants.map((e) => String(e.name || "").trim()).filter(Boolean));
      let count = 0;
      table.querySelectorAll("tbody tr").forEach((tr) => {
        const num = (tr.dataset.num || "").trim();
        const hit = (num && numbers.has(num)) || (!num && names.has((tr.dataset.robot || "").trim()));
        if (!hit || tr.classList.contains("withdrawn")) return; // 棄権の機体には進出の印はつけない
        count += 1;
        tr.classList.add("qualified");
        const numTd = tr.querySelector("td.num");
        if (numTd) {
          const mark = document.createElement("span");
          mark.className = "qual-mark";
          mark.textContent = "◯";
          mark.title = LEGEND_TEXT;
          numTd.insertBefore(mark, numTd.firstChild);
        }
      });
    }).catch((err) => console.warn("トーナメント進出者を読めませんでした(色はつきません):", err));
  }

  fetch(CSV_PATH, { cache: "no-cache" }) // 更新したら次回表示で反映(変更なしなら再ダウンロードしない)
    .then((res) => { if (!res.ok) throw new Error("HTTP " + res.status); return res.arrayBuffer(); })
    .then((buf) => {
      const rows = parseCsv(decode(buf));
      if (rows.length) render(rows);
    })
    .catch((err) => console.error("entries.csv の読み込みに失敗:", err));
})();