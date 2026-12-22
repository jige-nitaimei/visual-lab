(function () {
"use strict";
var P = window.PSTAT_VIZ; if (!P || !P.labTools || !P.LAB_DEF) return;
var U = P.util, C = P.COL, T = P.labTools, DEF = P.LAB_DEF;
var LA = [
  { id: "buffon", icon: "∿", kicker: "GEOMETRY / BUFFON", title: "蒲丰投针 · 几何概型", desc: "随机投针穿过平行线，用频率估计 π。可调针长/线距比，扔 100 / 1000 / 10000 次，看几何概型怎样把概率和面积比连起来。", note: "蒲丰投针：P(针与线相交)=2L/(πd)。当 L≤d 时可直接做；这是几何概型的经典模型，不是“π 的魔法公式”。" },
  { id: "approx", icon: "≈", kicker: "APPROX / BINOM", title: "二项 → 泊松 → 正态", desc: "拖动 n 与 p，看二项分布怎样被泊松（n 大 p 小）或正态（np、npq 都够大）近似；叠加柱与曲线，直接看误差。", note: "泊松近似：n 大、p 小、np 适中；正态近似：np 与 nq 都不太小。近似不是恒等，参数越偏，误差越大。" },
  { id: "sampling", icon: "◔", kicker: "SAMPLING / T-CHI2-F", title: "抽样分布 t / χ² / F", desc: "切换 t、χ²、F，拖动自由度，看概率密度、上侧临界值和拒绝域怎样变化；这是区间估计与假设检验的底座。", note: "t 对称、尾巴比正态厚；χ² 只取非负值、右偏；F 也是右偏。自由度越大，t 越接近正态，χ²/F 越接近正态形状。" },
  { id: "power", icon: "⚡", kicker: "POWER / TWO ERRORS", title: "功效与两类错误", desc: "调样本量 n、效应量 d 和 α，看 H0 与 H1 两条分布、拒绝域、第一类错误 α 和第二类错误 β 如何此消彼长。", note: "α 是 H0 为真时错误拒绝；β 是 H1 为真时没拒绝；功效 = 1−β。n 越大、效应越大，功效越高。" },
  { id: "estimator", icon: "⚖", kicker: "ESTIMATOR / BIAS-VAR", title: "估计量评选", desc: "从正态、均匀、指数总体反复抽样，比较样本均值与样本中位数的偏差、方差和 MSE；看“无偏”不等于“更准”。", note: "无偏看 E(估计)=真值；有效看方差；MSE=偏差²+方差。对偏态总体，中位数方差大且有偏，但更抗异常值。" },
  { id: "conditional", icon: "▦", kicker: "CONDITION / 2x2", title: "条件概率 2×2", desc: "拖 P(A)、P(B)、P(AB)，看 2×2 联合概率表、条件概率和独立性判断；把“独立”和“互斥”彻底分开。", note: "独立：P(AB)=P(A)P(B)；互斥：P(AB)=0。互斥一般不正独立（除非概率为 0）。" }
];
LA.forEach(function (x) {
  DEF[x.id] = { icon: x.icon, kicker: x.kicker, title: x.title, desc: x.desc, note: x.note };
  P.LABS.push({ id: x.id, icon: x.icon, title: x.title, kicker: x.kicker, desc: x.desc });
});

// ---------- 9. BUFFON ----------
function mountBuffon(root) {
  var def = DEF.buffon;
  root.innerHTML = T.shell(def, '<div class="lab-grid"><div class="lab-controls">' +
    '<label class="lab-control"><span>针长 / 线距 L/d <b data-out="ratio">0.60</b></span><input type="range" data-ratio min="0.1" max="1" step="0.05" value="0.6"></label>' +
    '<div class="lab-btn-row"><button class="mini" data-add="100">+100 次</button><button class="mini" data-add="1000">+1000 次</button><button class="mini" data-add="10000">+10000 次</button><button class="mini" data-reset>重置</button></div>' +
    '<div class="lab-stats" data-stats></div></div>' +
    '<div class="lab-canvas-wrap"><canvas data-canvas></canvas></div></div>');
  var canvas = root.querySelector("[data-canvas]"), statsEl = root.querySelector("[data-stats]"), ratioEl = root.querySelector("[data-ratio]");
  var n = 0, hits = 0, needles = [], rand = U.rng(11);
  function reset() { n = 0; hits = 0; needles = []; rand = U.rng((Date.now() % 100000) + 3); add(100); }
  function add(k) {
    var L = +ratioEl.value;
    for (var i = 0; i < k; i++) {
      var x = 0.2 + rand() * 9.6, y = rand() * 4, th = Math.PI * rand();
      var dy = (L / 2) * Math.sin(th);
      var hit = Math.floor(y - dy) !== Math.floor(y + dy);
      n++; if (hit) hits++; needles.push([x, y, th, hit]);
    }
    draw();
  }
  function draw() {
    var box = U.setupCanvas(canvas, 340), ctx = box.ctx, w = box.w, h = box.h, L = +ratioEl.value;
    contextClear(ctx, w, h);
    var padL = 38, padR = 18, padT = 18, padB = 30, pw = w - padL - padR, ph = h - padT - padB;
    function X(x) { return padL + x / 10 * pw; } function Y(y) { return padT + (1 - y / 4) * ph; }
    ctx.strokeStyle = C.line; ctx.lineWidth = 1.2;
    for (var y = 0; y <= 4; y++) { ctx.beginPath(); ctx.moveTo(X(0), Y(y)); ctx.lineTo(X(10), Y(y)); ctx.stroke(); }
    ctx.strokeStyle = C.grid; ctx.strokeRect(padL, padT, pw, ph);
    needles.slice(-1200).forEach(function (q) {
      var dx = (L / 2) * Math.cos(q[2]), dy = (L / 2) * Math.sin(q[2]);
      ctx.strokeStyle = q[3] ? C.green : C.cyan; ctx.globalAlpha = q[3] ? 0.85 : 0.35; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(X(q[0] - dx), Y(q[1] - dy)); ctx.lineTo(X(q[0] + dx), Y(q[1] + dy)); ctx.stroke();
    });
    ctx.globalAlpha = 1; ctx.fillStyle = C.dim; ctx.font = "11px Microsoft YaHei, Consolas, monospace"; ctx.textAlign = "left";
    ctx.fillText("平行线间距 d = 1；针长 L = " + U.fmt(L, 2), padL + 4, padT + 14);
    var p = n ? hits / n : 0;
    T.readStats(statsEl, [["投掷次数", String(n)], ["相交次数", String(hits)], ["频率 P̂", n ? U.fmt(p, 4) : "—"], ["π 估计 2L/(P̂d)", p ? U.fmt(2 * L / p, 4) : "—"], ["|π̂−π|", p ? U.fmt(Math.abs(2 * L / p - Math.PI), 4) : "—"]]);
  }
  function contextClear(ctx, w, h) { ctx.clearRect(0, 0, w, h); ctx.fillStyle = C.bg; ctx.fillRect(0, 0, w, h); }
  ratioEl.addEventListener("input", function () { root.querySelector("[data-out=ratio]").textContent = U.fmt(+ratioEl.value, 2); reset(); });
  root.querySelectorAll("[data-add]").forEach(function (b) { b.addEventListener("click", function () { add(+b.getAttribute("data-add")); }); });
  root.querySelector("[data-reset]").addEventListener("click", reset);
  reset();
}

// ---------- 10. APPROX ----------
function mountApprox(root) {
  var def = DEF.approx;
  root.innerHTML = T.shell(def, '<div class="lab-grid"><div class="lab-controls">' +
    '<label class="lab-control"><span>二项 n <b data-out="n">20</b></span><input type="range" data-n min="5" max="100" step="1" value="20"></label>' +
    '<label class="lab-control"><span>成功概率 p <b data-out="p">0.15</b></span><input type="range" data-p min="0.01" max="0.5" step="0.01" value="0.15"></label>' +
    '<label class="lab-control"><span>近似方式</span><select data-mode><option value="poisson">泊松 P(np)</option><option value="normal">正态 N(np,npq)</option></select></label>' +
    '<div class="lab-stats" data-stats></div></div>' +
    '<div class="lab-canvas-wrap"><canvas data-canvas></canvas></div></div>');
  var canvas = root.querySelector("[data-canvas]"), statsEl = root.querySelector("[data-stats]");
  var nEl = root.querySelector("[data-n]"), pEl = root.querySelector("[data-p]"), modeEl = root.querySelector("[data-mode]");
  function draw() {
    var n = +nEl.value, p = +pEl.value, mode = modeEl.value, lam = n * p, sd = Math.sqrt(n * p * (1 - p));
    var ys = [], maxY = 0;
    for (var k = 0; k <= n; k++) { var v = U.binomPmf(n, p, k); ys.push(v); if (v > maxY) maxY = v; }
    var ymax = maxY * 1.28 || 1;
    var box = U.setupCanvas(canvas, 330), ctx = box.ctx, w = box.w, h = box.h;
    var g = T.frame(ctx, w, h, { xmin: -0.5, xmax: n + 0.5, ymin: 0, ymax: ymax, yticks: 4, title: "二项 B(" + n + "," + U.fmt(p, 2) + ") 与 " + (mode === "poisson" ? "泊松 P(" + U.fmt(lam, 1) + ")" : "正态 N(" + U.fmt(lam, 1) + "," + U.fmt(sd, 2) + "²)"), xlabel: "k / x", xfmt: function (v) { return U.fmt(v, 0); } });
    var bw = g.pw / (n + 1) * 0.68;
    ys.forEach(function (v, k) { var y = g.Y(v); ctx.fillStyle = "rgba(61,255,139,0.55)"; ctx.fillRect(g.X(k) - bw / 2, y, bw, Math.max(0, g.Y(0) - y)); });
    if (mode === "poisson") {
      ctx.strokeStyle = C.amber; ctx.fillStyle = C.amber; ctx.lineWidth = 1.6;
      for (var j = 0; j <= n; j++) { var pv = U.poissonPmf(lam, j); var yy = g.Y(pv); ctx.beginPath(); ctx.arc(g.X(j), yy, 2.2, 0, Math.PI * 2); ctx.fill(); }
    } else {
      T.line(ctx, g, function (x) { return x < 0 ? 0 : U.normPdf((x - lam) / sd) / sd; }, 0, n, C.amber, 2);
    }
    var err = 0; for (var q = 0; q <= n; q++) { var bv = U.binomPmf(n, p, q); var av = mode === "poisson" ? U.poissonPmf(lam, q) : (q < 0 ? 0 : U.normPdf((q - lam) / sd) / sd); err = Math.max(err, Math.abs(bv - av)); }
    T.readStats(statsEl, [["n", String(n)], ["p", U.fmt(p, 2)], ["均值 np", U.fmt(lam, 2)], ["方差 npq", U.fmt(n * p * (1 - p), 2)], ["最大绝对误差", U.fmt(err, 4)]]);
  }
  function sync() { root.querySelector("[data-out=n]").textContent = nEl.value; root.querySelector("[data-out=p]").textContent = U.fmt(+pEl.value, 2); }
  nEl.addEventListener("input", function () { sync(); draw(); });
  pEl.addEventListener("input", function () { sync(); draw(); });
  modeEl.addEventListener("change", draw);
  sync(); draw();
}

// ---------- 11. SAMPLING ----------
function mountSampling(root) {
  var def = DEF.sampling;
  root.innerHTML = T.shell(def, '<div class="lab-grid"><div class="lab-controls">' +
    '<label class="lab-control"><span>分布</span><select data-dist><option value="t">t 分布</option><option value="chi2">χ² 分布</option><option value="f">F 分布</option></select></label>' +
    '<label class="lab-control" data-p="d1"><span>自由度 df1 <b data-out="d1">5</b></span><input type="range" data-d1 min="1" max="30" step="1" value="5"></label>' +
    '<label class="lab-control" data-p="d2"><span>自由度 df2 <b data-out="d2">10</b></span><input type="range" data-d2 min="3" max="40" step="1" value="10"></label>' +
    '<label class="lab-control"><span>上侧显著性 α</span><select data-alpha><option value="0.10">0.10</option><option value="0.05" selected>0.05</option><option value="0.01">0.01</option></select></label>' +
    '<div class="lab-stats" data-stats></div></div>' +
    '<div class="lab-canvas-wrap"><canvas data-canvas></canvas></div></div>');
  var canvas = root.querySelector("[data-canvas]"), statsEl = root.querySelector("[data-stats]"), distEl = root.querySelector("[data-dist]"), d1El = root.querySelector("[data-d1]"), d2El = root.querySelector("[data-d2]"), aEl = root.querySelector("[data-alpha]");
  function simpson(fn, a, b, n) { n = n || 200; var h = (b - a) / n, s = fn(a) + fn(b); for (var i = 1; i < n; i++) s += (i % 2 ? 4 : 2) * fn(a + i * h); return s * h / 3; }
  function cdfT(x, df) { return simpson(function (t) { return U.tPdf(t, df); }, -10, x, 300); }
  function cdfF(x, d1, d2) { return x <= 0 ? 0 : simpson(function (t) { return U.fPdf(t, d1, d2); }, 0, x, 300); }
  function upper(fn, alpha, sup) { var lo = 0, hi = sup; for (var i = 0; i < 60; i++) { var mid = (lo + hi) / 2; if (1 - fn(mid) > alpha) lo = mid; else hi = mid; } return (lo + hi) / 2; }
  function draw() {
    var type = distEl.value, d1 = +d1El.value, d2 = +d2El.value, alpha = +aEl.value;
    var pdf, cdf, xmin = 0, xmax = 1, label = "", sup = 10;
    if (type === "t") { pdf = function (x) { return U.tPdf(x, d1); }; cdf = function (x) { return cdfT(x, d1); }; xmin = -4; xmax = 4; sup = 6; label = "t(" + d1 + ")"; }
    else if (type === "chi2") { pdf = function (x) { return U.chi2Pdf(x, d1); }; cdf = function (x) { return U.chi2Cdf(x, d1); }; xmax = Math.max(18, d1 + 5 * Math.sqrt(2 * d1)); sup = xmax; label = "χ²(" + d1 + ")"; }
    else { pdf = function (x) { return U.fPdf(x, d1, d2); }; cdf = function (x) { return cdfF(x, d1, d2); }; xmax = 8; sup = 20; label = "F(" + d1 + "," + d2 + ")"; }
    var crit = upper(cdf, alpha, sup);
    var ymax = 0; for (var i = 0; i <= 120; i++) ymax = Math.max(ymax, pdf(xmin + (xmax - xmin) * i / 120)); ymax = ymax * 1.25 || 0.4;
    var box = U.setupCanvas(canvas, 330), ctx = box.ctx, w = box.w, h = box.h;
    var g = T.frame(ctx, w, h, { xmin: xmin, xmax: xmax, ymin: 0, ymax: ymax, yticks: 4, title: label + " 概率密度（上侧 α=" + alpha + "）", xlabel: "统计量", xfmt: function (v) { return U.fmt(v, 1); } });
    T.shade(ctx, g, pdf, Math.min(crit, xmax), xmax, C.red, 0.24);
    T.line(ctx, g, pdf, xmin, xmax, C.green, 2);
    ctx.strokeStyle = C.amber; ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.moveTo(g.X(crit), g.Y(0)); ctx.lineTo(g.X(crit), g.Y(ymax)); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = C.amber; ctx.font = "11px Microsoft YaHei, Consolas, monospace"; ctx.textAlign = "left"; ctx.fillText("临界值 " + U.fmt(crit, 3), g.X(crit) + 5, g.Y(ymax * 0.9));
    d1El.parentNode.style.display = type === "f" || type === "t" || type === "chi2" ? "" : "none";
    d2El.parentNode.style.display = type === "f" ? "" : "none";
    root.querySelector("[data-out=d1]").textContent = d1El.value; root.querySelector("[data-out=d2]").textContent = d2El.value;
    T.readStats(statsEl, [["分布", label], ["自由度", type === "f" ? "(" + d1 + "," + d2 + ")" : "(" + d1 + ")"], ["α", String(alpha)], ["上侧临界值", U.fmt(crit, 4)], ["P(T>临界)", U.fmt(alpha, 3)]]);
  }
  [distEl, d1El, d2El, aEl].forEach(function (el) { el.addEventListener(el.tagName === "SELECT" ? "change" : "input", draw); });
  draw();
}

// ---------- 12. POWER ----------
function mountPower(root) {
  var def = DEF.power;
  root.innerHTML = T.shell(def, '<div class="lab-grid"><div class="lab-controls">' +
    '<label class="lab-control"><span>样本量 n <b data-out="n">25</b></span><input type="range" data-n min="5" max="100" step="1" value="25"></label>' +
    '<label class="lab-control"><span>效应量 d <b data-out="d">0.50</b></span><input type="range" data-d min="0.1" max="1" step="0.05" value="0.5"></label>' +
    '<label class="lab-control"><span>显著性 α</span><select data-alpha><option value="0.10">0.10</option><option value="0.05" selected>0.05</option><option value="0.01">0.01</option></select></label>' +
    '<div class="lab-stats" data-stats></div></div>' +
    '<div class="lab-canvas-wrap"><canvas data-canvas></canvas></div></div>');
  var canvas = root.querySelector("[data-canvas]"), statsEl = root.querySelector("[data-stats]"), nEl = root.querySelector("[data-n]"), dEl = root.querySelector("[data-d]"), aEl = root.querySelector("[data-alpha]");
  function draw() {
    var n = +nEl.value, d = +dEl.value, alpha = +aEl.value, delta = d * Math.sqrt(n), crit = U.invNorm(1 - alpha);
    var power = 1 - U.normCdf(crit - delta), beta = 1 - power;
    var box = U.setupCanvas(canvas, 330), ctx = box.ctx, w = box.w, h = box.h;
    var g = T.frame(ctx, w, h, { xmin: -4, xmax: Math.max(4, 4 + delta), ymin: 0, ymax: 0.45, yticks: 4, title: "右侧检验：H0 与 H1（n=" + n + "，d=" + U.fmt(d, 2) + "）", xlabel: "Z" });
    T.shade(ctx, g, U.normPdf, crit, 4, C.red, 0.26);
    T.shade(ctx, g, function (x) { return U.normPdf(x - delta); }, -4, crit, C.amber, 0.26);
    T.line(ctx, g, U.normPdf, -4, 4, C.green, 2);
    T.line(ctx, g, function (x) { return U.normPdf(x - delta); }, -4, Math.max(4, 4 + delta), C.cyan, 2);
    ctx.strokeStyle = C.red; ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.moveTo(g.X(crit), g.Y(0)); ctx.lineTo(g.X(crit), g.Y(0.42)); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = C.dim; ctx.font = "11px Microsoft YaHei, Consolas, monospace"; ctx.textAlign = "left";
    ctx.fillText("H0", g.X(0.2), g.Y(0.4)); ctx.fillText("H1", g.X(delta + 0.2), g.Y(0.4));
    T.readStats(statsEl, [["δ = d√n", U.fmt(delta, 3)], ["临界值 zα", U.fmt(crit, 3)], ["α（H0 下）", U.fmt(alpha, 3)], ["β（H1 下）", U.fmt(beta, 3)], ["功效 1−β", U.fmt(power, 3)]]);
  }
  nEl.addEventListener("input", function () { root.querySelector("[data-out=n]").textContent = nEl.value; draw(); });
  dEl.addEventListener("input", function () { root.querySelector("[data-out=d]").textContent = U.fmt(+dEl.value, 2); draw(); });
  aEl.addEventListener("change", draw);
  draw();
}

// ---------- 13. ESTIMATOR ----------
function mountEstimator(root) {
  var def = DEF.estimator;
  root.innerHTML = T.shell(def, '<div class="lab-grid"><div class="lab-controls">' +
    '<label class="lab-control"><span>总体</span><select data-pop><option value="normal">正态 N(0,1)</option><option value="uniform">均匀 U(0,1)</option><option value="exponential">指数 Exp(1)</option></select></label>' +
    '<label class="lab-control"><span>样本量 n <b data-out="n">15</b></span><input type="range" data-n min="5" max="50" step="1" value="15"></label>' +
    '<label class="lab-control"><span>重复次数</span><select data-reps><option value="500">500</option><option value="1000" selected>1000</option><option value="2000">2000</option></select></label>' +
    '<div class="lab-btn-row"><button class="mini" data-reroll>重新抽样</button></div>' +
    '<div class="lab-stats" data-stats></div>' +
    '<div class="lab-legend"><span><i class="dot cyan"></i>样本均值</span><span><i class="dot magenta"></i>样本中位数</span></div></div>' +
    '<div class="lab-canvas-wrap"><canvas data-canvas></canvas></div></div>');
  var canvas = root.querySelector("[data-canvas]"), statsEl = root.querySelector("[data-stats]"), popEl = root.querySelector("[data-pop]"), nEl = root.querySelector("[data-n]"), repsEl = root.querySelector("[data-reps]");
  var seed = 5;
  function sample(type, n, rand) {
    var arr = [], i;
    if (type === "normal") for (i = 0; i < n; i++) arr.push(T.gauss(rand));
    else if (type === "uniform") for (i = 0; i < n; i++) arr.push(rand());
    else for (i = 0; i < n; i++) arr.push(-Math.log(1 - rand()));
    arr.sort(function (a, b) { return a - b; });
    var mean = arr.reduce(function (a, b) { return a + b; }, 0) / n;
    var med = n % 2 ? arr[(n - 1) / 2] : (arr[n / 2 - 1] + arr[n / 2]) / 2;
    return { mean: mean, med: med };
  }
  function draw() {
    var type = popEl.value, n = +nEl.value, reps = +repsEl.value, rand = U.rng(seed++);
    var mu = type === "normal" ? 0 : type === "uniform" ? 0.5 : 1;
    var means = [], meds = [];
    for (var r = 0; r < reps; r++) { var s = sample(type, n, rand); means.push(s.mean); meds.push(s.med); }
    var lo = Math.min.apply(null, means.concat(meds)), hi = Math.max.apply(null, means.concat(meds));
    var pad = (hi - lo) * 0.06 || 0.1; lo -= pad; hi += pad;
    var bins = 32, c1 = new Array(bins).fill(0), c2 = new Array(bins).fill(0);
    means.forEach(function (v) { var k = Math.floor((v - lo) / (hi - lo) * bins); if (k < 0) k = 0; if (k >= bins) k = bins - 1; c1[k]++; });
    meds.forEach(function (v) { var k = Math.floor((v - lo) / (hi - lo) * bins); if (k < 0) k = 0; if (k >= bins) k = bins - 1; c2[k]++; });
    var box = U.setupCanvas(canvas, 330), ctx = box.ctx, w = box.w, h = box.h, wb = (hi - lo) / bins, maxd = 0;
    c1.forEach(function (c) { maxd = Math.max(maxd, c / reps / wb); }); c2.forEach(function (c) { maxd = Math.max(maxd, c / reps / wb); });
    var g = T.frame(ctx, w, h, { xmin: lo, xmax: hi, ymin: 0, ymax: maxd * 1.15 || 1, yticks: 4, title: "样本均值 vs 样本中位数的抽样分布（" + reps + " 次）", xlabel: "估计值" });
    for (var j = 0; j < bins; j++) { var x0 = g.X(lo + j * wb); var y1 = g.Y(c1[j] / reps / wb), y2 = g.Y(c2[j] / reps / wb); ctx.fillStyle = "rgba(56,232,255,0.38)"; ctx.fillRect(x0 + 0.5, y1, Math.max(1, g.pw / bins - 1), Math.max(0, g.Y(0) - y1)); ctx.fillStyle = "rgba(255,79,216,0.34)"; ctx.fillRect(x0 + 0.5, y2, Math.max(1, g.pw / bins - 1), Math.max(0, g.Y(0) - y2)); }
    ctx.strokeStyle = C.amber; ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.moveTo(g.X(mu), g.Y(0)); ctx.lineTo(g.X(mu), g.Y(maxd * 1.1)); ctx.stroke(); ctx.setLineDash([]);
    function statOf(arr) { var m = arr.reduce(function (a, b) { return a + b; }, 0) / arr.length; var v = arr.reduce(function (a, b) { return a + (b - m) * (b - m); }, 0) / arr.length; var bias = m - mu; return { bias: bias, v: v, mse: v + bias * bias }; }
    var a = statOf(means), b = statOf(meds);
    T.readStats(statsEl, [["真值 μ", U.fmt(mu, 2)], ["均值 偏差", U.fmt(a.bias, 3)], ["均值 方差", U.fmt(a.v, 3)], ["均值 MSE", U.fmt(a.mse, 3)], ["中位数 偏差", U.fmt(b.bias, 3)], ["中位数 方差", U.fmt(b.v, 3)], ["中位数 MSE", U.fmt(b.mse, 3)]]);
  }
  popEl.addEventListener("change", draw); nEl.addEventListener("input", function () { root.querySelector("[data-out=n]").textContent = nEl.value; draw(); }); repsEl.addEventListener("change", draw);
  root.querySelector("[data-reroll]").addEventListener("click", draw);
  draw();
}

// ---------- 14. CONDITIONAL ----------
function mountConditional(root) {
  var def = DEF.conditional;
  root.innerHTML = T.shell(def, '<div class="lab-grid"><div class="lab-controls">' +
    '<label class="lab-control"><span>P(A) <b data-out="pa">0.50</b></span><input type="range" data-pa min="0.1" max="0.9" step="0.05" value="0.5"></label>' +
    '<label class="lab-control"><span>P(B) <b data-out="pb">0.40</b></span><input type="range" data-pb min="0.1" max="0.9" step="0.05" value="0.4"></label>' +
    '<label class="lab-control"><span>P(AB) <b data-out="pab">0.20</b></span><input type="range" data-pab min="0" max="1" step="0.01" value="0.2"></label>' +
    '<div class="lab-stats" data-stats></div></div>' +
    '<div class="lab-canvas-wrap"><canvas data-canvas></canvas></div></div>');
  var canvas = root.querySelector("[data-canvas]"), statsEl = root.querySelector("[data-stats]");
  var paEl = root.querySelector("[data-pa]"), pbEl = root.querySelector("[data-pb]"), pabEl = root.querySelector("[data-pab]");
  function draw() {
    var pa = +paEl.value, pb = +pbEl.value, pab = +pabEl.value;
    var lo = Math.max(0, pa + pb - 1), hi = Math.min(pa, pb);
    pab = Math.max(lo, Math.min(hi, pab)); pabEl.value = pab;
    var pA1B = pa ? pab / pa : 0, pB1A = pb ? pab / pb : 0;
    var pA0B = pa - pab, p0AB = pb - pab, p00 = 1 - pa - pb + pab;
    var box = U.setupCanvas(canvas, 330), ctx = box.ctx, w = box.w, h = box.h;
    ctx.clearRect(0, 0, w, h); ctx.fillStyle = C.bg; ctx.fillRect(0, 0, w, h);
    var pad = 24, x = pad, y = pad, pw = w - pad * 2, ph = h - pad * 2;
    function rect(x0, y0, x1, y1, col, label) { ctx.fillStyle = col; ctx.fillRect(x0, y0, x1, y1); ctx.strokeStyle = C.bg; ctx.lineWidth = 2; ctx.strokeRect(x0, y0, x1, y1); ctx.fillStyle = C.text; ctx.font = "12px Microsoft YaHei, Consolas, monospace"; ctx.textAlign = "center"; if (label) ctx.fillText(label, x0 + x1 / 2, y0 + y1 / 2 + 4); }
    var x1 = pw * pa, yA = ph * pA1B, y0A = ph * ((pb - pab) / (1 - pa || 1));
    rect(x, y, x1, yA, "rgba(61,255,139,0.48)", "AB " + U.fmt(pab, 2));
    rect(x, y + yA, x1, ph - yA, "rgba(56,232,255,0.32)", "A¬B " + U.fmt(pA0B, 2));
    rect(x + x1, y, pw - x1, y0A, "rgba(255,210,63,0.34)", "¬AB " + U.fmt(p0AB, 2));
    rect(x + x1, y + y0A, pw - x1, ph - y0A, "rgba(120,130,140,0.24)", "¬A¬B " + U.fmt(p00, 2));
    ctx.strokeStyle = C.dim; ctx.lineWidth = 1; ctx.strokeRect(x, y, pw, ph);
    ctx.fillStyle = C.dim; ctx.font = "11px Microsoft YaHei, Consolas, monospace"; ctx.textAlign = "left"; ctx.fillText("A（宽 P(A)=" + U.fmt(pa, 2) + "）", x + 2, h - 6); ctx.fillText("¬A", x + x1 + 4, h - 6);
    paEl.parentNode.parentNode.querySelector("[data-out=pa]").textContent = U.fmt(pa, 2); root.querySelector("[data-out=pb]").textContent = U.fmt(pb, 2); root.querySelector("[data-out=pab]").textContent = U.fmt(pab, 2);
    T.readStats(statsEl, [["P(AB)", U.fmt(pab, 3)], ["P(A|B)", U.fmt(pB1A, 3)], ["P(B|A)", U.fmt(pA1B, 3)], ["P(A∪B)", U.fmt(pa + pb - pab, 3)], ["独立？", Math.abs(pab - pa * pb) < 0.005 ? "是" : "否"]]);
  }
  [paEl, pbEl, pabEl].forEach(function (el) { el.addEventListener("input", draw); });
  draw();
}

var MOUNTS = { buffon: mountBuffon, approx: mountApprox, sampling: mountSampling, power: mountPower, estimator: mountEstimator, conditional: mountConditional };
var oldMount = P.mountLab;
P.mountLab = function (id, root) {
  if (MOUNTS[id]) { if (root) root.innerHTML = ""; MOUNTS[id](root); return; }
  if (oldMount) oldMount(id, root);
};
})();
