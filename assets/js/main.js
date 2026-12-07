/* SAS Tire & Auto — renders the page from content.json and wires up interactions. */
(function () {
  "use strict";
  document.documentElement.classList.add("js");

  var SHOP_TZ = "America/Indiana/Indianapolis";
  var DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var icon = function (id, cls) { return '<svg class="' + (cls || "ic") + '" aria-hidden="true"><use href="#' + id + '"/></svg>'; };
  var telHref = function (p) { var d = String(p || "").replace(/\D/g, ""); if (d.length === 10) d = "1" + d; return "tel:+" + d; };
  var smsNumber = function (p) { var d = String(p || "").replace(/\D/g, ""); if (d.length === 10) d = "1" + d; return "+" + d; };
  var fullAddress = function (l) { return l.street + ", " + l.city + ", " + l.state + " " + l.zip; };
  var dirUrl = function (l) { return "https://www.google.com/maps/dir/?api=1&destination=" + encodeURIComponent(fullAddress(l)); };
  var mapEmbed = function (l) { return "https://www.google.com/maps?q=" + encodeURIComponent(fullAddress(l)) + "&output=embed"; };
  var shortDay = function (d) { return String(d).slice(0, 3); };

  var quoteApi = null; // set by initQuote: prefill the quote form from a service card, special or oil package
  function setAll(sel, fn) { $$(sel).forEach(fn); }

  /* ---------- in-page scrolling (the URL hash is left alone: the TireConnect widget keeps its own state there) ---------- */
  var reduceMotion = function () { return window.matchMedia("(prefers-reduced-motion: reduce)").matches; };
  var userMoved = false;
  ["wheel", "touchstart", "keydown"].forEach(function (ev) { window.addEventListener(ev, function () { userMoved = true; }, { passive: true }); });
  function stickyOffset() { var h = $(".site-header"); return h ? h.getBoundingClientRect().height : 0; }
  function goTo(el, instant) {
    if (!el) return;
    if (el.id === "top") { window.scrollTo({ top: 0, behavior: instant || reduceMotion() ? "auto" : "smooth" }); return; }
    var y = function () { return el.getBoundingClientRect().top + window.pageYOffset - stickyOffset() - 8; };
    window.scrollTo({ top: y(), behavior: instant || reduceMotion() ? "auto" : "smooth" });
    // Sections above can grow while we travel (photos, the tire widget). Re-aim once things settle,
    // unless the visitor has started scrolling on their own.
    userMoved = false;
    [700, 1400, 2600].forEach(function (t) {
      setTimeout(function () { if (!userMoved && Math.abs(el.getBoundingClientRect().top - stickyOffset() - 8) > 6) window.scrollTo({ top: y(), behavior: "auto" }); }, t);
    });
  }
  function bind(key, value) { setAll('[data-bind="' + key + '"]', function (el) { el.textContent = value == null ? "" : value; }); }
  function list(key, html) { setAll('[data-list="' + key + '"]', function (el) { el.innerHTML = html; }); }

  /* ---------- hours logic ---------- */
  function toMin(t) {
    var m = String(t || "").trim().match(/^(\d{1,2})(?::(\d{2}))?\s*([ap])\.?m\.?$/i);
    if (!m) return null;
    var h = parseInt(m[1], 10) % 12, mm = parseInt(m[2] || "0", 10);
    if (m[3].toLowerCase() === "p") h += 12;
    return h * 60 + mm;
  }
  function shopNow() {
    try {
      var parts = new Intl.DateTimeFormat("en-US", { timeZone: SHOP_TZ, weekday: "long", hour: "numeric", minute: "numeric", hour12: false }).formatToParts(new Date());
      var o = {}; parts.forEach(function (p) { o[p.type] = p.value; });
      return { day: o.weekday, min: (parseInt(o.hour, 10) % 24) * 60 + parseInt(o.minute, 10) };
    } catch (e) { var d = new Date(); return { day: DAYS[d.getDay()], min: d.getHours() * 60 + d.getMinutes() }; }
  }
  function hoursFor(hours, day) { for (var i = 0; i < hours.length; i++) if (String(hours[i].day).toLowerCase() === day.toLowerCase()) return hours[i]; return null; }
  function isOpenDay(h) { return h && !h.closed && toMin(h.open) != null && toMin(h.close) != null; }
  function computeStatus(hours) {
    var now = shopNow(), today = hoursFor(hours, now.day);
    if (isOpenDay(today)) {
      var o = toMin(today.open), c = toMin(today.close);
      if (now.min >= o && now.min < c) {
        return { open: true, text: (c - now.min <= 60 ? "Closing soon · until " : "Open now · until ") + today.close, short: "Open now" };
      }
      if (now.min < o) return { open: false, text: "Closed · opens today at " + today.open, short: "Opens " + today.open };
    }
    var idx = DAYS.indexOf(now.day);
    for (var i = 1; i <= 7; i++) {
      var dn = DAYS[(idx + i) % 7], h = hoursFor(hours, dn);
      if (isOpenDay(h)) return { open: false, text: "Closed · opens " + (i === 1 ? "tomorrow" : shortDay(dn)) + " " + h.open, short: "Closed now" };
    }
    return { open: false, text: "Closed", short: "Closed" };
  }
  function summarizeHours(hours) {
    var groups = [];
    hours.forEach(function (h) {
      var key = isOpenDay(h) ? h.open + " – " + h.close : "Closed";
      var g = groups[groups.length - 1];
      if (g && g.key === key) g.end = h.day; else groups.push({ key: key, start: h.day, end: h.day });
    });
    return groups.filter(function (g) { return g.key !== "Closed"; }).map(function (g) {
      return (g.start === g.end ? shortDay(g.start) : shortDay(g.start) + "–" + shortDay(g.end)) + " " + g.key;
    }).join(" · ");
  }
  function renderStatus(hours) {
    var s = computeStatus(hours);
    setAll("[data-status]", function (el) { el.textContent = s.short; el.classList.toggle("is-open", s.open); el.classList.toggle("is-closed", !s.open); });
    setAll("[data-status-badge]", function (el) { el.classList.toggle("is-open", s.open); el.classList.toggle("is-closed", !s.open); });
    setAll("[data-status-text]", function (el) { el.textContent = s.text; });
    var today = shopNow().day;
    $$(".hours-list li").forEach(function (li) { li.classList.toggle("is-today", li.getAttribute("data-day") === today); });
  }

  /* ---------- render ---------- */
  function render(c) {
    var b = c.business || {};
    var locs = c.locations || [];
    var primary = locs.filter(function (l) { return l.primary; })[0] || locs[0];
    var cats = c.serviceCategories || [];
    var catLabel = {}; cats.forEach(function (k) { catLabel[k.id] = k.label; });

    ["name", "fullName", "tagline", "subheadline", "phone", "foundedYear", "hoursNote", "specialsFinePrint", "pricingNote"].forEach(function (k) {
      bind(k, b[k] != null ? b[k] : c[k]);
    });
    bind("quoteIntro", c.quote && c.quote.intro);
    bind("aboutTitle", c.about && c.about.title);
    setAll('[data-bind-paragraphs="aboutBody"]', function (el) {
      el.innerHTML = String((c.about && c.about.body) || "").split(/\n\s*\n/).map(function (p) { return "<p>" + esc(p.trim()) + "</p>"; }).join("");
    });

    // headline: last sentence highlighted in amber
    setAll('[data-bind="headline"]', function (el) {
      var m = String(b.headline || "").match(/^(.*[.!?])\s+(\S.*)$/);
      if (m) { el.innerHTML = esc(m[1]) + ' <span class="hl">' + esc(m[2]) + "</span>"; }
      else el.textContent = b.headline || "";
    });

    if (b.phone) { setAll("[data-tel]", function (a) { a.href = telHref(b.phone); }); }
    if (b.bookingUrl) setAll("[data-booking]", function (a) { a.href = b.bookingUrl; });
    if (primary) {
      bind("primaryName", primary.name);
      bind("primaryAddress", fullAddress(primary));
      bind("primaryAddressShort", primary.street + ", " + primary.city + ", " + primary.state);
      setAll("[data-directions]", function (a) { a.href = dirUrl(primary); });
    }

    // announcement
    var an = c.announcement || {};
    var anEl = $("[data-announcement]");
    if (anEl) {
      anEl.hidden = !(an.enabled && an.text);
      bind("announcementText", an.text);
      bind("announcementLinkText", an.linkText || "Learn more");
      var al = $("[data-announcement-link]");
      if (al) {
        var here = (location.pathname.split("/").pop() || "index.html").toLowerCase();
        var target = String(an.linkUrl || "").split(/[?#]/)[0].toLowerCase();
        al.hidden = !an.linkUrl || (target !== "" && target === here);
        if (an.linkUrl) al.href = an.linkUrl;
        // "#specials" style links point at home page sections: from another page, go there
        if (/^#\w/.test(an.linkUrl || "") && !document.getElementById(an.linkUrl.slice(1))) al.href = "index.html?go=" + an.linkUrl.slice(1);
      }
    }

    // oil changes
    var oil = c.oilChange || {};
    var oilOn = !!(oil.enabled && (oil.packages || []).length);
    var oilSec = $("[data-oil]"); if (oilSec) oilSec.hidden = !oilOn;
    setAll("[data-oil-nav]", function (el) { el.hidden = !oilOn; });
    if (oilOn) {
      var oilSvc = ((c.services || []).filter(function (s) { return s.icon === "oil"; })[0] || { title: "Oil Changes" }).title;
      bind("oilTitle", oil.title || "Oil changes");
      bind("oilIntro", oil.intro);
      bind("oilNote", oil.note);
      var prices = oil.packages.map(function (p) { return parseFloat(String(p.price).replace(/[^0-9.]/g, "")); }).filter(function (n) { return !isNaN(n); });
      bind("oilFrom", prices.length ? "From $" + Math.min.apply(null, prices).toFixed(2) : "Packages & prices");
      list("oilPackages", oil.packages.map(function (p, i) {
        var deal = p.package + " oil change (" + p.price + ")" + (p.badge ? ", " + p.badge : "");
        return '<article class="oil-card reveal' + (p.badge ? " has-badge" : "") + '" style="--d:' + (i * 0.07) + 's">' +
          (p.badge ? '<span class="oil-badge">' + esc(p.badge) + "</span>" : "") +
          '<span class="oil-tier">' + esc(p.package) + "</span>" +
          '<span class="oil-price">' + esc(p.price) + "</span>" +
          (p.detail ? '<p class="oil-detail">' + esc(p.detail) + "</p>" : '<p class="oil-detail oil-detail-empty">Most cars</p>') +
          '<a class="btn btn-sm ' + (p.badge ? "btn-amber" : "btn-dark") + '" href="#quote" data-service="' + esc(oilSvc) + '" data-special="' + esc(deal) + '">Choose ' + esc(p.package) + " " + icon("i-arrow") + "</a></article>";
      }).join(""));
    }

    // hours
    var hours = c.hours || [];
    bind("hoursSummary", summarizeHours(hours));
    var hoursHtml = hours.map(function (h) {
      return '<li data-day="' + esc(h.day) + '"><span>' + esc(h.day) + "</span>" + (isOpenDay(h) ? "<span>" + esc(h.open) + " – " + esc(h.close) + "</span>" : '<span class="closed">Closed</span>') + "</li>";
    }).join("");
    list("hours", hoursHtml);
    list("footerHours", hours.map(function (h) {
      return "<li><span>" + esc(shortDay(h.day)) + "</span><span>" + (isOpenDay(h) ? esc(h.open) + " – " + esc(h.close) : "Closed") + "</span></li>";
    }).join(""));
    renderStatus(hours);
    setInterval(function () { renderStatus(hours); }, 60000);

    // badges + trust
    list("badges", (c.badges || []).map(function (t) { return "<li>" + icon("i-shield") + esc(t) + "</li>"; }).join(""));
    list("trust", (c.trust || []).map(function (t, i) {
      return '<div class="trust-item reveal" style="--d:' + (i * 0.08) + 's"><span class="trust-value">' + esc(t.value) + '</span><span class="trust-label">' + esc(t.label) + "</span></div>";
    }).join(""));

    // services + tabs
    var services = c.services || [];
    var tabs = [{ id: "all", label: "All services" }].concat(cats);
    list("serviceTabs", tabs.map(function (t, i) {
      var n = t.id === "all" ? services.length : services.filter(function (s) { return s.category === t.id; }).length;
      return '<button class="tab" role="tab" type="button" data-cat="' + esc(t.id) + '" aria-selected="' + (i === 0) + '" tabindex="' + (i === 0 ? 0 : -1) + '">' + esc(t.label) + '<span class="count">' + n + "</span></button>";
    }).join(""));
    list("services", services.map(function (s, i) {
      // each card links to the quote form with this service already checked
      return '<a class="service-card reveal" href="#quote" data-service="' + esc(s.title) + '" style="--d:' + ((i % 4) * 0.07) + 's" data-cat="' + esc(s.category) + '" aria-label="Get a quote for ' + esc(s.title) + '">' +
        '<div class="service-icon">' + icon("s-" + (s.icon || "safety"), "") + "</div>" +
        "<h3>" + esc(s.title) + "</h3><p>" + esc(s.description) + "</p>" +
        '<span class="service-foot">' + (catLabel[s.category] ? '<span class="service-cat">' + esc(catLabel[s.category]) + "</span>" : "<span></span>") +
        '<span class="service-go">Get a quote ' + icon("i-arrow") + "</span></span></a>";
    }).join(""));

    // specials
    list("specials", (c.specials || []).map(function (s, i) {
      return '<article class="special-card reveal" style="--d:' + (i * 0.1) + 's">' +
        '<div class="special-media">' + (s.image ? '<img src="' + esc(s.image) + '" alt="" loading="lazy" width="600" height="400">' : "") +
        (s.label ? '<span class="special-label">' + esc(s.label) + "</span>" : "") + "</div>" +
        '<div class="special-body"><span class="special-price">' + esc(s.price) + "</span><h3>" + esc(s.title) + "</h3><p>" + esc(s.detail) + "</p>" +
        '<a class="btn btn-ghost btn-sm" href="#quote" data-special="' + esc(s.title + " (" + s.price + ")") + '">Claim this deal ' + icon("i-arrow") + "</a></div></article>";
    }).join(""));

    // process
    list("process", (c.process || []).map(function (p, i) {
      return '<li class="reveal" style="--d:' + (i * 0.1) + 's"><h3>' + esc(p.title) + "</h3><p>" + esc(p.description) + "</p></li>";
    }).join(""));

    // pricing
    list("pricing", (c.pricing || []).map(function (p) {
      return '<div class="price-row"><span class="svc">' + esc(p.service) + '</span><span class="dots"></span><span class="amt">' + esc(p.price) + "</span></div>";
    }).join(""));

    // locations (wording adapts to one shop or several)
    var multi = locs.length > 1;
    bind("locationsNav", multi ? "Locations" : "Location");
    bind("locationsHeading", multi ? "Locations" : "Location");
    bind("locationsEyebrow", multi ? locs.length + " locations" : "Visit us in " + (primary ? primary.city : "Elkhart"));
    list("locations", locs.map(function (l, i) {
      return '<div class="loc-card reveal' + (multi && l === primary ? " is-active" : "") + '"' + (multi ? ' role="button" tabindex="0"' : "") + ' data-loc="' + i + '" style="--d:' + (i * 0.1) + 's">' +
        '<div class="loc-card-top"><h3>' + esc(l.name) + "</h3>" + (multi && l.primary ? '<span class="loc-tag">Main shop</span>' : "") + "</div>" +
        "<address>" + esc(l.street) + "<br>" + esc(l.city + ", " + l.state + " " + l.zip) + "</address>" +
        (multi ? "" : '<p class="loc-hours">' + icon("i-clock") + "<span>" + esc(summarizeHours(hours)) + ' <span class="status-pill" data-status></span></span></p>') +
        '<div class="loc-actions"><a class="btn btn-dark btn-sm" href="' + telHref(l.phone) + '">' + icon("i-phone") + esc(l.phone) + "</a>" +
        '<a class="btn btn-ghost btn-sm" href="' + dirUrl(l) + '" target="_blank" rel="noopener">' + icon("i-nav") + "Directions</a></div></div>";
    }).join(""));
    list("footerLocations", locs.map(function (l) {
      return "<li><strong>" + esc(l.name) + "</strong><br>" + esc(fullAddress(l)) + '<br><a href="' + telHref(l.phone) + '">' + esc(l.phone) + "</a></li>";
    }).join(""));
    renderStatus(hours); // fill the status pill on the location card
    var map = $("[data-map]");
    if (map && primary) map.src = mapEmbed(primary);
    if (multi) $$(".loc-card").forEach(function (card) {
      var pick = function (e) {
        if (e.target.closest("a")) return;
        var l = locs[+card.getAttribute("data-loc")];
        $$(".loc-card").forEach(function (x) { x.classList.toggle("is-active", x === card); });
        if (map) map.src = mapEmbed(l);
      };
      card.addEventListener("click", pick);
      card.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick(e); } });
    });

    initTireFinder(c.tireFinder);
    initTabs();
    initQuote(c, services, cats, b);
    initSpotlight();
    initReveal();
    handleArrival();
  }

  /* ---------- arriving from an old page link (services.html -> index.html?go=services) ---------- */
  function handleArrival() {
    var params = new URLSearchParams(location.search);
    var go = params.get("go"), service = params.get("service"), special = params.get("special"), cat = params.get("cat");
    if (cat) { var tab = $('.tab[data-cat="' + cat + '"]'); if (tab) tab.click(); }
    if ((service || special) && quoteApi) quoteApi.prefill(service, special);
    else if (go) setTimeout(function () { goTo(document.getElementById(go), true); }, 60);
    if (go || service || special || cat) history.replaceState(null, "", location.pathname);
  }

  /* ---------- tire finder (TireConnect widget, loaded when scrolled near) ---------- */
  function initTireFinder(tf) {
    var sec = $("[data-tire-finder]");
    if (!sec) return;
    var on = !!(tf && tf.enabled && tf.apiKey);
    sec.hidden = !on;
    setAll("[data-tire-nav]", function (el) { el.hidden = !on; });
    if (!on) return;
    bind("tireTitle", tf.title);
    bind("tireIntro", tf.intro);
    var fbLink = $("[data-tire-fallback-link]");
    if (fbLink) { if (tf.fallbackUrl) fbLink.href = tf.fallbackUrl; else fbLink.hidden = true; }
    var started = false;
    function fail() {
      var l = $("[data-tire-loading]"); if (l) l.remove();
      $("#tireconnect").style.minHeight = "0";
      $("[data-tire-fallback]").hidden = false;
    }
    function start() {
      if (started) return; started = true;
      var s = document.createElement("script");
      s.src = "https://app.tireconnect.ca/js/widget.js";
      s.async = true;
      var timer = setTimeout(fail, 15000);
      s.onload = function () {
        try {
          window.TCWidget.init({ apikey: tf.apiKey, container: "tireconnect" });
          var box = $("#tireconnect");
          var done = function () {
            var real = Array.prototype.some.call(box.children, function (c) { return !c.hasAttribute("data-tire-loading"); });
            if (real) { clearTimeout(timer); var l = $("[data-tire-loading]"); if (l) l.remove(); mo.disconnect(); }
          };
          var mo = new MutationObserver(done);
          mo.observe(box, { childList: true });
          done();
        } catch (e) { clearTimeout(timer); fail(); }
      };
      s.onerror = function () { clearTimeout(timer); fail(); };
      document.body.appendChild(s);
    }
    if ("IntersectionObserver" in window) {
      var io = new IntersectionObserver(function (en) { if (en[0].isIntersecting) { io.disconnect(); start(); } }, { rootMargin: "600px 0px" });
      io.observe(sec);
      // it sits near the top of the page, so load it shortly after the page is ready anyway
      var idle = window.requestIdleCallback || function (fn) { return setTimeout(fn, 1200); };
      var later = function () { idle(function () { io.disconnect(); start(); }); };
      if (document.readyState === "complete") later(); else window.addEventListener("load", later);
    } else start();
  }

  /* ---------- tabs ---------- */
  function initTabs() {
    var tabs = $$(".tab");
    var select = function (tab, focus) {
      var cat = tab.getAttribute("data-cat");
      tabs.forEach(function (t) { var on = t === tab; t.setAttribute("aria-selected", on); t.tabIndex = on ? 0 : -1; });
      if (focus) tab.focus();
      $$(".service-card").forEach(function (card, i) {
        var show = cat === "all" || card.getAttribute("data-cat") === cat;
        card.classList.toggle("is-hidden", !show);
        card.classList.remove("is-entering");
        if (show) { void card.offsetWidth; card.style.animationDelay = (i % 6) * 0.04 + "s"; card.classList.add("is-entering", "is-visible"); }
      });
    };
    tabs.forEach(function (t, i) {
      t.addEventListener("click", function () { select(t); });
      t.addEventListener("keydown", function (e) {
        var n = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
        if (n) { e.preventDefault(); select(tabs[(i + n + tabs.length) % tabs.length], true); }
      });
    });
  }

  /* ---------- cursor spotlight on cards ---------- */
  function initSpotlight() {
    if (!window.matchMedia("(hover: hover)").matches) return;
    $$(".service-card").forEach(function (card) {
      card.addEventListener("pointermove", function (e) {
        var r = card.getBoundingClientRect();
        card.style.setProperty("--mx", (e.clientX - r.left) + "px");
        card.style.setProperty("--my", (e.clientY - r.top) + "px");
      });
    });
  }

  /* ---------- scroll reveal ---------- */
  function initReveal() {
    var els = $$(".reveal:not(.is-visible)");
    if (!("IntersectionObserver" in window)) { els.forEach(function (el) { el.classList.add("is-visible"); }); return; }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add("is-visible"); io.unobserve(en.target); } });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
    els.forEach(function (el) { io.observe(el); });
  }

  /* ---------- quick quote ---------- */
  function initQuote(c, services, cats, b) {
    var form = $("#quote-form"); if (!form) return;
    var q = c.quote || {};
    list("vehicleTypes", (q.vehicleTypes || []).map(function (v, i) {
      return '<label class="chip"><input type="radio" name="vehicle" value="' + esc(v) + '"><span class="tick">' + icon("i-check", "") + "</span>" + esc(v) + "</label>";
    }).join(""));
    var groups = cats.map(function (k) { return { label: k.label, items: services.filter(function (s) { return s.category === k.id; }) }; });
    var uncategorized = services.filter(function (s) { return !cats.some(function (k) { return k.id === s.category; }); });
    if (uncategorized.length) groups.push({ label: "Other", items: uncategorized });
    groups.push({ label: "Not sure?", items: [{ title: "Not sure, need a diagnosis" }] });
    list("quoteServices", groups.filter(function (g) { return g.items.length; }).map(function (g) {
      return '<div class="q-group"><div class="q-group-title">' + esc(g.label) + '</div><div class="chips">' + g.items.map(function (s) {
        return '<label class="chip"><input type="checkbox" name="service" value="' + esc(s.title) + '"><span class="tick">' + icon("i-check", "") + "</span>" + esc(s.title) + "</label>";
      }).join("") + "</div></div>";
    }).join(""));

    var out = $("[data-quote-summary]"), status = $("[data-quote-status]");
    var smsBtn = $("[data-quote-sms]"), emailBtn = $("[data-quote-email]"), submitBtn = $("[data-quote-submit]"), callBtn = $("[data-quote-call]");
    var phone = b.phone;
    if (b.email) emailBtn.hidden = false;
    if (q.formEndpoint) submitBtn.hidden = false;

    var summary = "", valid = false;
    function update() {
      $$(".chip", form).forEach(function (ch) { ch.classList.toggle("is-on", ch.querySelector("input").checked); });
      var fd = new FormData(form);
      var vehicle = fd.get("vehicle") || "";
      var ymm = [fd.get("year"), fd.get("make"), fd.get("model")].map(function (x) { return String(x || "").trim(); }).filter(Boolean).join(" ");
      var svc = fd.getAll("service");
      var name = String(fd.get("name") || "").trim(), ph = String(fd.get("phone") || "").trim(), notes = String(fd.get("notes") || "").trim();
      valid = !!(vehicle || ymm) && svc.length > 0;
      if (!vehicle && !ymm && !svc.length) { summary = ""; out.textContent = "Choose a vehicle and at least one service to build your quote request."; }
      else {
        var lines = ["Quote request for " + (b.name || "SAS Tire & Auto")];
        lines.push("Vehicle: " + ([ymm, vehicle ? "(" + vehicle + ")" : ""].filter(Boolean).join(" ") || "—"));
        lines.push("Services: " + (svc.length ? svc.join(", ") : "—"));
        if (name) lines.push("Name: " + name);
        if (ph) lines.push("Call back: " + ph);
        if (notes) lines.push("Notes: " + notes);
        summary = lines.join("\n");
        out.textContent = summary;
      }
      var enc = encodeURIComponent(summary);
      smsBtn.href = "sms:" + smsNumber(b.textNumber || phone) + (summary ? "?&body=" + enc : "");
      smsBtn.classList.toggle("is-disabled", !valid);
      if (b.email) { emailBtn.href = "mailto:" + b.email + "?subject=" + encodeURIComponent("Quote request") + "&body=" + enc; emailBtn.classList.toggle("is-disabled", !valid); }
      submitBtn.disabled = !valid;
      submitBtn.classList.toggle("is-disabled", !valid);
      status.textContent = valid ? "" : status.textContent;
    }
    form.addEventListener("input", update);
    form.addEventListener("change", update);

    function copy(silent) {
      if (!summary) return Promise.resolve(false);
      var done = function () { if (!silent) status.textContent = "Summary copied to your clipboard."; return true; };
      if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(summary).then(done, function () { return false; });
      var ta = document.createElement("textarea"); ta.value = summary; ta.setAttribute("readonly", ""); ta.style.position = "fixed"; ta.style.opacity = "0";
      document.body.appendChild(ta); ta.select(); var ok = false; try { ok = document.execCommand("copy"); } catch (e) {} ta.remove();
      return Promise.resolve(ok ? done() : false);
    }
    $("[data-quote-copy]").addEventListener("click", function () { copy(false); });
    callBtn.addEventListener("click", function () {
      if (summary) copy(true).then(function (ok) { status.textContent = ok ? "Calling the shop. Your summary is copied so you have it handy." : "Calling the shop…"; });
    });
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      if (!q.formEndpoint || !valid) return;
      var fd = new FormData(form);
      submitBtn.disabled = true; status.textContent = "Sending…";
      fetch(q.formEndpoint, { method: "POST", headers: { Accept: "application/json", "Content-Type": "application/json" },
        body: JSON.stringify({ summary: summary, name: fd.get("name"), phone: fd.get("phone"), vehicle: fd.get("vehicle"), services: fd.getAll("service").join(", "), notes: fd.get("notes") }) })
        .then(function (r) { if (!r.ok) throw 0; status.textContent = "Thanks! We got your request and will call you back shortly."; form.reset(); update(); })
        .catch(function () { status.textContent = "Sorry, that didn't go through. Please call us at " + phone + "."; })
        .then(function () { submitBtn.disabled = !valid; });
    });

    update();

    // A service card, special or oil package was tapped: tick that service / note the deal, then bring the form into view.
    function prefill(wanted, special) {
      var notes = form.querySelector('[name="notes"]'), picked = null;
      if (special) {
        var line = "Special: " + String(special).slice(0, 120);
        var others = notes.value.split("\n").filter(function (l) { return l && l.indexOf("Special: ") !== 0; });
        notes.value = [line].concat(others).join("\n");
      }
      if (wanted) {
        $$('input[name="service"]', form).forEach(function (inp) {
          if (inp.value.toLowerCase() === String(wanted).toLowerCase()) { inp.checked = true; picked = inp; }
        });
      }
      update();
      var glowEl = picked ? picked.closest(".chip") : notes;
      goTo(form);
      glowEl.classList.add("is-flash");
      setTimeout(function () { glowEl.classList.toggle("is-flash", false); }, 2400);
      var hasVehicle = !!new FormData(form).get("vehicle");
      status.textContent = (picked ? picked.value + " is selected." : "Deal added to your notes.") + (hasVehicle ? "" : " Now pick your vehicle.");
    }
    quoteApi = { prefill: prefill };
  }

  /* ---------- header, section bar ---------- */
  function initChrome() {
    var header = $(".site-header");
    var onScroll = function () { header.classList.toggle("is-scrolled", window.scrollY > 10); };
    window.addEventListener("scroll", onScroll, { passive: true }); onScroll();
    var setSticky = function () { document.documentElement.style.setProperty("--sticky-h", header.getBoundingClientRect().height + "px"); };
    setSticky(); window.addEventListener("resize", setSticky);

    document.addEventListener("click", function (e) {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey) return;
      // service cards, specials and oil packages fill in the quote form
      var pre = e.target.closest("[data-service], [data-special]");
      if (pre) {
        e.preventDefault();
        var svc = pre.getAttribute("data-service"), deal = pre.getAttribute("data-special");
        if (quoteApi) quoteApi.prefill(svc, deal);
        else { // the quote form lives on its own page
          var q = new URLSearchParams(); if (svc) q.set("service", svc); if (deal) q.set("special", deal);
          location.href = "quote.html?" + q.toString();
        }
        return;
      }
      var a = e.target.closest('a[href^="#"]');
      if (!a) return;
      var id = a.getAttribute("href").slice(1);
      var target = id ? document.getElementById(id) : document.getElementById("top");
      if (!target) return;
      e.preventDefault();
      // a shortcut like "Brakes" also opens that tab of the services
      var cat = a.getAttribute("data-cat");
      if (cat) { var tab = $('.tab[data-cat="' + cat + '"]'); if (tab) tab.click(); }
      goTo(target);
    });

    // highlight the section you're in, and keep that pill visible in the (scrollable) bar on phones
    var bar = $(".jump-list"), links = $$(".jump-list a");
    if ("IntersectionObserver" in window && bar) {
      var current = null;
      var mark = function (id) {
        if (id === current) return; current = id;
        links.forEach(function (l) {
          var on = l.getAttribute("data-jump") === id;
          l.classList.toggle("is-active", on);
          if (on) { l.setAttribute("aria-current", "true"); var r = l.offsetLeft - (bar.clientWidth - l.offsetWidth) / 2; bar.scrollTo({ left: r, behavior: reduceMotion() ? "auto" : "smooth" }); }
          else l.removeAttribute("aria-current");
        });
      };
      var spy = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (en.isIntersecting) mark(en.target.getAttribute("data-spy"));
        });
      }, { rootMargin: "-35% 0px -60% 0px" });
      links.forEach(function (l) {
        var sec = document.getElementById(l.getAttribute("data-jump"));
        if (sec) { sec.setAttribute("data-spy", sec.id); spy.observe(sec); }
      });
      // the process band belongs to Services; the hero and shortcuts clear the highlight
      var proc = document.getElementById("process"); if (proc) { proc.setAttribute("data-spy", "services"); spy.observe(proc); }
      $$(".hero, .quick").forEach(function (el) { el.setAttribute("data-spy", ""); spy.observe(el); });
    }
    setAll("[data-year]", function (el) { el.textContent = new Date().getFullYear(); });
  }

  initChrome();
  fetch("content.json", { cache: "no-cache" })
    .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(render)
    .catch(function (err) {
      console.error("Could not load content.json", err);
      initReveal();
      $$(".reveal").forEach(function (el) { el.classList.add("is-visible"); });
    });
})();
