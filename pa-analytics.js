/* PostHog for games.productadvisory.co and guide.productadvisory.co, with the same consent rules as the other
   Product Advisory sites (analytics.js on the assessment, assets/js/consent.js on www and the portfolio).
   The same file is in merrellr/off-the-clock and merrellr/guided-lms (apps/web-portal/public): keep the two in step.

   - One PostHog project for every site. The anonymous id is a cookie on .productadvisory.co, so one browser is one
     person across sites, and a signed-in person is one person by their account id (never a name or email).
   - Do Not Track or Global Privacy Control: nothing loads and the visitor is never asked.
   - Europe (by device time zone): nothing loads until the visitor accepts. Elsewhere it runs, and the visitor can
     decline from "Cookie settings". A choice is remembered in this browser.
   - Signed-in people agreed to the Privacy Policy with their account, so they are not asked (an earlier Decline stands).
   - Everything typed is hidden from replays. data-replay="off" on the script tag turns replays off, and
     data-mask-text="all" hides all page text from clicks and replays (Guide Studio: guides are customer content).
   - Addresses keep only harmless parameters; a token or an email in an address never leaves the browser.
   - Never on a test server. Never inside a frame (an embedded page is counted by the page around it).

   Page API: PAAnalytics.identify(uid), .reset(), .settings() (show the notice again), .capture(name, props). */
