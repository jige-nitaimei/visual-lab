(function () {
"use strict";
var P = window.PSTAT_VIZ; if (!P) return;
var U = P.util, C = P.COL;
var DEF = {
  lln: { icon: "∞", kicker: "LLN / FREQUENCY", title: "频率稳定 · 大数定律", desc: "抛硬币、看频率如何随着试验次数增加而靠近真实概率。可调 p，可继续追加 100 / 1000 / 10000 次。", note: "大数定律只保证“依概率收敛”：n 很大时频率偏离 p 的可能性很小，但小样本波动是正常的。" },
  dist: { icon: "▥", kicker: "DIST / PMF-PDF", title: "分布实验台", desc: "切换二项、泊松、正态、指数分布，拖动参数和 x，看概率质量/密度与 F(x) 阴影如何变化。", note: "离散分布看柱高 P(X=k)，连续分布看面积 F(x)=P(X≤x)。正态的 μ 管位置、σ 管胖瘦；指数分布的 λ 越大越集中。" },
  clt: { icon: "◫", kicker: "CLT / SAMPLE MEAN", title: "中心极限定理", desc: "从均匀、指数或骰子总体里反复抽样，看样本均值的直方图如何逐渐变成钟形。", note: "无论总体是什么形状，只要方差有限，样本均值近似 N(μ, σ²/n)。n 越大，抽样分布越窄、越正态。" },
  ci: { icon: "↔", kicker: "CI / COVERAGE", title: "置信区间覆盖率", desc: "每次抽 n 个样本算一个 95% 置信区间，重复 30 次，看有多少条真的盖住真值 μ。", note: "置信度描述的是“重复抽样时长期覆盖率”，而不是某一个具体区间的概率。区间变宽一般来自更高的置信度或更小的 n。" },
  test: { icon: "±", kicker: "TEST / P-VALUE", title: "假设检验与 p 值", desc: "拖动观测 z 值，切换单/双侧和 α，看拒绝域、p 值阴影与结论如何联动。", note: "p 值 = 在 H0 成立时，得到比当前观测更极端结果的概率。p<α 才拒绝 H0；p 不是 H0 为真的概率。" },
  bayes: { icon: "◐", kicker: "BAYES / BASE RATE", title: "贝叶斯 · 基率谬误", desc: "拖动患病率（先验）、灵敏度、假阳性率，看 500 个点里真阳性与假阳性如何改变后验。", note: "后验 = 先验×灵敏度 / (先验×灵敏度 + (1−先验)×假阳性率)。先验很小时，一次阳性也可能被假阳性淹没。" },
  regression: { icon: "／", kicker: "OLS / SCATTER", title: "最小二乘回归", desc: "在图上点击加点，直线会自动更新；查看斜率、截距、相关系数、R² 与残差。", note: "最小二乘最小化残差平方和。残差是 y−ŷ；r 看线性相关，R² 看解释比例。点可以点在图内任意位置添加。" },
  chi2: { icon: "⊞", kicker: "CHI-SQUARE / 2x2", title: "列联表 χ² 实验", desc: "改 2×2 表格的四个观测频数，看期望频数、每个格子的 χ² 贡献、p 值和 Cramér V。", note: "χ²=Σ(O−E)²/E，df=(行−1)(列−1)。期望频数太小（通常<5）时近似不可靠；独立检验不证明因果。" }
};
P.LAB_DEF = DEF;
P.LABS = ["lln", "dist", "clt", "ci", "test", "bayes", "regression", "chi2"].map(function (id) { return { id: id, icon: DEF[id].icon, title: DEF[id].title, kicker: DEF[id].kicker, desc: DEF[id].desc }; });
var resizeFn = null, resizeTimer = null;
window.addEventListener("resize", function () { clearTimeout(resizeTimer); resizeTimer = setTimeout(function () { if (resizeFn) resizeFn(); }, 120); });
function stat(k, v) { return `<div class="lab-stat"><div class="k">${k}</div><div class="v">${v}</div></div>`; }
function shell(def, body, note) { return `<div class="lab-card"><div class="lab-head"><div><div class="lab-kicker">${def.kicker}</div><h3>${def.title}</h3><p>${def.desc}</p></div><span class="lab-ico">${def.icon}</span></div>${body}<div class="lab-note">${note || def.note}</div></div>`; }
function frame(ctx, w, h, o) {
  var pad = o.pad || { l: 46, r: 16, t: 32, b: 34 };
  var pw = w - pad.l - pad.r, ph = h - pad.t - pad.b;
  var xmin = o.xmin, xmax = o.xmax, ymin = o.ymin == null ? 0 : o.ymin, ymax = o.ymax;
  function X(x) { return pad.l + (x - xmin) / (xmax - xmin) * pw; }
  function Y(y) { return pad.t + (1 - (y - ymin) / (ymax - ymin)) * ph; }
  ctx.clearRect(0, 0, w, h); ctx.fillStyle = C.bg; ctx.fillRect(0, 0, w, h);
  ctx.font = "11px Microsoft YaHei, Consolas, monospace"; ctx.lineWidth = 1;
  var i, xv, yv, xlab, ylab;
  var xticks = Array.isArray(o.xticks) ? o.xticks : null;
  if (xticks) { xticks.forEach(function (t) { var tx = X(t.x); ctx.strokeStyle = C.grid; ctx.beginPath(); ctx.moveTo(tx, pad.t); ctx.lineTo(tx, pad.t + ph); ctx.stroke(); ctx.fillStyle = C.dim; ctx.textAlign = "center"; ctx.fillText(t.label, tx, pad.t + ph + 18); }); }
  else { var nx = o.xticks || 5; for (i = 0; i <= nx; i++) { xv = xmin + (xmax - xmin) * i / nx; ctx.strokeStyle = C.grid; ctx.beginPath(); ctx.moveTo(X(xv), pad.t); ctx.lineTo(X(xv), pad.t + ph); ctx.stroke(); ctx.fillStyle = C.dim; ctx.textAlign = "center"; ctx.fillText((o.xfmt ? o.xfmt(xv) : U.fmt(xv, 2)), X(xv), pad.t + ph + 18); } }
  var yticks = Array.isArray(o.yticks) ? o.yticks : null;
  if (yticks) { yticks.forEach(function (t) { var ty = Y(t.v); ctx.strokeStyle = C.grid; ctx.beginPath(); ctx.moveTo(pad.l, ty); ctx.lineTo(pad.l + pw, ty); ctx.stroke(); ctx.fillStyle = C.dim; ctx.textAlign = "right"; ctx.fillText(t.label, pad.l - 7, ty + 4); }); }
  else { var ny = o.yticks || 4; for (i = 0; i <= ny; i++) { yv = ymin + (ymax - ymin) * i / ny; ctx.strokeStyle = C.grid; ctx.beginPath(); ctx.moveTo(pad.l, Y(yv)); ctx.lineTo(pad.l + pw, Y(yv)); ctx.stroke(); ctx.fillStyle = C.dim; ctx.textAlign = "right"; ctx.fillText((o.yfmt ? o.yfmt(yv) : U.fmt(yv, 2)), pad.l - 7, Y(yv) + 4); } }
  ctx.strokeStyle = C.axis; ctx.strokeRect(pad.l, pad.t, pw, ph);
  if (o.title) { ctx.fillStyle = C.text; ctx.textAlign = "left"; ctx.font = "12px Microsoft YaHei, Consolas, monospace"; ctx.fillText(o.title, pad.l, 19); }
  if (o.xlabel) { ctx.fillStyle = C.dim; ctx.textAlign = "center"; ctx.font = "11px Microsoft YaHei, Consolas, monospace"; ctx.fillText(o.xlabel, pad.l + pw / 2, h - 6); }
  return { X: X, Y: Y, pw: pw, ph: ph, pad: pad, xmin: xmin, xmax: xmax, ymin: ymin, ymax: ymax };
}
function shade(ctx, g, fn, a, b, color, alpha) {
  if (b <= a) return;
  var n = 80, i, x, y;
  ctx.beginPath(); ctx.moveTo(g.X(a), g.Y(0));
  for (i = 0; i <= n; i++) { x = a + (b - a) * i / n; y = fn(x); ctx.lineTo(g.X(x), g.Y(y)); }
  ctx.lineTo(g.X(b), g.Y(0)); ctx.closePath(); ctx.globalAlpha = alpha; ctx.fillStyle = color; ctx.fill(); ctx.globalAlpha = 1;
}
function line(ctx, g, fn, a, b, color, width, dash) {
  ctx.beginPath(); ctx.strokeStyle = color; ctx.lineWidth = width || 2; ctx.setLineDash(dash || []);
  var n = 160, i, x, y; for (i = 0; i <= n; i++) { x = a + (b - a) * i / n; y = fn(x); if (i === 0) ctx.moveTo(g.X(x), g.Y(y)); else ctx.lineTo(g.X(x), g.Y(y)); }
  ctx.stroke(); ctx.setLineDash([]);
}
function readStats(el, arr) { el.innerHTML = arr.map(function (p) { return stat(p[0], p[1]); }).join(""); }
function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
function gauss(rand) { return Math.sqrt(-2 * Math.log(rand())) * Math.cos(2 * Math.PI * rand()); }

// ---------- 1. LLN ----------
function mountLLN(root) {
  var def = DEF.lln;
  root.innerHTML = shell(def, `<div class="lab-grid"><div class="lab-controls">` +
    `<label class="lab-control"><span>真实概率 p <b data-out="p">0.50</b></span><input type="range" data-p min="0.05" max="0.95" step="0.05" value="0.5"></label>` +
    `<div class="lab-btn-row"><button class="mini" data-add="100">+100 次</button><button class="mini" data-add="1000">+1000 次</button><button class="mini" data-add="10000">+10000 次</button><button class="mini" data-reset>重置</button></div>` +
    `<div class="lab-stats" data-stats></div></div>` +
    `<div class="lab-canvas-wrap"><canvas data-canvas data-h="300"></canvas></div></div>`);
  var canvas = root.querySelector("[data-canvas]"), statsEl = root.querySelector("[data-stats]");
  var p = 0.5, n = 0, heads = 0, series = [], rand = U.rng(7); var MAXN = 100000;
  function draw() {
    var box = U.setupCanvas(canvas, 300), ctx = box.ctx, w = box.w, h = box.h;
    var ymin = clamp(p - 0.28, 0, 0.44), ymax = clamp(p + 0.28, 0.56, 1);
    var g = frame(ctx, w, h, { xmin: 1.5, xmax: 5, ymin: ymin, ymax: ymax, xticks: [{ x: 1.5, label: "30" }, { x: 2, label: "100" }, { x: 3, label: "1k" }, { x: 4, label: "10k" }, { x: 5, label: "100k" }], xfmt: null, title: "频率 vs 抛掷次数（横轴对数）", xlabel: "n" });
    ctx.strokeStyle = C.amber; ctx.lineWidth = 1; ctx.setLineDash([5, 5]); ctx.beginPath(); ctx.moveTo(g.X(1.5), g.Y(p)); ctx.lineTo(g.X(5), g.Y(p)); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = C.amber; ctx.font = "11px Microsoft YaHei, Consolas, monospace"; ctx.textAlign = "left"; ctx.fillText("p = " + U.fmt(p, 2), g.X(1.55), g.Y(p) - 6);
    if (series.length > 1) { ctx.beginPath(); ctx.strokeStyle = C.green; ctx.lineWidth = 2; series.forEach(function (q, i) { var x = g.X(Math.log10(Math.max(30, q[0]))); var y = g.Y(clamp(q[1], ymin, ymax)); if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); }); ctx.stroke(); }
    if (n > 0) { ctx.fillStyle = C.green; ctx.beginPath(); ctx.arc(g.X(Math.log10(Math.max(30, n))), g.Y(clamp(heads / n, ymin, ymax)), 3.5, 0, Math.PI * 2); ctx.fill(); }
  }
  function updateStats() { readStats(statsEl, [["抛掷次数 n", U.fmt(n, 0)], ["正面次数", U.fmt(heads, 0)], ["正面频率", n ? U.fmt(heads / n, 4) : "—"], ["|频率 − p|", n ? U.fmt(Math.abs(heads / n - p), 4) : "—"]]); }
  function add(k) { if (n >= MAXN) return; k = Math.min(k, MAXN - n); for (var i = 0; i < k; i++) { n++; if (rand() < p) heads++; if (n <= 60 || n % (n < 1000 ? 10 : 100) === 0) series.push([n, heads / n]); } updateStats(); draw(); }
  function reset(run) { n = 0; heads = 0; series = []; rand = U.rng((Date.now() % 100000) + 1); if (run) add(100); else { updateStats(); draw(); } }
  root.querySelector("[data-p]").addEventListener("input", function (e) { p = +e.target.value; root.querySelector("[data-out=p]").textContent = U.fmt(p, 2); reset(true); });
  root.querySelectorAll("[data-add]").forEach(function (b) { b.addEventListener("click", function () { add(+b.getAttribute("data-add")); }); });
  root.querySelector("[data-reset]").addEventListener("click", function () { reset(true); });
  reset(true); resizeFn = draw;
}

// ---------- 2. DIST ----------
function mountDist(root) {
  var def = DEF.dist;
  root.innerHTML = shell(def, `<div class="lab-grid"><div class="lab-controls">` +
    `<label class="lab-control"><span>分布类型</span><select data-type><option value="binomial">二项 B(n,p)</option><option value="poisson">泊松 P(λ)</option><option value="normal">正态 N(μ,σ²)</option><option value="exponential">指数 Exp(λ)</option></select></label>` +
    `<label class="lab-control" data-param="n"><span>试验次数 n <b data-out="n">10</b></span><input type="range" data-n min="5" max="50" step="1" value="10"></label>` +
    `<label class="lab-control" data-param="p"><span>成功概率 p <b data-out="p">0.50</b></span><input type="range" data-p min="0.05" max="0.95" step="0.05" value="0.5"></label>` +
    `<label class="lab-control" data-param="lam"><span>参数 λ <b data-out="lam">3.0</b></span><input type="range" data-lam min="0.5" max="15" step="0.5" value="3"></label>` +
    `<label class="lab-control" data-param="mu"><span>均值 μ <b data-out="mu">0.0</b></span><input type="range" data-mu min="-5" max="5" step="0.5" value="0"></label>` +
    `<label class="lab-control" data-param="sigma"><span>标准差 σ <b data-out="sigma">1.0</b></span><input type="range" data-sigma min="0.5" max="3.5" step="0.1" value="1"></label>` +
    `<label class="lab-control"><span>分位点 x <b data-out="x">0</b></span><input type="range" data-x min="0" max="10" step="1" value="0"></label>` +
    `<div class="lab-stats" data-stats></div></div>` +
    `<div class="lab-canvas-wrap"><canvas data-canvas></canvas></div></div>`);
  var canvas = root.querySelector("[data-canvas]"), statsEl = root.querySelector("[data-stats]");
  var typeEl = root.querySelector("[data-type]"), xEl = root.querySelector("[data-x]");
  var state = { type: "binomial", n: 10, p: 0.5, lam: 3, mu: 0, sigma: 1, x: 0 };
  function params() { return { type: state.type, n: +root.querySelector("[data-n]").value, p: +root.querySelector("[data-p]").value, lam: +root.querySelector("[data-lam]").value, mu: +root.querySelector("[data-mu]").value, sigma: +root.querySelector("[data-sigma]").value }; }
  function showParams() { ["n", "p", "lam", "mu", "sigma"].forEach(function (k) { var el = root.querySelector(`[data-param="${k}"]`); var show = (state.type === "binomial" && (k === "n" || k === "p")) || (state.type === "poisson" && k === "lam") || (state.type === "normal" && (k === "mu" || k === "sigma")) || (state.type === "exponential" && k === "lam"); el.style.display = show ? "" : "none"; }); }
  function setXRange(a, b, step, val) { xEl.min = a; xEl.max = b; xEl.step = step; xEl.value = val; }
  function compute(q) {
    if (q.type === "binomial") { var arr = [], mean = q.n * q.p, v = q.n * q.p * (1 - q.p), xmax = q.n; for (var i = 0; i <= q.n; i++) arr.push(U.binomPmf(q.n, q.p, i)); return { kind: "discrete", arr: arr, xmax: xmax, mean: mean, var: v, cdf: function (x) { var s = 0; for (var k = 0; k <= Math.floor(x); k++) s += U.binomPmf(q.n, q.p, k); return s; }, label: "P(X=k)" }; }
    if (q.type === "poisson") { var arr2 = [], xmax2 = Math.min(40, Math.max(8, Math.ceil(q.lam + 4 * Math.sqrt(q.lam)))); for (var j = 0; j <= xmax2; j++) arr2.push(U.poissonPmf(q.lam, j)); return { kind: "discrete", arr: arr2, xmax: xmax2, mean: q.lam, var: q.lam, cdf: function (x) { var s = 0; for (var k = 0; k <= Math.floor(x); k++) s += U.poissonPmf(q.lam, k); return s; }, label: "P(X=k)" }; }
    if (q.type === "normal") { var a = q.mu - 4 * q.sigma, b = q.mu + 4 * q.sigma; return { kind: "continuous", xmin: a, xmax: b, pdf: function (x) { return U.normPdf((x - q.mu) / q.sigma) / q.sigma; }, cdf: function (x) { return U.normCdf((x - q.mu) / q.sigma); }, mean: q.mu, var: q.sigma * q.sigma, label: "f(x)" }; }
    var xmax3 = 5 / q.lam; return { kind: "continuous", xmin: 0, xmax: xmax3, pdf: function (x) { return x < 0 ? 0 : q.lam * Math.exp(-q.lam * x); }, cdf: function (x) { return x < 0 ? 0 : 1 - Math.exp(-q.lam * x); }, mean: 1 / q.lam, var: 1 / (q.lam * q.lam), label: "f(x)" };
  }
  function draw(q) {
    var box = U.setupCanvas(canvas, 330), ctx = box.ctx, w = box.w, h = box.h, dist = compute(q);
    var x = state.x;
    if (dist.kind === "discrete") {
      var ymax = Math.max.apply(null, dist.arr) * 1.25 || 1;
      var xt = []; for (var ti = 0; ti <= 5; ti++) { var tv = Math.round(dist.xmax * ti / 5); if (!xt.length || xt[xt.length - 1].x !== tv) xt.push({ x: tv, label: String(tv) }); }
      var g = frame(ctx, w, h, { xmin: -0.5, xmax: dist.xmax + 0.5, ymin: 0, ymax: ymax, yticks: 4, xticks: xt, title: "离散分布：柱高 = 概率", xlabel: "k" });
      var bw = g.pw / (dist.xmax + 1) * 0.72;
      dist.arr.forEach(function (v, k) { var y = g.Y(v); ctx.fillStyle = k <= Math.floor(x) ? "rgba(61,255,139,0.75)" : "rgba(56,232,255,0.32)"; ctx.fillRect(g.X(k) - bw / 2, y, bw, Math.max(0, g.Y(0) - y)); });
      var my = g.Y(dist.mean); ctx.strokeStyle = C.amber; ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.moveTo(g.X(dist.mean), g.Y(0)); ctx.lineTo(g.X(dist.mean), g.Y(ymax)); ctx.stroke(); ctx.setLineDash([]);
    } else {
      var ymax2 = dist.pdf(dist.mean) * 1.25 || 1;
      var g2 = frame(ctx, w, h, { xmin: dist.xmin, xmax: dist.xmax, ymin: 0, ymax: ymax2, yticks: 4, title: "连续分布：面积 = 概率", xlabel: "x" });
      shade(ctx, g2, dist.pdf, dist.xmin, clamp(x, dist.xmin, dist.xmax), C.cyan, 0.28);
      line(ctx, g2, dist.pdf, dist.xmin, dist.xmax, C.green, 2);
      ctx.strokeStyle = C.amber; ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.moveTo(g2.X(dist.mean), g2.Y(0)); ctx.lineTo(g2.X(dist.mean), g2.Y(ymax2)); ctx.stroke(); ctx.setLineDash([]);
    }
  }
  function update(resetX) {
    var q = params(); var dist = compute(q);
    if (resetX) { if (dist.kind === "discrete") setXRange(0, dist.xmax, 1, Math.floor(dist.mean)); else setXRange(dist.xmin, dist.xmax, (dist.xmax - dist.xmin) / 100, dist.mean); }
    var xv = +xEl.value; if (dist.kind === "discrete") xv = Math.round(xv); state.x = xv;
    root.querySelector("[data-out=x]").textContent = dist.kind === "discrete" ? String(xv) : U.fmt(xv, 2);
    var cdf = dist.cdf(xv);
    readStats(statsEl, [["均值 E(X)", U.fmt(dist.mean, 2)], ["方差 Var(X)", U.fmt(dist.var, 2)], [dist.kind === "discrete" ? "P(X ≤ x)" : "F(x) = P(X ≤ x)", U.fmt(cdf, 3)], [dist.kind === "discrete" ? "P(X = x)" : (q.type === "normal" ? "φ(z)/σ" : "f(x)"), U.fmt(dist.kind === "discrete" ? (q.type === "binomial" ? U.binomPmf(q.n, q.p, xv) : U.poissonPmf(q.lam, xv)) : dist.pdf(xv), 4)]]);
    draw(q);
  }
  root.querySelectorAll("input").forEach(function (el) { if (el === xEl) { el.addEventListener("input", function () { update(false); }); } else { el.addEventListener("input", function () { update(false); var o = root.querySelector(`[data-out="${el.getAttribute("data-n") ? "n" : el.getAttribute("data-p") ? "p" : el.getAttribute("data-lam") ? "lam" : el.getAttribute("data-mu") ? "mu" : "sigma"}"]`); if (o) o.textContent = U.fmt(+el.value, el.getAttribute("data-sigma") ? 1 : (el.getAttribute("data-n") || el.getAttribute("data-lam") || el.getAttribute("data-mu") ? 1 : 2)); }); } });
  typeEl.addEventListener("change", function () { state.type = typeEl.value; showParams(); update(true); });
  state.type = typeEl.value; showParams(); reset: { var q0 = params(); var d0 = compute(q0); if (d0.kind === "discrete") setXRange(0, d0.xmax, 1, Math.floor(d0.mean)); else setXRange(d0.xmin, d0.xmax, (d0.xmax - d0.xmin) / 100, d0.mean); } update(false); resizeFn = function () { update(false); };
}

// ---------- 3. CLT ----------
function mountCLT(root) {
  var def = DEF.clt;
  root.innerHTML = shell(def, `<div class="lab-grid"><div class="lab-controls">` +
    `<label class="lab-control"><span>总体分布</span><select data-pop><option value="uniform">均匀 U(0,1)</option><option value="exponential">指数 Exp(1)</option><option value="dice">骰子 1–6</option></select></label>` +
    `<label class="lab-control"><span>样本量 n <b data-out="n">10</b></span><input type="range" data-n min="1" max="50" step="1" value="10"></label>` +
    `<label class="lab-control"><span>重复抽样次数 <b data-out="reps">1000</b></span><input type="range" data-reps min="200" max="3000" step="200" value="1000"></label>` +
    `<div class="lab-btn-row"><button class="mini" data-reroll>重新抽样</button></div>` +
    `<div class="lab-stats" data-stats></div></div>` +
    `<div class="lab-canvas-wrap"><canvas data-canvas></canvas></div></div>`);
  var canvas = root.querySelector("[data-canvas]"), statsEl = root.querySelector("[data-stats]");
  var popEl = root.querySelector("[data-pop]"), nEl = root.querySelector("[data-n]"), repsEl = root.querySelector("[data-reps]");
  var boots = 0;
  function pop(type) {
    if (type === "uniform") return { mu: 0.5, v: 1 / 12, lo: 0, hi: 1, draw: function (r) { return r(); } };
    if (type === "exponential") return { mu: 1, v: 1, lo: 0, hi: Infinity, draw: function (r) { return -Math.log(1 - r()); } };
    return { mu: 3.5, v: 35 / 12, lo: 1, hi: 6, draw: function (r) { return Math.floor(r() * 6) + 1; } };
  }
  function draw() {
    var n = +nEl.value, reps = +repsEl.value, type = popEl.value, pp = pop(type), rand = U.rng(1000 + boots);
    var means = [], lo = pp.lo === 0 && pp.hi === Infinity ? Math.max(0, pp.mu - 5 * Math.sqrt(pp.v / n)) : Math.max(pp.lo, pp.mu - 4 * Math.sqrt(pp.v / n));
    var hi = pp.hi === Infinity ? pp.mu + 5 * Math.sqrt(pp.v / n) : Math.min(pp.hi, pp.mu + 4 * Math.sqrt(pp.v / n));
    for (var r = 0; r < reps; r++) { var sum = 0; for (var i = 0; i < n; i++) sum += pp.draw(rand); means.push(sum / n); }
    var bins = 32, cnt = new Array(bins).fill(0), inside = 0;
    means.forEach(function (m) { var k = Math.floor((m - lo) / (hi - lo) * bins); if (k < 0) k = 0; if (k >= bins) k = bins - 1; cnt[k]++; if (m >= lo && m <= hi) inside++; });
    var wbin = (hi - lo) / bins, sdm = Math.sqrt(pp.v / n), maxd = 0; cnt.forEach(function (c) { maxd = Math.max(maxd, c / reps / wbin); });
    var ymax = Math.max(maxd, 1 / (sdm * Math.sqrt(2 * Math.PI))) * 1.15 || 1;
    var meanMeans = means.reduce(function (a, b) { return a + b; }, 0) / reps;
    var vMeans = means.reduce(function (a, b) { return a + (b - meanMeans) * (b - meanMeans); }, 0) / reps;
    var box = U.setupCanvas(canvas, 320), ctx = box.ctx, w = box.w, h = box.h;
    var g = frame(ctx, w, h, { xmin: lo, xmax: hi, ymin: 0, ymax: ymax, yticks: 4, title: "样本均值 x̄ 的分布（重复 " + reps + " 次，n=" + n + "）", xlabel: "x̄", xfmt: function (v) { return U.fmt(v, 2); } });
    cnt.forEach(function (c, k) { var x0 = g.X(lo + k * wbin); var d = c / reps / wbin; var y = g.Y(d); ctx.fillStyle = "rgba(56,232,255,0.45)"; ctx.fillRect(x0 + 0.5, y, Math.max(1, g.pw / bins - 1), Math.max(0, g.Y(0) - y)); });
    ctx.beginPath(); ctx.strokeStyle = C.green; ctx.lineWidth = 2.2; for (var k2 = 0; k2 <= 160; k2++) { var xx = lo + (hi - lo) * k2 / 160; var yy = U.normPdf((xx - pp.mu) / sdm) / sdm; if (k2 === 0) ctx.moveTo(g.X(xx), g.Y(yy)); else ctx.lineTo(g.X(xx), g.Y(yy)); } ctx.stroke();
    ctx.strokeStyle = C.amber; ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.moveTo(g.X(pp.mu), g.Y(0)); ctx.lineTo(g.X(pp.mu), g.Y(ymax)); ctx.stroke(); ctx.setLineDash([]);
    readStats(statsEl, [["总体均值 μ", U.fmt(pp.mu, 2)], ["样本均值 n", String(n)], ["x̄ 的均值", U.fmt(meanMeans, 3)], ["x̄ 的标准差", U.fmt(Math.sqrt(vMeans), 4)], ["理论 σ/√n", U.fmt(sdm, 4)]]);
  }
  popEl.addEventListener("change", function () { boots++; draw(); });
  nEl.addEventListener("input", function () { root.querySelector("[data-out=n]").textContent = nEl.value; boots++; draw(); });
  repsEl.addEventListener("input", function () { root.querySelector("[data-out=reps]").textContent = repsEl.value; boots++; draw(); });
  root.querySelector("[data-reroll]").addEventListener("click", function () { boots++; draw(); });
  draw(); resizeFn = draw;
}

// ---------- 4. CI ----------
function mountCI(root) {
  var def = DEF.ci;
  root.innerHTML = shell(def, `<div class="lab-grid"><div class="lab-controls">` +
    `<label class="lab-control"><span>置信水平</span><select data-conf><option value="80">80%</option><option value="90">90%</option><option value="95" selected>95%</option><option value="99">99%</option></select></label>` +
    `<label class="lab-control"><span>样本量 n</span><select data-n><option value="5">5</option><option value="10">10</option><option value="30" selected>30</option><option value="100">100</option></select></label>` +
    `<div class="lab-btn-row"><button class="mini" data-reroll>重新抽 30 组</button></div>` +
    `<div class="lab-stats" data-stats></div>` +
    `<div class="lab-legend"><span><i class="dot green"></i>盖住 μ</span><span><i class="dot red"></i>没盖住</span></div>` +
    `</div><div class="lab-canvas-wrap"><canvas data-canvas></canvas></div></div>`);
  var canvas = root.querySelector("[data-canvas]"), statsEl = root.querySelector("[data-stats]");
  var confEl = root.querySelector("[data-conf]"), nEl = root.querySelector("[data-n]");
  var seed = 3;
  function draw() {
    var conf = +confEl.value, n = +nEl.value, z = U.invNorm(1 - (1 - conf / 100) / 2), half = z / Math.sqrt(n), rand = U.rng(seed);
    var rows = [], cov = 0, maxAbs = 0;
    for (var i = 0; i < 30; i++) { var sum = 0; for (var j = 0; j < n; j++) sum += gauss(rand); var m = sum / n; var a = m - half, b = m + half; rows.push([a, b]); if (a <= 0 && 0 <= b) cov++; maxAbs = Math.max(maxAbs, Math.abs(a), Math.abs(b)); }
    maxAbs = Math.max(0.25, maxAbs * 1.12);
    var box = U.setupCanvas(canvas, 360), ctx = box.ctx, w = box.w, h = box.h;
    var g = frame(ctx, w, h, { xmin: -maxAbs, xmax: maxAbs, ymin: 0, ymax: 30, yticks: [], title: "30 次独立抽样得到的 " + conf + "% 置信区间", xlabel: "区间端点（真值 μ = 0）", xfmt: function (v) { return U.fmt(v, 2); } });
    ctx.strokeStyle = C.amber; ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.moveTo(g.X(0), g.Y(0)); ctx.lineTo(g.X(0), g.Y(30)); ctx.stroke(); ctx.setLineDash([]);
    rows.forEach(function (r, i) { var y = g.Y(30 - (i + 0.5) * 30 / 30); var ok = r[0] <= 0 && 0 <= r[1]; var col = ok ? C.green : C.red; ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(g.X(r[0]), y); ctx.lineTo(g.X(r[1]), y); ctx.stroke(); ctx.beginPath(); ctx.moveTo(g.X(r[0]), y - 3); ctx.lineTo(g.X(r[0]), y + 3); ctx.moveTo(g.X(r[1]), y - 3); ctx.lineTo(g.X(r[1]), y + 3); ctx.stroke(); });
    readStats(statsEl, [["置信水平", conf + "%"], ["z 临界值", U.fmt(z, 3)], ["区间半宽", U.fmt(half, 4)], ["本次覆盖", cov + " / 30"], ["理论覆盖率", (conf / 100 * 100) + "%"]]);
  }
  confEl.addEventListener("change", function () { seed++; draw(); });
  nEl.addEventListener("change", function () { seed++; draw(); });
  root.querySelector("[data-reroll]").addEventListener("click", function () { seed++; draw(); });
  draw(); resizeFn = draw;
}

// ---------- 5. TEST ----------
function mountTest(root) {
  var def = DEF.test;
  root.innerHTML = shell(def, `<div class="lab-grid"><div class="lab-controls">` +
    `<label class="lab-control"><span>备择假设</span><select data-alt><option value="two">双侧 H1: μ ≠ μ0</option><option value="greater">右侧 H1: μ &gt; μ0</option><option value="less">左侧 H1: μ &lt; μ0</option></select></label>` +
    `<label class="lab-control"><span>显著性水平 α</span><select data-alpha><option value="0.01">0.01</option><option value="0.05" selected>0.05</option><option value="0.10">0.10</option></select></label>` +
    `<label class="lab-control"><span>观测 z 值 <b data-out="z">1.80</b></span><input type="range" data-z min="-4" max="4" step="0.05" value="1.8"></label>` +
    `<div class="lab-stats" data-stats></div></div>` +
    `<div class="lab-canvas-wrap"><canvas data-canvas></canvas></div></div>`);
  var canvas = root.querySelector("[data-canvas]"), statsEl = root.querySelector("[data-stats]");
  var altEl = root.querySelector("[data-alt]"), aEl = root.querySelector("[data-alpha]"), zEl = root.querySelector("[data-z]");
  function draw() {
    var alt = altEl.value, alpha = +aEl.value, z = +zEl.value;
    var crit, p;
    if (alt === "two") { crit = U.invNorm(1 - alpha / 2); p = 2 * (1 - U.normCdf(Math.abs(z))); }
    else if (alt === "greater") { crit = U.invNorm(1 - alpha); p = 1 - U.normCdf(z); }
    else { crit = U.invNorm(alpha); p = U.normCdf(z); }
    var box = U.setupCanvas(canvas, 320), ctx = box.ctx, w = box.w, h = box.h;
    var g = frame(ctx, w, h, { xmin: -4, xmax: 4, ymin: 0, ymax: 0.43, yticks: 4, title: "标准正态与拒绝域（" + alt + "，α=" + alpha + "）", xlabel: "z", xfmt: function (v) { return U.fmt(v, 0); } });
    if (alt === "two") { shade(ctx, g, U.normPdf, -4, -Math.abs(z), C.amber, 0.27); shade(ctx, g, U.normPdf, Math.abs(z), 4, C.amber, 0.27); shade(ctx, g, U.normPdf, -4, -crit, C.red, 0.25); shade(ctx, g, U.normPdf, crit, 4, C.red, 0.25); }
    else if (alt === "greater") { shade(ctx, g, U.normPdf, z, 4, C.amber, 0.27); shade(ctx, g, U.normPdf, crit, 4, C.red, 0.25); }
    else { shade(ctx, g, U.normPdf, -4, z, C.amber, 0.27); shade(ctx, g, U.normPdf, -4, crit, C.red, 0.25); }
    line(ctx, g, U.normPdf, -4, 4, C.green, 2);
    ctx.strokeStyle = C.cyan; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(g.X(z), g.Y(0)); ctx.lineTo(g.X(z), g.Y(0.41)); ctx.stroke();
    ctx.fillStyle = C.cyan; ctx.textAlign = "left"; ctx.fillText("z=" + U.fmt(z, 2), g.X(z) + 5, g.Y(0.39));
    if (alt === "two") { ctx.strokeStyle = C.red; ctx.setLineDash([3, 3]); ctx.beginPath(); ctx.moveTo(g.X(crit), g.Y(0)); ctx.lineTo(g.X(crit), g.Y(0.25)); ctx.stroke(); ctx.beginPath(); ctx.moveTo(g.X(-crit), g.Y(0)); ctx.lineTo(g.X(-crit), g.Y(0.25)); ctx.stroke(); ctx.setLineDash([]); }
    else { ctx.strokeStyle = C.red; ctx.setLineDash([3, 3]); ctx.beginPath(); ctx.moveTo(g.X(crit), g.Y(0)); ctx.lineTo(g.X(crit), g.Y(0.25)); ctx.stroke(); ctx.setLineDash([]); }
    readStats(statsEl, [["观测 z", U.fmt(z, 2)], ["临界值", alt === "two" ? "±" + U.fmt(crit, 3) : U.fmt(crit, 3)], ["p 值", p < 0.0001 ? "<0.0001" : U.fmt(p, 4)], ["结论（α=" + alpha + "）", p < alpha ? "拒绝 H0" : "不拒绝 H0"]]);
  }
  altEl.addEventListener("change", draw); aEl.addEventListener("change", draw);
  zEl.addEventListener("input", function () { root.querySelector("[data-out=z]").textContent = U.fmt(+zEl.value, 2); draw(); });
  draw(); resizeFn = draw;
}

// ---------- 6. BAYES ----------
function mountBayes(root) {
  var def = DEF.bayes;
  root.innerHTML = shell(def, `<div class="lab-grid"><div class="lab-controls">` +
    `<label class="lab-control"><span>先验 P(D) <b data-out="prior">0.05</b></span><input type="range" data-prior min="0.01" max="0.5" step="0.01" value="0.05"></label>` +
    `<label class="lab-control"><span>灵敏度 P(+|D) <b data-out="sens">0.90</b></span><input type="range" data-sens min="0.5" max="0.99" step="0.01" value="0.9"></label>` +
    `<label class="lab-control"><span>假阳性率 P(+|¬D) <b data-out="fpr">0.05</b></span><input type="range" data-fpr min="0.01" max="0.2" step="0.01" value="0.05"></label>` +
    `<div class="lab-compare"><div><span>先验</span><i><b data-bar="prior"></b></i><em data-val="prior"></em></div><div><span>后验 P(D|+)</span><i><b data-bar="post"></b></i><em data-val="post"></em></div></div>` +
    `<div class="lab-stats" data-stats></div></div>` +
    `<div class="lab-canvas-wrap"><canvas data-canvas></canvas><div class="lab-legend"><span><i class="dot green"></i>真阳性</span><span><i class="dot red"></i>假阳性</span><span><i class="dot amber"></i>假阴性</span><span><i class="dot dim"></i>真阴性</span></div></div></div>`);
  var canvas = root.querySelector("[data-canvas]"), statsEl = root.querySelector("[data-stats]");
  var priorEl = root.querySelector("[data-prior]"), sensEl = root.querySelector("[data-sens]"), fprEl = root.querySelector("[data-fpr]");
  function draw() {
    var prior = +priorEl.value, sens = +sensEl.value, fpr = +fprEl.value;
    var pp = prior * sens + (1 - prior) * fpr, post = prior * sens / pp;
    var N = 500, tp = Math.round(N * prior * sens), fp = Math.round(N * (1 - prior) * fpr), fn = Math.round(N * prior * (1 - sens)), tn = Math.max(0, N - tp - fp - fn);
    var arr = []; for (var i = 0; i < tp; i++) arr.push(C.green); for (var j = 0; j < fp; j++) arr.push(C.red); for (var k = 0; k < fn; k++) arr.push(C.amber); while (arr.length < N) arr.push("#0c1b14");
    arr = U.shuffleWith(arr, U.rng(42));
    var box = U.setupCanvas(canvas, 300), ctx = box.ctx, w = box.w, h = box.h;
    var cols = w < 480 ? 25 : 40, rows = Math.ceil(N / cols), pad = 8;
    var cell = Math.min((w - pad * 2) / cols, (h - pad * 2) / rows);
    var ox = (w - cell * cols) / 2, oy = (h - cell * rows) / 2;
    ctx.clearRect(0, 0, w, h); ctx.fillStyle = C.bg; ctx.fillRect(0, 0, w, h);
    arr.forEach(function (col, i) { var cx = ox + (i % cols) * cell, cy = oy + Math.floor(i / cols) * cell; ctx.fillStyle = col; ctx.globalAlpha = col === "#0c1b14" ? 0.5 : 0.88; ctx.fillRect(cx + 0.6, cy + 0.6, Math.max(1, cell - 1.2), Math.max(1, cell - 1.2)); });
    ctx.globalAlpha = 1;
    readStats(statsEl, [["先验 P(D)", U.fmt(prior, 3)], ["P(+)", U.fmt(pp, 4)], ["后验 P(D|+)", U.fmt(post, 4)], ["500 人中真阳性 / 假阳性", tp + " / " + fp]]);
    root.querySelector("[data-bar=prior]").style.width = (prior * 100) + "%"; root.querySelector("[data-bar=post]").style.width = (post * 100) + "%";
    root.querySelector("[data-val=prior]").textContent = U.fmt(prior * 100, 1) + "%"; root.querySelector("[data-val=post]").textContent = U.fmt(post * 100, 1) + "%";
    root.querySelector("[data-out=prior]").textContent = U.fmt(prior, 2); root.querySelector("[data-out=sens]").textContent = U.fmt(sens, 2); root.querySelector("[data-out=fpr]").textContent = U.fmt(fpr, 2);
  }
  [priorEl, sensEl, fprEl].forEach(function (el) { el.addEventListener("input", draw); });
  draw(); resizeFn = draw;
}

// ---------- 7. REGRESSION ----------
function mountRegression(root) {
  var def = DEF.regression;
  root.innerHTML = shell(def, `<div class="lab-grid"><div class="lab-controls">` +
    `<div class="lab-btn-row"><button class="mini" data-rand>随机示例</button><button class="mini" data-clear>清空</button><button class="mini" data-undo>撤销</button></div>` +
    `<label class="lab-check"><input type="checkbox" data-resid checked> 显示残差</label>` +
    `<div class="lab-stats" data-stats></div>` +
    `<div class="lab-note" style="margin-top:2px">在右侧图内任意位置点击可添加数据点。</div></div>` +
    `<div class="lab-canvas-wrap"><canvas data-canvas></canvas></div></div>`);
  var canvas = root.querySelector("[data-canvas]"), statsEl = root.querySelector("[data-stats]"), residEl = root.querySelector("[data-resid]");
  var pts = [], seed = 5, curW = 600, curH = 360;
  function randomPoints() { var rand = U.rng(seed++); pts = []; var m = 5 + Math.floor(rand() * 5); for (var i = 0; i < m; i++) { var x = 1 + rand() * 8, y = clamp(2 + 0.65 * x + (rand() - 0.5) * 3.2 + (rand() < 0.25 ? 2 : 0), 0.3, 9.8); pts.push([x, y]); } }
  function fit() { var n = pts.length; if (n < 2) return { b1: 0, b0: n ? pts[0][1] : 0, r: 0, r2: 0, n: n, ok: false }; var sx = 0, sy = 0, sxx = 0, sxy = 0, syy = 0; pts.forEach(function (p) { sx += p[0]; sy += p[1]; }); var mx = sx / n, my = sy / n; pts.forEach(function (p) { sxx += (p[0] - mx) * (p[0] - mx); sxy += (p[0] - mx) * (p[1] - my); syy += (p[1] - my) * (p[1] - my); }); if (sxx < 1e-9) return { b1: 0, b0: my, r: 0, r2: 0, n: n, ok: false }; var b1 = sxy / sxx; return { b1: b1, b0: my - b1 * mx, r: syy > 0 ? sxy / Math.sqrt(sxx * syy) : 0, r2: syy > 0 ? sxy * sxy / (sxx * syy) : 0, n: n, ok: true }; }
  function draw() {
    var box = U.setupCanvas(canvas, 360), ctx = box.ctx, w = box.w, h = box.h; curW = w; curH = h;
    var g = frame(ctx, w, h, { xmin: 0, xmax: 10, ymin: 0, ymax: 10, xticks: 5, yticks: 5, title: "最小二乘回归（n=" + pts.length + "）", xlabel: "x", ylabel: "y" });
    var f = fit();
    if (f.ok) { var x0 = (0 - f.b0) / f.b1, x1 = (10 - f.b0) / f.b1; if (f.b1 !== 0) { var cx0 = clamp(x0, 0, 10), cx1 = clamp(x1, 0, 10); ctx.strokeStyle = C.green; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(g.X(cx0), g.Y(f.b0 + f.b1 * cx0)); ctx.lineTo(g.X(cx1), g.Y(f.b0 + f.b1 * cx1)); ctx.stroke(); } }
    if (residEl.checked && f.ok) { ctx.strokeStyle = "rgba(94,139,118,0.8)"; ctx.setLineDash([2, 3]); ctx.lineWidth = 1; pts.forEach(function (p) { var yh = f.b0 + f.b1 * p[0]; ctx.beginPath(); ctx.moveTo(g.X(p[0]), g.Y(p[1])); ctx.lineTo(g.X(p[0]), g.Y(yh)); ctx.stroke(); }); ctx.setLineDash([]); }
    pts.forEach(function (p) { ctx.fillStyle = C.cyan; ctx.beginPath(); ctx.arc(g.X(p[0]), g.Y(p[1]), 4, 0, Math.PI * 2); ctx.fill(); });
    readStats(statsEl, [["样本数 n", String(f.n)], ["斜率 b1", f.ok ? U.fmt(f.b1, 3) : "—"], ["截距 b0", f.ok ? U.fmt(f.b0, 3) : "—"], ["相关系数 r", f.ok ? U.fmt(f.r, 3) : "—"], ["R²", f.ok ? U.fmt(f.r2, 3) : "—"]]);
  }
  root.querySelector("[data-rand]").addEventListener("click", function () { randomPoints(); draw(); });
  root.querySelector("[data-clear]").addEventListener("click", function () { pts = []; draw(); });
  root.querySelector("[data-undo]").addEventListener("click", function () { pts.pop(); draw(); });
  residEl.addEventListener("change", draw);
  canvas.addEventListener("click", function (e) {
    var rect = canvas.getBoundingClientRect(), pad = { l: 46, r: 16, t: 32, b: 34 };
    var px = (e.clientX - rect.left) * curW / rect.width, py = (e.clientY - rect.top) * curH / rect.height;
    if (px < pad.l || px > curW - pad.r || py < pad.t || py > curH - pad.b) return;
    var x = (px - pad.l) / (curW - pad.l - pad.r) * 10, y = (1 - (py - pad.t) / (curH - pad.t - pad.b)) * 10;
    pts.push([clamp(x, 0, 10), clamp(y, 0, 10)]); draw();
  });
  randomPoints(); draw(); resizeFn = draw;
}

// ---------- 8. CHI-SQUARE ----------
function mountChi2(root) {
  var def = DEF.chi2;
  root.innerHTML = shell(def, `<div class="lab-grid"><div class="lab-controls">` +
    `<div class="chi-inputs">` +
      `<label>暴露组 · 阳性<input type="number" data-cell="00" min="0" max="99999" value="60"></label>` +
      `<label>暴露组 · 阴性<input type="number" data-cell="01" min="0" max="99999" value="140"></label>` +
      `<label>对照组 · 阳性<input type="number" data-cell="10" min="0" max="99999" value="20"></label>` +
      `<label>对照组 · 阴性<input type="number" data-cell="11" min="0" max="99999" value="180"></label>` +
    `</div>` +
    `<div class="lab-btn-row"><button class="mini" data-ex="strong">强关联</button><button class="mini" data-ex="indep">独立</button><button class="mini" data-ex="small">小样本</button><button class="mini" data-ex="random">随机</button></div>` +
    `<label class="lab-check"><input type="checkbox" data-yates> Yates 校正</label>` +
    `<div class="lab-stats" data-stats></div></div>` +
    `<div class="lab-canvas-wrap"><div data-table></div><div data-bars></div><div data-warn></div></div></div>`);
  var inputs = Array.from(root.querySelectorAll("[data-cell]")), statsEl = root.querySelector("[data-stats]"), tableEl = root.querySelector("[data-table]"), barsEl = root.querySelector("[data-bars]"), warnEl = root.querySelector("[data-warn]"), yatesEl = root.querySelector("[data-yates]");
  function update() {
    var O = [[+inputs[0].value || 0, +inputs[1].value || 0], [+inputs[2].value || 0, +inputs[3].value || 0]];
    var r = [O[0][0] + O[0][1], O[1][0] + O[1][1]], c = [O[0][0] + O[1][0], O[0][1] + O[1][1]], n = r[0] + r[1];
    var E = [[r[0] * c[0] / (n || 1), r[0] * c[1] / (n || 1)], [r[1] * c[0] / (n || 1), r[1] * c[1] / (n || 1)]];
    var chi = 0, contrib = [], signs = [];
    for (var i = 0; i < 2; i++) for (var j = 0; j < 2; j++) { var e = E[i][j] || 1e-9; var diff = Math.abs(O[i][j] - E[i][j]); if (yatesEl.checked) diff = Math.max(0, diff - 0.5); var cc = diff * diff / e; contrib.push(cc); signs.push(O[i][j] >= E[i][j] ? 1 : -1); chi += cc; }
    var p = chi <= 0 ? 1 : 1 - U.chi2Cdf(chi, 1); if (p < 0) p = 0;
    var minE = Math.min(E[0][0], E[0][1], E[1][0], E[1][1]);
    var labels = ["暴露+", "暴露−", "对照+", "对照−"];
    var t = `<table class="chi-table"><thead><tr><th></th><th>阳性</th><th>阴性</th><th>合计</th></tr></thead><tbody>`;
    for (var a = 0; a < 2; a++) { t += `<tr><th>${a === 0 ? "暴露组" : "对照组"}</th>`; for (var b = 0; b < 2; b++) { var k = a * 2 + b; var alpha = Math.min(0.5, 0.05 + Math.abs((O[a][b] - E[a][b]) / Math.sqrt(E[a][b] || 1)) / 4); var col = signs[k] > 0 ? "255,84,112" : "56,232,255"; t += `<td style="background:rgba(${col},${alpha.toFixed(2)})"><b>${O[a][b]}</b><span>E=${U.fmt(E[a][b], 1)}</span></td>`; } t += `<td>${r[a]}</td></tr>`; }
    t += `<tr><th>合计</th><td>${c[0]}</td><td>${c[1]}</td><td>${n}</td></tr></tbody></table>`; tableEl.innerHTML = t;
    var maxC = Math.max.apply(null, contrib) || 1;
    barsEl.innerHTML = `<div class="lab-bars">` + contrib.map(function (cc, k) { return `<div class="chi-bar-row"><span>${labels[k]}</span><i><b style="width:${Math.max(2, cc / maxC * 100)}%;background:${signs[k] > 0 ? C.red : C.cyan}"></b></i><em>${U.fmt(cc, 2)}</em></div>`; }).join("") + `</div>`;
    warnEl.innerHTML = (n > 0 && minE < 5) ? `<div class="lab-warn">最小期望频数 = ${U.fmt(minE, 1)} < 5：χ² 近似可能不可靠，考虑 Fisher 精确检验。</div>` : "";
    readStats(statsEl, [["χ²", U.fmt(chi, 3)], ["df", "1"], ["p 值", p < 0.0001 ? "<0.0001" : U.fmt(p, 4)], ["Cramér V", n ? U.fmt(Math.sqrt(Math.max(0, chi) / n), 3) : "—"], ["n", String(n)]]);
  }
  var examples = { strong: [60, 140, 20, 180], indep: [50, 150, 50, 150], small: [4, 6, 6, 4] };
  root.querySelectorAll("[data-ex]").forEach(function (b) { b.addEventListener("click", function () { var kind = b.getAttribute("data-ex"); var vals = kind === "random" ? [20 + Math.floor(Math.random() * 80), 20 + Math.floor(Math.random() * 80), 20 + Math.floor(Math.random() * 80), 20 + Math.floor(Math.random() * 80)] : examples[kind]; inputs.forEach(function (inp, i) { inp.value = vals[i]; }); update(); }); });
  inputs.forEach(function (inp) { inp.addEventListener("input", update); }); yatesEl.addEventListener("change", update);
  update();
}

P.labTools = { frame: frame, shade: shade, line: line, readStats: readStats, clamp: clamp, shell: shell, stat: stat, gauss: gauss };
var MOUNTS = { lln: mountLLN, dist: mountDist, clt: mountCLT, ci: mountCI, test: mountTest, bayes: mountBayes, regression: mountRegression, chi2: mountChi2 };
P.mountLab = function (id, root) { if (!root) return; root.innerHTML = ""; var fn = MOUNTS[id] || MOUNTS.lln; fn(root); };
})();