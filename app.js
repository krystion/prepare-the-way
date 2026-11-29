(function () {
  'use strict';
  var ERAS = ['Patristic', 'Medieval', 'Early modern', 'Modern'];
  var ERA_SPAN = {'Patristic': 'c. 100–750', 'Medieval': '750–1500', 'Early modern': '1500–1800', 'Modern': '1800–today'};
  var D = {};
  var state = {era: {}, mode: 'all', q: ''};
  var $main = document.getElementById('main');

  function ek(era) { return era === 'Early modern' ? 'Early' : era; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]; }); }
  function hl(s) {
    var t = esc(s);
    if (!state.q) return t;
    var q = state.q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return t.replace(new RegExp('(' + q + ')', 'gi'), '<mark>$1</mark>');
  }
  function reading(id) { return D.readings.readings.filter(function (r) { return r.id === id; })[0]; }
  function refLabel(r, v) { var R = reading(r); return R.ref.split(':')[0] + ':' + v; }
  function author(e) { return D.authors[e.author]; }
  function yearLabel(y) { return y < 1000 ? 'c. ' + y : String(y); }
  function centuryOf(y) { return Math.floor((y - 1) / 100) + 1; }
  function ordinal(n) { var s = ['th', 'st', 'nd', 'rd'], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); }
  function yr(e) { return e.year || author(e).year; }
  function byYear(a, b) { return yr(a) - yr(b); }

  function load(name) { return fetch('data/' + name + '.json').then(function (r) { return r.json(); }); }

  Promise.all(['readings', 'commentary', 'authors', 'sources', 'threads', 'verification'].map(load)).then(function (res) {
    D.readings = res[0]; D.entries = res[1]; D.authors = res[2]; D.sources = res[3]; D.threads = res[4]; D.ver = res[5];
    D.byId = {};
    D.entries.forEach(function (e) { D.byId[e.id] = e; });
    stats();
    window.addEventListener('hashchange', route);
    document.getElementById('q').addEventListener('input', function (ev) {
      state.q = ev.target.value.trim();
      if (state.q.length > 1) { if (location.hash.indexOf('#/search') !== 0) location.hash = '#/search'; else route(); }
      else if (location.hash.indexOf('#/search') === 0) location.hash = '#/readings';
    });
    route();
  }).catch(function (err) {
    $main.innerHTML = '<p class="empty">Could not load the data files (' + esc(err) + ').</p>';
  });

  function stats() {
    var years = D.entries.map(yr);
    var voices = {};
    D.entries.forEach(function (e) { voices[e.author] = 1; });
    var c = D.ver.counts || {};
    var verified = (c.exact || 0) + (c.ocr || 0);
    var items = [
      [D.entries.length, 'commentary entries'],
      [Object.keys(voices).length, 'Catholic voices'],
      ['AD ' + Math.min.apply(null, years) + '–' + Math.max.apply(null, years), ''],
      [verified + '/' + D.entries.filter(function (e) { return e.mode === 'quote'; }).length, 'quotations checked against their sources']
    ];
    document.getElementById('stats').innerHTML = items.map(function (i) { return '<span class="stat"><b>' + i[0] + '</b> ' + i[1] + '</span>'; }).join(' ');
  }

  function setTab(view) {
    Array.prototype.forEach.call(document.querySelectorAll('.tabs a'), function (a) {
      a.classList.toggle('on', a.getAttribute('data-view') === view);
      if (a.getAttribute('data-view') === view) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
  }

  function route() {
    var parts = (location.hash || '#/readings').replace(/^#\/?/, '').split('/');
    var view = parts[0] || 'readings';
    setTab(view);
    if (view === 'readings') viewReadings(parts[1] || 'isa', parts[2]);
    else if (view === 'threads') viewThreads(parts[1]);
    else if (view === 'timeline') viewTimeline();
    else if (view === 'compare') viewCompare(parts[1], parts[2]);
    else if (view === 'voices') viewVoices(parts[1]);
    else if (view === 'sources') viewSources();
    else if (view === 'search') viewSearch();
    else viewReadings('isa');
  }

  function entriesFor(r, v) {
    return D.entries.filter(function (e) {
      return e.refs.some(function (x) { return x[0] === r && (v === undefined || x[1] === v); });
    }).sort(byYear);
  }

  function verBadge(e) {
    if (e.mode !== 'quote') return '<span class="badge s" title="Paraphrase in our own words; follow the link for the original">Summary</span>';
    var v = (D.ver.entries || {})[e.id] || {};
    var q = '<span class="badge q" title="Words of the author in a public-domain translation">Direct quotation</span>';
    if (v.status === 'exact') return q + '<span class="badge v" title="Every quoted segment was found letter-for-letter in the linked source text">verified</span>';
    if (v.status === 'ocr') return q + '<span class="badge v" title="Matched against an OCR scan of the printed book (similarity ' + Math.round(v.min_score * 1000) / 10 + '%)">verified against a scan</span>';
    return q;
  }

  function card(e, opts) {
    opts = opts || {};
    var a = author(e), s = D.sources[e.source];
    var link = s.page || s.url;
    var xr = e.refs.filter(function (x) { return !(opts.r === x[0] && opts.v === x[1]); }).map(function (x) {
      return '<a href="#/readings/' + x[0] + '/' + x[1] + '">' + esc(refLabel(x[0], x[1])) + '</a>';
    }).join('');
    var body = e.mode === 'quote'
      ? '<blockquote class="quote">' + hl(e.text) + '</blockquote>'
      : '<p class="summary">' + hl(e.text) + '</p>';
    return '<article class="card e-' + ek(a.era) + '" id="c-' + e.id + '">' +
      '<div class="who"><a class="name" href="#/voices/' + e.author + '">' + esc(a.name) + '</a>' +
      '<span class="life">' + esc(a.life) + '</span><span class="era era-' + ek(a.era) + '">' + esc(a.era) + '</span>' +
      '<span class="badges">' + verBadge(e) + '</span></div>' + body +
      (e.note ? '<p class="note"><b>Editor\'s note:</b> ' + hl(e.note) + '</p>' : '') +
      '<p class="cite">' + esc(e.locus) + (e.via ? ' · via ' + esc(e.via) : '') +
      ' · <a href="' + esc(link) + '" target="_blank" rel="noopener">source</a>' +
      (xr ? '<span class="xrefs">Also on ' + xr + '</span>' : '') + '</p></article>';
  }

  function eraFilters() {
    var on = function (k) { return state.era[k] ? ' on' : ''; };
    return '<div class="filters" role="group" aria-label="Filter by period">' +
      ERAS.map(function (er) { return '<button class="chip' + on(er) + '" data-era="' + er + '" aria-pressed="' + !!state.era[er] + '">' + er + '</button>'; }).join('') +
      '<button class="chip' + (state.mode === 'quote' ? ' on' : '') + '" data-mode="quote" aria-pressed="' + (state.mode === 'quote') + '">Quotations only</button>' +
      '<button class="chip' + (state.mode === 'summary' ? ' on' : '') + '" data-mode="summary" aria-pressed="' + (state.mode === 'summary') + '">Summaries only</button></div>';
  }
  function applyFilters(list) {
    var anyEra = ERAS.some(function (k) { return state.era[k]; });
    return list.filter(function (e) {
      if (anyEra && !state.era[author(e).era]) return false;
      if (state.mode !== 'all' && e.mode !== state.mode) return false;
      return true;
    });
  }
  function wireFilters(rerender) {
    Array.prototype.forEach.call($main.querySelectorAll('[data-era]'), function (b) {
      b.onclick = function () { var k = b.getAttribute('data-era'); state.era[k] = !state.era[k]; rerender(); };
    });
    Array.prototype.forEach.call($main.querySelectorAll('[data-mode]'), function (b) {
      b.onclick = function () { var m = b.getAttribute('data-mode'); state.mode = state.mode === m ? 'all' : m; rerender(); };
    });
  }

  function viewReadings(rid, vstr) {
    var R = reading(rid) || reading('isa');
    var v = vstr === 'all' ? 'all' : (vstr ? parseInt(vstr, 10) : R.verses[0].n);
    var picker = '<div class="reading-picker">' + D.readings.readings.map(function (x) {
      var n = entriesFor(x.id).length;
      return '<button class="rp' + (x.id === R.id ? ' on' : '') + '" data-r="' + x.id + '"><small>' + esc(x.label) + '</small><b>' + esc(x.ref) + '</b><span>' + n + ' entries</span></button>';
    }).join('') + '</div>';
    var verses = '<div class="verses" aria-label="Verses"><div class="vhead"><span>' + esc(R.ref) + (R.douay !== R.ref ? ' (Douay ' + esc(R.douay.replace(/^.* /, '')) + ')' : '') + '</span><a href="#/readings/' + R.id + '/all">all</a></div>' +
      R.verses.map(function (x) {
        var es = entriesFor(R.id, x.n);
        return '<button class="verse' + (x.n === v ? ' on' : '') + '" data-v="' + x.n + '"><sup>' + x.n + '</sup>' + esc(x.t) +
          '<span class="dots" aria-label="' + es.length + ' comments">' + es.map(function (e) { return '<i class="dot d-' + ek(author(e).era) + '" title="' + esc(author(e).name) + '"></i>'; }).join('') + '</span></button>';
      }).join('') + '</div>';
    function panel() {
      var list, head;
      if (v === 'all') {
        list = [];
        R.verses.forEach(function (x) { entriesFor(R.id, x.n).forEach(function (e) { if (list.indexOf(e) < 0) list.push(e); }); });
        head = '<h2>' + esc(R.ref) + ': all commentary</h2>';
      } else {
        list = entriesFor(R.id, v);
        var vt = R.verses.filter(function (x) { return x.n === v; })[0];
        head = '<h2>' + esc(refLabel(R.id, v)) + '</h2><p class="vtext">' + esc(vt ? vt.t : '') + '</p>';
      }
      var f = applyFilters(list);
      return '<div class="panel-head"><div>' + head + '</div><button class="btn" onclick="window.print()">Print this page</button></div>' + eraFilters() +
        '<p class="sub ui" style="font-size:16px;margin:8px 0 4px">' + f.length + ' of ' + list.length + ' entries, oldest first' + (R.refrain ? ' · <span class="resp">℟.</span>' + esc(R.refrain) : '') + '</p>' +
        '<div class="cards">' + (f.length ? f.map(function (e) { return card(e, {r: R.id, v: v}); }).join('') : '<p class="empty">No entries match these filters.</p>') + '</div>';
    }
    $main.innerHTML = picker + '<div class="layout">' + verses + '<section id="panel" aria-live="polite">' + panel() + '</section></div>';
    var rer = function () { document.getElementById('panel').innerHTML = panel(); wireFilters(rer); };
    wireFilters(rer);
    Array.prototype.forEach.call($main.querySelectorAll('.rp'), function (b) { b.onclick = function () { location.hash = '#/readings/' + b.getAttribute('data-r'); }; });
    Array.prototype.forEach.call($main.querySelectorAll('.verse'), function (b) {
      b.onclick = function () {
        location.hash = '#/readings/' + R.id + '/' + b.getAttribute('data-v');
        if (window.innerWidth < 900) setTimeout(function () { document.getElementById('panel').scrollIntoView({behavior: 'smooth'}); }, 50);
      };
    });
  }

  function viewThreads(tid) {
    var list = D.threads.filter(function (t) { return !tid || t.id === tid; });
    $main.innerHTML = '<h2>Threads across the centuries</h2><p class="sub">Ten themes that run through this Sunday\'s readings, each followed from its earliest witness to the most recent. Introductions are our interpretation; the cards are the authors\' own words or clearly marked summaries.</p>' +
      (tid ? '<p><a href="#/threads">← all threads</a></p>' : '') +
      '<div class="threads">' + list.map(function (t) {
        var es = t.entries.map(function (id) { return D.byId[id]; }).filter(Boolean).sort(byYear);
        var html = '', p = null;
        es.forEach(function (e) {
          var y = yr(e);
          if (p !== null && y - p > 0) html += '<div class="link"><div></div><div class="gap">… ' + (y - p) + ' years later …</div></div>';
          html += '<div class="link"><div class="yr">' + yearLabel(y) + '</div><div>' + card(e) + '</div></div>';
          p = y;
        });
        return '<section class="thread" id="t-' + t.id + '"><div class="refs">' + esc(t.refs) + '</div><h3><a href="#/threads/' + t.id + '" style="color:inherit;text-decoration:none">' + esc(t.title) + '</a></h3>' +
          '<p class="interp">' + esc(t.intro) + '</p><div class="chain">' + html + '</div></section>';
      }).join('') + '</div>';
  }

  function viewTimeline() {
    var byC = {};
    Object.keys(D.authors).forEach(function (k) {
      var a = D.authors[k];
      var es = D.entries.filter(function (e) { return e.author === k; });
      if (!es.length) return;
      var c = centuryOf(a.year);
      (byC[c] = byC[c] || []).push({k: k, a: a, es: es});
    });
    var cs = Object.keys(byC).map(Number).sort(function (a, b) { return a - b; });
    $main.innerHTML = '<h2>Timeline of voices</h2><p class="sub">Every author in the collection, placed by the approximate date of the work quoted. Bars show how many of their entries touch each reading.</p>' +
      '<div class="legend"><span><i class="b-isa"></i>Isaiah 40</span><span><i class="b-ps"></i>Psalm 85</span><span><i class="b-pet"></i>2 Peter 3</span><span><i class="b-mark"></i>Mark 1</span></div>' +
      '<div class="timeline">' + cs.map(function (c) {
        var era = byC[c][0].a.era;
        return '<div class="century"><div><h3>' + ordinal(c) + ' century</h3><span class="era era-' + ek(era) + '">' + esc(era) + '</span></div><div class="tl-voices">' +
          byC[c].sort(function (x, y) { return x.a.year - y.a.year; }).map(function (o) {
            var counts = {isa: 0, ps: 0, pet: 0, mark: 0};
            o.es.forEach(function (e) { var seen = {}; e.refs.forEach(function (r) { if (!seen[r[0]]) { counts[r[0]]++; seen[r[0]] = 1; } }); });
            var bars = Object.keys(counts).filter(function (k) { return counts[k]; }).map(function (k) { return '<span class="bar b-' + k + '" style="width:' + (counts[k] * 12) + 'px" title="' + counts[k] + '"></span>'; }).join('');
            return '<button class="tl-voice" data-a="' + o.k + '"><b>' + esc(o.a.name) + '</b>' + yearLabel(o.a.year) + ' · ' + o.es.length + ' entr' + (o.es.length === 1 ? 'y' : 'ies') + '<span class="bars">' + bars + '</span></button>';
          }).join('') + '</div></div>';
      }).join('') + '</div>';
    Array.prototype.forEach.call($main.querySelectorAll('.tl-voice'), function (b) { b.onclick = function () { location.hash = '#/voices/' + b.getAttribute('data-a'); }; });
  }

  function viewCompare(rid, vstr) {
    var opts = [];
    D.readings.readings.forEach(function (R) { R.verses.forEach(function (x) { if (entriesFor(R.id, x.n).length) opts.push([R.id, x.n, refLabel(R.id, x.n)]); }); });
    var cur = opts.filter(function (o) { return o[0] === rid && String(o[1]) === vstr; })[0] || opts.filter(function (o) { return o[0] === 'mark' && o[1] === 3; })[0];
    var R = reading(cur[0]);
    var vt = R.verses.filter(function (x) { return x.n === cur[1]; })[0];
    var es = entriesFor(cur[0], cur[1]);
    $main.innerHTML = '<h2>Side by side</h2><p class="sub">The same verse read in four periods of the Church\'s history.</p>' +
      '<div class="compare-controls"><label class="ui" for="cmp">Verse</label><select id="cmp">' + opts.map(function (o) {
        return '<option value="' + o[0] + '/' + o[1] + '"' + (o === cur ? ' selected' : '') + '>' + esc(o[2]) + ' (' + entriesFor(o[0], o[1]).length + ')</option>';
      }).join('') + '</select></div><p class="vtext">' + esc(vt.t) + '</p><div class="cols">' + ERAS.map(function (er) {
        var l = es.filter(function (e) { return author(e).era === er; });
        return '<div class="col"><h3 class="era-' + ek(er) + '" style="background:none">' + er + ' <span style="font-weight:400;color:var(--muted)">' + ERA_SPAN[er] + '</span></h3>' +
          (l.length ? l.map(function (e) { return card(e, {r: cur[0], v: cur[1]}); }).join('') : '<p class="empty">No entry from this period for this verse.</p>') + '</div>';
      }).join('') + '</div>';
    document.getElementById('cmp').onchange = function (ev) { location.hash = '#/compare/' + ev.target.value; };
  }

  function viewVoices(aid) {
    if (aid && D.authors[aid]) {
      var a = D.authors[aid];
      var es = D.entries.filter(function (e) { return e.author === aid; });
      $main.innerHTML = '<p><a href="#/voices">← all voices</a></p><h2>' + esc(a.name) + '</h2><p class="sub ui">' + esc(a.life) + ' · ' + esc(a.role) + ' · <span class="era era-' + ek(a.era) + '">' + esc(a.era) + '</span></p>' +
        '<p class="prose">' + esc(a.bio) + '</p><div class="cards">' + es.map(function (e) { return card(e); }).join('') + '</div>';
      return;
    }
    var keys = Object.keys(D.authors).filter(function (k) { return D.entries.some(function (e) { return e.author === k; }); });
    $main.innerHTML = '<h2>Voices</h2><p class="sub">' + keys.length + ' authors, oldest first. Saints and Doctors of the Church stand beside commentators who were never canonized; each card says which.</p><div class="voices">' +
      keys.map(function (k) {
        var a = D.authors[k], n = D.entries.filter(function (e) { return e.author === k; }).length;
        return '<button class="vcard" data-a="' + k + '"><span class="era era-' + ek(a.era) + '">' + esc(a.era) + '</span><h3 style="margin-top:6px">' + esc(a.name) + '</h3><span class="ui" style="font-size:15.5px;font-style:italic;color:var(--muted)">' + esc(a.life) + ' · ' + n + ' entr' + (n === 1 ? 'y' : 'ies') + '</span><p>' + esc(a.role) + '</p></button>';
      }).join('') + '</div>';
    Array.prototype.forEach.call($main.querySelectorAll('.vcard'), function (b) { b.onclick = function () { location.hash = '#/voices/' + b.getAttribute('data-a'); }; });
  }

  function viewSearch() {
    var q = state.q.toLowerCase();
    var es = D.entries.filter(function (e) {
      var a = author(e);
      return (e.text + ' ' + (e.note || '') + ' ' + a.name + ' ' + e.locus).toLowerCase().indexOf(q) >= 0;
    }).sort(byYear);
    $main.innerHTML = '<h2>Search: “' + esc(state.q) + '”</h2><p class="sub">' + es.length + ' entries</p><div class="cards">' + es.map(function (e) { return card(e); }).join('') + '</div>';
  }

  function viewSources() {
    var used = {};
    D.entries.forEach(function (e) { used[e.source] = (used[e.source] || 0) + 1; });
    var v = D.ver, c = v.counts || {};
    var rows = Object.keys(D.sources).map(function (k) {
      var s = D.sources[k], st = (v.sources || {})[k];
      var status = s.kind === 'summary' ? 'summarised (not quoted)' : (st && st.ok ? '<span class="ok">fetched</span>' : '<span class="bad">unreachable</span>');
      return '<tr><td>' + esc(s.cite) + '</td><td><a href="' + esc(s.page || s.url) + '" target="_blank" rel="noopener">link</a></td><td>' + (used[k] || 0) + '</td><td>' + status + '</td></tr>';
    }).join('');
    var rv = v.readings || {};
    $main.innerHTML = '<div class="prose"><h2>Sources &amp; method</h2>' +
      '<p>This site gathers commentary on the four readings of the Second Sunday of Advent, Year B (6 December 2026): Isaiah 40:1-5, 9-11; Psalm 85:9-14; 2 Peter 3:8-14; Mark 1:1-8. Commentary did not have to be written for Advent; it had to shed light on these verses.</p>' +
      '<h3>Three kinds of text, always labelled</h3><ul>' +
      '<li><b>Direct quotation</b>: the author\'s words in a public-domain English translation, unchanged except for omissions marked “…”. Every quotation links to an online copy of that translation.</li>' +
      '<li><b>Summary</b>: our paraphrase, used for modern papal texts, which are still under copyright (Libreria Editrice Vaticana). Read the full text at the vatican.va link on each card.</li>' +
      '<li><b>Editor\'s note / interpretation</b>: context and connections we add, such as the thread introductions. They are never presented as the author\'s words.</li></ul>' +
      '<h3>How quotations are checked</h3><p>A script (<code>tools/verify.py</code>) downloads every source, reduces both the source and our quotation to plain lowercase letters, and looks for each quoted segment. Scans of printed books (Bellarmine, Lapide, Bernard, and the Luke volume of the Catena) contain OCR errors, so for those sources a segment may also pass at 96% or higher letter similarity; such entries are marked “verified (scan)”. The Bible text is checked the same way against Haydock\'s Douay-Rheims. Anyone can re-run it with <code>python3 tools/verify.py</code> (Python standard library only).</p>' +
      '<p class="ui" style="font-size:16.5px"><b>Last check:</b> ' + esc(v.generated || 'n/a') + ' · exact: ' + (c.exact || 0) + ' · scan-matched: ' + (c.ocr || 0) + ' · failed: ' + (c.failed || 0) + ' · summaries: ' + (c.summary || 0) +
      ' · Bible verses matched: ' + Object.keys(rv).map(function (k) { return rv[k].matched + '/' + rv[k].verses; }).join(', ') + '</p>' +
      '<h3>Things to know</h3><ul>' +
      '<li>Many patristic texts come through Thomas Aquinas\'s <i>Catena Aurea</i> (1262-1264), where Aquinas sometimes abridges or paraphrases. Attributions follow the Catena, including works now known to be by other authors: “Pseudo-Jerome” (a 7th-century commentary on Mark) and Victor of Antioch, whom Aquinas quotes as Chrysostom.</li>' +
      '<li>Haydock\'s 1859 commentary is a compilation; the names in brackets inside its notes are the commentators Haydock quotes. We list the entry under the main named source.</li>' +
      '<li>Origen and Clement of Alexandria are early Church writers, not canonized saints. Theophylact was a Byzantine archbishop after 1054. Newman preached these sermons as an Anglican, before he became a Catholic in 1845.</li>' +
      '<li>Translations are 19th- and early 20th-century English and keep their wording (e.g. “shew”, “penance”).</li>' +
      '<li>The Psalm is numbered 85 in the Lectionary and 84 in the Douay/Vulgate; verse numbers here follow the Lectionary.</li></ul>' +
      '<h3>Bibliography</h3></div><div style="overflow-x:auto"><table><thead><tr><th>Source</th><th>Online</th><th>Entries</th><th>Status</th></tr></thead><tbody>' + rows + '</tbody></table></div>' +
      '<div class="prose"><h3>Data</h3><p>Everything is in plain JSON: <a href="data/commentary.json">commentary</a>, <a href="data/authors.json">authors</a>, <a href="data/sources.json">sources</a>, <a href="data/readings.json">readings</a>, <a href="data/threads.json">threads</a>, <a href="data/verification.json">verification report</a>. Code and data: <a href="https://github.com/krystion/prepare-the-way">github.com/krystion/prepare-the-way</a>.</p></div>';
  }
})();
