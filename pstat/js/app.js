(function () {
"use strict";
const BANK = Array.isArray(window.PSTAT_BANK) ? window.PSTAT_BANK : [];
const MANIFEST = window.PSTAT_SOURCE_MANIFEST || { chapters: [], sources: [], total: 0 };
const BY_ID = new Map(BANK.map(function (q) { return [q.id, q]; }));
const CH = MANIFEST.chapters || [];
const CH_BY_ID = new Map(CH.map(function (c) { return [c.id, c]; }));
const SRC = new Map((MANIFEST.sources || []).map(function (s) { return [s.id, s]; }));
const LS_KEY = "pstat_os_v1";
const DAY = 24 * 60 * 60 * 1000;
const DUE_DAYS = 2;
const EXAM_ISO = "2027-01-11T00:00:00+08:00";
const MAX_DUE = 30;
const TYPE = {
  choice: { label: "选择", short: "CHOICE", cls: "choice" },
  judge: { label: "判断", short: "TRUE/FALSE", cls: "judge" },
  multi: { label: "多选", short: "MULTI", cls: "multi" },
  fill: { label: "填空", short: "FILL", cls: "fill" },
  calc: { label: "计算", short: "CALC", cls: "calc" },
  discrimination: { label: "辨析", short: "DISCUSS", cls: "discrimination" }
};
const DIFF = { 1: "★", 2: "★★", 3: "★★★" };
const VALID_VIEWS = ["home", "basics", "practice", "worked", "papers", "types", "graph", "lab", "gallery", "wrong", "stats", "sources"];
const PAPERS = window.PSTAT_PAPERS || [];
const VIZ = window.PSTAT_VIZ || null;
const CONCEPTS = window.PSTAT_CONCEPTS || { chapters: [] };
const CONCEPT_BY_CH = new Map((CONCEPTS.chapters || []).map(function (c) { return [Number(c.ch), c]; }));
const OPT_KEYS = ["A", "B", "C", "D"];
const JUDGE_KEYS = ["✓", "✗"];

function $(id) { return document.getElementById(id); }
function esc(s) { return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }
function renderMath(el) {
  if (!el || typeof window.renderMathInElement !== "function") return;
  try {
    window.renderMathInElement(el, {
      delimiters: [{ left: "$$", right: "$$", display: true }, { left: "$", right: "$", display: false }],
      throwOnError: false,
      strict: "ignore"
    });
  } catch (e) {}
}
function pad2(n) { return n < 10 ? "0" + n : "" + n; }
function dayKey(ts) { const d = new Date(ts); return d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate()); }
function fmtDT(ts) { const d = new Date(ts); return pad2(d.getMonth() + 1) + "-" + pad2(d.getDate()) + " " + pad2(d.getHours()) + ":" + pad2(d.getMinutes()); }
function fmtClock(sec) { sec = Math.max(0, Math.floor(sec)); return pad2(Math.floor(sec / 60)) + ":" + pad2(sec % 60); }
function humanDue(ts) {
  const diff = ts - Date.now();
  if (diff <= 0) return "已到期";
  const d = Math.floor(diff / DAY);
  const h = Math.floor((diff % DAY) / 3600000);
  const m = Math.floor((diff % 3600000) / 60000);
  return (d > 0 ? d + " 天 " : "") + (h > 0 ? h + " 小时 " : "") + m + " 分";
}
function daysToExam() { return Math.max(0, Math.ceil((new Date(EXAM_ISO).getTime() - Date.now()) / DAY)); }
function shuffle(arr) { for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const t = arr[i]; arr[i] = arr[j]; arr[j] = t; } return arr; }

// ---------- state ----------
function defaultState() { return { v: 1, records: {}, stats: { answered: 0, correct: 0, days: {} }, bookmarks: {}, concepts: {}, notes: {}, settings: { dailyGoal: 20 } }; }
function normalizeState(x) {
  if (!x || typeof x !== "object" || Array.isArray(x)) return null;
  const s = defaultState();
  if (x.records && typeof x.records === "object") {
    Object.keys(x.records).forEach(function (id) {
      const r = x.records[id];
      if (!BY_ID.has(id) || !r || typeof r !== "object") return;
      s.records[id] = {
        firstAt: Number(r.firstAt) || 0, seen: Number(r.seen) || 0, right: Number(r.right) || 0,
        wrong: Number(r.wrong) || 0, streak: Number(r.streak) || 0, last: r.last === "right" ? "right" : (r.last === "wrong" ? "wrong" : null),
        lastAt: Number(r.lastAt) || 0, dueAt: Number(r.dueAt) || null, lastChoice: (typeof r.lastChoice === "number" ? r.lastChoice : null),
        masteredAt: Number(r.masteredAt) || null,
        errorTag: (typeof r.errorTag === "string" ? r.errorTag.slice(0, 20) : null)
      };
    });
  }
  if (x.stats && typeof x.stats === "object") {
    s.stats.answered = Number(x.stats.answered) || 0;
    s.stats.correct = Number(x.stats.correct) || 0;
    if (x.stats.days && typeof x.stats.days === "object") {
      Object.keys(x.stats.days).forEach(function (k) {
        const d = x.stats.days[k];
        if (/^\d{4}-\d{2}-\d{2}$/.test(k) && d && typeof d === "object") s.stats.days[k] = { n: Number(d.n) || 0, ok: Number(d.ok) || 0 };
      });
    }
  }
  if (x.bookmarks && typeof x.bookmarks === "object") Object.keys(x.bookmarks).forEach(function (id) { if (BY_ID.has(id) && x.bookmarks[id]) s.bookmarks[id] = true; });
  if (x.concepts && typeof x.concepts === "object") Object.keys(x.concepts).forEach(function (k) { if (/^[1-9]$/.test(k) && x.concepts[k]) s.concepts[k] = Number(x.concepts[k]) || 1; });
  if (x.notes && typeof x.notes === "object") Object.keys(x.notes).forEach(function (id) { if (BY_ID.has(id) && typeof x.notes[id] === "string") s.notes[id] = x.notes[id].slice(0, 5000); });
  if (x.settings && typeof x.settings === "object") {
    const g = Number(x.settings.dailyGoal);
    if ([10, 20, 30, 50].indexOf(g) >= 0) s.settings.dailyGoal = g;
  }
  return s;
}
let state = defaultState();
try { state = normalizeState(JSON.parse(localStorage.getItem(LS_KEY) || "null")) || defaultState(); } catch (e) { state = defaultState(); }
function saveState() { try { localStorage.setItem(LS_KEY, JSON.stringify(state)); } catch (e) { toast("保存失败：浏览器存储不可用", "bad"); } }
function rec(id) { return state.records[id] || null; }
function isSeen(id) { return !!state.records[id]; }
function isWrong(id) { const r = state.records[id]; return !!(r && r.last === "wrong"); }
function isDue(id) { const r = state.records[id]; return !!(r && r.last === "wrong" && r.dueAt && r.dueAt <= Date.now()); }
function isMastered(id) { const r = state.records[id]; return !!(r && r.last === "right"); }
function stateStats() {
  let seen = 0, mastered = 0, wrong = 0, due = 0;
  BANK.forEach(function (q) {
    const r = state.records[q.id];
    if (!r) return;
    seen++;
    if (r.last === "right") mastered++;
    if (r.last === "wrong") { wrong++; if (r.dueAt && r.dueAt <= Date.now()) due++; }
  });
  const answered = state.stats.answered || 0, correct = state.stats.correct || 0;
  return { total: BANK.length, seen: seen, mastered: mastered, wrong: wrong, due: due, answered: answered, correct: correct, accuracy: answered ? Math.round(correct / answered * 100) : 0 };
}
function todayInfo() { const d = state.stats.days[dayKey(Date.now())]; return d ? { n: d.n || 0, ok: d.ok || 0 } : { n: 0, ok: 0 }; }
function streakDays() {
  const days = state.stats.days || {};
  const d = new Date();
  if (!(days[dayKey(d)] && days[dayKey(d)].n > 0)) d.setDate(d.getDate() - 1);
  let n = 0;
  while (days[dayKey(d)] && days[dayKey(d)].n > 0) { n++; d.setDate(d.getDate() - 1); }
  return n;
}
function chapterStats(chId) {
  const list = BANK.filter(function (q) { return q.ch === chId; });
  const r = { total: list.length, seen: 0, mastered: 0, wrong: 0, due: 0, accuracy: 0 };
  let attempts = 0, right = 0;
  list.forEach(function (q) {
    const x = state.records[q.id];
    if (!x) return;
    r.seen++; if (x.last === "right") r.mastered++;
    if (x.last === "wrong") { r.wrong++; if (x.dueAt && x.dueAt <= Date.now()) r.due++; }
    attempts += x.seen || 0; right += x.right || 0;
  });
  r.accuracy = attempts ? Math.round(right / attempts * 100) : 0;
  r.pct = r.total ? Math.round(r.mastered / r.total * 100) : 0;
  return r;
}
const COVER = new Map();
BANK.forEach(function (q) { (q.src || []).forEach(function (sid) { if (!COVER.has(sid)) COVER.set(sid, []); COVER.get(sid).push(q.id); }); });
function chapterSources(chId) {
  const ch = CH_BY_ID.get(chId);
  if (!ch) return [];
  const scs = String(ch.src).split("+").map(Number);
  return (MANIFEST.sources || []).filter(function (s) { return scs.indexOf(s.srcCh) >= 0; });
}
function topicStats() {
  const map = new Map();
  BANK.forEach(function (q) {
    const r = state.records[q.id];
    if (!r) return;
    const k = q.topic || "未分类";
    if (!map.has(k)) map.set(k, { topic: k, seen: 0, right: 0, wrong: 0, ch: q.ch });
    const t = map.get(k);
    t.seen += r.seen || 0; t.right += r.right || 0; if (r.last === "wrong") t.wrong++;
  });
  const arr = Array.from(map.values()).map(function (t) { t.acc = t.seen ? Math.round(t.right / t.seen * 100) : 0; t.n = t.seen; return t; });
  arr.sort(function (a, b) { return a.acc - b.acc || b.n - a.n; });
  return arr;
}

// ---------- toast / modal ----------
let toastTimer = null;
function toast(msg, kind) {
  const el = $("toast");
  if (!el) return;
  el.textContent = msg;
  el.className = "toast" + (kind ? " " + kind : "");
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(function () { el.hidden = true; }, 2400);
}
let lastFocus = null;
function openModal(title, html) {
  lastFocus = document.activeElement;
  $("modalTitle").textContent = "> " + title;
  $("modalBody").innerHTML = html;
  $("modal").hidden = false;
  renderMath($("modalBody"));
  $("modalClose").focus();
}
function closeModal() {
  $("modal").hidden = true;
  if (lastFocus && typeof lastFocus.focus === "function") lastFocus.focus();
}

