(function () {
"use strict";
var P = window.PSTAT_VIZ = window.PSTAT_VIZ || {};
var C = P.COL = { bg: "#04100b", grid: "#123326", axis: "#2b6048", text: "#9dd8b5", dim: "#5e8b76", green: "#3dff8b", cyan: "#38e8ff", magenta: "#ff4fd8", amber: "#ffd23f", red: "#ff5470", purple: "#b388ff" };
function erf(x) {
  var sign = x < 0 ? -1 : 1; x = Math.abs(x);
  var a1 = 0.254829592, a2 = -0.284496736, a3 = 1.421413741, a4 = -1.453152027, a5 = 1.061405429, p = 0.3275911;
  var t = 1 / (1 + p * x); var y = 1 - (((((a5 * t + a4) * t + a3) * t + a2) * t + a1) * t) * Math.exp(-x * x);
  return sign * y;
}
function normCdf(x) { return 0.5 * (1 + erf(x / Math.SQRT2)); }
function normPdf(x) { return Math.exp(-0.5 * x * x) / Math.sqrt(2 * Math.PI); }
function invNorm(p) {
  if (p <= 0) return -Infinity; if (p >= 1) return Infinity;
  var a = [-3.969683028665376e+01, 2.209460984245205e+02, -2.759285104469687e+02, 1.383577518672690e+02, -3.066479806614716e+01, 2.506628277459239e+00];
  var b = [-5.447609879822406e+01, 1.615858368580409e+02, -1.556989798598866e+02, 6.680131188771972e+01, -1.328068155288572e+01];
  var c = [-7.784894002430293e-03, -3.223964580411365e-01, -2.400758277161838e+00, -2.549732539343734e+00, 4.374664141464968e+00, 2.938163982698783e+00];
  var d = [7.784695709041462e-03, 3.224671290700398e-01, 2.445134137142996e+00, 3.754408661907416e+00];
  var pl = 0.02425, q, r;
  if (p < pl) { q = Math.sqrt(-2 * Math.log(p)); return (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1); }
  if (p <= 1 - pl) { q = p - 0.5; r = q * q; return (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1); }
  q = Math.sqrt(-2 * Math.log(1 - p)); return -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
}
function logGamma(z) {
  var g = 7; var c = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
  if (z < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * z)) - logGamma(1 - z);
  z -= 1; var x = c[0]; for (var i = 1; i < g + 2; i++) x += c[i] / (z + i);
  var t = z + g + 0.5; return 0.5 * Math.log(2 * Math.PI) + (z + 0.5) * Math.log(t) - t + Math.log(x);
}
function gammaP(a, x) {
  if (x <= 0) return 0;
  if (x < a + 1) { var sum = 1 / a, del = sum; for (var n = 1; n < 300; n++) { del *= x / (a + n); sum += del; if (Math.abs(del) < Math.abs(sum) * 1e-13) break; } return sum * Math.exp(-x + a * Math.log(x) - logGamma(a)); }
  var b = x + 1 - a, c0 = 1e300, d = 1 / b, h = d;
  for (var i = 1; i < 300; i++) { var an = -i * (i - a); b += 2; d = an * d + b; if (Math.abs(d) < 1e-300) d = 1e-300; c0 = b + an / c0; if (Math.abs(c0) < 1e-300) c0 = 1e-300; d = 1 / d; var del2 = d * c0; h *= del2; if (Math.abs(del2 - 1) < 1e-13) break; }
  return 1 - Math.exp(-x + a * Math.log(x) - logGamma(a)) * h;
}
function chi2Cdf(x, k) { return gammaP(k / 2, x / 2); }
function chi2Pdf(x, k) { if (x <= 0) return 0; return Math.exp((k / 2 - 1) * Math.log(x) - x / 2 - (k / 2) * Math.log(2) - logGamma(k / 2)); }
function tPdf(x, df) { return Math.exp(logGamma((df + 1) / 2) - logGamma(df / 2)) / Math.sqrt(df * Math.PI) * Math.pow(1 + x * x / df, -(df + 1) / 2); }
function fPdf(x, d1, d2) { if (x <= 0) return 0; return Math.exp(logGamma((d1 + d2) / 2) - logGamma(d1 / 2) - logGamma(d2 / 2) + (d1 / 2) * Math.log(d1 / d2) + (d1 / 2 - 1) * Math.log(x) - ((d1 + d2) / 2) * Math.log(1 + d1 * x / d2)); }
function binomPmf(n, p, k) { if (k < 0 || k > n) return 0; if (p <= 0) return k === 0 ? 1 : 0; if (p >= 1) return k === n ? 1 : 0; return Math.exp(logGamma(n + 1) - logGamma(k + 1) - logGamma(n - k + 1) + k * Math.log(p) + (n - k) * Math.log(1 - p)); }
function poissonPmf(l, k) { if (k < 0) return 0; if (l <= 0) return k === 0 ? 1 : 0; return Math.exp(-l + k * Math.log(l) - logGamma(k + 1)); }
function rng(seed) { var a = seed >>> 0; return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function shuffleWith(arr, rand) { for (var i = arr.length - 1; i > 0; i--) { var j = Math.floor(rand() * (i + 1)); var t = arr[i]; arr[i] = arr[j]; arr[j] = t; } return arr; }
function fmt(x, d) { if (x == null || !isFinite(x)) return "—"; d = d == null ? 2 : d; var s = Number(x).toFixed(d); if (s.indexOf(".") >= 0) s = s.replace(/0+$/, "").replace(/\.$/, ""); return s === "-0" ? "0" : s; }
function esc(s) { return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }
var U = P.util = { erf: erf, normCdf: normCdf, normPdf: normPdf, invNorm: invNorm, logGamma: logGamma, gammaP: gammaP, chi2Cdf: chi2Cdf, chi2Pdf: chi2Pdf, tPdf: tPdf, fPdf: fPdf, binomPmf: binomPmf, poissonPmf: poissonPmf, rng: rng, shuffleWith: shuffleWith, fmt: fmt, esc: esc };
U.setupCanvas = function (canvas, h) { var pw = canvas.parentElement ? Math.max(260, canvas.parentElement.clientWidth - 10) : 600; var dpr = Math.min(2, window.devicePixelRatio || 1); canvas.width = Math.round(pw * dpr); canvas.height = Math.round(h * dpr); canvas.style.width = "100%"; canvas.style.height = h + "px"; var ctx = canvas.getContext("2d"); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); return { ctx: ctx, w: pw, h: h }; };
U.chart = function (o) {
  var w = o.w || 720, h = o.h || 300, pad = o.pad || { l: 48, r: 18, t: 28, b: 36 };
  var xmin = o.xmin, xmax = o.xmax, ymin = o.ymin == null ? 0 : o.ymin, ymax = o.ymax;
  var pw = w - pad.l - pad.r, ph = h - pad.t - pad.b;
  function X(x) { return pad.l + (x - xmin) / (xmax - xmin) * pw; }
  function Y(y) { return pad.t + (1 - (y - ymin) / (ymax - ymin)) * ph; }
  var s = "", i, xv, yv;
  var nx = o.xticks || 5, ny = o.yticks || 4;
  if (Array.isArray(o.xticks)) { o.xticks.forEach(function (t) { s += `<line x1="${X(t.x)}" y1="${pad.t}" x2="${X(t.x)}" y2="${pad.t + ph}" stroke="${C.grid}" stroke-width="1"></line><text x="${X(t.x)}" y="${pad.t + ph + 17}" fill="${C.dim}" font-size="10" text-anchor="middle">${esc(t.label)}</text>`; }); }
  else { for (i = 0; i <= nx; i++) { xv = xmin + (xmax - xmin) * i / nx; s += `<line x1="${X(xv)}" y1="${pad.t}" x2="${X(xv)}" y2="${pad.t + ph}" stroke="${C.grid}" stroke-width="1"></line><text x="${X(xv)}" y="${pad.t + ph + 17}" fill="${C.dim}" font-size="10" text-anchor="middle">${o.xfmt ? o.xfmt(xv) : fmt(xv, 2)}</text>`; } }
  if (Array.isArray(o.yticks)) { o.yticks.forEach(function (t) { s += `<line x1="${pad.l}" y1="${Y(t.v)}" x2="${pad.l + pw}" y2="${Y(t.v)}" stroke="${C.grid}" stroke-width="1"></line><text x="${pad.l - 7}" y="${Y(t.v) + 3}" fill="${C.dim}" font-size="10" text-anchor="end">${esc(t.label)}</text>`; }); }
  else { for (i = 0; i <= ny; i++) { yv = ymin + (ymax - ymin) * i / ny; s += `<line x1="${pad.l}" y1="${Y(yv)}" x2="${pad.l + pw}" y2="${Y(yv)}" stroke="${C.grid}" stroke-width="1"></line><text x="${pad.l - 7}" y="${Y(yv) + 3}" fill="${C.dim}" font-size="10" text-anchor="end">${o.yfmt ? o.yfmt(yv) : fmt(yv, 2)}</text>`; } }
  s += `<rect x="${pad.l}" y="${pad.t}" width="${pw}" height="${ph}" fill="none" stroke="${C.axis}" stroke-width="1"></rect>`;
  if (o.title) s += `<text x="${pad.l}" y="16" fill="${C.text}" font-size="12">${esc(o.title)}</text>`;
  if (o.xlabel) s += `<text x="${pad.l + pw / 2}" y="${h - 4}" fill="${C.dim}" font-size="10" text-anchor="middle">${esc(o.xlabel)}</text>`;
  s += o.draw({ X: X, Y: Y, pw: pw, ph: ph, w: w, h: h, pad: pad, xmin: xmin, xmax: xmax, ymin: ymin, ymax: ymax });
  return `<svg class="vz-svg" viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid meet" role="img">${s}</svg>`;
};
U.curvePath = function (fn, a, b, n, X, Y) { var s = "", i, x, y, started = false; for (i = 0; i <= n; i++) { x = a + (b - a) * i / n; y = fn(x); if (!isFinite(y)) continue; s += (started ? " L " : "M ") + X(x).toFixed(2) + " " + Y(y).toFixed(2); started = true; } return s; };
U.areaPath = function (fn, a, b, n, X, Y, baseY) { var s = U.curvePath(fn, a, b, n, X, Y); return s + " L " + X(b).toFixed(2) + " " + Y(baseY).toFixed(2) + " L " + X(a).toFixed(2) + " " + Y(baseY).toFixed(2) + " Z"; };
U.wrapSvg = function (inner, w, h) { return `<div class="vz-svgbox"><svg class="vz-svg" viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid meet" role="img">${inner}</svg></div>`; };
U.tx = function (x, y, s, extra) { return `<text x="${x}" y="${y}" fill="${C.dim}" font-size="11"${extra ? " " + extra : ""}>${esc(s)}</text>`; };

// ---------- concept diagrams (SVG) ----------
function barsSvg(o) {
  return U.chart({ w: o.w, h: o.h, xmin: o.xmin, xmax: o.xmax, ymin: 0, ymax: o.ymax, xticks: o.xticks == null ? 5 : o.xticks, yticks: o.yticks == null ? 3 : o.yticks, title: o.title, xlabel: o.xlabel, xfmt: o.xfmt, draw: function (g) {
    var bw = g.pw / (o.xmax - o.xmin + 1) * 0.72;
    var s = "";
    o.bars.forEach(function (b) {
      var cx = g.X(b.x + 0.0);
      var y = g.Y(b.y);
      s += `<rect x="${cx - bw / 2}" y="${y}" width="${bw}" height="${Math.max(0, g.Y(0) - y)}" fill="${b.color || C.cyan}" opacity="${b.opacity == null ? 0.65 : b.opacity}"></rect>`;
      if (b.label) s += `<text x="${cx}" y="${y - 4}" text-anchor="middle" fill="${C.dim}" font-size="9">${esc(b.label)}</text>`;
    });
    return s;
  } });
}
function conceptNormal() {
  var svg = U.chart({ w: 720, h: 300, xmin: -4, xmax: 4, ymin: 0, ymax: 0.43, title: "标准正态 N(0,1)：68–95–99.7 法则", xfmt: function (x) { return U.fmt(x, 0); }, draw: function (g) {
    var a95 = U.areaPath(U.normPdf, -1.96, 1.96, 90, g.X, g.Y, 0);
    var a68 = U.areaPath(U.normPdf, -1, 1, 60, g.X, g.Y, 0);
    var s = `<path d="${a95}" fill="${C.cyan}" opacity="0.10"></path><path d="${a68}" fill="${C.green}" opacity="0.16"></path>`;
    s += `<path d="${U.curvePath(U.normPdf, -4, 4, 160, g.X, g.Y)}" fill="none" stroke="${C.green}" stroke-width="2"></path>`;
    [-1.96, -1, 0, 1, 1.96].forEach(function (x, i) { s += `<line x1="${g.X(x)}" y1="${g.Y(U.normPdf(x))}" x2="${g.X(x)}" y2="${g.Y(0)}" stroke="${i === 2 ? C.amber : C.dim}" stroke-dasharray="${i === 2 ? "0" : "3 3"}" stroke-width="1"></line>`; });
    s += `<text x="${g.X(-1.5)}" y="${g.Y(0.34)}" fill="${C.green}" font-size="11">68%</text><text x="${g.X(-2.85)}" y="${g.Y(0.19)}" fill="${C.cyan}" font-size="11">95%</text>`;
    s += `<text x="${g.X(0)}" y="${g.Y(0.037)}" text-anchor="middle" fill="${C.amber}" font-size="11">μ</text>`;
    return s;
  } });
  return `<div class="vz-wrap"><div class="vz-kicker">DISTRIBUTION / NORMAL</div>${svg}<div class="vz-note">约 68% 的概率落在 μ±σ，95% 落在 μ±1.96σ，99.7% 落在 μ±3σ。标准化后查表/计算都围绕这张图。</div></div>`;
}
function conceptBinomial() {
  var bars = []; for (var k = 0; k <= 10; k++) bars.push({ x: k, y: U.binomPmf(10, 0.5, k), color: k === 5 ? C.green : C.cyan });
  var svg = barsSvg({ w: 720, h: 300, xmin: -1, xmax: 11, ymax: 0.28, title: "二项分布 B(10, 0.5)：试验次数有限、每次只有成功/失败", xlabel: "成功次数 k", bars: bars, xticks: [{ x: 0, label: "0" }, { x: 2, label: "2" }, { x: 4, label: "4" }, { x: 6, label: "6" }, { x: 8, label: "8" }, { x: 10, label: "10" }] });
  return `<div class="vz-wrap"><div class="vz-kicker">DISTRIBUTION / BINOMIAL</div>${svg}<div class="vz-note">B(n,p) 的均值是 np、方差是 np(1−p)。n 变大时，柱形会越来越接近钟形；p=0.5 时左右对称。</div></div>`;
}
function conceptPoisson() {
  var bars = []; for (var k = 0; k <= 12; k++) bars.push({ x: k, y: U.poissonPmf(3, k), color: k === 3 ? C.green : C.magenta });
  var svg = barsSvg({ w: 720, h: 300, xmin: -1, xmax: 13, ymax: 0.24, title: "泊松分布 P(3)：单位时间/区域内的稀有事件计数", xlabel: "事件次数 k", bars: bars, xticks: [{ x: 0, label: "0" }, { x: 2, label: "2" }, { x: 4, label: "4" }, { x: 6, label: "6" }, { x: 8, label: "8" }, { x: 10, label: "10" }, { x: 12, label: "12" }] });
  return `<div class="vz-wrap"><div class="vz-kicker">DISTRIBUTION / POISSON</div>${svg}<div class="vz-note">二项分布 n 很大、p 很小时近似为泊松；泊松的均值与方差同为 λ。它描述的是“计数”，不是“次数占比”。</div></div>`;
}
function conceptDistribution() {
  function mini(o) { return U.chart({ w: 320, h: 185, xmin: o.xmin, xmax: o.xmax, ymin: 0, ymax: o.ymax, xticks: o.xticks || 3, yticks: 2, title: o.title, draw: function (g) {
    var s = "";
    if (o.bars) { var bw = g.pw / (o.xmax - o.xmin + 1) * 0.72; o.bars.forEach(function (b) { var y = g.Y(b.y); s += `<rect x="${g.X(b.x) - bw / 2}" y="${y}" width="${bw}" height="${Math.max(0, g.Y(0) - y)}" fill="${b.color || C.cyan}" opacity="0.65"></rect>`; }); }
    if (o.fn) { s += `<path d="${U.curvePath(o.fn, o.xmin, o.xmax, 100, g.X, g.Y)}" fill="none" stroke="${o.color || C.green}" stroke-width="2"></path>`; }
    return s;
  } }); }
  var nbars = []; for (var k = 0; k <= 10; k++) nbars.push({ x: k, y: U.binomPmf(10, 0.5, k) });
  var pbars = []; for (var j = 0; j <= 10; j++) pbars.push({ x: j, y: U.poissonPmf(3, j) });
  return `<div class="vz-wrap"><div class="vz-kicker">DISTRIBUTION / FAMILY</div><div class="vz-grid2">` +
    mini({ title: "正态 N(0,1)", xmin: -3, xmax: 3, ymax: 0.43, fn: U.normPdf, xticks: [{ x: -3, label: "-3" }, { x: 0, label: "0" }, { x: 3, label: "3" }] }) +
    mini({ title: "二项 B(10, 0.5)", xmin: -1, xmax: 11, ymax: 0.28, bars: nbars, xticks: [{ x: 0, label: "0" }, { x: 5, label: "5" }, { x: 10, label: "10" }] }) +
    mini({ title: "泊松 P(3)", xmin: -1, xmax: 11, ymax: 0.24, bars: pbars, color: C.magenta, xticks: [{ x: 0, label: "0" }, { x: 5, label: "5" }, { x: 10, label: "10" }] }) +
    mini({ title: "指数 Exp(1)", xmin: 0, xmax: 4, ymax: 1.05, fn: function (x) { return Math.exp(-x); }, color: C.amber, xticks: [{ x: 0, label: "0" }, { x: 2, label: "2" }, { x: 4, label: "4" }] }) +
  `</div><div class="vz-note">常见分布速览：离散看柱高（概率），连续看曲线下面积（概率）。每个分布都有自己的均值/方差公式，做题时先认出分布再套公式。</div></div>`;
}
function conceptLLN() {
  var rand = U.rng(20261219), p = 0.5, heads = 0, pts = [], step = 1;
  for (var t = 1; t <= 1000; t++) { if (rand() < p) heads++; if (t === 1 || t % 5 === 0) pts.push([t, heads / t]); }
  var svg = U.chart({ w: 720, h: 300, xmin: 0, xmax: 1000, ymin: 0.32, ymax: 0.68, title: "频率稳定：抛硬币 1000 次，正面频率逐渐靠近 p", xlabel: "抛掷次数 n", xfmt: function (x) { return U.fmt(x, 0); }, draw: function (g) {
    var s = `<line x1="${g.X(0)}" y1="${g.Y(p)}" x2="${g.X(1000)}" y2="${g.Y(p)}" stroke="${C.amber}" stroke-dasharray="5 5" stroke-width="1"></line>`;
    var d = pts.map(function (q, i) { return (i ? "L " : "M ") + g.X(q[0]).toFixed(1) + " " + g.Y(q[1]).toFixed(1); }).join(" ");
    s += `<path d="${d}" fill="none" stroke="${C.green}" stroke-width="2"></path>`;
    s += `<text x="${g.X(760)}" y="${g.Y(p) - 8}" fill="${C.amber}" font-size="11">p = 0.5</text>`;
    return s;
  } });
  return `<div class="vz-wrap"><div class="vz-kicker">LIMIT THEOREM / LLN</div>${svg}<div class="vz-note">大数定律说：独立重复试验的次数越多，样本频率越稳定地靠近真实概率。注意“依概率收敛”不是“每次一定更近”。</div></div>`;
}
function conceptCLT() {
  var rand = U.rng(99), n = 30, reps = 2200, means = [];
  for (var r = 0; r < reps; r++) { var sum = 0; for (var i = 0; i < n; i++) sum += rand(); means.push(sum / n); }
  means.sort(function (a, b) { return a - b; });
  var lo = 0.25, hi = 0.75, bins = 32, cnt = new Array(bins).fill(0);
  means.forEach(function (m) { var k = Math.floor((m - lo) / (hi - lo) * bins); if (k >= 0 && k < bins) cnt[k]++; });
  var wbin = (hi - lo) / bins, maxd = 0; cnt.forEach(function (c) { maxd = Math.max(maxd, c / reps / wbin); });
  var mu = 0.5, sd = Math.sqrt(1 / 12 / n);
  var ymax = Math.max(maxd, 1 / (sd * Math.sqrt(2 * Math.PI))) * 1.15;
  var svg = U.chart({ w: 720, h: 300, xmin: lo, xmax: hi, ymin: 0, ymax: ymax, title: "中心极限定理：30 个 U(0,1) 的样本均值（2200 次重复）", xlabel: "样本均值 x̄", draw: function (g) {
    var s = "", bw = g.pw / bins;
    cnt.forEach(function (c, k) { var x0 = g.X(lo + k * wbin); var hgt = g.Y(0) - g.Y(c / reps / wbin); s += `<rect x="${x0 + 0.5}" y="${g.Y(c / reps / wbin)}" width="${Math.max(1, bw - 1)}" height="${Math.max(0, hgt)}" fill="${C.cyan}" opacity="0.45"></rect>`; });
    s += `<path d="${U.curvePath(function (x) { return U.normPdf((x - mu) / sd) / sd; }, lo, hi, 160, g.X, g.Y)}" fill="none" stroke="${C.green}" stroke-width="2.2"></path>`;
    s += `<line x1="${g.X(mu)}" y1="${g.Y(0)}" x2="${g.X(mu)}" y2="${g.Y(ymax * 0.95)}" stroke="${C.amber}" stroke-dasharray="4 4"></line>`;
    return s;
  } });
  return `<div class="vz-wrap"><div class="vz-kicker">LIMIT THEOREM / CLT</div>${svg}<div class="vz-note">总体是均匀分布（一点也不钟形），但样本均值 x̄ 的分布随 n 增大越来越接近正态 N(μ, σ²/n)。这是区间估计与假设检验的底层原因。</div></div>`;
}
function conceptVenn() {
  var s = `<rect x="0" y="0" width="720" height="300" fill="${C.bg}"></rect>`;
  s += `<rect x="90" y="45" width="540" height="210" fill="none" stroke="${C.grid}" stroke-dasharray="4 4"></rect>`;
  s += `<circle cx="290" cy="150" r="95" fill="${C.cyan}" opacity="0.16" stroke="${C.cyan}" stroke-width="1.5"></circle><circle cx="430" cy="150" r="95" fill="${C.green}" opacity="0.14" stroke="${C.green}" stroke-width="1.5"></circle>`;
  s += `<text x="235" y="140" fill="${C.cyan}" font-size="18">A</text><text x="480" y="140" fill="${C.green}" font-size="18">B</text><text x="360" y="156" text-anchor="middle" fill="${C.amber}" font-size="12">A∩B</text>`;
  s += `<text x="360" y="282" text-anchor="middle" fill="${C.dim}" font-size="12">P(A∪B) = P(A) + P(B) − P(A∩B)</text>`;
  return `<div class="vz-wrap"><div class="vz-kicker">SET / PROBABILITY</div>${U.wrapSvg(s, 720, 300)}<div class="vz-note">把事件想成集合：概率是面积。加法公式要减去重叠部分；若 A、B 独立，则 P(A∩B)=P(A)P(B)。</div></div>`;
}
function conceptBayes() {
  var s = `<rect x="0" y="0" width="720" height="300" fill="${C.bg}"></rect>`;
  s += `<text x="24" y="26" fill="${C.text}" font-size="12">贝叶斯：先验 → 后验（基率谬误）</text>`;
  s += `<text x="40" y="155" fill="${C.dim}" font-size="11">10000 人</text>`;
  s += `<line x1="100" y1="150" x2="190" y2="95" stroke="${C.axis}"></line><line x1="100" y1="150" x2="190" y2="215" stroke="${C.axis}"></line>`;
  s += `<text x="120" y="120" fill="${C.cyan}" font-size="10">患病 5%</text><text x="120" y="190" fill="${C.dim}" font-size="10">健康 95%</text>`;
  s += `<line x1="240" y1="90" x2="330" y2="65" stroke="${C.axis}"></line><line x1="240" y1="90" x2="330" y2="135" stroke="${C.axis}"></line>`;
  s += `<line x1="240" y1="220" x2="330" y2="185" stroke="${C.axis}"></line><line x1="240" y1="220" x2="330" y2="255" stroke="${C.axis}"></line>`;
  s += `<text x="250" y="62" fill="${C.green}" font-size="10">阳性 90% → 450</text><text x="250" y="150" fill="${C.dim}" font-size="10">阴性 10%</text><text x="250" y="205" fill="${C.red}" font-size="10">阳性 5% → 475</text><text x="250" y="272" fill="${C.dim}" font-size="10">阴性 95%</text>`;
  s += `<rect x="420" y="140" width="${70 * 1.0}" height="18" fill="${C.cyan}" opacity="0.6"></rect><text x="418" y="132" fill="${C.dim}" font-size="10">先验 5%</text>`;
  s += `<rect x="420" y="205" width="${70 * 0.4865}" height="18" fill="${C.amber}" opacity="0.8"></rect><text x="500" y="219" fill="${C.amber}" font-size="11">后验 ≈ 48.6%</text><text x="418" y="197" fill="${C.dim}" font-size="10">P(患病 | 阳性)</text>`;
  s += `<text x="420" y="270" text-anchor="start" fill="${C.dim}" font-size="10">450 / (450+475) = 48.6%</text>`;
  return `<div class="vz-wrap"><div class="vz-kicker">BAYES / BASE RATE</div>${U.wrapSvg(s, 720, 300)}<div class="vz-note">即使检测准确率很高，如果患病率很低（先验小），一次阳性也可能只有一半是真患病。后验 = 先验 × 似然 / 证据；这也是全概率公式与贝叶斯公式的用法。</div></div>`;
}
function conceptExpectation() {
  var bars = [{ x: 0, y: 0.2, color: C.cyan }, { x: 1, y: 0.5, color: C.green }, { x: 2, y: 0.3, color: C.magenta }];
  var svg = U.chart({ w: 720, h: 300, xmin: -1, xmax: 3, ymin: 0, ymax: 0.6, title: "数学期望：取值 × 概率的加权平均", xlabel: "X 的取值", xticks: 4, draw: function (g) {
    var s = "", bw = g.pw / 4 * 0.55;
    bars.forEach(function (b) { var y = g.Y(b.y); s += `<rect x="${g.X(b.x) - bw / 2}" y="${y}" width="${bw}" height="${Math.max(0, g.Y(0) - y)}" fill="${b.color}" opacity="0.65"></rect><text x="${g.X(b.x)}" y="${y - 5}" text-anchor="middle" fill="${C.dim}" font-size="10">P=${b.y}</text>`; });
    s += `<line x1="${g.X(1.1)}" y1="${g.Y(0)}" x2="${g.X(1.1)}" y2="${g.Y(0.57)}" stroke="${C.amber}" stroke-dasharray="4 4"></line><text x="${g.X(1.1) + 6}" y="${g.Y(0.56)}" fill="${C.amber}" font-size="11">E(X)=1.1</text>`;
    return s;
  } });
  return `<div class="vz-wrap"><div class="vz-kicker">EXPECTATION / MEAN</div>${svg}<div class="vz-note">E(X)=Σ x·P(X=x)=0×0.2+1×0.5+2×0.3=1.1。方差则是 Σ(x−E(X))²P(X=x)，衡量远离均值的加权程度。</div></div>`;
}
function conceptCI() {
  var rand = U.rng(20261219), z = 1.959963984540054, n = 16, mu = 0, half = z * Math.sqrt(12 / n) / 2;
  var rows = [], covered = 0;
  function gauss() { return Math.sqrt(-2 * Math.log(rand())) * Math.cos(2 * Math.PI * rand()); }
  for (var r = 0; r < 20; r++) { var sum = 0; for (var i = 0; i < n; i++) sum += gauss(); var m = sum / n; var ci = [m - half, m + half]; rows.push(ci); if (ci[0] <= mu && mu <= ci[1]) covered++; }
  var W = 720, H = 300, left = 66, right = 700, top = 34, bottom = 276;
  var xmin = -0.9, xmax = 0.9; function X(x) { return left + (x - xmin) / (xmax - xmin) * (right - left); }
  var s = `<rect x="0" y="0" width="${W}" height="${H}" fill="${C.bg}"></rect><text x="${left}" y="22" fill="${C.text}" font-size="12">95% 置信区间：连续抽样 20 组（μ=0，n=16，σ=1）</text>`;
  s += `<line x1="${X(mu)}" y1="${top}" x2="${X(mu)}" y2="${bottom}" stroke="${C.amber}" stroke-dasharray="4 4"></line><text x="${X(mu) + 5}" y="${top - 6}" fill="${C.amber}" font-size="10">真值 μ=0</text>`;
  rows.forEach(function (ci, i) { var y = top + (i + 0.5) * (bottom - top) / rows.length; var ok = ci[0] <= mu && mu <= ci[1]; var col = ok ? C.green : C.red; s += `<line x1="${X(ci[0])}" y1="${y}" x2="${X(ci[1])}" y2="${y}" stroke="${col}" stroke-width="2"></line><line x1="${X(ci[0])}" y1="${y - 3}" x2="${X(ci[0])}" y2="${y + 3}" stroke="${col}"></line><line x1="${X(ci[1])}" y1="${y - 3}" x2="${X(ci[1])}" y2="${y + 3}" stroke="${col}"></line>`; });
  s += `<text x="${left}" y="${H - 8}" fill="${C.dim}" font-size="11">20 组中 ${covered} 组覆盖真值（理论覆盖率 95%）</text>`;
  return `<div class="vz-wrap"><div class="vz-kicker">INTERVAL / COVERAGE</div>${U.wrapSvg(s, W, H)}<div class="vz-note">每个区间都来自一次独立抽样，中心在变、宽度不变；95% 说的是“长期看约 95% 的区间盖住真值”，不是说某个具体区间有 95% 的概率包含 μ。</div></div>`;
}
function conceptTest() {
  var zobs = 1.8, crit = 1.959963984540054;
  var svg = U.chart({ w: 720, h: 300, xmin: -4, xmax: 4, ymin: 0, ymax: 0.43, title: "双侧 Z 检验：拒绝域与 p 值", xlabel: "检验统计量 z", xfmt: function (x) { return U.fmt(x, 0); }, draw: function (g) {
    var s = `<path d="${U.areaPath(U.normPdf, -4, -crit, 60, g.X, g.Y, 0)}" fill="${C.red}" opacity="0.28"></path><path d="${U.areaPath(U.normPdf, crit, 4, 60, g.X, g.Y, 0)}" fill="${C.red}" opacity="0.28"></path>`;
    s += `<path d="${U.areaPath(U.normPdf, zobs, crit, 30, g.X, g.Y, 0)}" fill="${C.amber}" opacity="0.45"></path><path d="${U.areaPath(U.normPdf, -crit, -zobs, 30, g.X, g.Y, 0)}" fill="${C.amber}" opacity="0.45"></path>`;
    s += `<path d="${U.curvePath(U.normPdf, -4, 4, 160, g.X, g.Y)}" fill="none" stroke="${C.green}" stroke-width="2"></path>`;
    s += `<line x1="${g.X(zobs)}" y1="${g.Y(0)}" x2="${g.X(zobs)}" y2="${g.Y(0.4)}" stroke="${C.cyan}" stroke-width="1.5"></line><text x="${g.X(zobs) + 5}" y="${g.Y(0.39)}" fill="${C.cyan}" font-size="11">z=1.8</text>`;
    s += `<line x1="${g.X(crit)}" y1="${g.Y(0)}" x2="${g.X(crit)}" y2="${g.Y(0.24)}" stroke="${C.red}" stroke-dasharray="3 3"></line><text x="${g.X(crit) + 4}" y="${g.Y(0.23)}" fill="${C.red}" font-size="10">±1.96</text>`;
    return s;
  } });
  return `<div class="vz-wrap"><div class="vz-kicker">HYPOTHESIS TEST / P-VALUE</div>${svg}<div class="vz-note">指定 α=0.05 时，两个红色尾巴合计 5%；观测 z=1.8 落在白区，p≈0.072 > 0.05，所以不拒绝 H0。p 值是“比观测更极端”的概率，不是 H0 为真的概率。</div></div>`;
}
function conceptRegression() {
  var rand = U.rng(17), pts = [];
  for (var i = 0; i < 9; i++) { var x = 0.8 + i * 0.95 + (rand() - 0.5) * 0.7; var y = 2 + 0.7 * x + (rand() - 0.5) * 2; pts.push([x, y]); }
  var n = pts.length, sx = 0, sy = 0, sxx = 0, sxy = 0, syy = 0;
  pts.forEach(function (p) { sx += p[0]; sy += p[1]; });
  var mx = sx / n, my = sy / n;
  pts.forEach(function (p) { sxx += (p[0] - mx) * (p[0] - mx); sxy += (p[0] - mx) * (p[1] - my); syy += (p[1] - my) * (p[1] - my); });
  var b1 = sxy / sxx, b0 = my - b1 * mx, r = sxy / Math.sqrt(sxx * syy), r2 = r * r;
  var svg = U.chart({ w: 720, h: 300, xmin: 0, xmax: 10, ymin: 0, ymax: 10, title: "一元线性回归：最小二乘直线与残差", xlabel: "x", draw: function (g) {
    var s = "";
    pts.forEach(function (p) { var yh = b0 + b1 * p[0]; s += `<line x1="${g.X(p[0])}" y1="${g.Y(p[1])}" x2="${g.X(p[0])}" y2="${g.Y(yh)}" stroke="${C.dim}" stroke-dasharray="2 3" opacity="0.7"></line><circle cx="${g.X(p[0])}" cy="${g.Y(p[1])}" r="4" fill="${C.cyan}"></circle>`; });
    var x0 = Math.max(0, (0 - b0) / b1), x1 = Math.min(10, (10 - b0) / b1);
    s += `<line x1="${g.X(x0)}" y1="${g.Y(b0 + b1 * x0)}" x2="${g.X(x1)}" y2="${g.Y(b0 + b1 * x1)}" stroke="${C.green}" stroke-width="2"></line>`;
    s += `<text x="${g.X(6.2)}" y="${g.Y(9.4)}" fill="${C.text}" font-size="11">ŷ = ${U.fmt(b0, 2)} + ${U.fmt(b1, 2)}x</text><text x="${g.X(6.2)}" y="${g.Y(8.8)}" fill="${C.green}" font-size="11">r = ${U.fmt(r, 2)}，R² = ${U.fmt(r2, 2)}</text>`;
    return s;
  } });
  return `<div class="vz-wrap"><div class="vz-kicker">REGRESSION / LEAST SQUARES</div>${svg}<div class="vz-note">最小二乘让残差平方和 Σ(yᵢ−ŷᵢ)² 最小；虚线就是残差。r 衡量线性相关方向与强度，R² 表示 y 的变异中被 x 解释的比例。</div></div>`;
}
function conceptChi2() {
  var O = [[60, 140], [20, 180]], rows = [200, 200], cols = [80, 320], n = 400;
  var E = [[40, 160], [40, 160]], chi = 0, contrib = [];
  for (var i = 0; i < 2; i++) for (var j = 0; j < 2; j++) { var c = Math.pow(O[i][j] - E[i][j], 2) / E[i][j]; contrib.push(c); chi += c; }
  var p = 1 - U.chi2Cdf(chi, 1);
  var table = `<table class="vz-chi"><thead><tr><th></th><th>阳性</th><th>阴性</th><th>合计</th></tr></thead><tbody>` +
    `<tr><th>暴露组</th><td style="background:rgba(255,84,112,${Math.min(0.55, 0.06 + contrib[0] / 25 * 0.5).toFixed(2)})"><b>${O[0][0]}</b><span>期望 ${E[0][0]}</span></td><td style="background:rgba(255,84,112,${Math.min(0.55, 0.06 + contrib[1] / 25 * 0.5).toFixed(2)})"><b>${O[0][1]}</b><span>期望 ${E[0][1]}</span></td><td>200</td></tr>` +
    `<tr><th>对照组</th><td style="background:rgba(255,84,112,${Math.min(0.55, 0.06 + contrib[2] / 25 * 0.5).toFixed(2)})"><b>${O[1][0]}</b><span>期望 ${E[1][0]}</span></td><td style="background:rgba(255,84,112,${Math.min(0.55, 0.06 + contrib[3] / 25 * 0.5).toFixed(2)})"><b>${O[1][1]}</b><span>期望 ${E[1][1]}</span></td><td>200</td></tr>` +
    `<tr><th>合计</th><td>80</td><td>320</td><td>400</td></tr></tbody></table>`;
  var bars = contrib.map(function (c, i) { return { i: i, c: c }; }).map(function (b) { return `<div class="vz-contrib-row"><span>${["暴露+","暴露−","对照+","对照−"][b.i]}</span><i><b style="width:${Math.min(100, b.c / 25 * 100)}%"></b></i><b>${U.fmt(b.c, 2)}</b></div>`; }).join("");
  return `<div class="vz-wrap"><div class="vz-kicker">CONTINGENCY / CHI-SQUARE</div><div class="vz-grid2"><div>${table}<div class="vz-note" style="margin:8px 0 0">2×2 列联表：χ²=Σ(O−E)²/E = ${U.fmt(chi, 2)}，df=1，${p < 0.001 ? "p<0.001" : "p≈" + U.fmt(p, 4)}。</div></div><div><div class="vz-contrib">${bars}</div><div class="vz-note" style="margin-top:10px">贡献最大的是“暴露组阳性”：观察 60 人，若独立只期望 40 人。χ² 越大、p 越小，越有证据拒绝“独立”。</div></div></div></div>`;
}
function conceptJoint() {
  var s = `<rect x="0" y="0" width="720" height="320" fill="${C.bg}"></rect><text x="24" y="24" fill="${C.text}" font-size="12">二维均匀分布：区域面积 = 概率</text>`;
  s += `<rect x="170" y="40" width="340" height="240" fill="none" stroke="${C.axis}"></rect><text x="340" y="304" fill="${C.dim}" font-size="11" text-anchor="middle">x</text><text x="150" y="160" fill="${C.dim}" font-size="11" transform="rotate(-90 150 160)">y</text>`;
  s += `<polygon points="170,40 510,40 170,280" fill="${C.cyan}" opacity="0.22"></polygon>`;
  var rand = U.rng(5); for (var i = 0; i < 28; i++) { var x = rand(), y = rand(); s += `<circle cx="${170 + x * 340}" cy="${280 - y * 240}" r="2.4" fill="${x + y <= 1 ? C.green : C.dim}" opacity="${x + y <= 1 ? 0.9 : 0.5}"></circle>`; }
  s += `<text x="352" y="178" fill="${C.cyan}" font-size="12">P(X+Y ≤ 1) = 1/2</text><text x="520" y="64" fill="${C.dim}" font-size="11">联合密度 f(x,y)=1 (0&lt;x,y&lt;1)</text>`;
  return `<div class="vz-wrap"><div class="vz-kicker">JOINT / 2D UNIFORM</div>${U.wrapSvg(s, 720, 320)}<div class="vz-note">联合分布给的是平面上的概率（体积/面积）；边缘分布是把另一维“压扁”求和/积分。做多维题时，先在坐标图上画出非零区域。</div></div>`;
}
function conceptSampling() {
  function mini(title, fn, xmin, xmax, ymax, col, xticks) { return U.chart({ w: 250, h: 180, xmin: xmin, xmax: xmax, ymin: 0, ymax: ymax, xticks: xticks || 3, yticks: 2, title: title, draw: function (g) { return `<path d="${U.curvePath(fn, xmin, xmax, 120, g.X, g.Y)}" fill="none" stroke="${col}" stroke-width="2"></path>`; } }); }
  return `<div class="vz-wrap"><div class="vz-kicker">SAMPLING / CHI-SQUARE · T · F</div><div class="vz-grid3">` +
    mini("χ²(5)", function (x) { return U.chi2Pdf(x, 5); }, 0, 16, 0.19, C.cyan, [{ x: 0, label: "0" }, { x: 4, label: "4" }, { x: 8, label: "8" }, { x: 12, label: "12" }, { x: 16, label: "16" }]) +
    mini("t(5)", function (x) { return U.tPdf(x, 5); }, -4, 4, 0.40, C.green, [{ x: -4, label: "-4" }, { x: -2, label: "-2" }, { x: 0, label: "0" }, { x: 2, label: "2" }, { x: 4, label: "4" }]) +
    mini("F(3,10)", function (x) { return U.fPdf(x, 3, 10); }, 0, 8, 0.8, C.magenta, [{ x: 0, label: "0" }, { x: 2, label: "2" }, { x: 4, label: "4" }, { x: 6, label: "6" }, { x: 8, label: "8" }]) +
  `</div><div class="vz-note">χ² 右偏、t 比标准正态尾部更厚、F 也是右偏。做题先认统计量，再找自由度。</div></div>`;
}
function conceptEstimator() {
  var svg = U.chart({ w: 720, h: 300, xmin: -4, xmax: 5, ymin: 0, ymax: 0.58, title: "估计量的抽样分布：无偏与方差", xlabel: "估计值", draw: function (g) {
    var s = `<path d="${U.curvePath(function (x) { return U.normPdf((x - 0) / 0.8) / 0.8; }, -4, 5, 120, g.X, g.Y)}" fill="none" stroke="${C.green}" stroke-width="2"></path><path d="${U.curvePath(function (x) { return U.normPdf((x - 1) / 0.5) / 0.5; }, -4, 5, 120, g.X, g.Y)}" fill="none" stroke="${C.amber}" stroke-width="2"></path>`;
    s += `<line x1="${g.X(0)}" y1="${g.Y(0)}" x2="${g.X(0)}" y2="${g.Y(0.55)}" stroke="${C.cyan}" stroke-dasharray="4 4"></line><text x="${g.X(0) + 5}" y="${g.Y(0.54)}" fill="${C.cyan}" font-size="11">真参数 θ</text>`;
    s += `<text x="${g.X(-2.7)}" y="${g.Y(0.36)}" fill="${C.green}" font-size="11">无偏、方差小</text><text x="${g.X(1.5)}" y="${g.Y(0.5)}" fill="${C.amber}" font-size="11">有偏、方差更小</text>`;
    return s;
  } });
  return `<div class="vz-wrap"><div class="vz-kicker">ESTIMATION / BIAS-VARIANCE</div>${svg}<div class="vz-note">无偏只保证“多次平均后对准 θ”，不保证单次误差小；有偏估计也可能因为方差小而更稳定（偏差—方差权衡）。</div></div>`;
}
function svgEsc(s) { return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); }
P.radarSvg = function (values, labels) {
  var n = values.length, w = 380, h = 340, cx = 190, cy = 168, R = 100;
  var s = "";
  function pt(i, rr) { var a = -Math.PI / 2 + i * 2 * Math.PI / n; return [cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]; }
  [0.25, 0.5, 0.75, 1].forEach(function (f) { var p = []; for (var i = 0; i < n; i++) p.push(pt(i, R * f).map(function (v) { return v.toFixed(1); }).join(",")); s += `<polygon points="${p.join(" ")}" fill="none" stroke="${C.grid}" stroke-width="1"></polygon>`; });
  for (var i = 0; i < n; i++) { var e = pt(i, R); s += `<line x1="${cx}" y1="${cy}" x2="${e[0].toFixed(1)}" y2="${e[1].toFixed(1)}" stroke="${C.grid}"></line>`; var lp = pt(i, R + 22); var anchor = Math.abs(lp[0] - cx) < 6 ? "middle" : (lp[0] > cx ? "start" : "end"); s += `<text x="${lp[0].toFixed(1)}" y="${(lp[1] + 3).toFixed(1)}" fill="${C.dim}" font-size="10" text-anchor="${anchor}">${svgEsc(labels[i] || "")}</text>`; }
  var dp = values.map(function (v, i) { return pt(i, R * Math.max(0, Math.min(100, v)) / 100).map(function (x) { return x.toFixed(1); }).join(","); });
  s += `<polygon points="${dp.join(" ")}" fill="${C.green}" opacity="0.2" stroke="${C.green}" stroke-width="2"></polygon>`;
  values.forEach(function (v, i) { var p = pt(i, R * Math.max(0, Math.min(100, v)) / 100); s += `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="3" fill="${C.green}"></circle>`; });
  var avg = values.reduce(function (a, b) { return a + b; }, 0) / n;
  s += `<text x="${cx}" y="${cy - 2}" text-anchor="middle" fill="${C.text}" font-size="20">${Math.round(avg)}%</text><text x="${cx}" y="${cy + 16}" text-anchor="middle" fill="${C.dim}" font-size="10">平均掌握</text>`;
  return `<svg class="vz-svg radar" viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid meet" role="img">${s}</svg>`;
};
P.vizForQuestion = function (q) {
  if (q && q.viz) return q.viz;
  var t = (q && q.topic) || "", ch = q ? +q.ch : 0;
  if (ch === 1) { if (/贝叶斯|全概率|条件概率|先验|后验|树形/.test(t)) return "bayes"; return "venn"; }
  if (ch === 2) { if (/正态/.test(t)) return "normal"; if (/二项/.test(t)) return "binomial"; if (/泊松/.test(t)) return "poisson"; if (/二项.*泊松/.test(t)) return "distribution"; return "distribution"; }
  if (ch === 3) return "joint";
  if (ch === 4) { if (/中心极限/.test(t)) return "clt"; if (/大数定律|极限定理/.test(t)) return "lln"; return "expectation"; }
  if (ch === 5) { if (/中心极限/.test(t)) return "clt"; if (/t分布|F分布|χ²|卡方|抽样分布|统计量|样本均值|样本方差|次序|两样本|t统计量|χ²统计量|F统计量|分布近似|经验分布/.test(t)) return "sampling"; if (/二项|泊松|指数|经验分布/.test(t)) return "distribution"; return "sampling"; }
  if (ch === 6) { if (/区间|置信|样本量|置信限/.test(t)) return "ci"; return "estimator"; }
  if (ch === 7) return "test";
  if (ch === 8) return "chi2";
  if (ch === 9) return "regression";
  return "distribution";
};
P.labForKind = function (kind) {
  switch (kind) {
    case "bayes": case "venn": return "bayes";
    case "normal": case "binomial": case "poisson": case "distribution": case "joint": case "expectation": case "sampling": case "estimator": return "dist";
    case "lln": return "lln";
    case "clt": return "clt";
    case "ci": return "ci";
    case "test": return "test";
    case "chi2": return "chi2";
    case "regression": return "regression";
    default: return "dist";
  }
};
P.conceptHtml = function (kind, q) {
  var html;
  switch (kind) {
    case "venn": html = conceptVenn(); break;
    case "bayes": html = conceptBayes(); break;
    case "normal": html = conceptNormal(); break;
    case "binomial": html = conceptBinomial(); break;
    case "poisson": html = conceptPoisson(); break;
    case "distribution": html = conceptDistribution(); break;
    case "lln": html = conceptLLN(); break;
    case "clt": html = conceptCLT(); break;
    case "expectation": html = conceptExpectation(); break;
    case "ci": html = conceptCI(); break;
    case "test": html = conceptTest(); break;
    case "sampling": html = conceptSampling(); break;
    case "estimator": html = conceptEstimator(); break;
    case "chi2": html = conceptChi2(); break;
    case "regression": html = conceptRegression(); break;
    case "joint": html = conceptJoint(); break;
    default: html = conceptDistribution();
  }
  var lab = P.labForKind(kind);
  var topic = q && q.topic ? esc(q.topic) : "";
  html += `<div class="vz-foot"><span>概念图 · ${topic || "概率统计"} · 图示参数为演示值，不是本题的精确数据</span><button class="btn primary mini" data-lab-open="${lab}">[ 打开交互实验室 ]</button></div>`;
  return html;
};
})();