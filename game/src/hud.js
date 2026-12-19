/* SKYPOST AURELIA — hud.js
   The glossy DOM flight instruments: score/rings, a scrolling compass
   strip, fuel/hull/throttle bars, altitude + airspeed dials, the
   next-ring guide arrow and a round minimap of the archipelago. */
"use strict";

SP.hud = (function () {
  var el = {};
  var toastUntil = 0;
  var CARDINALS = { 0: "N", 45: "NE", 90: "E", 135: "SE", 180: "S", 225: "SW", 270: "W", 315: "NW" };

  function $(id) { return document.getElementById(id); }

  function init() {
    ["hud", "hud-score", "hud-rings", "hud-dest", "compass-strip", "hud-heading",
     "bar-fuel", "bar-hull", "bar-thr", "fuel-num", "hull-num", "thr-num",
     "hud-alt", "hud-spd", "guide-arrow", "guide-text", "toast", "warn",
     "minimap"].forEach(function (id) { el[id] = $(id); });

    /* compass tape: three copies of 360° so it can scroll either way;
       each 15° step is one 56px cell */
    var html = "";
    for (var copy = 0; copy < 3; copy++) {
      for (var deg = 0; deg < 360; deg += 15) {
        var label = CARDINALS[deg] || String(deg);
        html += '<span class="' + (CARDINALS[deg] ? "card" : "") + '">' + label + "</span>";
      }
    }
    el["compass-strip"].innerHTML = html;
  }

  function show() { el.hud.classList.remove("hidden"); }
  function hide() { el.hud.classList.add("hidden"); }

  function toast(text, seconds) {
    el.toast.textContent = text;
    el.toast.classList.remove("hidden");
    toastUntil = performance.now() / 1000 + (seconds || 2.4);
  }

  function setBar(fillEl, numEl, value, suffix) {
    var v = SP.clamp(value, 0, 100);
    fillEl.style.width = v.toFixed(0) + "%";
    fillEl.classList.toggle("low", v < 26);
    numEl.textContent = Math.round(v) + (suffix || "");
  }

  function drawMinimap(st, rings, nextIndex) {
    var ctx = el.minimap.getContext("2d");
    var W = 168, C = W / 2, scale = W / 1750;
    ctx.clearRect(0, 0, W, W);
    var seaGrad = ctx.createRadialGradient(C, C, 8, C, C, C);
    seaGrad.addColorStop(0, "#2fb9c9");
    seaGrad.addColorStop(1, "#12749e");
    ctx.fillStyle = seaGrad;
    ctx.beginPath(); ctx.arc(C, C, C, 0, Math.PI * 2); ctx.fill();

    SP.ISLANDS.forEach(function (isl) {
      ctx.fillStyle = "#f2d492";
      ctx.beginPath();
      ctx.arc(C + isl.x * scale, C + isl.z * scale, Math.max(3, isl.r * scale), 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = isl.port ? "#8fce62" : "#57b34c";
      ctx.beginPath();
      ctx.arc(C + isl.x * scale, C + isl.z * scale, Math.max(2, isl.r * scale * 0.78), 0, Math.PI * 2);
      ctx.fill();
    });
    /* runway tick */
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(C - 1.5, C + SP.RUNWAY.z1 * scale, 3, (SP.RUNWAY.z0 - SP.RUNWAY.z1) * scale);

    rings.forEach(function (ring, i) {
      if (ring.done) return;
      ctx.fillStyle = i === nextIndex ? "#ffd968" : "rgba(255,255,255,0.75)";
      ctx.strokeStyle = "#b97a00"; ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(C + ring.centre.x * scale, C + ring.centre.z * scale,
              i === nextIndex ? 5 : 3.4, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
    });

    /* the plane, as an orange arrow */
    ctx.save();
    ctx.translate(C + st.pos.x * scale, C + st.pos.z * scale);
    ctx.rotate(st.heading);
    ctx.fillStyle = "#ff8a1e";
    ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, -8); ctx.lineTo(5.5, 6); ctx.lineTo(0, 3); ctx.lineTo(-5.5, 6);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();

    ctx.fillStyle = "rgba(255,255,255,0.95)";
    ctx.font = "800 13px Nunito, Trebuchet MS, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("N", C, 15);
  }

  /* st = flight state; target = next objective {pos, label} or null */
  function update(st, rings, nextIndex, target) {
    el["hud-score"].textContent = st.score.toLocaleString("en-US");
    el["hud-rings"].textContent = "Rings " + st.ringsDone + "/" + rings.length;
    el["hud-dest"].textContent = target ? "→ " + target.label : "→ Port Aurelia";

    var deg = ((st.heading * 180 / Math.PI) % 360 + 360) % 360;
    el["hud-heading"].textContent = ("00" + Math.round(deg)).slice(-3) + "°";
    /* 56px per 15°, centre copy starts at 24 cells; needle is centred */
    var pxPerDeg = 56 / 15;
    el["compass-strip"].style.transform =
      "translateX(" + (170 - (24 * 56 + deg * pxPerDeg) - 28) + "px)";

    setBar(el["bar-fuel"], el["fuel-num"], st.fuel);
    setBar(el["bar-hull"], el["hull-num"], st.hull);
    setBar(el["bar-thr"], el["thr-num"], st.throttle * 100, "%");

    el["hud-alt"].textContent = Math.max(0, Math.round(st.pos.y * 3));
    el["hud-spd"].textContent = Math.round(st.speed * 3.6);

    if (target) {
      var dx = target.pos.x - st.pos.x, dz = target.pos.z - st.pos.z;
      var dist = Math.sqrt(dx * dx + dz * dz + Math.pow(target.pos.y - st.pos.y, 2));
      var bearing = Math.atan2(dx, -dz);
      var rel = bearing - st.heading;
      el["guide-arrow"].style.transform = "rotate(" + (rel * 180 / Math.PI) + "deg)";
      el["guide-text"].textContent = target.short + " " + Math.round(dist * 3) + " m";
    }

    if (performance.now() / 1000 > toastUntil) el.toast.classList.add("hidden");
    drawMinimap(st, rings, nextIndex);
  }

  function warn(text) {
    if (text) {
      el.warn.textContent = text;
      el.warn.classList.remove("hidden");
    } else {
      el.warn.classList.add("hidden");
    }
  }

  return { init: init, show: show, hide: hide, update: update, toast: toast, warn: warn };
})();