// ---------- chrome / routing ----------
let currentView = "home";
let currentLab = "lln";
let basicsCh = 1;
try { const savedLab = localStorage.getItem("pstat_lab"); if (savedLab && VIZ && VIZ.LABS.some(function (l) { return l.id === savedLab; })) currentLab = savedLab; } catch (e) {}
function setView(view, opts) {
  opts = opts || {};
  if (VALID_VIEWS.indexOf(view) < 0) view = "home";
  currentView = view;
  document.querySelectorAll(".view").forEach(function (v) { v.classList.toggle("on", v.getAttribute("data-view") === view); });
  document.querySelectorAll("[data-nav]").forEach(function (b) { b.classList.toggle("on", b.getAttribute("data-nav") === view); });
  if (opts.push !== false && ("#" + view) !== location.hash) { try { history.pushState({ view: view }, "", "#" + view); } catch (e) {} }
  if (view === "home") renderHome();
  else if (view === "basics") renderBasics();
  else if (view === "practice") { if (session) showPracticeState(); else { resultData = null; showPracticeState(); renderSetup(); } }
  else if (view === "worked") renderWorked();
  else if (view === "papers") renderPapers();
  else if (view === "types") renderTypes();
  else if (view === "graph") renderGraph(selectedGraphCh);
  else if (view === "lab") renderLabView();
  else if (view === "gallery") renderGallery();
  else if (view === "wrong") renderWrong();
  else if (view === "stats") renderStats();
  else if (view === "sources") renderSources(sourceFilter);
  renderChrome();
  if (!opts.noScroll) window.scrollTo({ top: 0, behavior: "auto" });
}
function renderChrome() {
  const s = stateStats();
  const today = todayInfo();
  const goal = state.settings.dailyGoal;
  const pct = Math.min(100, Math.round(today.n / goal * 100));
  const st = streakDays();
  const rd = readiness();
  $("topMeta").innerHTML = `<span class="top-pill hide-xs">D-${daysToExam()}</span><span class="top-pill">STREAK ${st}D</span><span class="top-pill hide-xs">ACC ${s.accuracy}%</span>` + (s.due ? `<span class="top-pill hot">DUE ${s.due}</span>` : `<span class="top-pill">DUE 0</span>`);
  $("sideCard").innerHTML = `<div class="sc-row"><span>今日刷题</span><b>${today.n} / ${goal}</b></div><div class="sc-goal"><i style="width:${pct}%"></i></div><div class="sc-row"><span>已刷 / 已掌握</span><b>${s.seen} / ${s.mastered}</b></div><div class="sc-row"><span>正确率</span><b>${s.accuracy}%</b></div><div class="sc-row"><span>到期错题</span><b class="${s.due ? "bad" : "ok"}">${s.due}</b></div><div class="sc-row"><span>连续打卡</span><b>${st} 天</b></div><div class="sc-row"><span>备考就绪度</span><b>${rd.score}%</b></div><div class="sc-row"><span>期末倒计时</span><b>${daysToExam()} 天</b></div>`;
  document.querySelectorAll(".nav-btn[data-nav=wrong]").forEach(function (b) {
    const old = b.querySelector(".badge"); if (old) old.remove();
    if (s.due > 0) { const sp = document.createElement("span"); sp.className = "badge"; sp.textContent = s.due > 99 ? "99+" : String(s.due); b.appendChild(sp); }
  });
}
function renderHeat(el, n) {
  if (!el) return;
  const days = state.stats.days || {};
  const today = new Date();
  let html = "";
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    d.setDate(d.getDate() - i);
    const k = dayKey(d);
    const info = days[k] || { n: 0, ok: 0 };
    const lv = info.n === 0 ? 0 : (info.n <= 5 ? 1 : (info.n <= 15 ? 2 : (info.n <= 30 ? 3 : 4)));
    const acc = info.n ? Math.round(info.ok / info.n * 100) : 0;
    html += `<div class="heat-cell" data-lv="${lv}" data-today="${i === 0 ? 1 : 0}" title="${k} · ${info.n} 题 · 正确率 ${acc}%"><span>${d.getDate()}</span></div>`;
  }
  el.innerHTML = html;
}
function weakHtml(limit) {
  const arr = topicStats().filter(function (t) { return t.n >= 1; }).slice(0, limit);
  if (!arr.length) return `<div class="empty"><b>暂无数据</b>先做几道题，这里会按正确率标出薄弱考点。</div>`;
  let html = "";
  arr.forEach(function (t, i) {
    const cls = t.acc < 50 ? "low" : (t.acc < 75 ? "" : "");
    html += `<div class="weak-row"><div class="weak-rank">${pad2(i + 1)}</div><div class="weak-topic">${esc(t.topic)}<span class="weak-sub">${t.seen} 次作答 · 错题 ${t.wrong} 道</span></div><div class="weak-acc ${cls}">${t.acc}%</div></div>`;
  });
  return html;
}
function renderHome() {
  const s = stateStats();
  const rd = readiness();
  if ($("heroBankCount")) $("heroBankCount").textContent = BANK.length;
  if ($("heroBankTag")) $("heroBankTag").textContent = BANK.length + " QUESTIONS";
  if ($("buildVersion")) $("buildVersion").textContent = "BUILD 2026.12 // " + BANK.length + "Q + LAB";
  const today = todayInfo();
  const goal = state.settings.dailyGoal;
  const st = streakDays();
  const dleft = daysToExam();
  $("ddayNum").textContent = String(dleft);
  $("ddayDate").textContent = EXAM_ISO.slice(0, 10) + " · 按考表";
  $("btnDailySub").textContent = "新题 " + goal + " + 到期 " + s.due;
  $("btnWrongDue").disabled = s.due === 0;
  $("homeStats").innerHTML = [
    { k: "题库总量", v: s.total, s: "源题 " + Array.from(COVER.keys()).filter(function (k) { return SRC.has(k); }).length + " / " + (MANIFEST.total || 404) + " 已覆盖", cls: "" },
    { k: "已刷", v: s.seen, s: "正确率 " + s.accuracy + "%", cls: "cyan" },
    { k: "已掌握", v: s.mastered, s: "掌握率 " + (s.total ? Math.round(s.mastered / s.total * 100) : 0) + "%", cls: "" },
    { k: "错题", v: s.wrong, s: "今日已刷 " + today.n + " / " + goal, cls: "magenta" },
    { k: "到期错题", v: s.due, s: s.due ? "已可以重练" : "队列已清空", cls: s.due ? "red" : "amber" }
  ].map(function (x) { return `<div class="stat-card ${x.cls}"><div class="stat-k">${x.k}</div><div class="stat-v">${x.v}</div><div class="stat-s">${x.s}</div></div>`; }).join("");
  const duePanel = $("duePanel");
  if (s.due > 0) {
    duePanel.className = "panel due-panel hot";
    duePanel.innerHTML = `<div class="due-inner"><div><div class="due-title">到期错题 <span class="n">${s.due}</span> 道已解锁</div><div class="due-sub">智能模式会把它们打散混进新题；做对移出错题本，做错重新锁定 48 小时。</div></div><div class="due-actions"><button class="btn primary" id="btnDueNow">[ 立即重练到期错题 ]</button></div></div>`;
    $("btnDueNow").onclick = startDueSession;
  } else {
    duePanel.className = "panel due-panel clear";
    duePanel.innerHTML = `<div class="due-inner"><div><div class="due-title"><span class="n clear">0</span> 道到期错题 · 队列清空</div><div class="due-sub">${s.wrong ? "还有 " + s.wrong + " 道错题在 48 小时冷却中；到期后会自动回到新题里。" : "答错的题会锁定 48 小时，然后自动混进新题，直到做对为止。"}</div></div><div class="due-actions"><button class="btn" id="btnDaily2">[ 来一组新题 ]</button></div></div>`;
    $("btnDaily2").onclick = startDaily;
  }
  const homeFoundation = $("homeFoundation");
  if (homeFoundation) {
    homeFoundation.innerHTML = `<div class="panel-head"><span>&gt; FOUNDATION//READINESS</span><span class="dim">估算 · 非预测分数</span></div><div class="home-ready"><div class="ready-ring small" style="--p:${rd.score}%"><span>${rd.score}%</span></div><div class="home-ready-copy"><div class="ready-k">备考就绪度</div><div class="small dim">概念卡 ${rd.chaptersRead}/${rd.totalCh} · 基础题覆盖 ${rd.base.coverage}% · 新题型覆盖 ${rd.newTypes.coverage}%</div><div class="home-ready-next">${esc(readinessNext(rd))}</div><div class="lab-btn-row"><button class="btn primary mini" id="btnBasicsHome">[ 进入基础板块 ]</button><button class="btn mini" id="btnBasicsAllHome">[ 基础自测 20 题 ]</button><button class="btn mini" id="btnFormulaHome">[ 公式速查 ]</button></div></div></div>`;
    $("btnBasicsHome").onclick = function () { setView("basics"); };
    $("btnBasicsAllHome").onclick = startBasicsAll;
    $("btnFormulaHome").onclick = openFormulaSheet;
  }
  const totalSeen = CH.reduce(function (a, c) { return a + chapterStats(c.id).seen; }, 0);
  $("chapterSummary").textContent = "已刷 " + totalSeen + " / " + s.total + " · 到期 " + s.due;
  let chHtml = "";
  CH.forEach(function (c) {
    const cs = chapterStats(c.id);
    const srcCnt = chapterSources(c.id).length;
    const covCnt = chapterSources(c.id).filter(function (s) { return COVER.has(s.id); }).length;
    chHtml += `<button class="ch-card" data-ch-start="${c.id}" aria-label="第${c.id}章 ${esc(c.name)}，开始练习"><div class="ch-idx"><b>${pad2(c.id)}</b>CH</div><div class="ch-main"><div class="ch-name">${esc(c.name)}</div><div class="ch-meta"><span>${cs.total} 题</span><span>源题 ${covCnt}/${srcCnt} 覆盖</span><span>已刷 ${cs.seen}</span><span>掌握 ${cs.mastered}</span></div><div class="ch-bar"><i style="width:${cs.pct}%"></i></div></div><div class="ch-side"><div class="ch-pct">${cs.pct}%</div>${cs.due ? `<span class="ch-due">! ${cs.due} 到期</span>` : ""}<span class="ch-arrow">[开始]</span></div></button>`;
  });
  $("homeChapters").innerHTML = chHtml;
  renderHeat($("homeHeat"), 14);
  $("homeWeak").innerHTML = weakHtml(5);
  $("miniTerminal").innerHTML = `<div class="mt-line"><b>$</b> boot pstat_os ... <b>OK</b></div><div class="mt-line cy"><b>&gt;</b> raw_sources <b>${Array.from(COVER.keys()).filter(function (k) { return SRC.has(k); }).length}/${MANIFEST.total || 404}</b> // covered</div><div class="mt-line"><b>&gt;</b> bank <b>${s.total}</b> questions // 9 chapters</div><div class="mt-line"><b>&gt;</b> due_queue <b>${s.due}</b> // replay in 48h</div><div class="mt-line"><b>&gt;</b> streak <b>${st}d</b> // today ${today.n}/${goal}</div><div class="mt-line"><span class="mt-cursor">█</span></div>`;
  renderChrome();
}

