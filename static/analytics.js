/* RentUp analytics — cookieless Umami events.
   The Umami tag (emitted by build.py only when site.yml → analytics.website_id
   is set) records page views. This file adds the events the business cares
   about: call_click, whatsapp_click and booking_request, each tagged with the
   page language and page type. The Umami tag is async, so an event that comes
   before it has loaded waits in a short queue; if Umami is blocked the queue
   is dropped silently. Nothing here ever blocks a link's navigation. */
(function () {
  if (window.RentUpAnalytics) return;
  var QUEUE_MAX = 20, QUEUE_MS = 10000, POLL_MS = 250, queue = [], poll = null;
  var onceKeys = Object.create(null), searchTimers = new WeakMap(), lastSearches = new WeakMap();

  function clean(params) {
    var out = {};
    Object.keys(params || {}).forEach(function (key) {
      var value = params[key];
      if (value !== undefined && value !== null && value !== "") out[key] = value;
    });
    if (out.car_name && (!out.brand || !out.model)) {
      var parts = String(out.car_name).split(/\s+/);
      out.brand = out.brand || parts.shift();
      out.model = out.model || parts.join(" ");
    }
    return out;
  }
  function ready() {
    return !!(window.umami && typeof window.umami.track === "function");
  }
  /* The URL section says what the page is about; <body class="page-*"> only
     says which nav item is highlighted (every place page is "page-map"). */
  var SECTIONS = { attractions: "attraction", guides: "guide", regions: "region", routes: "route",
    tours: "tour", itineraries: "itinerary", "day-trip": "day-trip", "car-rental": "car-rental",
    contact: "contact", faq: "faq", pricing: "pricing", terms: "terms", about: "about", blog: "blog",
    map: "map", planner: "planner", "trip-planner": "planner", trip: "trip", community: "community" };
  function pageType() {
    var parts = String((window.location && window.location.pathname) || "/").split("/").filter(Boolean);
    if (/^(ka|en|ru|fa|he|ar)$/.test(parts[0] || "")) parts.shift();
    if (!parts.length) return "home";
    if (parts[0] === "fleet") return parts.length > 1 ? "car" : "fleet";
    return SECTIONS[parts[0]] || "other";
  }
  function send(name, data) {
    try { window.umami.track(name, data); return true; } catch (e) { return false; }
  }
  /* Sends what waited, in order; otherwise looks again until every event expires. */
  function flush() {
    clearTimeout(poll); poll = null;
    if (ready()) {
      queue.splice(0).forEach(function (item) { send(item.name, item.data); });
      return;
    }
    var oldest = Date.now() - QUEUE_MS;
    queue = queue.filter(function (item) { return item.at > oldest; });
    if (queue.length) poll = setTimeout(flush, POLL_MS);
  }
  /* true — sent, or waiting for the Umami tag to load. */
  function track(name, params) {
    try {
      var data = clean(params);
      data.lang = (document.documentElement && document.documentElement.lang) || "";
      data.page_type = pageType();
      if (ready()) { flush(); return send(name, data); }
      if (queue.length >= QUEUE_MAX) return false;
      queue.push({ name: name, data: data, at: Date.now() });
      if (!poll) poll = setTimeout(flush, POLL_MS);
      return true;
    } catch (e) { return false; }
  }
  function once(key, name, params) {
    if (onceKeys[key]) return false;
    onceKeys[key] = true;
    return track(name, params);
  }
  function carParams(el) {
    var node = el && el.closest ? el.closest("[data-car], [data-analytics-car]") : null;
    node = node || document.querySelector("[data-analytics-car]");
    if (!node) return {};
    return clean({ car_id: node.dataset.car || node.dataset.carId, car_name: node.dataset.carName,
      brand: node.dataset.brand, model: node.dataset.model, price: Number(node.dataset.price) || undefined,
      rental_days: Number(node.dataset.rentalDays) || undefined });
  }
  function bookingParams(root) {
    var form = root && root.matches && root.matches("form") ? root : (root && root.closest ? root.closest("form") : null);
    var params = carParams(root);
    if (!form) return params;
    var slug = form.querySelector('[name="car_slug"]'), name = form.querySelector('[name="requested_car"]');
    var start = form.querySelector('[name="start"]'), end = form.querySelector('[name="end"]');
    if (slug && slug.value) params.car_id = slug.value;
    if (name && name.value) params.car_name = name.value;
    if (params.car_name && (!params.brand || !params.model)) {
      var parts = params.car_name.split(/\s+/);
      params.brand = params.brand || parts.shift();
      params.model = params.model || parts.join(" ");
    }
    if (start && end && start.value && end.value) {
      var days = Math.ceil((new Date(end.value + "T12:00:00") - new Date(start.value + "T12:00:00")) / 86400000);
      if (days > 0) params.rental_days = days;
    }
    var car = ((window.FH_CFG || {}).cars || {})[params.car_id];
    if (car) params.price = params.rental_days >= 30 ? car.p30 : (params.rental_days >= 7 ? car.p7 : car.p1);
    return clean(params);
  }

  window.RentUpAnalytics = { get enabled() { return ready(); }, track: track, once: once,
    carParams: carParams, bookingParams: bookingParams };

  document.addEventListener("click", function (event) {
    var target = event.target && event.target.closest ? event.target.closest("a") : null;
    if (!target) target = event.target && event.target.closest ? event.target.closest("button") : null;
    if (!target) return;
    var href = String((target.getAttribute && target.getAttribute("href")) || "");
    if (/^tel:/i.test(href)) track("call_click", { href_kind: "tel" });
    else if (/wa\.me\//i.test(href)) track("whatsapp_click", { source: "link" });
    else if (target.matches && target.matches("[data-car-search]")) track("car_search", carParams(target));
    else if (target.matches && target.matches("[data-booking-open]")) track("booking_started", carParams(target));
  });

  function onReady() {
    var viewedCar = document.querySelector("[data-analytics-car-view]");
    if (viewedCar) once("car_view:" + location.pathname, "car_view", carParams(viewedCar));
    (document.querySelectorAll ? document.querySelectorAll("[data-car-search-input]") : []).forEach(function (input) {
      input.addEventListener("input", function () {
        clearTimeout(searchTimers.get(input));
        searchTimers.set(input, setTimeout(function () {
          var term = input.value.trim();
          if (!term || lastSearches.get(input) === term) return;
          lastSearches.set(input, term);
          var params = carParams(input); params.search_term = term; track("car_search", params);
        }, 700));
      });
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", onReady);
  else onReady();
}());