(function (win) {
  "use strict";
  var doc = win.document, me = doc.currentScript;
  var POSTHOG_KEY = "phc_AaB4m6YugNZr7NzSWm5S5UshH2HiSudnPztfa5Tkia2k"; // public by design
  var POSTHOG_HOST = "https://us.i.posthog.com";
  var KEY = "pa_consent";
  var PRIVACY_URL = "https://www.productadvisory.co/privacy-policy";
  var KEEP = ["course", "lesson", "src", "who", "call", "tool", "game", "tour", "step"];
  var URL_PROPS = ["$current_url", "$referrer", "$initial_referrer", "$initial_current_url", "$session_entry_url", "$session_entry_referrer"];
  var opt = function (k) { return (me && me.getAttribute("data-" + k)) || ""; };
  var REPLAY = opt("replay") !== "off", MASK_ALL = opt("mask-text") === "all";

  function privacySignal() {
    var n = win.navigator || {};
    return n.doNotTrack === "1" || n.doNotTrack === "yes" || win.doNotTrack === "1" || n.globalPrivacyControl === true;
  }
  function isTest() { return /^(localhost|127\.0\.0\.1|\[::1\])$|\.localhost$|\.test$/.test(win.location.hostname); }
  function framed() { try { return win.self !== win.top; } catch (e) { return true; } }
  function inStrictZone() {
    var tz = "";
    try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch (e) { return true; }
    if (/^Europe\/(Moscow|Minsk|Kaliningrad|Samara|Ulyanovsk|Saratov|Volgograd|Kirov|Astrakhan|Istanbul)$/.test(tz)) return false;
    return /^Europe\//.test(tz) || /^(Atlantic\/(Reykjavik|Canary|Madeira|Azores|Faroe)|Asia\/(Nicosia|Famagusta)|Arctic\/Longyearbyen)$/.test(tz);
  }
  function read() {
    try { var c = JSON.parse(win.localStorage.getItem(KEY) || "null"); return c && (c.v === "granted" || c.v === "denied") ? c.v : ""; }
    catch (e) { return ""; }
  }
  function write(v) {
    try { win.localStorage.setItem(KEY, JSON.stringify({ v: v, t: new Date().toISOString().slice(0, 10) })); } catch (e) { /* this page only */ }
  }

  function cleanUrl(u) {
    var x;
    try { x = new URL(String(u)); } catch (e) { return u; }
    if (!/(^|\.)productadvisory\.co$/.test(x.hostname)) return x.origin + x.pathname;
    var parts = [];
    KEEP.forEach(function (k) { var v = x.searchParams.get(k); if (v !== null && /^[A-Za-z0-9_-]{1,40}$/.test(v)) parts.push(k + "=" + v); });
    return x.origin + x.pathname + (parts.length ? "?" + parts.join("&") : "");
  }
  function cleanProps(p) {
    if (!p || typeof p !== "object") return;
    URL_PROPS.forEach(function (k) { if (typeof p[k] === "string" && /^https?:/.test(p[k])) p[k] = cleanUrl(p[k]); });
  }
  function cleanEvent(ev) { if (ev) { cleanProps(ev.properties); cleanProps(ev.$set); cleanProps(ev.$set_once); } return ev; }

  var started = false;
  function start() {
    if (started) return;
    started = true;
    var ph = win.posthog = win.posthog && win.posthog.__SV ? win.posthog : [];
    if (!ph.__SV) {
      ph._i = [];
      "capture identify reset opt_in_capturing opt_out_capturing register set_config captureException"
        .split(" ").forEach(function (m) { ph[m] = function () { ph.push([m].concat(Array.prototype.slice.call(arguments))); }; });
      ph.__SV = 1;
    }
    ph._i.push([POSTHOG_KEY, {
      api_host: POSTHOG_HOST,
      ui_host: "https://us.posthog.com",
      person_profiles: "identified_only",
      cross_subdomain_cookie: true,
      capture_pageview: "history_change",
      capture_pageleave: true,
      autocapture: true,
      mask_all_text: MASK_ALL,
      mask_all_element_attributes: MASK_ALL,
      capture_exceptions: true,
      respect_dnt: true,
      disable_surveys: true,
      disable_session_recording: !REPLAY,
      session_recording: { maskAllInputs: true, maskTextSelector: MASK_ALL ? "*" : "[data-ph-mask]" },
      before_send: cleanEvent
    }, "posthog"]);
    var s = doc.createElement("script");
    s.async = true; s.crossOrigin = "anonymous";
    s.src = "https://us-assets.i.posthog.com/static/array.js";
    doc.head.appendChild(s);
  }
  function grant() { write("granted"); hide(); if (started) { try { win.posthog.opt_in_capturing(); } catch (e) { /* loading */ } } else start(); }
  function deny() { write("denied"); hide(); if (started) { try { win.posthog.opt_out_capturing(); } catch (e) { /* loading */ } } }

  /* ------------------------------------------------------------------ the notice */
  var CSS = ".pa-ck{position:fixed;left:0;right:0;bottom:0;z-index:2147483000;display:flex;justify-content:center;padding:12px;pointer-events:none}" +
    ".pa-ck-b{pointer-events:auto;max-width:640px;width:100%;box-sizing:border-box;background:#fff;color:#16213e;border:1px solid #dce3ee;border-radius:14px;" +
    "box-shadow:0 10px 30px rgba(0,0,0,.18);padding:16px 18px;font:14px/1.5 system-ui,-apple-system,'Segoe UI',sans-serif}" +
    ".pa-ck-b strong{font-size:15px}.pa-ck-b p{margin:4px 0 12px}.pa-ck-b a{color:#1a4584}" +
    ".pa-ck-r{display:flex;flex-wrap:wrap;gap:10px}.pa-ck-r button{font:600 14px system-ui,sans-serif;min-height:40px;padding:8px 20px;border-radius:8px;" +
    "border:1.5px solid #1a4584;background:#fff;color:#1a4584;cursor:pointer}.pa-ck-r button:first-child{background:#1a4584;color:#fff}" +
    ".pa-ck-r button:focus-visible{outline:3px solid #35c2e8;outline-offset:2px}" +
    "@media (prefers-color-scheme:dark){.pa-ck-b{background:#1b1f27;color:#eef1f6;border-color:#323846}.pa-ck-b a{color:#8fc3ff}" +
    ".pa-ck-r button{background:transparent;color:#cfe0ff;border-color:#8fb6ff}.pa-ck-r button:first-child{background:#8fb6ff;color:#0e1622}}" +
    "@media print{.pa-ck{display:none}}";
  function hide() { var b = doc.getElementById("paCk"); if (b && b.parentNode) b.parentNode.removeChild(b); }
  function show() {
    if (!doc.body) { doc.addEventListener("DOMContentLoaded", show); return; }
    if (doc.getElementById("paCk")) return;
    if (!doc.getElementById("paCkCss")) { var st = doc.createElement("style"); st.id = "paCkCss"; st.textContent = CSS; doc.head.appendChild(st); }
    var w = doc.createElement("div"); w.className = "pa-ck"; w.id = "paCk";
    w.setAttribute("role", "region"); w.setAttribute("aria-label", "Cookies and analytics");
    w.innerHTML = '<div class="pa-ck-b"><strong>Cookies and analytics</strong><p>We use PostHog to see which pages are used and where ' +
      'people get stuck, so we can make them better. It sets cookies. Nothing you type is recorded. See our <a target="_blank" rel="noopener"></a>.</p>' +
      '<div class="pa-ck-r"><button type="button">Accept</button><button type="button">Decline</button></div></div>';
    var a = w.querySelector("a"); a.href = PRIVACY_URL; a.textContent = "Privacy Policy";
    var bs = w.querySelectorAll("button");
    bs[0].addEventListener("click", grant); bs[1].addEventListener("click", deny);
    doc.body.appendChild(w);
  }

  var off = !POSTHOG_KEY || privacySignal() || isTest() || framed();
  win.PAAnalytics = {
    identify: function (uid) {
      if (off || !/^[A-Za-z0-9_-]{6,128}$/.test(String(uid || ""))) return;
      if (read() === "denied") return;              // an earlier Decline stands
      if (!read()) write("granted");                 // signed in: agreed with the account
      hide(); start();
      try { win.posthog.identify(String(uid)); } catch (e) { /* no PostHog */ }
    },
    reset: function () { if (started) { try { win.posthog.reset(); } catch (e) { /* no PostHog */ } } },
    settings: function () { if (!off) show(); },
    capture: function (name, props) {
      if (!started || !/^[a-z][a-z0-9_]{1,40}$/.test(String(name))) return;
      var p = {};
      Object.keys(props || {}).forEach(function (k) {
        var v = props[k];
        if (typeof v === "string") p[k] = v.slice(0, 200); else if (typeof v === "number" || typeof v === "boolean") p[k] = v;
      });
      try { win.posthog.capture(name, p); } catch (e) { /* never break the page */ }
    },
    cleanUrl: cleanUrl
  };
  if (off) return;
  var c = read();
  if (c === "granted" || (!c && !inStrictZone())) start();
  else if (!c) show();
})(window);