// ---------- practice ----------
let setup = { chapter: "all", type: "all", diff: "all", mode: "smart", count: 20 };
let session = null;
let resultData = null;
let timerHandle = null;
function optsOf(q) { return q.type === "judge" ? ["正确", "错误"] : ((q.type === "choice" || q.type === "discrimination" || q.type === "multi") ? (q.opts || []) : []); }
function optKeysOf(q) { return q.type === "judge" ? JUDGE_KEYS : OPT_KEYS; }
function labelFor(q, idx) { const opts = optsOf(q); return (q.type === "judge" ? (idx === 0 ? "正确" : "错误") : OPT_KEYS[idx] + ". " + (opts[idx] == null ? "?" : opts[idx])); }
function correctLabel(q) {
  if (q.type === "multi") return (q.ans || []).map(function (i) { return OPT_KEYS[i] + ". " + ((q.opts && q.opts[i] != null) ? q.opts[i] : "?"); }).join("；");
  if (q.type === "fill") return (q.blanks || []).map(function (b) { return (b.label || "空") + "：" + ((b.accept && b.accept[0]) || ""); }).join("；");
  if (q.type === "calc") return q.answer || "";
  return labelFor(q, q.ans);
}
function chosenSummary(q, chosen) {
  if (q.type === "multi") return (chosen && chosen.length) ? chosen.map(function (i) { return OPT_KEYS[i] + ". " + ((q.opts && q.opts[i] != null) ? q.opts[i] : "?"); }).join("；") : "未选";
  if (q.type === "fill") return (chosen || []).map(function (v, i) { return "空" + (i + 1) + "：" + (String(v || "").trim() || "（空）"); }).join("；");
  if (q.type === "calc") return "";
  return chosen == null ? "" : labelFor(q, chosen);
}
function parseNum(x) {
  var s = String(x == null ? "" : x).trim().replace(/[，,]/g, ".").replace(/[。]/g, ".").replace(/[％]/g, "%").replace(/\s+/g, "");
  if (!s) return NaN;
  if (/^[-+]?\d+(\.\d+)?%$/.test(s)) return Number(s.slice(0, -1)) / 100;
  if (/^[-+]?\d+(\.\d+)?$/.test(s)) return Number(s);
  var m = s.match(/^([-+]?\d+(?:\.\d+)?)\/(\d+(?:\.\d+)?)$/); if (m) return Number(m[1]) / Number(m[2]);
  if (/^√\d+(\.\d+)?$/.test(s)) return Math.sqrt(Number(s.slice(1)));
  if (s === "π" || s === "pi") return Math.PI;
  return NaN;
}
function normalizeFill(x) { return String(x == null ? "" : x).trim().toLowerCase().replace(/\s+/g, "").replace(/[，]/g, ",").replace(/[（]/g, "(").replace(/[）]/g, ")").replace(/[−–—]/g, "-").replace(/[％]/g, "%"); }
function blankOk(blank, input) {
  if (!blank) return false;
  if (blank.numeric) { var u = parseNum(input); if (!isFinite(u)) return false; var tol = (blank.tol == null ? 1e-6 : Number(blank.tol)); return (blank.accept || []).some(function (a) { var v = parseNum(a); return isFinite(v) && Math.abs(u - v) <= tol; }); }
  var n = normalizeFill(input); return (blank.accept || []).some(function (a) { return normalizeFill(a) === n; });
}
function fillReady(q) { var v = (session && session.selected) || []; return !!q.blanks && q.blanks.length > 0 && q.blanks.every(function (b, i) { return String(v[i] == null ? "" : v[i]).trim() !== ""; }); }
function sameSet(a, b) { var x = (a || []).slice().sort(), y = (b || []).slice().sort(); if (x.length !== y.length) return false; for (var i = 0; i < x.length; i++) if (x[i] !== y[i]) return false; return true; }
function matchesSetup(q, cfg) { return (cfg.chapter === "all" || q.ch === Number(cfg.chapter)) && (cfg.type === "all" || q.type === cfg.type) && (cfg.diff === "all" || q.diff === Number(cfg.diff)); }
function interleave(due, base) {
  const d = due.slice(), b = base.slice();
  shuffle(d); shuffle(b);
  const out = []; let i = 0, j = 0, lastDue = false;
  while (i < b.length || j < d.length) {
    if (j >= d.length) { out.push(b[i++]); lastDue = false; continue; }
    if (i >= b.length) { out.push(d[j++]); lastDue = true; continue; }
    const wantDue = !lastDue && Math.random() < ((d.length - j) / ((b.length - i) + (d.length - j))) * 1.15;
    if (wantDue) { out.push(d[j++]); lastDue = true; } else { out.push(b[i++]); lastDue = false; }
  }
  return out;
}
function buildQueue(cfg) {
  if (cfg.mode === "paper" && cfg.qids) {
    const qs = cfg.qids.map(function (id) { return BY_ID.get(id); }).filter(Boolean);
    return { queue: qs, dueIds: [] };
  }
  if (cfg.mode === "single" && cfg.qid) {
    const q = BY_ID.get(cfg.qid); return q ? { queue: [q], dueIds: [] } : { queue: [], dueIds: [] };
  }
  if (cfg.mode === "wrong") {
    let list = BANK.filter(function (q) { return isWrong(q.id); });
    if (cfg.onlyDue) list = list.filter(function (q) { return isDue(q.id); });
    list.sort(function (a, b) { return (rec(a.id).dueAt || 0) - (rec(b.id).dueAt || 0); });
    return { queue: list, dueIds: list.filter(function (q) { return isDue(q.id); }).map(function (q) { return q.id; }) };
  }
  const pool = BANK.filter(function (q) { return matchesSetup(q, cfg); });
  if (cfg.mode === "random") {
    return { queue: shuffle(pool.slice()).slice(0, cfg.count), dueIds: [] };
  }
  const due = pool.filter(function (q) { return isDue(q.id); }).sort(function (a, b) { return (rec(a.id).dueAt || 0) - (rec(b.id).dueAt || 0); });
  const dueTake = due.slice(0, MAX_DUE);
  const unseen = shuffle(pool.filter(function (q) { return !isSeen(q.id); }));
  const seen = pool.filter(function (q) { return isSeen(q.id) && !isDue(q.id); }).sort(function (a, b) {
    const ra = rec(a.id), rb = rec(b.id);
    const aa = ra.seen ? ra.right / ra.seen : 0, ab = rb.seen ? rb.right / rb.seen : 0;
    return aa - ab || (ra.lastAt || 0) - (rb.lastAt || 0);
  });
  const baseCount = Math.max(0, Math.min(cfg.count, pool.length - dueTake.length));
  let base = unseen.slice(0, baseCount);
  if (base.length < baseCount) base = base.concat(seen.slice(0, baseCount - base.length));
  const queue = interleave(dueTake, base);
  return { queue: queue, dueIds: dueTake.map(function (q) { return q.id; }) };
}
function renderSetup() {
  const pool = BANK.filter(function (q) { return matchesSetup(q, setup); });
  const unseen = pool.filter(function (q) { return !isSeen(q.id); }).length;
  const due = pool.filter(function (q) { return isDue(q.id); });
  const dueTake = Math.min(due.length, MAX_DUE);
  const baseCount = setup.mode === "random" ? Math.min(setup.count, pool.length) : Math.max(0, Math.min(setup.count, pool.length - dueTake));
  let take = setup.mode === "random" ? baseCount : baseCount + dueTake;
  if (setup.mode === "smart" && pool.length === 0) take = 0;
  let chips = `<button class="chip ${setup.chapter === "all" ? "on" : ""}" data-setup-ch="all">全部章节</button>`;
  CH.forEach(function (c) { chips += `<button class="chip ${String(setup.chapter) === String(c.id) ? "on" : ""}" data-setup-ch="${c.id}">${pad2(c.id)} ${esc(c.name)}</button>`; });
  $("setupChapter").innerHTML = chips;
  function mark(id, key, val) { const box = $(id); if (!box) return; box.querySelectorAll(".chip").forEach(function (b) { b.classList.toggle("on", b.getAttribute("data-v") === String(val)); }); }
  mark("setupType", "type", setup.type); mark("setupDiff", "diff", setup.diff); mark("setupMode", "mode", setup.mode); mark("setupCount", "count", setup.count);
  let info = "匹配 <b>" + pool.length + "</b> 题 · 未练 <b>" + unseen + "</b> 题 · 到期错题 <b>" + due.length + "</b> 道 · 本次约 <b>" + take + "</b> 题";
  if (setup.mode === "smart" && dueTake > 0) info += "（含到期重练 " + dueTake + " 道，已打散混入）";
  if (setup.mode === "smart" && due.length > MAX_DUE) info += "；到期超过 " + MAX_DUE + " 道时本次最多混入 " + MAX_DUE + " 道";
  if (pool.length === 0) info = "当前范围没有题目，放宽章节 / 题型 / 难度试试。";
  $("setupInfo").innerHTML = info;
  $("startSession").disabled = pool.length === 0;
}
function startTimer() {
  if (timerHandle) clearInterval(timerHandle);
  const tick = function () { if (!session || session.finished) return; $("sessionTimer").textContent = fmtClock((Date.now() - session.startedAt) / 1000); };
  tick(); timerHandle = setInterval(tick, 500);
}
function stopTimer() { if (timerHandle) { clearInterval(timerHandle); timerHandle = null; } }
function startSession(cfg) {
  if (!BANK.length) { toast("题库尚未加载", "bad"); return; }
  const built = buildQueue(cfg);
  if (!built.queue.length) { toast(cfg.mode === "wrong" ? "当前没有符合条件的错题" : "当前范围没有可练的题", "warn"); return; }
  resultData = null;
  session = { queue: built.queue, idx: 0, answered: false, selected: null, correctCount: 0, wrongCount: 0, startedAt: Date.now(), cfg: cfg, dueSet: new Set(built.dueIds), answers: [], finished: false, title: cfg.title || "DRILL" };
  setView("practice", { noScroll: true });
  renderQuestion();
  startTimer();
  window.scrollTo({ top: 0, behavior: "auto" });
}
function startDaily() { startSession({ mode: "smart", chapter: "all", type: "all", diff: "all", count: state.settings.dailyGoal, title: "今日混合" }); }
function startRandom() { startSession({ mode: "random", chapter: "all", type: "all", diff: "all", count: 20, title: "随机 20 题" }); }
function startDueSession() { startSession({ mode: "wrong", onlyDue: true, title: "到期错题重练" }); }
function startAllWrong() { startSession({ mode: "wrong", onlyDue: false, title: "错题重练" }); }
function startChapter(ch) { const c = CH_BY_ID.get(Number(ch)); startSession({ mode: "smart", chapter: Number(ch), type: "all", diff: "all", count: 20, title: "第" + ch + "章 · " + (c ? c.name : "") }); }
function startSingle(qid) { startSession({ mode: "single", qid: qid, title: "单题重练" }); }
function startSetupSession() {
  startSession({ mode: setup.mode, chapter: setup.chapter, type: setup.type, diff: setup.diff, count: setup.count, title: setup.mode === "random" ? "随机练习" : (setup.chapter === "all" ? "智能混合" : "第" + setup.chapter + "章 · 智能混合") });
}
function currentQ() { return session ? session.queue[session.idx] : null; }
function srcButtons(q) {
  if (!q.src || !q.src.length) return "";
  return q.src.map(function (sid) { return `<button class="src-link" data-src-link="${esc(sid)}">源题 ${esc(sid)}</button>`; }).join(" ");
}
function srcLine(q) {
  if (!q.src || !q.src.length) return `<div class="fb-src">增补题 · 考点：${esc(q.topic || "")}</div>`;
  return `<div class="fb-src">原题出处：${srcButtons(q)}<span>· 考点：${esc(q.topic || "")}</span></div>`;
}
function renderQuestion() {
  if (!session) return;
  const q = session.queue[session.idx];
  if (!q) { finishSession(); return; }
  session.answered = false;
  session.calcRevealed = false;
  session.calcPanel = null;
  if (q.type === "multi") session.selected = [];
  else if (q.type === "fill") session.selected = (q.blanks || []).map(function () { return ""; });
  else session.selected = null;
  const due = session.dueSet.has(q.id);
  const t = TYPE[q.type] || { label: q.type, cls: "choice" };
  const c = CH_BY_ID.get(q.ch) || { name: "" };
  const opts = optsOf(q), keys = optKeysOf(q);
  const hintText = q.hint || (q.type === "multi"
    ? "逐项判断每个选项，选出所有正确项；少选或错选都算错。"
    : q.type === "fill"
    ? "填最简结果；数值可写分数或小数，注意题意中的单位。"
    : q.type === "calc"
    ? "先在草稿写下关键步骤，再看参考答案，并对照评分点给自己打分。"
    : q.type === "choice"
    ? "先排除明显错的选项，再用定义或公式验证剩下的选项。"
    : q.type === "judge"
    ? "找一个反例，或回到定义逐字检查「一定 / 必然 / 都」这类词。"
    : "先判断结论对错，再检查理由是否成立，别被正确结论带偏。");
  $("sessionTitle").textContent = session.title;
  $("sessionMeta").innerHTML = `第 <b>${session.idx + 1}</b> / ${session.queue.length} 题 · 已对 ${session.correctCount} · 到期 ${session.dueSet.size}`;
  $("sessionBar").style.width = Math.round(session.idx / session.queue.length * 100) + "%";
  let html = `<div class="q-head"><div class="q-badges">` +
    `<span class="badge badge-ch">CH.${pad2(q.ch)} ${esc(c.name)}</span>` +
    `<span class="badge badge-type-${t.cls}">${t.label} · ${t.short}</span>` +
    `<span class="badge badge-diff" title="难度">${DIFF[q.diff] || "★"}</span>` +
    `<span class="badge badge-src">${q.src && q.src.length ? "原题改编" : "增补题"}</span>` +
    (due ? `<span class="badge badge-due">到期重练</span>` : "") +
    `</div><div class="q-tools"><span class="q-no">Q.${esc(q.id)}</span><button class="bookmark ${state.bookmarks[q.id] ? "on" : ""}" data-bookmark="${esc(q.id)}" title="收藏">${state.bookmarks[q.id] ? "★ 已收藏" : "☆ 收藏"}</button></div></div>`;
  html += `<div class="q-text">${esc(q.q)}</div>`;
  html += `<div class="q-origin">考点：<span class="cy">${esc(q.topic || "未分类")}</span>${q.src && q.src.length ? "<span>·</span><span>出处</span>" + srcButtons(q) : "<span>· 增补题</span>"}</div>`;
  const vizKind = (VIZ && VIZ.vizForQuestion) ? VIZ.vizForQuestion(q) : null;
  html += `<div class="hint-wrap"><div class="hint-row"><button class="hint-btn" data-hint="1">[?] 看线索</button><button class="hint-btn" data-step-explain="1">[▤] 分步讲解</button>${vizKind ? `<button class="hint-btn" data-viz="1">[◉] 图示</button>` : ""}</div><div class="hint-box" hidden>${esc(q.hint || hintText)}</div></div>`;
  if (q.type === "fill") {
    html += `<div class="fill-box" role="group" aria-label="填空题">`;
    (q.blanks || []).forEach(function (b, i) {
      const lab = b.label || ("空" + (i + 1));
      html += `<label class="fill-item"><span class="fill-label">${esc(lab)}</span><input class="fill-input" data-fill="${i}" type="text" inputmode="${b.numeric ? "decimal" : "text"}" autocomplete="off" spellcheck="false" placeholder="填写 ${esc(lab)}" aria-label="${esc(lab)}"></label>`;
    });
    html += `</div>`;
  } else if (q.type === "calc") {
    html += `<div class="calc-box"><div class="calc-tip">先自己在本子或下方草稿写出步骤，再点「查看参考答案 & 自评」。对照评分点给自己打分；部分正确也会进入 48 小时错题本。</div><textarea class="calc-input" data-calc-input rows="4" placeholder="草稿（可选，只在本机页面内，不会提交）"></textarea></div>`;
  } else {
    html += `<div class="opts" role="group" aria-label="${q.type === "multi" ? "多选题" : "选项"}">`;
    opts.forEach(function (o, i) {
      html += `<button class="opt ${q.type === "multi" ? "multi-opt" : ""}" data-opt="${i}" type="button">${q.type === "multi" ? `<span class="opt-check">□</span>` : ""}<span class="opt-key">${keys[i]}</span><span class="opt-body">${esc(o)}</span></button>`;
    });
    html += `</div>`;
  }
  $("questionCard").innerHTML = html;
  renderMath($("questionCard"));
  $("btnSubmit").hidden = false;
  $("btnSubmit").textContent = q.type === "calc" ? "[ 查看参考答案 & 自评 ]" : "[ 提交答案 ]";
  $("btnSubmit").disabled = q.type !== "calc";
  $("btnNext").hidden = true;
}
function selectOption(i) {
  if (!session || session.answered) return;
  const q = currentQ(); if (!q) return;
  if (q.type === "multi") { toggleMulti(i); return; }
  if (q.type !== "choice" && q.type !== "judge" && q.type !== "discrimination") return;
  const opts = optsOf(q);
  if (i < 0 || i >= opts.length) return;
  session.selected = i;
  $("questionCard").querySelectorAll(".opt").forEach(function (el) { el.classList.toggle("selected", Number(el.getAttribute("data-opt")) === i); });
  $("btnSubmit").disabled = false;
}
function toggleMulti(i) {
  if (!session || session.answered) return;
  const q = currentQ(); if (!q || q.type !== "multi") return;
  const opts = optsOf(q); if (i < 0 || i >= opts.length) return;
  if (!Array.isArray(session.selected)) session.selected = [];
  const pos = session.selected.indexOf(i);
  if (pos >= 0) session.selected.splice(pos, 1); else session.selected.push(i);
  $("questionCard").querySelectorAll(".opt").forEach(function (el) {
    const idx = Number(el.getAttribute("data-opt"));
    const on = session.selected.indexOf(idx) >= 0;
    el.classList.toggle("selected", on);
    const chk = el.querySelector(".opt-check"); if (chk) chk.textContent = on ? "☑" : "□";
  });
  $("btnSubmit").disabled = session.selected.length === 0;
}
function submitAnswer() {
  if (!session) return;
  const q = currentQ(); if (!q) return;
  if (q.type === "calc") { if (!session.calcRevealed) revealCalc(q); return; }
  if (session.answered) return;
  if (q.type === "multi") {
    if (!session.selected || !session.selected.length) return;
    completeAnswer(q, sameSet(session.selected, q.ans || []), session.selected, false);
    return;
  }
  if (q.type === "fill") {
    if (!fillReady(q)) return;
    const vals = session.selected.slice();
    let all = true, any = false;
    (q.blanks || []).forEach(function (b, i) { const ok = blankOk(b, vals[i]); if (ok) any = true; else all = false; });
    completeAnswer(q, all, vals, any && !all);
    return;
  }
  if (session.selected == null) return;
  const chosen = session.selected;
  completeAnswer(q, chosen === q.ans, chosen, false);
}
function recordAnswer(q, correct, chosen, partial, isCalc) {
  const wasWrong = isWrong(q.id);
  const wasDue = session.dueSet.has(q.id);
  const now = Date.now();
  const r = state.records[q.id] || (state.records[q.id] = { firstAt: now, seen: 0, right: 0, wrong: 0, streak: 0, last: null, lastAt: 0, dueAt: null, lastChoice: null, masteredAt: null, errorTag: null });
  const isPick = q.type === "choice" || q.type === "judge" || q.type === "discrimination";
  r.seen = (r.seen || 0) + 1; r.lastAt = now; r.lastChoice = isPick ? chosen : null;
  if (correct) { r.right = (r.right || 0) + 1; r.streak = (r.streak || 0) + 1; r.last = "right"; r.dueAt = null; r.masteredAt = now; }
  else { r.wrong = (r.wrong || 0) + 1; r.streak = 0; r.last = "wrong"; r.dueAt = now + DUE_DAYS * DAY; r.masteredAt = null; }
  state.stats.answered = (state.stats.answered || 0) + 1; if (correct) state.stats.correct = (state.stats.correct || 0) + 1;
  const k = dayKey(now); const d = state.stats.days[k] || (state.stats.days[k] = { n: 0, ok: 0 }); d.n++; if (correct) d.ok++;
  saveState();
  session.answers.push({ id: q.id, chosen: isPick ? chosen : null, correct: correct, partial: !!partial, due: wasDue, grade: isCalc ? (correct ? 1 : (partial ? 0.5 : 0)) : null });
  if (correct) session.correctCount++; else session.wrongCount++;
  return { r: r, wasWrong: wasWrong, wasDue: wasDue };
}
function markQuestionUI(q, chosen) {
  const card = $("questionCard");
  if (q.type === "multi") {
    card.querySelectorAll(".opt").forEach(function (el) {
      const i = Number(el.getAttribute("data-opt")); el.disabled = true;
      const selected = Array.isArray(chosen) && chosen.indexOf(i) >= 0;
      const isAns = (q.ans || []).indexOf(i) >= 0;
      el.classList.remove("selected");
      if (isAns) el.classList.add("correct");
      if (!isAns && selected) el.classList.add("wrong");
      if (isAns && !selected) el.classList.add("missed");
      if (!isAns && !selected) el.classList.add("dim");
    });
  } else if (q.type === "choice" || q.type === "judge" || q.type === "discrimination") {
    card.querySelectorAll(".opt").forEach(function (el, i) {
      el.disabled = true; el.classList.remove("selected");
      if (i === q.ans) el.classList.add("correct"); else if (i === chosen) el.classList.add("wrong"); else el.classList.add("dim");
    });
  } else if (q.type === "fill") {
    card.querySelectorAll("[data-fill]").forEach(function (el, i) {
      el.disabled = true; const b = (q.blanks || [])[i];
      if (b) el.classList.add(blankOk(b, (chosen || [])[i]) ? "good" : "bad");
    });
  } else if (q.type === "calc") {
    const ta = card.querySelector("[data-calc-input]"); if (ta) ta.disabled = true;
    card.querySelectorAll("[data-calc-grade]").forEach(function (b) { b.disabled = true; });
  }
  const hb = card.querySelector("[data-hint]"); if (hb) hb.disabled = true;
  const vb = card.querySelector("[data-viz]"); if (vb) vb.disabled = true;
}
function completeAnswer(q, correct, chosen, partial, isCalc) {
  const info = recordAnswer(q, correct, chosen, partial, isCalc);
  session.answered = true;
  markQuestionUI(q, chosen);
  const dueNote = correct
    ? (info.wasWrong ? `<div class="fb-due ok">✓ 已从错题本移出：这道题做对了，不再等待重练。</div>` : `<div class="fb-due ok">✓ 状态更新：已掌握。</div>`)
    : `<div class="fb-due">${partial ? "◐ 部分正确，" : "✕ "}已记入错题本：锁定 48 小时，将于 ${fmtDT(info.r.dueAt)} 自动混进新题；做对才出本。</div>`;
  const resultWord = correct ? "回答正确" : (partial ? "部分正确" : "回答错误");
  const fb = document.createElement("div");
  fb.className = "feedback " + (correct ? "correct" : "wrong");
  let inner = `<div class="fb-head"><span class="fb-tag">${correct ? "ACCESS GRANTED" : "ACCESS DENIED"}</span><span>${isCalc ? "自评：" : ""}${resultWord}</span>${info.wasDue ? `<span class="fb-tag">到期重练</span>` : ""}</div>`;
  if (isCalc) {
    inner += `<div class="fb-calc-result">${correct ? "完全正确：已掌握。" : (partial ? "部分正确：思路或步骤大体对，但还没到满分；建议对照评分点补上缺失步骤。" : "还没做对：建议看一遍参考步骤，48 小时后重练。")}</div>` + dueNote;
  } else {
    const ansLabel = correctLabel(q);
    inner += `<div class="fb-ans">正确答案：<b>${esc(ansLabel)}</b>${correct ? "" : " · 你的答案：" + esc(chosenSummary(q, chosen))}</div>` +
      `<div class="fb-exp">${esc(q.exp)}</div>` + srcLine(q) + dueNote;
  }
  if (!correct) {
    inner += '<div class="err-tags"><span>错因（可选，帮自己复盘）：</span>' + ERR_TAGS.map(function (x) { return '<button class="err-tag ' + (info.r.errorTag === x ? "on" : "") + '" data-error-tag="' + esc(x) + '">' + esc(x) + '</button>'; }).join("") + '</div>';
  }
  inner += '<div class="fb-actions"><button class="mini" data-similar="' + esc(q.id) + '">[ 同考点再练 ]</button><button class="mini" data-step-explain="1">[ 分步讲解 ]</button></div>';
  fb.innerHTML = inner;
  $("questionCard").appendChild(fb);
  renderMath(fb);
  $("btnSubmit").hidden = true;
  $("btnNext").hidden = false;
  $("btnNext").textContent = session.idx + 1 >= session.queue.length ? "[ 查看结算 → ]" : "[ 下一题 → ]";
  renderChrome();
  if (window.innerWidth < 900) { try { fb.scrollIntoView({ behavior: "smooth", block: "nearest" }); } catch (e) {} }
}
function revealCalc(q) {
  if (!session || session.calcRevealed) return;
  session.calcRevealed = true;
  const points = q.points || 10;
  const ref = document.createElement("div");
  ref.className = "calc-ref feedback";
  ref.innerHTML = `<div class="fb-head"><span class="fb-tag">REFERENCE</span><span>参考答案 & 评分点（满分 ${esc(String(points))} 分）</span></div>` +
    `<div class="calc-answer"><b>结论：</b>${esc(q.answer || "")}</div>` +
    `<div class="fb-exp">${esc(q.exp || "")}</div>` +
    `<div class="calc-rubric"><b>评分点</b><ul>${(q.rubric || []).map(function (x) { return `<li>${esc(x)}</li>`; }).join("")}</ul></div>` +
    `<div class="calc-self"><span>对照你的过程自评：</span><button class="mini calc-grade" data-calc-grade="1">[ 完全正确 ]</button><button class="mini calc-grade" data-calc-grade="0.5">[ 部分正确 ]</button><button class="mini calc-grade" data-calc-grade="0">[ 待加强 ]</button></div>`;
  $("questionCard").appendChild(ref);
  renderMath(ref);
  $("btnSubmit").hidden = true;
  if (window.innerWidth < 900) { try { ref.scrollIntoView({ behavior: "smooth", block: "nearest" }); } catch (e) {} }
}
function gradeCalc(grade) {
  if (!session || session.answered) return;
  const q = currentQ(); if (!q || q.type !== "calc" || !session.calcRevealed) return;
  const g = Number(grade); if (g !== 0 && g !== 0.5 && g !== 1) return;
  completeAnswer(q, g === 1, null, g === 0.5, true);
}
function nextQuestion() {
  if (!session) return;
  if (!session.answered) {
    const q0 = currentQ();
    if (q0 && q0.type === "calc" && session.calcRevealed) return;
    submitAnswer(); return;
  }
  if (session.idx + 1 >= session.queue.length) { finishSession(); return; }
  session.idx++;
  renderQuestion();
  window.scrollTo({ top: 0, behavior: "smooth" });
}
function finishSession() {
  if (!session) return;
  const s = session;
  stopTimer();
  const total = s.queue.length, correct = s.correctCount, wrong = s.wrongCount, acc = total ? Math.round(correct / total * 100) : 0;
  const dur = Math.round((Date.now() - s.startedAt) / 1000);
  resultData = { cfg: s.cfg, title: s.title, total: total, correct: correct, wrong: wrong, acc: acc, dur: dur, answers: s.answers };
  session = null;
  showPracticeState();
  renderResult();
  renderChrome();
  window.scrollTo({ top: 0, behavior: "smooth" });
}
function renderResult() {
  const r = resultData;
  if (!r) return;
  const verdict = r.acc >= 90 ? "S-RANK CLEAR" : (r.acc >= 75 ? "A-RANK CLEAR" : (r.acc >= 60 ? "B-RANK PASS" : "NEED REPLAY"));
  const wrongAnswers = r.answers.filter(function (a) { return !a.correct; });
  let wrongHtml = "";
  wrongAnswers.forEach(function (a) {
    const q = BY_ID.get(a.id); if (!q) return;
    wrongHtml += `<div class="result-item"><div class="ri-head"><span class="badge badge-ch">CH.${pad2(q.ch)}</span><span class="badge badge-type-${(TYPE[q.type] || {}).cls || "choice"}">${(TYPE[q.type] || {}).label || q.type}</span><span class="badge badge-due">已加错题本</span><span class="q-no">Q.${esc(q.id)}</span></div><div class="ri-q">${esc(q.q)}</div><div class="ri-q" style="margin-top:4px">正确答案：<b class="ok">${esc(correctLabel(q))}</b> · 错题已锁定 48 小时</div></div>`;
  });
  $("resultBox").innerHTML = `<div class="result-head"><div class="rh-kicker">SESSION_COMPLETE // ${esc(r.title)}</div><h2>${verdict}</h2><p>本组 ${r.total} 题 · 正确率 ${r.acc}% · 用时 ${fmtClock(r.dur)}</p></div>` +
    `<div class="result-stats"><div class="stat-card"><div class="stat-k">答对</div><div class="stat-v">${r.correct}</div></div><div class="stat-card red"><div class="stat-k">答错</div><div class="stat-v">${r.wrong}</div></div><div class="stat-card amber"><div class="stat-k">正确率</div><div class="stat-v">${r.acc}%</div></div><div class="stat-card cyan"><div class="stat-k">用时</div><div class="stat-v">${fmtClock(r.dur)}</div></div></div>` +
    `<div class="result-actions"><button class="btn primary" data-result="again">[ 再来一组 ]</button><button class="btn" data-result="wrong">[ 去错题本 ]</button><button class="btn ghost" data-result="home">[ 回首页 ]</button></div>` +
    (wrongHtml ? `<div class="result-list"><div class="panel-head" style="margin-top:14px"><span>&gt; THIS_SESSION//MISTAKES</span><span class="dim">${wrongAnswers.length} 道</span></div>${wrongHtml}</div>` : `<div class="empty" style="margin-top:14px"><b>本组全对</b>没有新增错题。可以挑战下一组。</div>`);
  $("resultBox").querySelectorAll("[data-result]").forEach(function (b) {
    b.onclick = function () {
      const act = b.getAttribute("data-result");
      if (act === "again") startSession(r.cfg);
      else if (act === "wrong") setView("wrong");
      else setView("home");
    };
  });
  renderMath($("resultBox"));
}
function showPracticeState() {
  const inSession = !!session && !session.finished;
  $("practiceSetup").hidden = inSession || !!resultData;
  $("practiceSession").hidden = !inSession;
  $("practiceResult").hidden = !(!inSession && !!resultData);
}
function quitSession() {
  if (!session) return;
  if (session.answers.length && !window.confirm("退出本次练习？已作答的记录会保存，但本组结算不会展示。")) return;
  stopTimer(); session = null; resultData = null; showPracticeState(); renderSetup(); renderChrome();
}
function renderWrong() {
  const wrong = BANK.filter(function (q) { return isWrong(q.id); });
  const due = wrong.filter(function (q) { return isDue(q.id); });
  const cooling = wrong.length - due.length;
  $("wrongSummary").innerHTML = `<div class="ws-box due"><div class="num">${due.length}</div><div class="lbl">已到期 · 可重练</div></div><div class="ws-box"><div class="num">${cooling}</div><div class="lbl">冷却中（48h）</div></div><div class="ws-box done"><div class="num">${wrong.length}</div><div class="lbl">错题本总数</div></div>`;
  $("btnWrongDueAll").disabled = due.length === 0;
  $("btnWrongAll").disabled = wrong.length === 0;
  wrong.sort(function (a, b) { return (rec(a.id).dueAt || 0) - (rec(b.id).dueAt || 0); });
  if (!wrong.length) { $("wrongList").innerHTML = `<div class="empty"><b>错题本为空</b>做错的题会锁 48 小时，然后自动回到新题里。</div>`; return; }
  let html = "";
  wrong.forEach(function (q) {
    const r = rec(q.id), d = isDue(q.id), t = TYPE[q.type] || {};
    const c = CH_BY_ID.get(q.ch) || {};
    html += `<div class="wrong-item ${d ? "due" : ""}">` +
      `<div class="wi-head"><span class="badge badge-ch">CH.${pad2(q.ch)} ${esc(c.name || "")}</span><span class="badge badge-type-${t.cls || "choice"}">${t.label || q.type}</span><span class="badge badge-err">${r.errorTag ? esc(r.errorTag) : ""}</span><span class="badge">错 ${r.wrong} 次</span><span class="q-no">Q.${esc(q.id)}</span><span class="wi-due ${d ? "now" : ""}">${d ? "已到期 · 可以重练" : "还有 " + humanDue(r.dueAt)}</span></div>` +
      `<div class="wi-q">${esc(q.q)}</div>` +
      `<div class="wi-actions"><button class="mini" data-wrong-single="${esc(q.id)}">[ 现在重练这道 ]</button><button class="mini" data-wrong-exp="${esc(q.id)}">[ 看答案 / 解析 ]</button></div>` +
      `<div class="wi-exp" data-exp-for="${esc(q.id)}" hidden><div><b>正确答案：</b>${esc(correctLabel(q))}</div><div style="margin-top:4px">${esc(q.exp)}</div><div class="small dim" style="margin-top:4px">${q.src && q.src.length ? "原题出处：" + srcButtons(q) : "增补题"} · 考点：${esc(q.topic || "")}</div></div>` +
      `</div>`;
  });
  $("wrongList").innerHTML = html;
  renderMath($("wrongList"));
}

