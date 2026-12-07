/* Raphael, the site's pretend chatbot (2026-12-07).
   No AI and no API: she "thinks", shows the visitor what their own browser already shares,
   then declines to spend tokens and points to the real answers. Nothing is stored or sent anywhere
   except one lookup of the visitor's own IP (ipwho.is, falling back to ipapi.co), made only after
   they ask a question. */
(function () {
  'use strict';
  var dlg = document.getElementById('dlg-raphael'), log = document.getElementById('rc-log'),
      form = document.getElementById('rc-form'), input = document.getElementById('rc-input'),
      launcher = document.getElementById('rc-launch');
  if (!dlg || !log || !form || !input || !launcher) return;

  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  function wait(ms) { return new Promise(function (r) { setTimeout(r, reduce.matches ? Math.min(ms, 120) : ms); }); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function scrollDown() { log.scrollTop = log.scrollHeight; }
  function add(cls, html) {
    var el = document.createElement('div'); el.className = 'rc-msg ' + cls; el.innerHTML = html;
    log.appendChild(el); scrollDown(); return el;
  }

  /* ---------- what the browser already shares ---------- */
  var netInfo = null;
  function getJSON(url, ms) {
    var ctl = ('AbortController' in window) ? new AbortController() : null;
    var t = setTimeout(function () { if (ctl) ctl.abort(); }, ms);
    return fetch(url, ctl ? { signal: ctl.signal, cache: 'no-store' } : { cache: 'no-store' })
      .then(function (r) { clearTimeout(t); if (!r.ok) throw new Error(r.status); return r.json(); });
  }
  function lookup() {
    if (netInfo) return Promise.resolve(netInfo);
    return getJSON('https://ipwho.is/', 4000).then(function (d) {
      if (d && d.success === false) throw new Error('ipwho');
      return { ip: d.ip, city: d.city, region: d.region, country: d.country, isp: d.connection && (d.connection.isp || d.connection.org) };
    }).catch(function () {
      return getJSON('https://ipapi.co/json/', 4000).then(function (d) {
        return { ip: d.ip, city: d.city, region: d.region, country: d.country_name, isp: d.org };
      });
    }).then(function (x) { netInfo = x; return x; }).catch(function () { netInfo = {}; return netInfo; });
  }
  function device() {
    var ua = navigator.userAgent || '', os = 'an unknown device';
    if (/Android/i.test(ua)) os = 'Android'; else if (/iPhone/i.test(ua)) os = 'iPhone'; else if (/iPad/i.test(ua)) os = 'iPad';
    else if (/Windows/i.test(ua)) os = 'Windows'; else if (/Mac OS X|Macintosh/i.test(ua)) os = navigator.maxTouchPoints > 1 ? 'iPad' : 'Mac';
    else if (/CrOS/i.test(ua)) os = 'ChromeOS'; else if (/Linux/i.test(ua)) os = 'Linux';
    var br = /Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /Brave/i.test(ua) || (navigator.brave) ? 'Brave' : /Firefox\//.test(ua) ? 'Firefox' :
      /CriOS|Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'a browser';
    return { os: os, br: br };
  }
  function facts(n) {
    var d = device(), out = [], loc = [n.city, n.region, n.country].filter(Boolean);
    if (n.ip) out.push(['IP address', n.ip]);
    if (loc.length) out.push(['Location', loc.join(', ')]);
    if (n.isp) out.push(['Internet provider', n.isp]);
    try {
      var tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
      var tm = new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
      out.push(['Your local time', tm + (tz ? ' (' + tz.replace(/_/g, ' ') + ')' : '')]);
    } catch (e) {}
    out.push(['Device', d.os + ', ' + d.br]);
    if (screen && screen.width) out.push(['Screen', screen.width + ' × ' + screen.height]);
    if (navigator.language) out.push(['Language', navigator.language]);
    if (navigator.hardwareConcurrency) out.push(['Processor', navigator.hardwareConcurrency + ' cores']);
    if (navigator.deviceMemory) out.push(['Memory', 'about ' + navigator.deviceMemory + ' GB']);
    var c = navigator.connection; if (c && c.effectiveType) out.push(['Connection', c.effectiveType.toUpperCase()]);
    return out;
  }

  /* ---------- the act ---------- */
  var STEPS = ['Reading your question', 'Checking Joe\'s notes', 'Asking Senku to research it', 'Kenshin is checking it\'s safe', 'Putting an answer together'];
  var LINKS = '<div class="rc-links"><a class="btn btn-sm btn-line" href="#faq" data-rc-go>FAQ</a><a class="btn btn-sm btn-line" href="#pricing" data-rc-go>Pricing</a>' +
    '<button class="btn btn-sm btn-accent" type="button" data-act="book">Book a call</button></div>';
  var asked = 0, busy = false;

  function think() {
    var el = add('rc-bot rc-think', '<span class="rc-dots" aria-hidden="true"><i></i><i></i><i></i></span><span class="rc-step">' + STEPS[0] + '</span>');
    var i = 0, step = el.querySelector('.rc-step');
    var t = setInterval(function () { i = (i + 1) % STEPS.length; step.textContent = STEPS[i]; }, 950);
    return { stop: function () { clearInterval(t); el.remove(); } };
  }

  function answer(q) {
    if (busy) return; busy = true; asked++;
    add('rc-me', esc(q));
    var th = think(), started = Date.now();
    lookup().then(function (n) {
      return wait(Math.max(0, (asked === 1 ? 4700 : 2400) - (Date.now() - started))).then(function () { th.stop(); return n; });
    }).then(function (n) {
      if (asked === 1) {
        add('rc-bot', 'Before I answer, here is what I gathered from you:');
        var list = add('rc-bot rc-facts', '<dl></dl>').querySelector('dl');
        var fs = facts(n), k = 0;
        return (function next() {
          if (k >= fs.length) return Promise.resolve(n);
          var row = document.createElement('div'); row.className = 'rc-fact';
          row.innerHTML = '<dt>' + esc(fs[k][0]) + '</dt><dd>' + esc(fs[k][1]) + '</dd>';
          list.appendChild(row); scrollDown(); k++;
          return wait(420).then(next);
        })();
      }
      add('rc-bot', n.city ? 'Still not spending tokens on that :) You\'re still in ' + esc(n.city) + ', by the way.' : 'Still not spending tokens on that :)');
      return n;
    }).then(function () {
      if (asked === 1) return wait(900).then(function () { add('rc-bot rc-punch', 'So… I could answer that. But it would be a waste of tokens, so I won\'t :)'); }).then(function () { return wait(700); });
      return wait(500);
    }).then(function () {
      add('rc-bot', 'The real answers are one tap away:' + LINKS);
      if (asked === 1) add('rc-note', 'Nothing was saved. This is what any website can see when you visit.');
    }).then(function () { busy = false; input.focus(); }, function () { busy = false; });
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var q = input.value.trim(); if (!q) return;
    input.value = ''; answer(q);
  });
  log.addEventListener('click', function (e) {
    var chip = e.target.closest('[data-rc-q]'); if (chip) { answer(chip.dataset.rcQ); return; }
    if (e.target.closest('[data-rc-go], [data-act="book"]')) window.JBDialog.close(dlg);
  });
  launcher.addEventListener('click', function () {
    window.JBDialog.open(dlg, launcher);
    setTimeout(function () { try { input.focus({ preventScroll: true }); } catch (e) { input.focus(); } }, 60);
  });
  document.addEventListener('keydown', function (e) {
    if (e.altKey && (e.key === 'r' || e.key === 'R')) { e.preventDefault(); launcher.click(); }
  });
})();
