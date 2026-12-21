/* P//STAT_OS v4.0 — day/night switch */
(function () {
  var KEY = "pstat_mode";
  var btns = Array.prototype.slice.call(document.querySelectorAll("#modeBtn,#modeBtnSide"));
  function apply(mode) {
    mode = mode === "light" ? "light" : "dark";
    document.body.setAttribute("data-mode", mode);
    btns.forEach(function (b) { b.textContent = mode === "light" ? "[夜]" : "[白日]"; });
    try { localStorage.setItem(KEY, mode); } catch (e) {}
  }
  var saved = "dark";
  try { saved = localStorage.getItem(KEY) || "dark"; } catch (e) {}
  apply(saved);
  btns.forEach(function (b) {
    b.addEventListener("click", function () {
      apply(document.body.getAttribute("data-mode") === "light" ? "dark" : "light");
    });
  });
})();