// ---------- knowledge graph ----------
let selectedGraphCh = 1;
const G_W = 264, G_H = 112;
const G_POS = { 1: [40, 56], 2: [368, 56], 3: [696, 56], 4: [696, 264], 5: [368, 264], 6: [40, 264], 7: [40, 472], 8: [368, 472], 9: [696, 472] };
const G_EDGES = [[1, 2], [2, 3], [2, 4], [3, 4], [4, 5], [5, 6], [5, 7], [6, 7], [5, 8], [7, 8], [5, 9], [7, 9], [8, 9]];
function graphCenter(ch) { const p = G_POS[ch]; return [p[0] + G_W / 2, p[1] + G_H / 2]; }
function graphEdgeLine(a, b) {
  const ca = graphCenter(a), cb = graphCenter(b);
  const dx = cb[0] - ca[0], dy = cb[1] - ca[1];
  const hw = G_W / 2 + 8, hh = G_H / 2 + 8;
  const t = Math.min(dx !== 0 ? hw / Math.abs(dx) : Infinity, dy !== 0 ? hh / Math.abs(dy) : Infinity);
  return { x1: ca[0] + dx * t, y1: ca[1] + dy * t, x2: cb[0] - dx * t, y2: cb[1] - dy * t };
}
function renderGraph(sel) {
  if (!CH_BY_ID.has(Number(sel))) sel = 1;
  sel = Number(sel); selectedGraphCh = sel;
  let edges = "", nodes = "";
  G_EDGES.forEach(function (e) {
    const L = graphEdgeLine(e[0], e[1]);
    const hot = (e[0] === sel || e[1] === sel);
    edges += `<line class="gedge ${hot ? "hot" : "dim"}" x1="${L.x1.toFixed(1)}" y1="${L.y1.toFixed(1)}" x2="${L.x2.toFixed(1)}" y2="${L.y2.toFixed(1)}" marker-end="url(#${hot ? "arrowHot" : "arrow"})"></line>`;
  });
  CH.forEach(function (c) {
    const p = G_POS[c.id]; if (!p) return;
    const cs = chapterStats(c.id);
    const srcCnt = chapterSources(c.id).length;
    const sub = (c.topics || []).slice(0, 2).join(" · ");
    const subTxt = sub.length > 20 ? sub.slice(0, 19) + "…" : sub;
    const name = c.name.length > 14 ? c.name.slice(0, 13) + "…" : c.name;
    const active = c.id === sel ? " active" : "";
    nodes += `<g class="gnode${active}" data-gch="${c.id}" tabindex="0" role="button" aria-label="第${c.id}章 ${esc(c.name)}，已掌握 ${cs.pct}%">` +
      `<rect x="${p[0]}" y="${p[1]}" width="${G_W}" height="${G_H}"></rect>` +
      `<text class="gnode-idx" x="${p[0] + 14}" y="${p[1] + 22}">CH.${pad2(c.id)} // ${srcCnt} RAW // ${cs.total}Q</text>` +
      `<text class="gnode-title" x="${p[0] + 14}" y="${p[1] + 49}">${esc(name)}</text>` +
      `<text class="gnode-sub" x="${p[0] + 14}" y="${p[1] + 69}">${esc(subTxt)}</text>` +
      `<text class="gnode-pct" x="${p[0] + 14}" y="${p[1] + 99}">${cs.pct}%</text>` +
      `<text class="gnode-sub" x="${p[0] + 62}" y="${p[1] + 97}" style="font-size:9px">MASTERED · 已刷 ${cs.seen}/${cs.total}</text>` +
      `<rect x="${p[0] + 180}" y="${p[1] + 88}" width="70" height="8" fill="#0c2219" stroke="#173c2c"></rect>` +
      `<rect x="${p[0] + 180}" y="${p[1] + 88}" width="${(70 * cs.pct / 100).toFixed(1)}" height="8" fill="#3dff8b" opacity="0.55"></rect>` +
      (cs.due ? `<rect class="gnode-due-bg" x="${p[0] + 214}" y="${p[1] + 10}" width="38" height="18"></rect><text class="gnode-due" x="${p[0] + 233}" y="${p[1] + 23}" text-anchor="middle">!${cs.due}</text>` : "") +
      `</g>`;
  });
  const defs = `<defs><marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M 0 0 L 10 5 L 0 10 z" fill="#2b6048"></path></marker><marker id="arrowHot" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M 0 0 L 10 5 L 0 10 z" fill="#38e8ff"></path></marker></defs>`;
  $("graphSvg").innerHTML = defs + `<g class="edges">${edges}</g><g class="nodes">${nodes}</g>`;
  const c = CH_BY_ID.get(sel), cs = chapterStats(sel);
  const pre = G_EDGES.filter(function (e) { return e[1] === sel; }).map(function (e) { return "#" + pad2(e[0]) + " " + (CH_BY_ID.get(e[0]) || {}).name; });
  const nxt = G_EDGES.filter(function (e) { return e[0] === sel; }).map(function (e) { return "#" + pad2(e[1]) + " " + (CH_BY_ID.get(e[1]) || {}).name; });
  $("graphDetail").innerHTML = `<div class="gd-head"><div class="gd-title">第 ${pad2(sel)} 章 ${esc(c.name)}<small>CH.${pad2(sel)} // ${chapterSources(sel).length} RAW // ${cs.total} Q</small></div><div class="ch-pct">${cs.pct}%</div></div>` +
    `<div class="gd-desc">${esc(c.desc || "")}</div>` +
    `<div class="gd-topics">${(c.topics || []).map(function (t) { return `<span class="gd-topic">${esc(t)}</span>`; }).join("")}</div>` +
    `<div class="gd-stats"><span><b>${cs.total}</b>题</span><span><b>${cs.seen}</b>已刷</span><span><b>${cs.mastered}</b>已掌握</span><span><b>${cs.accuracy}%</b>正确率</span><span><b>${cs.due}</b>到期</span><span><b>${srcCntSafe(sel)}</b>源题覆盖</span></div>` +
    `<div class="gd-actions"><button class="btn primary" data-graph-start="${sel}">[ 开始本章练习 ]</button><button class="btn lab-btn" data-graph-lab="${sel}">[ ✦ 看本章可视化 ]</button><button class="btn" data-graph-src="${sel}">[ 看源题清单 ]</button></div>` +
    `<div class="gd-tip">先修：${pre.length ? esc(pre.join(" / ")) : "无"}<br>后续：${nxt.length ? esc(nxt.join(" / ")) : "无"}<br>提示：点击其他节点跳转；图谱里的连线表示学习上的依赖关系，不是唯一顺序。</div>`;
}
function srcCntSafe(chId) { const srcs = chapterSources(chId); let n = 0; srcs.forEach(function (s) { if (COVER.has(s.id)) n++; }); return n; }
function labForChapter(ch) { const map = { 1: "bayes", 2: "dist", 3: "dist", 4: "clt", 5: "dist", 6: "ci", 7: "test", 8: "chi2", 9: "regression" }; return map[Number(ch)] || "dist"; }

