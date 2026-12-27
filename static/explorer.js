/* RentUp — interactive map explorer
   Needs window.EXP = {pts, ui, lang, base, center, zoom, planner}          */
(function () {
  var E = window.EXP;
  if (!E || !window.L) return;
  if (window.FH_EXP_BASE) E.base = window.FH_EXP_BASE;
  var U = E.ui, PTS = E.pts, TOWNS = E.towns || [], BY = {};
  PTS.forEach(function (p) { BY[p.s] = p; });
  TOWNS.forEach(function (p) { BY[p.s] = p; });
  var ALL = PTS.concat(TOWNS);

  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  };

  /* ── geo helpers ─────────────────────────────────────────────────── */
  function hav(a1, o1, a2, o2) {
    var R = 6371, t = Math.PI / 180,
      dA = (a2 - a1) * t, dO = (o2 - o1) * t,
      x = Math.sin(dA / 2) * Math.sin(dA / 2) +
        Math.cos(a1 * t) * Math.cos(a2 * t) * Math.sin(dO / 2) * Math.sin(dO / 2);
    return 2 * R * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x));
  }
  /* road distance & time between two points — calibrated against real
     Georgian tour-operator times (2026). Mountain points (>1200 m) cap at
     45 km/h (class c); gravel / 4x4 legs get a slow final phase (24 / 18). */
  var RD_SLOW = { 2: { len: 30, v: 24 }, 3: { len: 45, v: 18 } };
  function leg(a, b) {
    var d = hav(a.la, a.lo, b.la, b.lo);
    var f = ((a.f || 1.4) + (b.f || 1.4)) / 2;
    var va = a.v || 55, vb = b.v || 55;
    var rank = Math.max(a.rd || 0, b.rd || 0);
    var mtn = (a.el || 0) > 1200 || (b.el || 0) > 1200;
    var v = (rank >= 1 || mtn || Math.min(va, vb) < 45) ? Math.min(va, vb) : (va + vb) / 2;
    if (mtn) { v = Math.min(v, 45); f = Math.max(f, 1.5); }
    if (rank === 1) v = Math.min(v, 40);
    var km = d * f, min;
    if (rank >= 2) {
      var rs = RD_SLOW[rank], kr = Math.min(km, rs.len);
      min = (kr / rs.v + (km - kr) / Math.max(v, 30)) * 60;
    } else {
      if (km < 12) v = Math.min(v, 32);
      min = (km / v) * 60;
    }
    return { km: km, min: min };
  }
  function fmtH(min) {
    min = Math.round(min);
    var h = Math.floor(min / 60), m = min % 60;
    if (h && m) return h + ' ' + U.h_short + ' ' + m + ' ' + U.min_short;
    if (h) return h + ' ' + U.h_short;
    return m + ' ' + U.min_short;
  }

  /* real road geometry via OSRM: the straight line is drawn instantly as a
     fallback, then snapped to actual roads when the response arrives.
     Times always come from our calibrated model — OSRM is drawing only. */
  var geomSeq = 0;
  function roadGeom(latlons, done) {
    if (latlons.length < 2 || latlons.length > 25 || !window.fetch) return;
    var q = latlons.map(function (p) { return p[1] + ',' + p[0]; }).join(';');
    fetch('https://router.project-osrm.org/route/v1/driving/' + q +
          '?overview=full&geometries=geojson', { mode: 'cors' })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        if (j && j.code === 'Ok' && j.routes && j.routes[0])
          done(j.routes[0].geometry.coordinates.map(function (c) { return [c[1], c[0]]; }));
      }).catch(function () { /* keep the straight line */ });
  }

  /* ── map ─────────────────────────────────────────────────────────── */
  var map = L.map('expmap', { scrollWheelZoom: false, zoomControl: true })
    .setView(E.center, E.zoom);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    { maxZoom: 17, attribution: '&copy; OpenStreetMap' }).addTo(map);
  map.createPane('countryMask'); map.getPane('countryMask').style.zIndex = 250;
  map.createPane('countryBorder'); map.getPane('countryBorder').style.zIndex = 251;
  map.createPane('weatherSymbols'); map.getPane('weatherSymbols').style.zIndex = 420;
  map.getPane('weatherSymbols').style.pointerEvents = 'none';
  fetch(E.base + 'assets/georgia-boundary.geojson').then(function (r) { return r.json(); }).then(function (gj) {
    var geom = gj.features ? gj.features[0].geometry : gj.geometry;
    var polys = geom.type === 'Polygon' ? [geom.coordinates] : geom.coordinates;
    function ringLatLng(ring) { return ring.map(function (c) { return [c[1], c[0]]; }); }
    var world = [[-85, -180], [85, -180], [85, 180], [-85, 180]];
    var holes = polys.map(function (poly) { return ringLatLng(poly[0]); });
    L.polygon([world].concat(holes), { pane:'countryMask', stroke:false, fillColor:'#59616c',
      fillOpacity:.58, interactive:false }).addTo(map);
    L.geoJSON(gj, { pane:'countryBorder', style:{ color:'#f8fafc', weight:1.4, opacity:.9,
      fill:false, interactive:false } }).addTo(map);
  }).catch(function () {});
  map.on('click', function () { map.scrollWheelZoom.enable(); });

  var layer = L.layerGroup().addTo(map);
  var routeLayer = L.layerGroup().addTo(map);
  var weatherLayer = L.layerGroup().addTo(map);
  var weatherSeq = 0, weatherTimer = null;
  var marks = {}, externalOrigin = null;
  /* One canonical map is shared by Explore, point-to-point routing and the
     multi-day planner. Other modules may add their own layers, but must not
     create a second Leaflet instance. */
  window.FH_TRAVEL_MAP = map;
  window.FH_TRAVEL_EXPLORER = {
    map: map,
    clearRoute: function () { routeLayer.clearLayers(); },
    setOrigin: function (p) {
      if (!p) return;
      var lat = p.lat != null ? p.lat : p.la;
      var lon = p.lon != null ? p.lon : p.lo;
      if (!isFinite(lat) || !isFinite(lon)) return;
      externalOrigin = {
        s: p.s || 'planner-origin', n: p.n || '', la: Number(lat), lo: Number(lon),
        f: Number(p.f) || 1.4, v: Number(p.v) || 55, rd: 0, el: 0
      };
      state.from = null;
      map.setView([externalOrigin.la, externalOrigin.lo], Math.max(map.getZoom(), 11));
      suggestNear();
    },
    applyTour: function (slugs, tour) {
      standardTourSlugs = (slugs || []).slice();
      setStandardTourFocus(true);
      manualSelection = true;
      sugOff = {}; sugBlocked = {}; sugExtra = {};
      suggested = standardTourSlugs.map(function (slug) { return BY[slug]; }).filter(Boolean);
      suggested.forEach(function (place) { sugOff[place.s] = false; });
      var hours = Math.max(0.5, Math.min(72, Number(tour && tour.days || 1) * 8));
      var budget = $('expbudget');
      if (budget) { budget.value = String(hours); updBudget(); }
      publishSelection();
      suggestNear();
      var tourPlaces = standardTourSlugs.map(function (slug) { return BY[slug]; }).filter(Boolean);
      if (tourPlaces.length) {
        var bounds = L.latLngBounds(tourPlaces.map(function (p) { return [p.la, p.lo]; }));
        setTimeout(function () {
          map.invalidateSize();
          map.fitBounds(bounds.pad(0.2), { maxZoom: 11, animate: true });
        }, 0);
      }
    }
  };

  var visited = {};
  try { visited = JSON.parse(localStorage.getItem('fh-visited-places') || '{}') || {}; } catch (e) {}

  function refreshVisited() {
    renderList();
    draw(filtered());
    suggestNear();
    if (cur && BY[cur]) open(cur);
  }
  function persistVisited() {
    localStorage.setItem('fh-visited-places', JSON.stringify(visited));
    if (!window.FH || !window.FH.user || !window.FH.user()) return;
    var u = window.FH.user();
    window.FH.firebase().then(function (a) {
      return a.M.db.setDoc(a.M.db.doc(a.db, 'userPlaces', u.uid), {
        uid: u.uid, slugs: Object.keys(visited).filter(function (s) { return visited[s]; }),
        visits: Object.keys(visited).filter(function (s) { return visited[s]; }).map(function (s) {
          return { slug: s, visitedAt: visited[s] === true ? new Date().toISOString().slice(0, 10) : visited[s] };
        }),
        updatedAt: a.M.db.serverTimestamp()
      }, { merge: true });
    }).catch(function () {});
  }
  function toggleVisited(slug) {
    if (visited[slug]) delete visited[slug]; else visited[slug] = new Date().toISOString().slice(0, 10);
    persistVisited(); refreshVisited();
  }
  function openReviewForm(p) {
    if (!window.FH || !window.FH.user || !window.FH.user()) { if (window.FH) window.FH.openDialog(); return; }
    var old = document.getElementById('reviewdlg'); if (old) old.remove();
    var d = document.createElement('div'); d.id='reviewdlg'; d.className='authdlg reviewdlg';
    d.innerHTML='<form class="authcard reviewform" aria-labelledby="reviewtitle">' +
      '<button class="authx" type="button" aria-label="Close">✕</button><h3 id="reviewtitle">'+esc(U.write_review||'Write review')+'</h3>'+
      '<p class="pshort">'+esc(p.n)+'</p><fieldset><legend>'+esc(U.rating_prompt||'Rating')+'</legend><div class="rating-pick">'+
      [5,4,3,2,1].map(function(n){return '<label><input type="radio" name="rating" value="'+n+'"'+(n===5?' checked':'')+'><span>'+n+' ★</span></label>';}).join('')+
      '</div></fieldset><label>'+esc(U.review_prompt||'Share your experience')+'<textarea name="text" maxlength="3000" required></textarea></label>'+
      '<div class="autherr" role="alert"></div><button class="btn" type="submit">'+esc(U.review_save||U.review_saved||'Save review')+'</button></form>';
    document.body.appendChild(d); document.body.classList.add('auth-open');
    function close(){d.remove();document.body.classList.remove('auth-open');}
    d.querySelector('.authx').onclick=close; d.onclick=function(e){if(e.target===d)close();};
    d.querySelector('form').onsubmit=function(e){e.preventDefault();var form=e.currentTarget,btn=form.querySelector('[type=submit]'),err=form.querySelector('.autherr');btn.disabled=true;
      window.FH.firebase().then(function(a){var u=window.FH.user();return a.M.db.addDoc(a.M.db.collection(a.db,'reviews'),{
        uid:u.uid,authorName:/@/.test(u.displayName||'')?'':u.displayName||'',subject:p.n,placeSlug:p.s,rating:parseInt(form.rating.value,10),text:form.text.value.trim(),created:a.M.db.serverTimestamp()
      });}).then(function(){close();}).catch(function(x){err.textContent=String(x&&x.message||x);err.classList.add('show');btn.disabled=false;});};
    setTimeout(function(){d.querySelector('textarea').focus();},80);
  }
  function loadCloudVisited() {
    if (!window.FH || !window.FH.user || !window.FH.user()) return;
    var u = window.FH.user();
    window.FH.firebase().then(function (a) {
      return a.M.db.getDoc(a.M.db.doc(a.db, 'userPlaces', u.uid)).then(function (snap) {
        if (snap.exists()) {
          visited = {};
          if (snap.data().visits && snap.data().visits.length) {
            snap.data().visits.forEach(function (v) { visited[v.slug] = v.visitedAt || true; });
          } else (snap.data().slugs || []).forEach(function (s) { visited[s] = true; });
          localStorage.setItem('fh-visited-places', JSON.stringify(visited)); refreshVisited();
        } else if (Object.keys(visited).length) persistVisited();
      });
    }).catch(function () {});
  }
  document.addEventListener('fh:auth', loadCloudVisited);
  setTimeout(loadCloudVisited, 800);

  function mk(p, dim) {
    var wasVisited = !!visited[p.s];
    var m = L.circleMarker([p.la, p.lo], {
      radius: dim ? 4 : 7, color: '#fff', weight: dim ? 1 : 2,
      fillColor: wasVisited ? '#788493' : p.c, fillOpacity: dim ? .35 : (wasVisited ? .72 : 1)
    });
    m.bindTooltip(p.n, { direction: 'top' });
    m.on('click', function () { if (wpMode) { addWp(p.la, p.lo, p); } else { open(p.s); } });
    return m;
  }

  function pixelGroups(list, zoom, radius) {
    var pending = list.slice(), groups = [];
    while (pending.length) {
      var seed = pending.shift(), center = map.project([seed.la, seed.lo], zoom), group = [seed];
      for (var i = pending.length - 1; i >= 0; i--) {
        if (center.distanceTo(map.project([pending[i].la, pending[i].lo], zoom)) <= radius)
          group.push(pending.splice(i, 1)[0]);
      }
      groups.push(group);
    }
    return groups;
  }

  function clusterIcon(count, visitedCluster) {
    var size = count >= 30 ? 62 : (count >= 10 ? 54 : 46);
    return L.divIcon({ className: 'mapcluster' + (visitedCluster ? ' visited' : ''),
      html: '<b>' + count + '</b>', iconSize: [size, size], iconAnchor: [size / 2, size / 2] });
  }

  var townLayer = L.layerGroup().addTo(map);
  TOWNS.forEach(function (p) {
    var m = L.circleMarker([p.la, p.lo], {
      radius: p.k === 'airport' ? 5 : 6, color: '#fff', weight: 2,
      fillColor: p.c, fillOpacity: .9
    });
    m.bindTooltip(p.n, { direction: 'top' });
    m.on('click', function () { setEnd(state.from ? 'to' : 'from', p.s); });
    townLayer.addLayer(m);
  });

  function draw(list) {
    layer.clearLayers(); marks = {};
    var zoom = map.getZoom(), visible = list.slice();
    if (zoom < 11) {
      var radius = zoom <= 7 ? 92 : (zoom <= 8 ? 76 : (zoom <= 9 ? 60 : 46));
      pixelGroups(visible, zoom, radius).forEach(function (group) {
        if (group.length === 1 && zoom >= 10) {
          var one = mk(group[0], false); marks[group[0].s] = one; layer.addLayer(one); return;
        }
        var la = 0, lo = 0;
        group.forEach(function (p) { la += p.la; lo += p.lo; });
        var allVisited = group.every(function (p) { return !!visited[p.s]; });
        var cm = L.marker([la / group.length, lo / group.length], { icon: clusterIcon(group.length, allVisited) });
        cm.bindTooltip(group.length + ' ' + (U.found || 'places'), { direction: 'top' });
        cm.on('click', function () {
          openGroup(group);
        });
        cm.on('dblclick', function (e) {
          if (e && e.originalEvent) L.DomEvent.stop(e.originalEvent);
          if (group.length === 1) {
            map.setView([group[0].la, group[0].lo], Math.min(14, Math.max(map.getZoom() + 2, 11)), { animate: true });
            return;
          }
          map.fitBounds(L.latLngBounds(group.map(function (p) { return [p.la, p.lo]; })).pad(.35),
            { maxZoom: Math.min(14, zoom + 3) });
        });
        layer.addLayer(cm);
      });
      return;
    }
    visible.forEach(function (p) {
      var m = mk(p, false); marks[p.s] = m; layer.addLayer(m);
    });
  }
  map.on('zoomend', function () { draw(filtered()); });

  /* ── filtering & search ──────────────────────────────────────────── */
  var state = { q: '', type: '', region: '', visited: '', rating: 0, from: null, to: null };
  var interest = new URLSearchParams(location.search).get('interest');
  if (interest === 'food') state.type = 'winery';
  if (interest === 'culture') state.q = 'museum monastery fortress archaeology';
  if (interest === 'cycling') state.q = 'nature lake town mountain';
  if (interest === 'hotel') state.q = 'hotel guest hostel';

  function norm(s) { return String(s || '').toLowerCase(); }
  function searchable(p) {
    return [p.n, p.t, p.gn, p.s].concat(p.names || []).map(norm).join(' ');
  }

  function filtered() {
    var q = norm(state.q);
    return PTS.filter(function (p) {
      if (state.type === '__cycling__' && !p.bike) return false;
      if (state.type && state.type !== '__cycling__' && p.ty !== state.type) return false;
      if (state.region && p.g !== state.region) return false;
      if (state.rating && Number(p.r || 0) < state.rating) return false;
      if (state.visited === 'yes' && !visited[p.s]) return false;
      if (state.visited === 'no' && visited[p.s]) return false;
      if (q && !q.split(/\s+/).some(function (term) { return searchable(p).indexOf(term) >= 0; })) return false;
      return true;
    });
  }

  function renderList() {
    var list = filtered();
    $('expcount').textContent = list.length + ' ' + U.found;
    var qbox = $('expqlist');
    if (qbox) {
      qbox.innerHTML = state.q ? list.slice(0, 8).map(function (p) {
        return '<button type="button" class="expqitem" data-s="' + esc(p.s) + '">' +
          (p.img ? '<img src="' + esc(p.img) + '" alt="" loading="lazy">' : '') +
          '<span><b>' + esc(p.n) + '</b><small>' + esc(p.t) + ' · ' + esc(p.gn) + '</small></span></button>';
      }).join('') : '';
      qbox.classList.toggle('on', !!state.q && !!list.length);
    }
    draw(list);
    scheduleWeather();
  }

  /* Quiet weather symbols: at country scale one symbol represents a small
     area; as the user zooms in, the grid splits until symbols follow
     individual nearby places. This keeps the map readable and the weather
     request small while still reflecting local conditions. */
  function weatherPoints() {
    var zoom = map.getZoom();
    var cell = zoom <= 7 ? .72 : (zoom <= 8 ? .42 : (zoom <= 10 ? .20 : .075));
    var bounds = map.getBounds().pad(.12), groups = {};
    filtered().forEach(function (p) {
      if (!bounds.contains([p.la, p.lo])) return;
      var key = Math.round(p.la / cell) + ':' + Math.round(p.lo / cell);
      (groups[key] || (groups[key] = [])).push(p);
    });
    return Object.keys(groups).map(function (key) {
      var g = groups[key], la = 0, lo = 0;
      g.forEach(function (p) { la += p.la; lo += p.lo; });
      la /= g.length; lo /= g.length;
      var best = g[0], bd = Infinity;
      g.forEach(function (p) {
        var d = Math.abs(p.la - la) + Math.abs(p.lo - lo);
        if (d < bd) { bd = d; best = p; }
      });
      return { p: best, count: g.length };
    }).sort(function (a, b) { return b.count - a.count; }).slice(0, 32);
  }

  function refreshWeather() {
    weatherTimer = null;
    weatherLayer.clearLayers();
    if (!window.WX || !$('expday')) return;
    var day = $('expday').value;
    if (!WX.inRange(day)) return;
    var groups = weatherPoints(), points = groups.map(function (g) { return g.p; });
    var seq = ++weatherSeq;
    WX.get(points, day).then(function (weather) {
      if (seq !== weatherSeq) return;
      weatherLayer.clearLayers();
      weather.forEach(function (w, i) {
        if (!w || !points[i]) return;
        var p = points[i];
        L.marker([p.la, p.lo], {
          pane: 'weatherSymbols', interactive: false,
          icon: L.divIcon({ className: 'map-weather-symbol',
            html: '<span aria-hidden="true">' + esc(w.icon) + '</span>', iconSize: [42, 42], iconAnchor: [21, 21] })
        }).addTo(weatherLayer);
      });
    });
  }

  function scheduleWeather() {
    clearTimeout(weatherTimer);
    weatherTimer = setTimeout(refreshWeather, 180);
  }
  map.on('moveend', scheduleWeather);

  /* ── detail panel ────────────────────────────────────────────────── */
  var cache = {}, cur = null;

  function open(slug) {
    var p = BY[slug]; if (!p) return;
    cur = slug;
    var panel = $('exppanel');
    panel.classList.remove('group-panel');
    panel.classList.add('on');
    panel.setAttribute('aria-hidden', 'false');
    map.setView([p.la, p.lo], Math.max(map.getZoom(), 10), { animate: true });
    if (marks[slug]) marks[slug].openTooltip();
    if (cache[slug]) return paint(cache[slug]);
    $('expbody').innerHTML = '<p class="muted">' + esc(U.loading) + '</p>';
    $('exptitle').textContent = p.n;
    fetch(E.base + 'data/attr/' + E.lang + '/' + slug + '.json')
      .then(function (r) { return r.json(); })
      .then(function (d) { cache[slug] = d; if (cur === slug) paint(d); })
      .catch(function () {
        $('expbody').innerHTML = '<p class="muted"><a href="' + esc(p.u) + '">' +
          esc(U.full_page) + '</a></p>';
      });
  }

  function paint(d) {
    $('exptitle').textContent = d.n;
    var p = BY[d.s];
    var facts = d.facts.map(function (f) {
      return '<div><dt class="k">' + esc(f[0]) + '</dt><dd class="v">' + esc(f[1]) + '</dd></div>';
    }).join('');
    var near = (d.near || []).map(function (x) {
      return '<button class="chip" data-go="' + esc(x[0]) + '">' + esc(x[1]) + '</button>';
    }).join('');
    $('expbody').innerHTML =
      (d.img ? '<figure class="photo"><img src="' + esc(d.img) + '" alt="" loading="lazy">' +
        (d.credit ? '<figcaption>' + (d.credit_url
          ? '<a href="' + esc(d.credit_url) + '" rel="nofollow noopener" target="_blank">' + esc(d.credit) + '</a>'
          : esc(d.credit)) + '</figcaption>' : '') + '</figure>' : '') +
      ((d.gal && d.gal.length) ? '<div class="galstrip">' + d.gal.map(function (g) {
        return '<img src="' + esc(g) + '" alt="" loading="lazy">';
      }).join('') + '</div>' : '') +
      '<div class="exptags"><span class="tag">' + esc(d.t) + '</span>' +
      (d.r ? '<span class="stars sm" title="' + esc(U.rate_label) + '"><i>' +
        '★'.repeat(Math.floor(d.r)) + (d.r % 1 ? '½' : '') + '</i><b>' + d.r + '</b></span>' : '') +
      (d.unesco ? '<span class="tag u">UNESCO</span>' : '') +
      '<span class="tag g">' + esc(d.gn) + '</span></div>' +
      '<div class="expact">' +
      routeToggleBtn(d.s) +
      '<button class="btn sm visited-toggle' + (visited[d.s] ? ' on' : '') + '" type="button" data-visited="' + esc(d.s) + '">' +
      (visited[d.s] ? '✓ ' : '') + esc(visited[d.s] ? (U.visited_yes || 'Visited') : (U.visited_mark || 'Mark visited')) + '</button>' +
      '<button class="btn sm ghost" type="button" data-review="' + esc(d.s) + '">★ ' + esc(U.write_review || 'Write review') + '</button>' +
      '<button class="btn sm" data-set="from">' + esc(U.set_start) + '</button>' +
      '<button class="btn sm alt" data-set="to">' + esc(U.set_end) + '</button>' +
      '<a class="btn sm ghost" href="' + esc(d.u) + '">' + esc(U.full_page) + '</a></div>' +
      '<dl class="facts">' + facts + '</dl>' +
      '<div class="article">' + d.body + '</div>' +
      (d.tip ? '<h4>' + esc(U.tip_title) + '</h4><div class="article">' + d.tip + '</div>' : '') +
      (d.route ? '<h4>' + esc(U.route_title) + '</h4><div class="article">' + d.route + '</div>' : '') +
      (near ? '<h4>' + esc(U.nearby_title) + '</h4><div class="chips">' + near + '</div>' : '');
    if (p && window.WX) {
      var day = $('expday').value;
      WX.get([p], day).then(function (w) {
        if (cur !== d.s || !w[0]) return;
        var el = document.createElement('div');
        el.className = 'wxbox';
        el.innerHTML = '<b>' + esc(U.weather) + ' · ' + esc(day) + '</b>' + WX.badge(w[0]) +
          '<small>' + esc(U.wx_source) + '</small>';
        var tags = $('expbody').querySelector('.exptags');
        if (tags) tags.parentNode.insertBefore(el, tags.nextSibling);
      });
    }
  }

  function close() {
    cur = null;
    var panel = $('exppanel');
    panel.classList.remove('on');
    panel.classList.remove('group-panel');
    panel.setAttribute('aria-hidden', 'true');
  }

  /* ── from → to route with stops along the way ────────────────────── */
  function setEnd(which, slug) {
    autopick = true;
    state[which] = slug;
    $('exp' + which).value = BY[slug] ? BY[slug].n : '';
    route();
  }

  function alongTheWay(a, b, maxDetour) {
    /* detour = the real extra road km of inserting the stop on the leg */
    var base = leg(a, b).km, out = [];
    PTS.forEach(function (p) {
      if (p.s === a.s || p.s === b.s) return;
      var da = hav(a.la, a.lo, p.la, p.lo), db = hav(p.la, p.lo, b.la, b.lo);
      var det = leg(a, p).km + leg(p, b).km - base;
      if (det > maxDetour) return;
      out.push({ p: p, det: Math.max(0, det), t: da / (da + db || 1) });
    });
    out.sort(function (x, y) { return x.t - y.t; });
    var keep = [];
    out.forEach(function (c) {
      for (var i = 0; i < keep.length; i++) {
        if (hav(keep[i].p.la, keep[i].p.lo, c.p.la, c.p.lo) < 6) {
          if (c.det < keep[i].det) keep[i] = c;
          return;
        }
      }
      keep.push(c);
    });
    return keep;
  }

  var off = {}, autopick = true;   /* stops the user unticked */
  function score(c) {
    return (c.p.un ? 2.2 : 0) + (c.p.fe ? 1.4 : 0) - c.det / 12;
  }

  function route() {
    routeLayer.clearLayers();
    var box = $('exproute');
    var a = state.from && BY[state.from], b = state.to && BY[state.to];
    if (!a || !b) {
      box.innerHTML = '<p class="muted">' + esc(!a ? U.pick_start : U.pick_end) + '</p>';
      return;
    }
    var maxDetour = parseInt($('expdetour').value, 10) || 15;
    var all = alongTheWay(a, b, maxDetour);
    /* by default keep the ~8 most rewarding stops; the rest start unticked */
    if (autopick) {
      off = {};
      var rank = all.slice().sort(function (x, y) {
        return score(y) - score(x);
      }).slice(8);
      rank.forEach(function (c) { off[c.p.s] = true; });
      autopick = false;
    }
    var chosen = all.filter(function (c) { return !off[c.p.s]; });

    var direct = leg(a, b);
    var seq = [a].concat(chosen.map(function (c) { return c.p; })).concat([b]);
    var km = 0, drive = 0, visit = 0;
    for (var i = 1; i < seq.length; i++) {
      var l = leg(seq[i - 1], seq[i]); km += l.km; drive += l.min;
    }
    chosen.forEach(function (c) { visit += (c.p.hh || 1) * 60; });

    L.polyline([[a.la, a.lo], [b.la, b.lo]],
      { color: '#94a7ba', weight: 3, opacity: .55, dashArray: '4 8' }).addTo(routeLayer);
    var routePl = L.polyline(seq.map(function (p) { return [p.la, p.lo]; }),
      { color: '#0f4c81', weight: 4, opacity: .85, lineCap: 'round' }).addTo(routeLayer);
    var mySeq = ++geomSeq;
    roadGeom(seq.map(function (p) { return [p.la, p.lo]; }), function (geom) {
      if (mySeq === geomSeq && routeLayer.hasLayer(routePl)) routePl.setLatLngs(geom);
    });
    seq.forEach(function (p, i) {
      L.circleMarker([p.la, p.lo], {
        radius: 9, color: '#0f4c81', weight: 3,
        fillColor: i === 0 ? '#1a7f5a' : (i === seq.length - 1 ? '#c0392b' : '#fff'),
        fillOpacity: 1
      }).addTo(routeLayer).bindTooltip((i + 1) + '. ' + p.n);
    });
    map.fitBounds(L.latLngBounds(seq.map(function (p) { return [p.la, p.lo]; })).pad(0.12));

    /* დღეები — დამგეგმავის ნაგულისხმევი ტემპით (8 სთ/დღე), 9 სთ საჭესთან არარეალურია */
    var days = Math.max(1, Math.ceil((drive + visit) / (8 * 60)));
    box.innerHTML =
      '<div class="exptot">' +
      '<b>' + Math.round(km) + ' ' + esc(U.km) + '</b>' +
      '<span>' + esc(U.drive) + ' ' + fmtH(drive) + '</span>' +
      '<span>' + esc(U.total) + ' ' + fmtH(drive + visit) + '</span>' +
      '<span class="expdays">' + days + ' ' + esc(U.days) + '</span></div>' +
      '<p class="muted sm">' + esc(U.direct) + ': ' + Math.round(direct.km) + ' ' +
      esc(U.km) + ' · ' + fmtH(direct.min) + '</p>' +
      '<h4>' + esc(U.stops_on_way) + ' · ' + chosen.length + '/' + all.length + '</h4>' +
      (all.length
        ? '<ul class="expstops">' + all.map(function (c) {
          return '<li><label class="expchk"><input type="checkbox" data-stop="' + esc(c.p.s) +
            '"' + (off[c.p.s] ? '' : ' checked') + '>' +
            '<span><button class="lnk" type="button" data-go="' + esc(c.p.s) + '">' +
            esc(c.p.n) + '</button>' +
            '<span class="expmeta">' + esc(c.p.t) + ' · ' + esc(c.p.h) +
            ' · +' + Math.round(c.det) + ' ' + esc(U.km) + ' ' + esc(U.detour) +
            '</span></span></label></li>';
        }).join('') + '</ul>'
        : '<p class="muted">' + esc(U.none) + '</p>') +
      (E.planner ? '<a class="btn sm" href="' + esc(E.planner) + '">' + esc(U.open_planner) + '</a>' : '');

    if (window.WX) {
      var day = $('expday').value;
      WX.get(seq, day).then(function (ws) {
        if (!ws.some(Boolean)) return;
        var cells = box.querySelectorAll('.expstops li');
        var head = '<div class="wxrow"><b>' + esc(U.weather) + ' · ' + esc(day) + '</b>' +
          seq.map(function (pt, i) {
            return ws[i] ? '<span class="wxcell" title="' + esc(pt.n) + '">' +
              WX.badge(ws[i]) + '</span>' : '';
          }).join('') + '<small>' + esc(U.wx_source) + '</small></div>';
        var tot = box.querySelector('.exptot');
        if (tot) tot.insertAdjacentHTML('afterend', head);
      });
    }
  }

  /* ── autocomplete for the two endpoint inputs ────────────────────── */
  function suggest(which) {
    var inp = $('exp' + which), box = $('exp' + which + 'list');
    var q = norm(inp.value);
    if (!q) { box.innerHTML = ''; box.classList.remove('on'); return; }
    var hits = ALL.filter(function (p) { return searchable(p).indexOf(q) >= 0; });
    hits.sort(function (a, b) {
      var ta = a.k ? 0 : 1, tb = b.k ? 0 : 1;
      if (ta !== tb) return ta - tb;
      return norm(a.n).indexOf(q) - norm(b.n).indexOf(q);
    });
    hits = hits.slice(0, 10);
    box.innerHTML = hits.map(function (p) {
      return '<button data-pick="' + which + '" data-s="' + esc(p.s) + '">' +
        esc(p.n) + '<small>' + esc(p.k ? p.t : p.gn) + '</small></button>';
    }).join('');
    box.classList.toggle('on', !!hits.length);
  }


  /* ── ჩემი ადგილი, დროის/მანძილის ფილტრი და რუკაზე მოხაზვა ─────────── */
  var me = null, area = null, areaLayer = null, drawing = false;
  var suggested = [], sugOff = {}, sugBlocked = {}, sugExtra = {}, manualSelection = false;
  var standardTourSlugs = [], standardTourFocus = false;
  function setStandardTourFocus(on) {
    standardTourFocus = !!on;
    if (standardTourFocus) {
      if (map.hasLayer(layer)) map.removeLayer(layer);
    } else if (!map.hasLayer(layer)) {
      map.addLayer(layer);
      draw(filtered());
    }
  }
  var SUG_LABELS = {
    ka: { selected:'არჩეული', remaining:'დარჩენილი დრო', available:'შეგიძლიათ დაამატოთ', later:'ჯერ არ ეტევა', add:'დამატება', need:'საჭიროა კიდევ' },
    en: { selected:'Selected', remaining:'Time left', available:'Available to add', later:'Does not fit yet', add:'Adds', need:'Needs another' },
    ru: { selected:'Выбрано', remaining:'Осталось времени', available:'Можно добавить', later:'Пока не помещается', add:'Добавит', need:'Нужно ещё' },
    fa: { selected:'انتخاب‌شده', remaining:'زمان باقی‌مانده', available:'قابل افزودن', later:'هنوز جا نمی‌شود', add:'افزایش', need:'زمان بیشتر' },
    he: { selected:'נבחרו', remaining:'זמן שנותר', available:'אפשר להוסיף', later:'עדיין לא נכנס', add:'מוסיף', need:'נדרש עוד' },
    ar: { selected:'المحدد', remaining:'الوقت المتبقي', available:'يمكن إضافته', later:'لا يتسع بعد', add:'يضيف', need:'يحتاج أيضًا' }
  };
  var SL = SUG_LABELS[E.lang] || SUG_LABELS.en;
  function publishSelection() {
    var slugs = suggested.filter(function (p) { return !sugOff[p.s]; }).map(function (p) { return p.s; });
    window.FH_TRAVEL_SELECTION = slugs;
    document.dispatchEvent(new CustomEvent('fh:selection', { detail: slugs }));
  }

  function ratingStars(p) {
    var r = Number(p.r || 0), full = Math.floor(r);
    return '<span class="place-rating" aria-label="' + esc(U.rate_label || 'Rating') + ' ' + r + '">' +
      '<i>' + '★'.repeat(full) + '☆'.repeat(Math.max(0, 5 - full)) + '</i>' +
      (r ? '<b>' + r + '</b>' : '') + '</span>';
  }

  // Selecting a place has to be reachable from the detail panel too, not only
  // from the list checkbox — otherwise a single marker, which opens details
  // directly, gives no way to add or remove it.
  function inRoute(slug) { return !sugOff[slug]; }

  function routeToggleBtn(slug) {
    var on = inRoute(slug);
    return '<button class="btn sm route-toggle' + (on ? ' on' : '') + '" type="button" ' +
      'data-route-toggle="' + esc(slug) + '" aria-pressed="' + (on ? 'true' : 'false') + '">' +
      esc(on ? (U.route_remove || '✓ In route') : (U.route_add || 'Add to route')) + '</button>';
  }

  function setInRoute(slug, on) {
    manualSelection = true;
    sugOff[slug] = !on;
    document.querySelectorAll('[data-suggest="' + CSS.escape(slug) + '"]').forEach(function (x) {
      x.checked = on;
    });
    document.querySelectorAll('[data-route-toggle="' + CSS.escape(slug) + '"]').forEach(function (b) {
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
      b.textContent = on ? (U.route_remove || '✓ In route') : (U.route_add || 'Add to route');
    });
    suggestNear();
  }

  function placeChoice(p, checked, compact) {
    var blocked = !!sugBlocked[p.s];
    var extra = sugExtra[p.s];
    var extraText = extra && extra.mode === 'km' ? Math.round(extra.value) + ' ' + U.km : extra ? fmtH(extra.value) : '';
    var fitNote = !checked && extra ? '<span class="place-fit' + (blocked ? ' blocked' : '') + '">' +
      esc(blocked ? SL.need : SL.add) + ' ' + esc(extraText) + '</span>' : '';
    return '<label class="place-choice' + (compact ? ' compact' : '') + (!checked ? ' candidate' : '') + (blocked ? ' blocked' : '') + '">' +
      '<input type="checkbox" data-suggest="' + esc(p.s) + '"' + (checked ? ' checked' : '') + (blocked ? ' disabled' : '') + '>' +
      // The thumbnail opens details instead of toggling the checkbox. It has to
      // be a <button>: a plain <img> inside the <label> would flip the checkbox
      // on every click, which is what made tapping a photo deselect the place.
      '<button type="button" class="place-thumb" data-go="' + esc(p.s) + '" title="' +
      esc(U.open_details || 'View details') + '" aria-label="' + esc(U.open_details || 'View details') + '">' +
      (p.img ? '<img src="' + esc(p.img) + '" alt="" loading="lazy">' : '<span class="place-ph" aria-hidden="true"></span>') +
      '</button>' +
      '<span class="place-copy"><button class="lnk" type="button" data-go="' + esc(p.s) + '">' + esc(p.n) + '</button>' +
      '<span class="place-line">' + esc(p.t) + ' · ' + esc(p.h) + '</span>' + fitNote + ratingStars(p) + '</span></label>';
  }

  var basePlaceChoice = placeChoice;
  placeChoice = function (p, checked, compact) {
    var html = basePlaceChoice(p, checked, compact);
    var label = visited[p.s] ? (U.visited_yes || 'Visited') : (U.visited_mark || 'Mark as visited');
    return html.replace('</span></label>', '<button class="visited-mini' + (visited[p.s] ? ' on' : '') +
      '" type="button" data-visited="' + esc(p.s) + '">' + (visited[p.s] ? '✓ ' : '') + esc(label) + '</button></span></label>');
  };

  function openGroup(points) {
    var list = points.slice().sort(function (a, b) { return Number(b.r || 0) - Number(a.r || 0); });
    cur = null;
    var panel = $('exppanel');
    panel.classList.add('on', 'group-panel'); panel.setAttribute('aria-hidden', 'false');
    $('exptitle').textContent = list.length === 1 ? list[0].n : list.length + ' ' + (U.found || 'places');
    $('expbody').innerHTML = '<p class="cluster-intro">' + esc(list.length === 1 ?
      (U.single_hint || U.cluster_hint || 'Choose or remove this place from your route.') :
      (U.cluster_hint || 'Choose places for your route. Highest rated appear first.')) + '</p>' +
      '<div class="cluster-list">' + list.map(function (p) { return placeChoice(p, !sugOff[p.s], true); }).join('') + '</div>';
  }

  function budgetMode() {
    var el = document.querySelector('input[name="expmode"]:checked');
    return el ? el.value : 'time';
  }
  function budgetVal() { return parseFloat($('expbudget').value) || (budgetMode() === 'km' ? 100 : 8); }

  function insertionCost(o, route, p) {
    var base = chainTime(o, route), best = Infinity;
    for (var i = 0; i <= route.length; i++) {
      var trial = route.slice(0, i).concat([p], route.slice(i));
      best = Math.min(best, chainTime(o, trial) - base);
    }
    return best;
  }

  function origin() {
    if (externalOrigin) return externalOrigin;
    if (me) return me;
    if (state.from && BY[state.from]) return BY[state.from];
    var tb = BY['town:tbilisi'];
    if (tb) return tb;
    return { la: E.center[0], lo: E.center[1], f: 1.4, v: 55, n: '' };
  }

  function pointInPoly(la, lo, poly) {
    var inside = false;
    for (var i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      var xi = poly[i][1], yi = poly[i][0], xj = poly[j][1], yj = poly[j][0];
      if (((yi > la) !== (yj > la)) && (lo < (xj - xi) * (la - yi) / (yj - yi) + xi)) inside = !inside;
    }
    return inside;
  }

  /* რა ჩაეტევა მოცემულ დროში / რადიუსში — ჩასმის ევრისტიკა */
  function suggestNear() {
    var box = $('expnear');
    var o = origin();
    var mode = budgetMode(), val = budgetVal();
    var pool = PTS.filter(function (p) {
      /* A selected standard tour is an authored itinerary. Keep every one of
         its stops visible even if an earlier explorer filter is still active. */
      if (standardTourFocus && standardTourSlugs.indexOf(p.s) >= 0) return true;
      if (area && !pointInPoly(p.la, p.lo, area)) return false;
      if (state.type && p.ty !== state.type) return false;
      if (state.region && p.g !== state.region) return false;
      if (state.rating && Number(p.r || 0) < state.rating) return false;
      if (mode === 'km' && leg(o, p).km > val) return false;
      return true;
    });
    if (!pool.length) {
      suggested = [];
      publishSelection();
      box.innerHTML = '<p class="muted sm">' + esc(U.none) + '</p>';
      drawSuggest(o, []);
      return;
    }

    var chosen = [], minutes = 0;
    if (mode === 'time') {
      var cap = val * 60;
      var cand = pool.slice().sort(function (a, b) {
        return (score2(b, o) - score2(a, o));
      }).slice(0, 60);
      if (manualSelection) {
        chosen = suggested.filter(function (p) {
          return !sugOff[p.s] && pool.some(function (x) { return x.s === p.s; });
        });
        chosen = order2opt(o, chosen); minutes = chainTime(o, chosen);
      }
      for (var g = 0; !manualSelection && g < 30; g++) {
        var best = null, bestPos = 0, bestGain = -Infinity, bestT = 0;
        for (var i = 0; i < cand.length; i++) {
          if (chosen.indexOf(cand[i]) >= 0) continue;
          for (var pos = 0; pos <= chosen.length; pos++) {
            var trial = chosen.slice(0, pos).concat([cand[i]], chosen.slice(pos));
            var t = chainTime(o, trial);
            if (t > cap) continue;
            var gain = ((cand[i].un ? 2 : 0) + (cand[i].fe ? 1.5 : 0) + 1) / Math.max(t - minutes, 12);
            if (gain > bestGain) { bestGain = gain; best = cand[i]; bestPos = pos; bestT = t; }
          }
        }
        if (!best) break;
        chosen.splice(bestPos, 0, best); minutes = bestT;
      }
    } else {
      chosen = manualSelection ? suggested.filter(function (p) {
        return !sugOff[p.s] && pool.some(function (x) { return x.s === p.s; });
      }) :
        pool.slice().sort(function (a, b) { return leg(o, a).km - leg(o, b).km; }).slice(0, 25);
    }
    chosen = standardTourFocus ? chosen.slice().sort(function (a, b) {
      return standardTourSlugs.indexOf(a.s) - standardTourSlugs.indexOf(b.s);
    }) : order2opt(o, chosen);
    minutes = chainTime(o, chosen);
    sugBlocked = {}; sugExtra = {};
    var alternatives = pool.filter(function (p) {
      return !chosen.some(function (x) { return x.s === p.s; });
    }).map(function (p) {
      var extra = mode === 'time' ? insertionCost(o, chosen, p) : leg(o, p).km;
      return { p:p, extra:extra, fits:mode === 'time' ? minutes + extra <= val * 60 : extra <= val };
    }).filter(function (x) {
      /* Only show useful same-direction detours, not every point in Georgia. */
      return x.fits || x.extra <= (mode === 'time' ? Math.max(90, val * 18) : Math.max(30, val * .35));
    }).sort(function (a,b) {
      if (a.fits !== b.fits) return a.fits ? -1 : 1;
      return (Number(b.p.r || 0) - Number(a.p.r || 0)) || (a.extra - b.extra);
    });
    alternatives.forEach(function (x) {
      sugOff[x.p.s] = true; sugBlocked[x.p.s] = !x.fits;
      sugExtra[x.p.s] = { value:x.extra, mode:mode };
    });
    chosen.forEach(function (p) { sugOff[p.s] = false; });
    suggested = chosen.concat(alternatives.map(function (x) { return x.p; }));
    publishSelection();
    var active = chosen;

    var ready = alternatives.filter(function (x) { return x.fits; });
    var blocked = alternatives.filter(function (x) { return !x.fits; });
    var remaining = Math.max(0, val * 60 - minutes);
    function choiceGroup(label, items, checked, muted) {
      if (!items.length) return '';
      return '<section class="choice-group' + (muted ? ' muted' : '') + '"><h4>' + esc(label) +
        ' <span>' + items.length + '</span></h4><div class="suggest-list">' + items.map(function (item) {
          return placeChoice(item.p || item, checked, false);
        }).join('') + '</div></section>';
    }
    box.innerHTML = '<div class="exptot"><span><b>' + active.length + '</b> ' + esc(SL.selected) + '</span>' +
      (mode === 'time' ? '<span><b>' + esc(fmtH(remaining)) + '</b> ' + esc(SL.remaining) + '</span>'
                       : '<span>≤ ' + val + ' ' + esc(U.km) + '</span>') + '</div>' +
      choiceGroup(SL.selected, active, true, false) + choiceGroup(SL.available, ready, false, false) +
      choiceGroup(SL.later, blocked, false, true);
    drawSuggest(o, active);
  }

  /* nearest-neighbour + 2-opt — გონივრული თანმიმდევრობა.
     ღირებულება = სავალი დრო (კალიბრებული მოდელით), არა სწორი ხაზი.
     open=true → ღია მარშრუტი (საწყისში დაბრუნების გარეშე) — წერტილებით
     მარშრუტისთვის, სადაც უკან დაბრუნება არ იგეგმება */
  function order2opt(o, list, open) {
    if (list.length < 3) return list.slice();
    var left = list.slice(), out = [], cur = o;
    while (left.length) {
      var bi = 0, bd = Infinity;
      for (var i = 0; i < left.length; i++) {
        var d = leg(cur, left[i]).min;
        if (d < bd) { bd = d; bi = i; }
      }
      cur = left[bi]; out.push(cur); left.splice(bi, 1);
    }
    function cost(r) {
      var c = 0, prev = o;
      for (var i = 0; i < r.length; i++) { c += leg(prev, r[i]).min; prev = r[i]; }
      if (!open) c += leg(prev, o).min;
      return c;
    }
    var best = out, bc = cost(best), improved = true, guard = 0;
    while (improved && guard++ < 30) {
      improved = false;
      for (var i2 = 0; i2 < best.length - 1; i2++) {
        for (var j = i2 + 1; j < best.length; j++) {
          var cand = best.slice(0, i2).concat(best.slice(i2, j + 1).reverse(), best.slice(j + 1));
          var cc = cost(cand);
          if (cc < bc - 0.01) { best = cand; bc = cc; improved = true; }
        }
      }
    }
    return best;
  }
  function score2(p, o) {
    return (p.un ? 2.4 : 0) + (p.fe ? 1.6 : 0) - leg(o, p).km / 160;
  }
  function chainTime(o, list) {
    var t = 0, prev = o;
    for (var i = 0; i < list.length; i++) { t += leg(prev, list[i]).min + (list[i].hh || 1) * 60; prev = list[i]; }
    t += leg(prev, o).min;
    return t;
  }
  var sugLayer = L.layerGroup().addTo(map);
  function spatialGroups(list) {
    var left = list.slice(), groups = [];
    while (left.length) {
      var seed = left.shift(), group = [seed];
      for (var i = left.length - 1; i >= 0; i--) {
        if (hav(seed.la, seed.lo, left[i].la, left[i].lo) <= 18) group.push(left.splice(i, 1)[0]);
      }
      groups.push(group);
    }
    return groups;
  }
  function drawSuggest(o, list) {
    sugLayer.clearLayers();
    if (!list.length) return;
    var pts = [[o.la, o.lo]].concat(list.map(function (p) { return [p.la, p.lo]; }));
    pts.push([o.la, o.lo]);
    var sugPl = L.polyline(pts, { color: '#2dd4bf', weight: 3, opacity: .8 }).addTo(sugLayer);
    var mySeq = ++geomSeq;
    roadGeom(pts, function (geom) {
      if (mySeq === geomSeq && sugLayer.hasLayer(sugPl)) sugPl.setLatLngs(geom);
    });
    if (standardTourFocus) {
      list.forEach(function (p, i) {
        var marker = L.marker([p.la, p.lo], { icon: L.divIcon({
          className: 'numpin blue tour-stop', html: '<b>' + (i + 1) + '</b>',
          iconSize: [30, 30], iconAnchor: [15, 15]
        }) }).addTo(sugLayer);
        marker.bindTooltip((i + 1) + '. ' + p.n, { direction: 'top' });
        marker.on('click', function () { openGroup([p]); });
      });
    } else spatialGroups(list).forEach(function (group) {
      var la = 0, lo = 0; group.forEach(function (p) { la += p.la; lo += p.lo; });
      la /= group.length; lo /= group.length;
      var label = group.length;
      var allVisited = group.every(function (p) { return !!visited[p.s]; });
      var marker = L.marker([la, lo], { icon: L.divIcon({ className: 'placecluster' + (group.length === 1 ? ' single' : '') + (allVisited ? ' visited' : ''),
        html: '<b>' + label + '</b>', iconSize: [48, 48], iconAnchor: [24, 24] }) }).addTo(sugLayer);
      marker.bindTooltip(group.length > 1 ? group.length + ' ' + (U.found || 'places') : group[0].n);
      // One marker and a cluster use the same selectable panel. Previously a single
      // place opened only the read-only details view, so it could not be removed.
      marker.on('click', function () { openGroup(group); });
    });
    L.circleMarker([o.la, o.lo], { radius: 9, color: '#2dd4bf', weight: 3,
      fillColor: '#0b1220', fillOpacity: 1 }).addTo(sugLayer);
    map.fitBounds(L.latLngBounds(pts).pad(0.15));
  }

  function locate() {
    var b = $('expgeo');
    if (!navigator.geolocation) { b.textContent = U.loc_err; return; }
    b.textContent = U.locating;
    var done = false;
    navigator.geolocation.getCurrentPosition(function (pos) {
      done = true;
      me = { s: 'me', n: U.my_loc, la: pos.coords.latitude, lo: pos.coords.longitude,
             f: 1.4, v: 55, hh: 0 };
      BY.me = me;
      b.textContent = '◎ ' + U.my_loc;
      b.title = '±' + Math.round(pos.coords.accuracy || 0) + ' m';
      b.classList.add('on');
      b.classList.toggle('approx', (pos.coords.accuracy || 0) >= 100);
      if (pos.coords.accuracy) L.circle([me.la, me.lo], { radius: pos.coords.accuracy,
        color: (pos.coords.accuracy >= 100 ? '#f59e0b' : '#38bdf8'), weight: 1,
        fillOpacity: .08, interactive: false }).addTo(sugLayer);
      L.circleMarker([me.la, me.lo], { radius: 8, color: '#2dd4bf', weight: 3,
        fillColor: '#fff', fillOpacity: 1 }).addTo(sugLayer).bindTooltip(U.my_loc);
      map.setView([me.la, me.lo], 9);
      suggestNear();
    }, function (err) {
      if (done) return;
      var why = err && err.code === 1 ? (U.loc_denied || U.loc_fallback) :
        (err && err.code === 3 ? (U.loc_timeout || U.loc_fallback) : (U.loc_fallback || U.loc_err));
      b.textContent = why || U.loc_err;
      pickLoc = true;
      document.getElementById('expmap').classList.add('drawing');
    }, { timeout: 20000, maximumAge: 60000, enableHighAccuracy: true });
  }
  var pickLoc = false;
  map.on('click', function (e) {
    if (pickLoc) {
      pickLoc = false;
      document.getElementById('expmap').classList.remove('drawing');
      me = { s: 'me', n: U.my_loc, la: e.latlng.lat, lo: e.latlng.lng, f: 1.4, v: 55, hh: 0 };
      BY.me = me;
      var b = $('expgeo');
      b.textContent = '◎ ' + U.my_loc; b.classList.add('on');
      L.circleMarker([me.la, me.lo], { radius: 8, color: '#2dd4bf', weight: 3,
        fillColor: '#fff', fillOpacity: 1 }).addTo(sugLayer).bindTooltip(U.my_loc);
      suggestNear();
      return;
    }
    if (wpMode) { addWp(e.latlng.lat, e.latlng.lng, null); }
  });

  /* freehand lasso */
  function toggleDraw() {
    drawing = !drawing;
    $('expdraw').classList.toggle('on', drawing);
    document.getElementById('expmap').classList.toggle('drawing', drawing);
    if (!drawing) return;
    if (areaLayer) { map.removeLayer(areaLayer); areaLayer = null; }
    area = null;
    map.dragging.disable();
    var pts = [], line = null;
    function move(e) {
      pts.push([e.latlng.lat, e.latlng.lng]);
      if (!line) { line = L.polyline(pts, { color: '#2dd4bf', weight: 3, dashArray: '4 6' }).addTo(map); }
      else line.setLatLngs(pts);
    }
    function up() {
      map.off('mousemove', move); map.off('mouseup', up); map.off('mousedown', down);
      map.dragging.enable();
      if (line) map.removeLayer(line);
      if (pts.length > 4) {
        area = pts;
        areaLayer = L.polygon(pts, { color: '#2dd4bf', weight: 2, fillOpacity: .08 }).addTo(map);
      }
      drawing = false;
      $('expdraw').classList.remove('on');
      document.getElementById('expmap').classList.remove('drawing');
      suggestNear();
    }
    function down(e) { pts = [[e.latlng.lat, e.latlng.lng]]; map.on('mousemove', move); map.on('mouseup', up); }
    map.on('mousedown', down);
  }


  /* ── წერტილებით მარშრუტი: ვაჭერ რუკას თანმიმდევრობით ────────────── */
  var wpMode = false, wps = [], wpLayer = L.layerGroup().addTo(map);

  function toggleWp() {
    wpMode = !wpMode;
    $('expwp').classList.toggle('on', wpMode);
    document.getElementById('expmap').classList.toggle('drawing', wpMode);
    if (wpMode && !wps.length) $('expnear').innerHTML =
      '<p class="muted sm">' + esc(U.wp_hint) + '</p>';
  }
  function addWp(la, lo, ref) {
    /* თუ ღირსშესანიშნაობასთან ახლოსაა (6 კმ) — თვითონ ის ავიღოთ */
    if (!ref) {
      var best = null, bd = 6;
      PTS.forEach(function (p) {
        var d = hav(la, lo, p.la, p.lo);
        if (d < bd) { bd = d; best = p; }
      });
      ref = best;
    }
    wps.push(ref || { s: 'wp' + wps.length, n: (U.point || 'Point') + ' ' + (wps.length + 1),
                      la: la, lo: lo, f: 1.4, v: 55, hh: 0, t: '', h: '' });
    renderWp();
  }
  function wpTime() {
    var t = 0, km = 0;
    for (var i = 1; i < wps.length; i++) {
      var l = leg(wps[i - 1], wps[i]); t += l.min; km += l.km;
    }
    wps.forEach(function (p, i) { if (i > 0) t += (p.hh || 0) * 60; });
    return { min: t, km: km };
  }
  function renderWp() {
    var box = $('expnear');
    if (!wps.length) { box.innerHTML = ''; wpLayer.clearLayers(); return; }
    var tot = wpTime();
    box.innerHTML =
      '<div class="exptot"><b>' + Math.round(tot.km) + ' ' + esc(U.km) + '</b>' +
      '<span>' + esc(U.total) + ' ' + fmtH(tot.min) + '</span>' +
      '<span>' + wps.length + '</span></div>' +
      '<ol class="expstops wplist">' + wps.map(function (p, i) {
        return '<li data-i="' + i + '">' +
          '<button class="lnk" type="button"' + (p.u ? ' data-go="' + esc(p.s) + '"' : '') + '>' +
          esc(p.n) + '</button>' +
          '<span class="expmeta">' + (i > 0 ? '+' + fmtH(leg(wps[i - 1], p).min +
            (p.hh || 0) * 60) : '') + '</span>' +
          '<span class="wpbtns">' +
          '<button type="button" data-wpup="' + i + '" title="' + esc(U.up) + '">↑</button>' +
          '<button type="button" data-wpdn="' + i + '" title="' + esc(U.down) + '">↓</button>' +
          '<button type="button" data-wpx="' + i + '" title="' + esc(U.remove) + '">✕</button>' +
          '</span></li>';
      }).join('') + '</ol>' +
      '<div class="prow">' +
      '<button class="btn sm" type="button" id="wpopt">' + esc(U.optimize) + '</button>' +
      '<button class="btn sm ghost" type="button" id="wpclear">' + esc(U.reset) + '</button></div>';
    drawWp();
    var opt = document.getElementById('wpopt');
    if (opt) opt.onclick = function () {
      if (wps.length < 3) return;
      var first = wps[0];
      wps = [first].concat(order2opt(first, wps.slice(1), true));
      renderWp();
    };
    var clr = document.getElementById('wpclear');
    if (clr) clr.onclick = function () { wps = []; renderWp(); };
    box.querySelectorAll('[data-wpup]').forEach(function (b) {
      b.onclick = function () {
        var i = +b.dataset.wpup;
        if (i > 0) { var t = wps[i - 1]; wps[i - 1] = wps[i]; wps[i] = t; renderWp(); }
      };
    });
    box.querySelectorAll('[data-wpdn]').forEach(function (b) {
      b.onclick = function () {
        var i = +b.dataset.wpdn;
        if (i < wps.length - 1) { var t = wps[i + 1]; wps[i + 1] = wps[i]; wps[i] = t; renderWp(); }
      };
    });
    box.querySelectorAll('[data-wpx]').forEach(function (b) {
      b.onclick = function () { wps.splice(+b.dataset.wpx, 1); renderWp(); };
    });
  }
  function drawWp() {
    wpLayer.clearLayers();
    if (!wps.length) return;
    var wpPl = L.polyline(wps.map(function (p) { return [p.la, p.lo]; }),
      { color: '#38bdf8', weight: 4, opacity: .85 }).addTo(wpLayer);
    var mySeq = ++geomSeq;
    roadGeom(wps.map(function (p) { return [p.la, p.lo]; }), function (geom) {
      if (mySeq === geomSeq && wpLayer.hasLayer(wpPl)) wpPl.setLatLngs(geom);
    });
    wps.forEach(function (p, i) {
      L.marker([p.la, p.lo], { icon: L.divIcon({ className: 'numpin blue',
        html: '<b>' + (i + 1) + '</b>', iconSize: [22, 22] }) }).addTo(wpLayer).bindTooltip(p.n);
    });
    if (wps.length > 1)
      map.fitBounds(L.latLngBounds(wps.map(function (p) { return [p.la, p.lo]; })).pad(0.2));
  }

  /* ── wiring ──────────────────────────────────────────────────────── */
  $('expq').addEventListener('input', function () { state.q = this.value; renderList(); });
  $('expq').addEventListener('focus', function () { if (state.q) renderList(); });
  $('expq').addEventListener('blur', function () { setTimeout(function () { var q = $('expqlist'); if (q) q.classList.remove('on'); }, 180); });
  $('exptype').addEventListener('change', function () { state.type = this.value; renderList(); suggestNear(); });
  $('exprating').addEventListener('change', function () { state.rating = Number(this.value || 0); renderList(); suggestNear(); });
  $('expregion').addEventListener('change', function () { state.region = this.value; renderList(); suggestNear(); });
  $('expvisited').addEventListener('change', function () { state.visited = this.value; renderList(); suggestNear(); });
  $('expreset').addEventListener('click', function () {
    state.q = ''; state.type = ''; state.region = ''; state.visited = ''; state.rating = 0;
    sugOff = {}; standardTourSlugs = []; setStandardTourFocus(false);
    $('expq').value = ''; $('exptype').value = ''; $('exprating').value = ''; $('expregion').value = ''; $('expvisited').value = '';
    renderList(); suggestNear(); map.setView(E.center, E.zoom);
  });
  ['from', 'to'].forEach(function (w) {
    $('exp' + w).addEventListener('input', function () { suggest(w); });
    $('exp' + w).addEventListener('blur', function () {
      setTimeout(function () { $('exp' + w + 'list').classList.remove('on'); }, 180);
    });
  });
  $('expswap').addEventListener('click', function () {
    var f = state.from; state.from = state.to; state.to = f;
    $('expfrom').value = state.from && BY[state.from] ? BY[state.from].n : '';
    $('expto').value = state.to && BY[state.to] ? BY[state.to].n : '';
    route();
  });
  $('expdetour').addEventListener('input', function () {
    $('expdetourv').textContent = this.value + ' ' + U.km;
    autopick = true;
    route();
  });
  document.addEventListener('change', function (e) {
    var t = e.target;
    if (t && t.hasAttribute && t.hasAttribute('data-stop')) {
      off[t.getAttribute('data-stop')] = !t.checked;
      route();
    }
    if (t && t.hasAttribute && t.hasAttribute('data-suggest')) {
      // One path for both controls, so the checkbox and the detail-panel
      // button can never disagree about whether a place is in the route.
      setInRoute(t.getAttribute('data-suggest'), t.checked);
    }
  });
  $('expday').value = window.WX ? WX.iso(0) : '';
  $('expday').addEventListener('change', function () { route(); scheduleWeather(); if (cur) { delete cache[cur]; open(cur); } });
  $('expgeo').addEventListener('click', locate);
  $('expwp').addEventListener('click', toggleWp);
  $('expdraw').addEventListener('click', toggleDraw);
  document.querySelectorAll('input[name="expmode"]').forEach(function (r) {
    r.addEventListener('change', function () {
      var b = $('expbudget');
      if (budgetMode() === 'km') { b.min = 5; b.max = 1000; b.step = 5; b.value = 100; }
      else { b.min = .5; b.max = 72; b.step = .5; b.value = 8; }
      updBudget(); suggestNear();
    });
  });
  function updBudget() {
    $('expbudgetv').textContent = budgetMode() === 'km' ? U.km : U.hrs;
  }
  $('expbudget').addEventListener('input', function () { updBudget(); suggestNear(); });
  function stepBudget(dir) {
    var b = $('expbudget'), step = budgetMode() === 'km' ? 5 : .5;
    var next = Math.max(parseFloat(b.min), Math.min(parseFloat(b.max), budgetVal() + dir * step));
    b.value = next; updBudget(); suggestNear();
  }
  $('expbudgetminus').addEventListener('click', function () { stepBudget(-1); });
  $('expbudgetplus').addEventListener('click', function () { stepBudget(1); });
  updBudget();
  $('expclose').addEventListener('click', close);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });

  document.addEventListener('click', function (e) {
    var t = e.target.closest ? e.target.closest('[data-s],[data-go],[data-set],[data-pick],[data-visited],[data-review],[data-route-toggle]') : null;
    if (!t) return;
    if (t.hasAttribute('data-route-toggle')) {
      e.preventDefault(); e.stopPropagation();
      var rs = t.getAttribute('data-route-toggle');
      setInRoute(rs, !inRoute(rs));
      return;
    }
    if (t.hasAttribute('data-visited')) { e.preventDefault(); e.stopPropagation(); toggleVisited(t.getAttribute('data-visited')); return; }
    if (t.hasAttribute('data-review')) {
      e.preventDefault(); e.stopPropagation();
      var p = BY[t.getAttribute('data-review')]; if (p) openReviewForm(p);
      return;
    }
    if (t.hasAttribute('data-pick')) {
      setEnd(t.getAttribute('data-pick'), t.getAttribute('data-s'));
      $('exp' + t.getAttribute('data-pick') + 'list').classList.remove('on');
      return;
    }
    if (t.hasAttribute('data-s')) {
      e.preventDefault();
      var slug = t.getAttribute('data-s');
      var searchList = $('expqlist');
      if (searchList) searchList.classList.remove('on');
      open(slug);
      return;
    }
    if (t.hasAttribute('data-set')) { if (cur) setEnd(t.getAttribute('data-set'), cur); return; }
    if (t.hasAttribute('data-go')) { e.preventDefault(); e.stopPropagation(); open(t.getAttribute('data-go')); return; }
  });

  if (state.type) $('exptype').value = state.type;
  if (state.q) $('expq').value = state.q;
  renderList();
  route();
  suggestNear();

  /* A plan handed over from the AI assistant on another page:
     /map/?plan=slug1,slug2&days=2#planner — applied like a standard tour. */
  try {
    var qs = new URLSearchParams(location.search);
    var handed = (qs.get('plan') || '').split(',').map(function (s) { return s.trim(); }).filter(function (s) { return BY[s]; });
    if (handed.length) {
      window.FH_TRAVEL_EXPLORER.applyTour(handed, { days: Number(qs.get('days')) || 1 });
      var anchor = document.getElementById('planner');
      if (anchor) setTimeout(function () { anchor.scrollIntoView({ block: 'start' }); }, 50);
    }
  } catch (e) {}
})();
