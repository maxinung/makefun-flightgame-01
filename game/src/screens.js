/* SKYPOST AURELIA — screens.js
   Title card with the three mail routes and the win/lose result card.
   Both float over the live 3D scene. */
"use strict";

SP.screens = (function () {
  var root = null;
  function el() { if (!root) root = document.getElementById("screen"); return root; }

  function showTitle(onPick) {
    var cards = SP.ROUTES.map(function (route, i) {
      return '<button class="route" data-route="' + i + '">' +
        '<span class="key">' + (i + 1) + "</span>" +
        '<span><span class="rname">' + route.name + "</span><br>" +
        '<span class="rdesc">' + route.desc + "</span></span></button>";
    }).join("");
    el().innerHTML =
      '<div class="card">' +
        '<div class="kicker">ISLAND MAIL RUN</div>' +
        '<h1 class="title">SKYPOST<br><span class="thin">AURELIA</span></h1>' +
        '<div class="tagline">Thread the golden rings, dodge the storm cells,<br>' +
        "then land at Port Aurelia with the mail intact.</div>" +
        cards +
        '<div class="controls"><b>A/D</b> or mouse — bank &nbsp;·&nbsp; <b>W/S</b> — climb / dive<br>' +
        "<b>Shift/R</b> + <b>F</b> or wheel — throttle &nbsp;·&nbsp; <b>M</b> — mute &nbsp;·&nbsp; <b>Esc</b> — routes</div>" +
      "</div>";
    Array.prototype.forEach.call(el().querySelectorAll(".route"), function (btn) {
      btn.addEventListener("click", function () {
        onPick(parseInt(btn.getAttribute("data-route"), 10));
      });
    });
  }

  function starsHtml(stars) {
    var out = "";
    for (var i = 0; i < 3; i++) {
      out += i < stars ? "★" : '<span class="dim">★</span>';
    }
    return out;
  }

  function showResult(result, onAgain) {
    var mins = Math.floor(result.time / 60);
    var secs = Math.floor(result.time % 60);
    var timeText = mins + ":" + ("0" + secs).slice(-2);
    el().innerHTML =
      '<div class="card center">' +
        '<div class="kicker">' + (result.won ? "MAIL DELIVERED" : "ROUTE ABORTED") + "</div>" +
        '<h1 class="result">' + result.headline + "</h1>" +
        (result.won ? '<div class="stars">' + starsHtml(result.stars) + "</div>" : "") +
        '<div class="tagline">' + result.message + "</div>" +
        '<div class="stat-grid">' +
          "<div>Score</div><span>" + result.score.toLocaleString("en-US") + "</span>" +
          "<div>Rings threaded</div><span>" + result.rings + " / " + result.ringsTotal + "</span>" +
          "<div>Parcel balloons</div><span>" + result.balloons + "</span>" +
          "<div>Flight time</div><span>" + timeText + "</span>" +
          "<div>Hull remaining</div><span>" + Math.max(0, Math.round(result.hull)) + "%</span>" +
          "<div>Fuel remaining</div><span>" + Math.max(0, Math.round(result.fuel)) + "%</span>" +
        "</div>" +
        '<button class="big-btn" id="again-btn">Fly another route</button>' +
        '<div class="controls">or press <b>1</b> · <b>2</b> · <b>3</b> to take off again</div>' +
      "</div>";
    document.getElementById("again-btn").addEventListener("click", onAgain);
  }

  function clear() { el().innerHTML = ""; }

  return { showTitle: showTitle, showResult: showResult, clear: clear };
})();