// ---------- lab ----------
function renderLabView() {
  if (!VIZ || !VIZ.LABS || !VIZ.LABS.length) { $("labMenu").innerHTML = `<div class="empty">实验室脚本未加载</div>`; return; }
  if (!VIZ.LABS.some(function (l) { return l.id === currentLab; })) currentLab = VIZ.LABS[0].id;
  $("labMenu").innerHTML = VIZ.LABS.map(function (l) { return `<button class="lab-chip ${l.id === currentLab ? "on" : ""}" data-lab="${l.id}"><span class="lab-chip-ico">${l.icon}</span><span>${esc(l.title)}</span></button>`; }).join("");
  VIZ.mountLab(currentLab, $("labStage"));
  const onChip = $("labMenu").querySelector(".lab-chip.on");
  if (onChip) $("labMenu").scrollLeft = Math.max(0, onChip.offsetLeft - 16);
  if ($("labReturn")) $("labReturn").hidden = !session;
}
function selectLab(id, navigate) {
  if (!VIZ || !VIZ.LABS || !VIZ.LABS.some(function (l) { return l.id === id; })) return;
  currentLab = id; try { localStorage.setItem("pstat_lab", id); } catch (e) {}
  if (navigate && currentView !== "lab") { setView("lab"); return; }
  if (currentView === "lab") renderLabView();
}
function openQuestionViz(q) {
  if (!VIZ || !VIZ.conceptHtml) return;
  const kind = VIZ.vizForQuestion(q);
  if (!kind) { toast("本题暂无图示", "warn"); return; }
  openModal("可视化线索 · " + (q.topic || "概念图"), VIZ.conceptHtml(kind, q));
}
// ---------- basics / readiness ----------
function poolStat(list) {
  const r = { total: list.length, seen: 0, mastered: 0, attempts: 0, right: 0, accuracy: 0, coverage: 0 };
  list.forEach(function (q) { const x = state.records[q.id]; if (!x) return; r.seen++; if (x.last === "right") r.mastered++; r.attempts += x.seen || 0; r.right += x.right || 0; });
  r.accuracy = r.attempts ? Math.round(r.right / r.attempts * 100) : 0;
  r.coverage = r.total ? Math.round(r.seen / r.total * 100) : 0;
  return r;
}
function chapterBaseCoverage(ch) { return poolStat(BANK.filter(function (q) { return q.ch === Number(ch) && q.diff === 1; })).coverage; }
function readiness() {
  const base = poolStat(BANK.filter(function (q) { return q.diff === 1; }));
  const allQs = poolStat(BANK);
  const newList = BANK.filter(function (q) { return q.type === "multi" || q.type === "fill" || q.type === "calc"; });
  const newTypes = poolStat(newList);
  const multi = poolStat(BANK.filter(function (q) { return q.type === "multi"; }));
  const fill = poolStat(BANK.filter(function (q) { return q.type === "fill"; }));
  const calc = poolStat(BANK.filter(function (q) { return q.type === "calc"; }));
  const due = stateStats().due;
  const totalCh = (CONCEPTS.chapters || []).length || 9;
  const readCount = Object.keys(state.concepts || {}).filter(function (k) { return CONCEPT_BY_CH.has(Number(k)); }).length;
  const conceptCov = totalCh ? readCount / totalCh : 0;
  const score = Math.round(100 * (0.15 * conceptCov + 0.15 * base.coverage / 100 + 0.15 * base.accuracy / 100 + 0.15 * newTypes.coverage / 100 + 0.15 * newTypes.accuracy / 100 + 0.10 * allQs.coverage / 100 + 0.15 * allQs.accuracy / 100));
  return { base: base, allQs: allQs, newTypes: newTypes, multi: multi, fill: fill, calc: calc, due: due, totalCh: totalCh, chaptersRead: readCount, conceptCov: conceptCov, score: Math.max(0, Math.min(100, score)) };
}
function readinessChecks(r) {
  return {
    concept: { label: "读完九章基础卡", detail: r.chaptersRead + " / " + r.totalCh + " 章", done: r.chaptersRead >= r.totalCh },
    base: { label: "基础题（★）覆盖 / 正确率", detail: r.base.coverage + "% / " + r.base.accuracy + "%", done: r.base.coverage >= 60 && r.base.accuracy >= 75 },
    newTypes: { label: "多选 / 填空 / 计算", detail: r.newTypes.coverage + "% / " + r.newTypes.accuracy + "%", done: r.newTypes.coverage >= 40 && r.newTypes.accuracy >= 70 },
    all: { label: "全题库覆盖 / 正确率", detail: r.allQs.coverage + "% / " + r.allQs.accuracy + "%", done: r.allQs.coverage >= 50 && r.allQs.accuracy >= 75 },
    due: { label: "到期错题清零", detail: r.due + " 道到期", done: r.due === 0 }
  };
}
function weakestBaseChapter() {
  let out = basicsCh, low = 101;
  (CONCEPTS.chapters || []).forEach(function (c) { const v = chapterBaseCoverage(c.ch); if (v < low) { low = v; out = Number(c.ch); } });
  return out;
}
function readinessNext(r) {
  const unread = (CONCEPTS.chapters || []).filter(function (c) { return !(state.concepts || {})[c.ch]; }).sort(function (a, b) { return Number(a.ch) - Number(b.ch); });
  if (unread.length) return "先读第 " + pad2(unread[0].ch) + " 章基础卡，再点「标记已读」；读完一章就做 10 道基础自测。";
  const base = readinessChecks(r).base;
  if (!base.done) return "基础题还没达标：先做第 " + pad2(weakestBaseChapter()) + " 章基础自测，重点看错题解析和易错点。";
  const nt = readinessChecks(r).newTypes;
  if (!nt.done) return "多选、填空、计算还没铺开：先做一组「计算专项」或「填空专项」，并认真按评分点自评。";
  if (r.due > 0) return "有 " + r.due + " 道到期错题，先清掉再往前推进。";
  const all = readinessChecks(r).all;
  if (!all.done) return "覆盖面和正确率还差一点：用「随机 30 题」整卷练，标记薄弱章节后回基础卡复习。";
  return "基础和题型都已铺开：用整卷随机 30 题/错题清零保持状态，重点盯住反复错的考点。";
}
function basicsOverviewHtml(r) {
  const checks = readinessChecks(r);
  const stages = [
    { n: "01", t: "概念", d: "九章基础卡", done: checks.concept.done },
    { n: "02", t: "基础", d: "★题覆盖 60% / 正确率 75%", done: checks.base.done },
    { n: "03", t: "新题型", d: "多选/填空/计算 40% / 70%", done: checks.newTypes.done },
    { n: "04", t: "整卷", d: "全库 50% / 75% + 错题清零", done: checks.all.done && checks.due.done }
  ];
  return `<div class="ready-grid">` +
    `<div class="ready-card"><div class="ready-ring" style="--p:${r.score}%"><span>${r.score}%</span></div><div><div class="ready-k">备考就绪度 · 估算</div><div class="small dim">概念卡 ${r.chaptersRead}/${r.totalCh} · 基础题覆盖 ${r.base.coverage}% · 新题型覆盖 ${r.newTypes.coverage}%</div><div class="small dim">不是预测分数；它只反映本机练习的完成度和正确率。</div></div></div>` +
    `<div class="ready-card"><div class="ready-k">下一步</div><div class="ready-next">${esc(readinessNext(r))}</div><div class="lab-btn-row"><button class="mini" data-basics-all="1">[ 基础自测 20 题 ]</button><button class="mini" data-basics-type="calc">[ 计算专项 ]</button><button class="mini" data-basics-type="fill">[ 填空专项 ]</button><button class="mini" data-basics-type="multi">[ 多选专项 ]</button><button class="mini" data-basics-mock="1">[ 整卷 30 题 ]</button><button class="mini" data-basics-formula="1">[ 公式速查 ]</button></div></div>` +
  `</div>` +
  `<div class="ready-checks">` + Object.keys(checks).map(function (k) { const c = checks[k]; return `<div class="ready-check ${c.done ? "done" : ""}"><span class="rc-mark">${c.done ? "✓" : "·"}</span><span class="rc-label">${esc(c.label)}</span><span class="rc-detail">${esc(c.detail)}</span></div>`; }).join("") + `</div>` +
  `<div class="stage-row">` + stages.map(function (s) { return `<div class="stage ${s.done ? "done" : ""}"><span class="stage-n">${s.n}</span><div><b>${s.t}</b><small>${esc(s.d)}</small></div></div>`; }).join("") + `</div>`;
}
function conceptPageHtml(c) {
  const meta = CH_BY_ID.get(Number(c.ch)) || { name: "第 " + c.ch + " 章" };
  const read = !!(state.concepts || {})[c.ch];
  const cs = chapterStats(Number(c.ch));
  return `<div class="concept-page">` +
    `<div class="concept-head"><div><div class="lab-kicker">CHAPTER ${pad2(c.ch)} // FOUNDATION</div><h2>${pad2(c.ch)} ${esc(meta.name)}</h2><p>${esc(c.goal || "")}</p></div><div class="concept-actions"><button class="btn ${read ? "" : "primary"} mini" data-basics-read="${c.ch}">${read ? "✓ 已读 · 点击取消" : "[ 标记已读 ]"}</button><button class="btn primary" data-basics-start="${c.ch}">[ 本章基础自测 10 题 ]</button></div></div>` +
    `<div class="concept-section"><h3>核心概念</h3><div class="key-grid">` + (c.key || []).map(function (k) { return `<div class="key-card"><div class="key-t">${esc(k.t)}</div><div class="key-d">${esc(k.d)}</div></div>`; }).join("") + `</div></div>` +
    `<div class="two-col"><div class="concept-section"><h3>必背公式</h3><div class="formula-list">` + (c.formulas || []).map(function (f) { return `<div class="formula">${esc(f)}</div>`; }).join("") + `</div></div><div class="concept-section"><h3>易错点</h3><ul class="concept-list">` + (c.pitfalls || []).map(function (x) { return `<li>${esc(x)}</li>`; }).join("") + `</ul><h3 class="concept-h3b">解题模板</h3><ol class="concept-list">` + (c.methods || []).map(function (x) { return `<li>${esc(x)}</li>`; }).join("") + `</ol></div></div>` +
    `<div class="concept-tools"><span class="small dim">本章已刷 ${cs.seen}/${cs.total} · 掌握 ${cs.pct}%</span><button class="mini" data-basics-viz="${c.ch}">[ 看本章可视化 ]</button></div>` +
  `</div>`;
}
function renderBasics() {
  if (!CONCEPT_BY_CH.size) { $("basicsOverview").innerHTML = `<div class="empty"><b>基础卡未加载</b>请先运行 <code>python pstat/build.py</code> 生成 data/concepts.js。</div>`; $("basicsContent").innerHTML = ""; return; }
  if (!CONCEPT_BY_CH.has(Number(basicsCh))) basicsCh = Number(CONCEPTS.chapters[0].ch);
  const r = readiness();
  $("basicsOverview").innerHTML = basicsOverviewHtml(r);
  $("basicsChapters").innerHTML = CONCEPTS.chapters.map(function (c) { const m = CH_BY_ID.get(Number(c.ch)) || { name: "" }; const read = !!(state.concepts || {})[c.ch]; return `<button class="chip ${Number(c.ch) === Number(basicsCh) ? "on" : ""}" data-basics-ch="${c.ch}">${pad2(c.ch)} ${esc(m.name)}${read ? " ✓" : ""}</button>`; }).join("");
  const c = CONCEPT_BY_CH.get(Number(basicsCh));
  $("basicsContent").innerHTML = conceptPageHtml(c);
  $("basicsChMeta").textContent = "已读 " + r.chaptersRead + " / " + r.totalCh + " · 点击章节切换";
  renderMath($("basicsOverview")); renderMath($("basicsContent"));
}
function markConcept(ch) {
  ch = String(ch); if (!state.concepts) state.concepts = {};
  if (state.concepts[ch]) delete state.concepts[ch]; else state.concepts[ch] = Date.now();
  saveState(); renderBasics(); renderChrome(); toast(state.concepts[ch] ? "已标记：第 " + ch + " 章基础卡已读" : "已取消已读标记");
}
function startBasicsChapter(ch) {
  const c = CH_BY_ID.get(Number(ch));
  startSession({ mode: "smart", chapter: Number(ch), type: "all", diff: 1, count: 10, title: "第" + ch + "章 · 基础自测" });
}
function startBasicsAll() { startSession({ mode: "smart", chapter: "all", type: "all", diff: 1, count: 20, title: "基础自测 20 题" }); }
function startTypeSession(type, count) {
  const label = (TYPE[type] || {}).label || type;
  startSession({ mode: "smart", chapter: "all", type: type, diff: "all", count: count || 10, title: label + "专项" });
}
function startWholePaper() { startSession({ mode: "random", chapter: "all", type: "all", diff: "all", count: 30, title: "整卷随机 30 题" }); }
function openFormulaSheet() {
  const html = CONCEPTS.chapters.map(function (c) { const m = CH_BY_ID.get(Number(c.ch)) || { name: "" }; return `<h3>${pad2(c.ch)} ${esc(m.name)}</h3><div class="formula-list">` + (c.formulas || []).map(function (f) { return `<div class="formula">${esc(f)}</div>`; }).join("") + `</div>`; }).join("");
  openModal("公式速查 · 九章", html || "<div class=empty>暂无公式卡</div>");
}

// ---------- final modules: worked / papers / types / gallery ----------
let workedCh = "all";
function renderWorked() {
  if (!$("workedFilter") || !$("workedList")) return;
  const calc = BANK.filter(function (q) { return q.type === "calc"; });
  let chips = `<button class="chip ` + (workedCh === "all" ? "on" : "") + `" data-worked-filter="all">全部 ` + calc.length + `</button>`;
  CH.forEach(function (c) {
    const n = calc.filter(function (q) { return q.ch === Number(c.id); }).length;
    chips += `<button class="chip ` + (String(workedCh) === String(c.id) ? "on" : "") + `" data-worked-filter="` + c.id + `">` + pad2(c.id) + ` ` + esc(c.name) + ` <span class="chip-n">` + n + `</span></button>`;
  });
  $("workedFilter").innerHTML = chips;
  const list = calc.filter(function (q) { return workedCh === "all" || q.ch === Number(workedCh); });
  if (!list.length) { $("workedList").innerHTML = `<div class="empty"><b>暂无题目</b></div>`; return; }
  let html = `<div class="worked-count small dim">显示 <b>` + list.length + `</b> 道计算题 · 先自己写，再展开参考解答</div>`;
  list.forEach(function (q) {
    const c = CH_BY_ID.get(q.ch) || { name: "" };
    html += `<details class="worked-card" data-worked-id="` + esc(q.id) + `">
      <summary><span class="worked-no">Q.` + esc(q.id) + `</span><span class="worked-title">` + esc((q.topic || "计算题")) + `</span><span class="worked-ch">CH.` + pad2(q.ch) + ` ` + esc(c.name) + `</span><span class="worked-diff">` + (DIFF[q.diff] || "★") + `</span></summary>
      <div class="worked-body"><div class="q-text">` + esc(q.q) + `</div>
      <div class="worked-answer"><b>参考答案</b><div>` + esc(q.answer || "") + `</div></div>
      <div class="worked-exp"><b>详细解答</b><div>` + esc(q.exp || "") + `</div></div>
      ` + ((q.rubric && q.rubric.length) ? `<div class="worked-rubric"><b>评分点</b><ul>` + q.rubric.map(function (r) { return `<li>` + esc(r) + `</li>`; }).join("") + `</ul></div>` : "") +
      (q.hint ? `<div class="worked-hint"><b>线索</b> ` + esc(q.hint) + `</div>` : "") +
      `<div class="worked-actions"><button class="btn primary" data-worked-start="` + esc(q.id) + `">[ 做这道 ]</button><button class="btn" data-step-explain="${esc(q.id)}">[ 分步讲解 ]</button><span class="small dim">计算题自动判分关闭：做完看参考解答，对照评分点自评。</span></div></div></details>`;
  });
  $("workedList").innerHTML = html;
  renderMath($("workedList"));
}
function renderPapers() {
  if (!$("paperList")) return;
  if (!PAPERS.length) { $("paperList").innerHTML = `<div class="empty"><b>模拟卷尚未加载</b>请确认 data/papers.js。</div>`; return; }
  const TYPELABEL = { choice: "选择", judge: "判断", discrimination: "辨析", multi: "多选", fill: "填空", calc: "计算" };
  let html = "";
  PAPERS.forEach(function (p) {
    const bits = Object.keys(TYPELABEL).filter(function (k) { return p.counts && p.counts[k]; }).map(function (k) { return TYPELABEL[k] + " " + p.counts[k]; }).join(" · ");
    html += `<div class="paper-card"><div class="paper-head"><span class="paper-badge">` + esc(p.badge || "MOCK") + `</span><span class="paper-time">` + (p.minutes || 90) + ` 分钟</span></div>
      <h3>` + esc(p.name) + `</h3><p>` + esc(p.desc || "") + `</p>
      <div class="paper-meta"><span>` + p.qids.length + ` 题</span><span>` + esc(bits) + `</span></div>
      <div class="paper-actions"><button class="btn primary" data-paper-start="` + esc(p.id) + `">[ 开始模拟卷 ]</button><span class="small dim">自动判分 + 计算题自评</span></div>
      <div class="paper-note">` + esc(p.note || "") + `</div></div>`;
  });
  $("paperList").innerHTML = html;
}
const TYPE_PLAYBOOK = [
  { id: "choice", tip: "先排除明显错误项，再用定义/公式验证。单位、定义域、分母不为 0 是常见坑。", trap: "只看“像”的选项，不检查条件。" },
  { id: "judge", tip: "找反例；逐字检查“一定/必然/都/独立”这类词。概念题常考逆否与充分必要。", trap: "把“不相关”当“独立”，把“互斥”当“独立”。" },
  { id: "multi", tip: "逐项判断，选出全部正确项；少选、错选都算错。每个选项都要有理由。", trap: "凭感觉少选一个，或把“可能”当“必然”。" },
  { id: "fill", tip: "写最简结果；数值可写分数或小数；注意题意中的单位与四舍五入要求。", trap: "漏单位、漏系数、答案没化简。" },
  { id: "calc", tip: "先写关键步骤，再看参考解答；按评分点自评“完全/部分/待加强”。", trap: "只写答案没过程；置信区间忘了检查前提。" },
  { id: "discrimination", tip: "先判结论对错，再检查理由是否成立；防止“结论对、理由错”。", trap: "只写“对/错”不写依据；被正确结论带偏。" }
];
function renderTypes() {
  if (!$("typeList")) return;
  let html = "";
  TYPE_PLAYBOOK.forEach(function (t) {
    const n = BANK.filter(function (q) { return q.type === t.id; }).length;
    const meta = TYPE[t.id] || { label: t.id, short: "" };
    html += `<div class="type-card"><div class="type-card-head"><div><span class="type-code">` + esc(meta.short) + `</span><h3>` + esc(meta.label) + `</h3></div><span class="type-count">` + n + ` 题</span></div>
      <p><b>策略</b>` + esc(t.tip) + `</p><p class="type-trap"><b>易错</b>` + esc(t.trap) + `</p><button class="btn" data-type-practice="` + esc(t.id) + `">[ 专项练 10 题 ]</button></div>`;
  });
  $("typeList").innerHTML = html;
}
const GALLERY_KINDS = [
  ["venn", "文氏图 / 事件关系", 1], ["bayes", "贝叶斯 / 全概率", 1],
  ["normal", "正态分布", 2], ["binomial", "二项分布", 2], ["poisson", "泊松分布", 2], ["distribution", "常见分布总览", 2],
  ["joint", "联合分布 / 边缘", 3], ["expectation", "期望 / 方差", 4], ["lln", "大数定律", 4], ["clt", "中心极限定理", 4],
  ["sampling", "抽样分布", 5], ["estimator", "点估计 / 无偏性", 6], ["ci", "置信区间", 6],
  ["test", "假设检验 / p 值", 7], ["chi2", "列联表 / χ²", 8], ["regression", "相关与回归", 9]
];
function renderGallery() {
  if (!$("galleryGrid")) return;
  if (!VIZ || !VIZ.conceptHtml) { $("galleryGrid").innerHTML = `<div class="empty"><b>图示模块未加载</b></div>`; return; }
  let html = "";
  GALLERY_KINDS.forEach(function (item) {
    const kind = item[0], label = item[1];
    let sample = BANK.find(function (q) { return VIZ.vizForQuestion(q) === kind; });
    if (!sample) sample = { topic: label };
    html += `<div class="gallery-card"><div class="gallery-head"><span class="gallery-ch">` + pad2(item[2]) + `</span><b>` + esc(label) + `</b></div>` + VIZ.conceptHtml(kind, sample) + `</div>`;
  });
  $("galleryGrid").innerHTML = html;
}
function startPaper(pid) {
  const p = PAPERS.find(function (x) { return x.id === pid; });
  if (!p) { toast("模拟卷未找到", "bad"); return; }
  startSession({ mode: "paper", qids: p.qids, title: p.name + " · 30 题" });
}

// ---------- interactive explanation / notes / error tags / similar ----------
var ERR_TAGS = ["概念不清", "公式记错", "计算失误", "审题偏差", "方法不熟"];
var stepState = null;
function splitExplanation(exp) {
  var s = String(exp || "").trim(); if (!s) return [];
  var arr = s.split(/。\s*/).map(function (x) { return x.trim(); }).filter(Boolean);
  if (arr.length < 2) arr = s.split(/；\s*/).map(function (x) { return x.trim(); }).filter(Boolean);
  if (arr.length < 2) arr = s.split(/\n+/).map(function (x) { return x.trim(); }).filter(Boolean);
  return arr.length ? arr : [s];
}
function buildSteps(q) {
  var steps = [];
  var hint = q.hint || "";
  steps.push({ title: "审题 · 定位考点", body: "考点：" + (q.topic || "未分类") + (hint ? "\n线索：" + hint : "") });
  var parts = splitExplanation(q.exp);
  parts.forEach(function (p, i) { steps.push({ title: "推导与解释 " + (i + 1), body: p }); });
  var final = "";
  if (q.type === "calc") {
    final = "参考结论：" + (q.answer || "") + "\n";
    if (q.rubric && q.rubric.length) final += "评分点：\n" + q.rubric.map(function (x, i) { return (i + 1) + ". " + x; }).join("\n");
  } else {
    final = "正确答案：" + correctLabel(q);
  }
  steps.push({ title: "结论 · 自评", body: final });
  return steps;
}
function openStepExplain(q) {
  if (!q) return;
  stepState = { q: q, steps: buildSteps(q), idx: 0 };
  openModal("分步讲解 · Q." + q.id, '<div id="stepRoot"></div>');
  renderStepModal();
}
function renderStepModal() {
  if (!stepState) return;
  var st = stepState, q = st.q, steps = st.steps;
  var html = '<div class="step-modal"><div class="step-q">' + esc(q.q) + '</div>' +
    '<div class="step-sub">先自己说/写一遍，再点「下一步」；讲解会逐步展开。我的理解只保存在本机。</div>' +
    '<div class="step-progress">步骤 ' + (st.idx + 1) + " / " + steps.length + '</div><div class="step-list">';
  for (var i = 0; i <= st.idx; i++) {
    html += '<div class="step-card ' + (i === st.idx ? "current" : "") + '"><div class="step-title">' + (i + 1) + " / " + steps.length + " · " + esc(steps[i].title) + '</div><div class="step-body">' + esc(steps[i].body) + '</div></div>';
  }
  html += '</div><div class="step-actions">';
  if (st.idx > 0) html += '<button class="mini" data-step-prev="1">[ ← 上一步 ]</button>';
  if (st.idx < steps.length - 1) html += '<button class="btn primary" data-step-next="1">[ 下一步 → ]</button>';
  else html += '<span class="small ok">已到最后一步。</span>';
  if (st.idx < steps.length - 1) html += '<button class="mini" data-step-all="1">[ 全部展开 ]</button>';
  html += '<button class="mini" data-similar="' + esc(q.id) + '">[ 同考点再练 ]</button></div>';
  html += '<div class="step-note-box"><label>我的理解（用自己的话写，只存本机）</label><textarea data-step-note="1" rows="3" placeholder="例如：这题先识别……再套……">' + esc((state.notes || {})[q.id] || "") + '</textarea></div></div>';
  $("modalBody").innerHTML = html;
  renderMath($("modalBody"));
}
function startSimilar(qid) {
  var q = BY_ID.get(qid); if (!q) return;
  var pool = BANK.filter(function (x) { return x.id !== q.id && x.topic === q.topic && x.type === q.type; });
  if (!pool.length) pool = BANK.filter(function (x) { return x.id !== q.id && x.ch === q.ch && x.type === q.type; });
  if (!pool.length) pool = BANK.filter(function (x) { return x.id !== q.id && x.ch === q.ch; });
  if (!pool.length) { toast("本章暂时没有同考点题", "warn"); return; }
  var unseen = pool.filter(function (x) { return !isSeen(x.id); });
  var pick = (unseen.length ? unseen : pool)[Math.floor(Math.random() * (unseen.length || pool.length))];
  if (stepState) stepState = null;
  try { if (!$("modal").hidden) closeModal(); } catch (e) {}
  startSession({ mode: "single", qid: pick.id, title: "同考点再练" });
}

// ---------- stats ----------
function typeStats() {
  const out = { choice: { seen: 0, right: 0 }, judge: { seen: 0, right: 0 }, multi: { seen: 0, right: 0 }, fill: { seen: 0, right: 0 }, calc: { seen: 0, right: 0 }, discrimination: { seen: 0, right: 0 } };
  BANK.forEach(function (q) { const r = state.records[q.id]; if (!r || !out[q.type]) return; out[q.type].seen += r.seen || 0; out[q.type].right += r.right || 0; });
  Object.keys(out).forEach(function (k) { out[k].acc = out[k].seen ? Math.round(out[k].right / out[k].seen * 100) : 0; });
  return out;
}
function renderStats() {
  const s = stateStats();
  const covered = Array.from(COVER.keys()).filter(function (k) { return SRC.has(k); }).length;
  const ts = typeStats();
  $("statsTop").innerHTML = `<div class="stats-grid">` + [
    { k: "总作答", v: s.answered, s: "累计次数" }, { k: "正确率", v: s.accuracy + "%", s: "对 " + s.correct + " 次" },
    { k: "已刷题数", v: s.seen, s: "共 " + s.total + " 题" }, { k: "已掌握", v: s.mastered, s: "已刷的 " + (s.seen ? Math.round(s.mastered / s.seen * 100) : 0) + "%" },
    { k: "错题", v: s.wrong, s: "到期 " + s.due + " 道" }, { k: "连续打卡", v: streakDays() + "d", s: "今天 " + todayInfo().n + " 题" },
    { k: "源题覆盖", v: covered + "/" + (MANIFEST.total || 404), s: covered === (MANIFEST.total || 404) ? "100% 覆盖" : "仍有缺口" }, { k: "题目倍率", v: (s.total / (MANIFEST.total || 404)).toFixed(2) + "×", s: "相对 404 道源题" }
  ].map(function (x) { return `<div class="stat-card"><div class="stat-k">${x.k}</div><div class="stat-v">${x.v}</div><div class="stat-s">${x.s}</div></div>`; }).join("") + `</div>`;
  let chHtml = "";
  CH.forEach(function (c) {
    const cs = chapterStats(c.id);
    let cls = "cyan"; if (cs.accuracy < 50) cls = "red"; else if (cs.accuracy < 75) cls = "amber";
    chHtml += `<div class="bar-row"><div class="bar-label">${pad2(c.id)} ${esc(c.name)}</div><div class="bar-track"><div class="bar-fill ${cls}" style="width:${cs.accuracy}%"></div></div><div class="bar-val">${cs.accuracy}%<small> ${cs.seen}/${cs.total}</small></div></div>`;
  });
  $("statsChapters").innerHTML = chHtml;
  let typeHtml = "";
  ["choice", "judge", "multi", "fill", "calc", "discrimination"].forEach(function (k) {
    const t = TYPE[k], x = ts[k];
    typeHtml += `<div class="type-row"><div>${t.label}</div><div class="bar-track"><div class="bar-fill ${x.acc < 50 ? "red" : (x.acc < 75 ? "amber" : "")}" style="width:${x.acc}%"></div></div><div class="bar-val">${x.acc}%<small> ${x.seen} 次</small></div></div>`;
  });
  $("statsTypes").innerHTML = typeHtml + `<div class="small dim" style="margin-top:6px">正确率按累计作答计算；已掌握按「最近一次答对」计算。</div>`;
  if ($("statsRadar")) {
    const radarLabels = ["事件", "随机", "多维", "数字", "统计", "估计", "检验", "非参", "回归"];
    $("statsRadar").innerHTML = (VIZ && VIZ.radarSvg) ? VIZ.radarSvg(CH.map(function (c) { return chapterStats(c.id).pct; }), radarLabels) + `<div class="small dim radar-note">九章已掌握比例（按最近一次答对计）；越靠外越稳。</div>` : `<div class="empty">图表脚本未加载</div>`;
  }
  renderHeat($("statsHeat"), 21);
  const topics = topicStats().filter(function (t) { return t.n >= 1; }).slice(0, 10);
  if (!topics.length) $("statsTopics").innerHTML = `<div class="empty"><b>暂无薄弱项</b>做完一组题再来查看。</div>`;
  else {
    $("statsTopics").innerHTML = topics.map(function (t) {
      const cls = t.acc < 50 ? "low" : (t.acc >= 80 ? "high" : "");
      return `<div class="topic-row"><div><span class="topic-name">${esc(t.topic)}</span><span class="topic-meta">${t.n} 次作答 · 错题 ${t.wrong} 道</span></div><div class="topic-acc ${cls}">${t.acc}%</div></div>`;
    }).join("");
  }

  // error tag distribution
  if ($("statsErrors")) {
    const tags = {};
    Object.keys(state.records).forEach(function (id) { const t = state.records[id] && state.records[id].errorTag; if (t) tags[t] = (tags[t] || 0) + 1; });
    const keys = Object.keys(tags).sort(function (a, b) { return tags[b] - tags[a]; });
    const totalTags = keys.reduce(function (n, k) { return n + tags[k]; }, 0);
    if (!keys.length) $("statsErrors").innerHTML = '<div class="empty"><b>还没有错因标记</b>答错后，在反馈里点「概念不清 / 公式记错 / 计算失误…」，这里会统计。</div>';
    else $("statsErrors").innerHTML = keys.map(function (k) { const pct = Math.round(tags[k] / totalTags * 100); return '<div class="bar-row"><div class="bar-label">' + esc(k) + '</div><div class="bar-track"><div class="bar-fill amber" style="width:' + pct + '%"></div></div><div class="bar-val">' + tags[k] + '<small> ' + pct + '%</small></div></div>'; }).join("") + '<div class="small dim" style="margin-top:6px">只统计最近一次标记的错因；答对后标签仍保留，便于回看当时的卡点。</div>';
  }
}

// ---------- sources ----------
let sourceFilter = "";
function renderSources(filter) {
  filter = String(filter == null ? sourceFilter : filter).trim().toLowerCase();
  sourceFilter = filter;
  const covered = Array.from(COVER.keys()).filter(function (k) { return SRC.has(k); }).length;
  $("sourceSummary").innerHTML = [
    { k: "源题条目", v: MANIFEST.total || 404, s: "10 个原章 / 48 张扫描图" },
    { k: "已覆盖", v: covered, s: covered === (MANIFEST.total || 404) ? "100% 全覆盖" : "仍有缺口" },
    { k: "题库总量", v: BANK.length, s: (BANK.length / (MANIFEST.total || 404)).toFixed(2) + " 倍于源题" },
    { k: "显示章节", v: CH.length, s: "九章均衡" }
  ].map(function (x) { return `<div class="stat-card"><div class="stat-k">${x.k}</div><div class="stat-v">${x.v}</div><div class="stat-s">${x.s}</div></div>`; }).join("");
  let html = "";
  CH.forEach(function (c) {
    const srcs = chapterSources(c.id);
    const rows = [];
    let cov = 0;
    srcs.forEach(function (s) {
      const ids = COVER.get(s.id) || [];
      if (ids.length) cov++;
      let match = !filter || s.id.toLowerCase().indexOf(filter) >= 0;
      if (!match && ids.length) {
        for (let i = 0; i < ids.length; i++) {
          const q = BY_ID.get(ids[i]); if (!q) continue;
          if ((q.id + " " + (q.topic || "") + " " + q.q + " " + q.exp).toLowerCase().indexOf(filter) >= 0) { match = true; break; }
        }
      }
      if (!match) return;
      const links = ids.map(function (id) { return `<button class="qid-link" data-open-q="${esc(id)}">${esc(id)}</button>`; }).join("");
      rows.push(`<div class="src-row"><div class="src-id ${ids.length ? "" : "miss"}">${esc(s.id)}</div><div class="src-body"><button class="src-img" data-src-img="${esc(s.img)}">[原图]</button><span class="src-topic">${ids.length ? "由 " + ids.length + " 道题覆盖" : "未覆盖"}</span><div class="src-qids">${links || `<span class="src-missing-tag">未覆盖</span>`}</div></div></div>`);
    });
    if (!rows.length) return;
    html += `<details class="src-ch" data-src-ch="${c.id}" ${filter || c.id === 1 ? "open" : ""}><summary><span class="src-ch-title">第 ${pad2(c.id)} 章 ${esc(c.name)}</span><span class="src-ch-meta">${cov} / ${srcs.length} 覆盖 · ${chapterStats(c.id).total} 题</span></summary><div class="src-ch-body">${rows.join("")}</div></details>`;
  });
  if (!html) html = `<div class="empty"><b>没有匹配的源题</b>换个关键词：例如 4-39、贝叶斯、F 分布。</div>`;
  $("sourceList").innerHTML = html;
}
function openHelp() {
  openModal("操作说明", `<h3>刷题</h3><ul><li>首页「今日混合」= 新题 + 到期错题，系统会把到期错题打散混进新题。</li><li>刷题页可以按章节 / 题型 / 难度 / 模式 / 新题量组合。</li><li>键盘：<span class="help-kbd">1-4</span> 或 <span class="help-kbd">A-D</span> 选项（多选可多按几次），<span class="help-kbd">Enter</span> 提交 / 下一题；填空与计算请用鼠标/触摸。</li></ul><h3>错题 48 小时规则</h3><ul><li>答错：立即进入错题本，锁定 <b>48 小时</b>；期间智能模式不会抽到它。</li><li>到期：自动混进新题；做对即移出错题本，做错重新锁定 48 小时。</li><li>错题本里可手动「现在重练」，也可一次重练全部到期 / 全部错题。</li></ul><h3>六种题型</h3><ul><li><b>选择 / 判断 / 辨析</b>：提交后立即判分。</li><li><b>多选</b>：选出所有正确项；少选、错选都算错。</li><li><b>填空</b>：按空填写；数值支持分数、小数、百分数，按容差判等；部分空对也算错。</li><li><b>计算 / 解答</b>：先写过程，点「查看参考答案 & 自评」；对照评分点选择「完全正确 / 部分正确 / 待加强」。部分正确也进 48h 错题本，但会说明是部分正确。</li></ul><h3>基础 / 备考</h3><ul><li>「基础」页：九章基础卡（核心概念、必背公式、易错点、解题模板）+ 公式速查 + 九章掌握雷达。<br><b>v5 互动：</b>题卡上的「分步讲解」会按「审题 → 推导 → 结论」逐步展开；可在弹窗里写「我的理解」（只存本机）；答错后可标记错因；反馈里可点「同考点再练」。</li><li>「备考就绪度」是估算：概念卡、基础题、新题型、全库覆盖与正确率综合，不是分数预测；「下一步」会告诉你该读哪章、该做哪类题。</li><li>快捷练习：基础自测 20 题、章节基础自测 10 题、多选/填空/计算专项、整卷随机 30 题。</li></ul><h3>可视化 / 图示</h3><ul><li>「实验」页有 14 个交互实验室：频率稳定、分布实验台、中心极限定理、置信区间覆盖率、假设检验 p 值、贝叶斯基率、最小二乘回归、列联表 χ²；v5 新增蒲丰投针、二项→泊松→正态、t/χ²/F 抽样分布、功效与两类错误、估计量评选、条件概率 2×2。</li><li>刷题卡片上的「[◉] 图示」会按本题考点弹出概念图，并可一键跳到对应实验室；实验室里「返回当前练习」可回到刚才的题。</li><li>图示中的参数是教学演示值，不是本题数据的精确作图。</li></ul><h3>数据</h3><ul><li>进度只保存在本机 localStorage；换设备 / 清缓存前先在「数据」页导出 JSON。</li><li>源题覆盖可在「源题」页逐条核对；点原图可看扫描件。</li></ul><h3>说明</h3><ul><li>题目来自 OCR 原题改编 + 同考点增补；如发现争议题，以你的教材为准。</li><li>显示 9 章：原第 6 章（点估计）与原第 7 章（区间估计）合并为「参数估计」，其余原章一一对应。</li></ul>`);
}
function openSourceInfo(sid) {
  const s = SRC.get(sid);
  if (!s) { toast("找不到源题 " + sid, "bad"); return; }
  const ids = COVER.get(sid) || [];
  const list = ids.map(function (id) { const q = BY_ID.get(id); return q ? `<div style="margin:5px 0"><button class="qid-link" data-open-q="${esc(id)}">${esc(id)}</button> <span class="dim">${esc(q.topic || "")} · ${esc((TYPE[q.type] || {}).label || q.type)}</span></div>` : ""; }).join("");
  openModal("源题 " + sid, `<div class="small dim">第 ${s.num} 题 · 扫描图 ${esc(s.img)}</div><img src="./source/${encodeURIComponent(s.img)}" alt="源题 ${esc(sid)} 原图" loading="lazy"><h3>覆盖题目（${ids.length}）</h3>${list || `<div class="bad">尚未覆盖</div>`}`);
}

// ---------- data tools ----------
function exportState() {
  try {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "pstat-progress-" + dayKey(Date.now()) + ".json";
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 300);
    toast("已导出进度备份");
  } catch (e) { toast("导出失败", "bad"); }
}
function importFile(ev) {
  const f = ev.target.files && ev.target.files[0];
  if (!f) return;
  const reader = new FileReader();
  reader.onload = function () {
    try {
      const next = normalizeState(JSON.parse(String(reader.result)));
      if (!next) throw new Error("bad");
      if (!window.confirm("导入会覆盖当前浏览器中的进度，继续？")) { ev.target.value = ""; return; }
      stopTimer(); session = null; resultData = null; state = next; saveState(); renderChrome(); setView(currentView, { push: false, noScroll: true });
      toast("进度已导入");
    } catch (e) { toast("导入失败：文件格式不正确", "bad"); }
    ev.target.value = "";
  };
  reader.onerror = function () { toast("读取文件失败", "bad"); ev.target.value = ""; };
  reader.readAsText(f, "utf-8");
}
function resetAll() {
  if (!window.confirm("确定重置全部进度？错题、统计、收藏都会清空，且不可恢复。")) return;
  stopTimer(); session = null; resultData = null; state = defaultState(); saveState(); renderChrome(); setView("home", { push: false }); toast("已重置全部进度");
}

// ---------- bindings / init ----------
function bindStatic() {
  $("btnDaily").onclick = startDaily;
  if ($("btnLab")) $("btnLab").onclick = function () { setView("lab"); };
  if ($("btnBasics")) $("btnBasics").onclick = function () { setView("basics"); };
  if ($("basicsChapters")) $("basicsChapters").onclick = function (e) { const b = e.target.closest("[data-basics-ch]"); if (b) { basicsCh = Number(b.getAttribute("data-basics-ch")); renderBasics(); } };
  if ($("basicsContent")) $("basicsContent").onclick = function (e) {
    const r = e.target.closest("[data-basics-read]"); if (r) { markConcept(r.getAttribute("data-basics-read")); return; }
    const st = e.target.closest("[data-basics-start]"); if (st) { startBasicsChapter(st.getAttribute("data-basics-start")); return; }
    const vz = e.target.closest("[data-basics-viz]"); if (vz) { selectLab(labForChapter(vz.getAttribute("data-basics-viz")), true); return; }
  };
  if ($("basicsOverview")) $("basicsOverview").onclick = function (e) {
    const a = e.target.closest("[data-basics-all]"); if (a) { startBasicsAll(); return; }
    const t = e.target.closest("[data-basics-type]"); if (t) { startTypeSession(t.getAttribute("data-basics-type"), 10); return; }
    const m = e.target.closest("[data-basics-mock]"); if (m) { startWholePaper(); return; }
    const f = e.target.closest("[data-basics-formula]"); if (f) { openFormulaSheet(); return; }
  };
  if ($("labMenu")) $("labMenu").onclick = function (e) { const b = e.target.closest("[data-lab]"); if (b) selectLab(b.getAttribute("data-lab"), false); };
  if ($("labReturn")) $("labReturn").onclick = function () { if (session) setView("practice"); };
  $("btnRandom").onclick = startRandom;
  $("btnWrongDue").onclick = startDueSession;
  $("homeChapters").onclick = function (e) { const b = e.target.closest("[data-ch-start]"); if (b) startChapter(Number(b.getAttribute("data-ch-start"))); };
  $("setupChapter").onclick = function (e) { const b = e.target.closest("[data-setup-ch]"); if (!b) return; setup.chapter = b.getAttribute("data-setup-ch"); renderSetup(); };
  function bindChips(id, key, conv) { $(id).onclick = function (e) { const b = e.target.closest(".chip"); if (!b) return; const v = b.getAttribute("data-v"); setup[key] = conv ? conv(v) : v; renderSetup(); }; }
  bindChips("setupType", "type"); bindChips("setupDiff", "diff"); bindChips("setupMode", "mode"); bindChips("setupCount", "count", Number);
  $("startSession").onclick = startSetupSession;
  $("questionCard").onclick = function (e) {
    const cg = e.target.closest("[data-calc-grade]"); if (cg) { gradeCalc(cg.getAttribute("data-calc-grade")); return; }
    const opt = e.target.closest("[data-opt]"); if (opt) { selectOption(Number(opt.getAttribute("data-opt"))); return; }
    const bm = e.target.closest("[data-bookmark]");
    if (bm) { const id = bm.getAttribute("data-bookmark"); if (state.bookmarks[id]) delete state.bookmarks[id]; else state.bookmarks[id] = true; saveState(); bm.classList.toggle("on", !!state.bookmarks[id]); bm.textContent = state.bookmarks[id] ? "★ 已收藏" : "☆ 收藏"; return; }
    const hb = e.target.closest("[data-hint]");
    if (hb) { const box = $("questionCard").querySelector(".hint-box"); if (box) { box.hidden = !box.hidden; hb.textContent = box.hidden ? "[?] 看线索" : "[?] 收起线索"; } return; }
    const se = e.target.closest("[data-step-explain]");
    if (se) { const q = currentQ(); if (q) openStepExplain(q); return; }
    const et = e.target.closest("[data-error-tag]");
    if (et) { const q = currentQ(); if (q && state.records[q.id]) { state.records[q.id].errorTag = et.getAttribute("data-error-tag"); saveState(); $("questionCard").querySelectorAll("[data-error-tag]").forEach(function (b) { b.classList.toggle("on", b.getAttribute("data-error-tag") === state.records[q.id].errorTag); }); toast("已记录错因：" + state.records[q.id].errorTag); } return; }
    const sim = e.target.closest("[data-similar]");
    if (sim) { startSimilar(sim.getAttribute("data-similar")); return; }
    const vb = e.target.closest("[data-viz]");
    if (vb) { const q = currentQ(); if (q) openQuestionViz(q); return; }
  };
  $("questionCard").oninput = function (e) {
    const fi = e.target.closest("[data-fill]"); if (!fi || !session || session.answered) return;
    const q = currentQ(); if (!q || q.type !== "fill") return;
    const idx = Number(fi.getAttribute("data-fill"));
    if (!Array.isArray(session.selected)) session.selected = [];
    session.selected[idx] = fi.value;
    $("btnSubmit").disabled = !fillReady(q);
  };
  $("btnSubmit").onclick = submitAnswer;
  $("btnNext").onclick = nextQuestion;
  $("btnQuit").onclick = quitSession; $("btnQuitTop").onclick = quitSession;
  $("btnWrongDueAll").onclick = startDueSession; $("btnWrongAll").onclick = startAllWrong;
  $("wrongList").onclick = function (e) {
    const s = e.target.closest("[data-wrong-single]"); if (s) { startSingle(s.getAttribute("data-wrong-single")); return; }
    const x = e.target.closest("[data-wrong-exp]"); if (x) { const id = x.getAttribute("data-wrong-exp"); const box = $("wrongList").querySelector("[data-exp-for=\"" + id + "\"]"); if (box) { box.hidden = !box.hidden; if (!box.hidden) renderMath(box); } return; }
  };
  $("modal").addEventListener("click", function (e) {
    const nx = e.target.closest("[data-step-next]"); if (nx) { if (stepState && stepState.idx < stepState.steps.length - 1) { stepState.idx++; renderStepModal(); } return; }
    const pv = e.target.closest("[data-step-prev]"); if (pv) { if (stepState && stepState.idx > 0) { stepState.idx--; renderStepModal(); } return; }
    const al = e.target.closest("[data-step-all]"); if (al) { if (stepState) { stepState.idx = stepState.steps.length - 1; renderStepModal(); } return; }
    const sm = e.target.closest("[data-similar]"); if (sm) { startSimilar(sm.getAttribute("data-similar")); return; }
  });
  $("modalBody").addEventListener("input", function (e) {
    const ta = e.target.closest("[data-step-note]"); if (ta && stepState) { state.notes = state.notes || {}; state.notes[stepState.q.id] = String(ta.value || "").slice(0, 5000); saveState(); }
  });
  $("btnGraphReset").onclick = function () { renderGraph(1); };
  $("graphWrap").onclick = function (e) { const g = e.target.closest("[data-gch]"); if (g) renderGraph(Number(g.getAttribute("data-gch"))); };
  $("graphWrap").onkeydown = function (e) { if (e.key !== "Enter" && e.key !== " ") return; const g = e.target.closest("[data-gch]"); if (g) { e.preventDefault(); renderGraph(Number(g.getAttribute("data-gch"))); } };
  $("graphDetail").onclick = function (e) {
    const a = e.target.closest("[data-graph-start]"); if (a) { startChapter(Number(a.getAttribute("data-graph-start"))); return; }
    const gl = e.target.closest("[data-graph-lab]"); if (gl) { selectLab(labForChapter(gl.getAttribute("data-graph-lab")), true); return; }
    const b = e.target.closest("[data-graph-src]");
    if (b) { const ch = Number(b.getAttribute("data-graph-src")); sourceFilter = ""; if ($("sourceSearch")) $("sourceSearch").value = ""; setView("sources"); setTimeout(function () { const d = $("sourceList").querySelector("details[data-src-ch=\"" + ch + "\"]"); if (d) { d.open = true; try { d.scrollIntoView({ behavior: "smooth", block: "start" }); } catch (err) {} } }, 60); }
  };
  $("btnHelp").onclick = openHelp;
  $("modalClose").onclick = closeModal;
  $("modal").addEventListener("click", function (e) { if (e.target.getAttribute("data-close") === "1") closeModal(); });
  $("btnExport").onclick = exportState; $("btnExportHome").onclick = exportState;
  $("btnImport").onclick = function () { $("importFile").click(); }; $("btnImportHome").onclick = function () { $("importFile").click(); };
  $("btnReset").onclick = resetAll; $("btnResetHome").onclick = resetAll;
  $("importFile").onchange = importFile;
  if ($("workedFilter")) $("workedFilter").onclick = function (e) { const b = e.target.closest("[data-worked-filter]"); if (b) { workedCh = b.getAttribute("data-worked-filter"); renderWorked(); } };
  if ($("workedList")) $("workedList").onclick = function (e) {
    const b = e.target.closest("[data-worked-start]"); if (b) { startSingle(b.getAttribute("data-worked-start")); return; }
    const se = e.target.closest("[data-step-explain]"); if (se) { const q = BY_ID.get(se.getAttribute("data-step-explain")); if (q) openStepExplain(q); return; }
  };
  if ($("paperList")) $("paperList").onclick = function (e) { const b = e.target.closest("[data-paper-start]"); if (b) { startPaper(b.getAttribute("data-paper-start")); return; } };
  if ($("typeList")) $("typeList").onclick = function (e) { const b = e.target.closest("[data-type-practice]"); if (b) { startTypeSession(b.getAttribute("data-type-practice"), 10); return; } };
  $("sourceSearch").oninput = function () { renderSources(this.value); };
  $("btnExpandAll").onclick = function () { $("sourceList").querySelectorAll("details").forEach(function (d) { d.open = true; }); };
  $("btnCollapseAll").onclick = function () { $("sourceList").querySelectorAll("details").forEach(function (d) { d.open = false; }); };
  document.addEventListener("click", function (e) {
    const nav = e.target.closest("[data-nav]"); if (nav) { setView(nav.getAttribute("data-nav")); return; }
    const labOpen = e.target.closest("[data-lab-open]"); if (labOpen) { if (!$("modal").hidden) closeModal(); selectLab(labOpen.getAttribute("data-lab-open"), true); return; }
    const open = e.target.closest("[data-open-q]"); if (open) { if (!$("modal").hidden) closeModal(); startSingle(open.getAttribute("data-open-q")); return; }
    const sl = e.target.closest("[data-src-link]"); if (sl) { openSourceInfo(sl.getAttribute("data-src-link")); return; }
    const si = e.target.closest("[data-src-img]"); if (si) { const img = si.getAttribute("data-src-img"); openModal("源题原图", `<div class="small dim">${esc(img)}</div><img src="./source/${encodeURIComponent(img)}" alt="源题原图" loading="lazy">`); return; }
  });
  document.addEventListener("keydown", function (e) {
    if (!$("modal").hidden) { if (e.key === "Escape") closeModal(); return; }
    const tag = ((e.target && e.target.tagName) || "").toLowerCase(); if (tag === "input" || tag === "textarea") return;
    if (currentView === "practice" && session && !session.finished) {
      const q = currentQ(); if (!q) return;
      if (!session.answered) {
        let idx = -1;
        if (q.type === "choice" || q.type === "judge" || q.type === "discrimination" || q.type === "multi") {
          if (/^[1-4]$/.test(e.key)) idx = Number(e.key) - 1;
          else if (/^[a-dA-D]$/.test(e.key)) idx = OPT_KEYS.indexOf(e.key.toUpperCase());
          if (idx >= 0 && idx < optsOf(q).length) { e.preventDefault(); selectOption(idx); return; }
        }
        if (e.key === "Enter") {
          const ready = q.type === "calc" ? !session.calcRevealed : (q.type === "multi" ? ((session.selected || []).length > 0) : (q.type === "fill" ? fillReady(q) : session.selected != null));
          if (ready) { e.preventDefault(); submitAnswer(); return; }
        }
      } else if (e.key === "Enter") { e.preventDefault(); nextQuestion(); return; }
    }
  });
  window.addEventListener("popstate", function () { const v = (location.hash || "#home").slice(1); setView(VALID_VIEWS.indexOf(v) >= 0 ? v : "home", { push: false }); });
}
function init() {
  bindStatic();
  if (!BANK.length) { toast("题库未加载：请确认 data/questions.js 已生成", "bad"); }
  const initial = (location.hash || "#home").slice(1);
  setView(VALID_VIEWS.indexOf(initial) >= 0 ? initial : "home", { push: false, noScroll: true });
}
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
}());