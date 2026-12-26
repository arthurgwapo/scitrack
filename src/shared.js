/* SCI-TRACK shared edition: signs in with Clerk and reads and writes through /api.
   It hands app.js a store shaped like the live data store it already knows. */
var SCI_SHARED = (function () {
  'use strict';
  var REFRESH_MS = 30000;
  var clerk = null;

  var edition = {
    id: 'shared', name: 'Shared', tag: 'Shared', prefKey: 'scitrack.ui.shared.v1', learnedCompetencies: true,
    period: { name: 'Term', lower: 'term', plural: 'terms', short: 'T', count: 3 },
    footer: 'SCI-TRACK shared version · a prototype · not an official DepEd system',
    about: [
      'Results are saved to one shared database. You see only what your role allows.',
      'Don\'t enter learner names or other personal information.',
      'MPS is pooled: total correct answers divided by total possible answers, across every learner who took the test. Descriptors follow DepEd\'s seven mastery levels (96–100 Mastered down to 0–4 Absolutely No Mastery).',
      'This is a prototype. It is not an official DepEd system.'
    ]
  };

  function screen(title, text, signedIn) {
    var main = document.getElementById('main');
    main.innerHTML = '<div class="card"><div class="empty"><h2></h2><p></p><div id="signIn"></div></div></div>';
    main.querySelector('h2').textContent = title;
    main.querySelector('p').textContent = text;
    if (signedIn) {
      var out = document.createElement('button');
      out.type = 'button'; out.className = 'btn-ghost'; out.textContent = 'Sign out';
      out.addEventListener('click', signOut);
      main.querySelector('.empty').appendChild(out);
    }
  }

  function loadScript(src, key) {
    return new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = src; s.crossOrigin = 'anonymous';
      if (key) s.setAttribute('data-clerk-publishable-key', key);
      s.onload = resolve;
      s.onerror = function () { reject(new Error('Sign-in could not load. Check your connection and reload.')); };
      document.head.appendChild(s);
    });
  }

  async function signOut() { await clerk.signOut(); location.reload(); }

  async function call(method, path, body) {
    var token = await clerk.session.getToken();
    var res = await fetch(path, { method: method, headers: { authorization: 'Bearer ' + token }, body: body && JSON.stringify(body) });
    var out = await res.json().catch(function () { return {}; });
    if (!res.ok) {
      var err = new Error(out.error || Object.values(out.errors || {})[0] || 'Could not reach the server.');
      err.status = res.status;
      throw err;
    }
    return out;
  }

  var resultId = function (r) { return 'R_' + r.class_id + '_' + r.sy + '_T' + r.quarter; };

  function store(roleLabels) {
    var listeners = {}, rows = { schools: [], teachers: [], classes: [], results: [] }, seen = {};
    var chain = Promise.resolve(), queued = null;

    async function load() {
      var got = await call('GET', '/api/records');
      got.results.forEach(function (r) { r.id = resultId(r); r.encoded_by = roleLabels[r.encoded_by] || ''; });
      rows = got;
      Object.keys(listeners).forEach(emit);
    }
    function emit(name) {
      var text = JSON.stringify(rows[name]);
      if (seen[name] === text) return; // unchanged: don't redraw the screen
      seen[name] = text;
      listeners[name].next({ docs: rows[name].map(function (r) { return { id: r.id, data: function () { return r; } }; }) });
    }
    // One load at a time; a call made during a load gets a fresh one after it.
    function refresh() {
      if (!queued) queued = chain = chain.catch(function () {}).then(function () { queued = null; return load(); });
      return queued;
    }
    var later = function () { if (!document.hidden) refresh().catch(function () { /* try again next time */ }); };
    setInterval(later, REFRESH_MS);
    document.addEventListener('visibilitychange', later);

    async function write(name, id, doc) {
      if (name === 'results') {
        if (doc) await call('PUT', '/api/results', { class_id: doc.class_id, sy: doc.sy, quarter: doc.quarter, items: doc.items, takers: doc.takers, mean: doc.mean, lmc: doc.lmc });
        else {
          var r = rows.results.find(function (x) { return x.id === id; });
          if (!r) return;
          await call('DELETE', '/api/results?' + new URLSearchParams({ class_id: r.class_id, sy: r.sy, quarter: r.quarter }));
        }
      } else {
        var body = doc && Object.assign({}, doc);
        if (body && name === 'classes') {
          body.grade = Number(body.grade);
          body.learners = Number(body.learners) || null;
        }
        await call(doc ? 'PUT' : 'DELETE', '/api/' + name + '/' + encodeURIComponent(id), body);
      }
      await refresh().catch(function () { /* saved; the next refresh shows it */ });
    }

    return {
      collection: function (name) {
        return {
          onSnapshot: function (next, error) {
            listeners[name] = { next: next };
            refresh().then(function () { emit(name); }, error);
            return function () { delete listeners[name]; };
          },
          doc: function (id) {
            return { set: function (doc) { return write(name, id, doc); }, delete: function () { return write(name, id, null); } };
          }
        };
      },
      // No shared settings yet: the app uses the period from today's date and a 75% target.
      doc: function () { return { onSnapshot: function (next) { next({ exists: false }); return function () {}; } }; }
    };
  }

  // Resolves once an invited person is signed in; otherwise leaves the sign-in or refusal screen up.
  async function start(roleLabels) {
    var never = new Promise(function () {});
    try {
      var config = await (await fetch('/api/config')).json();
      var key = config.clerkPublishableKey;
      var host = atob(key.split('_')[2]).replace(/\$$/, '');
      await loadScript('https://' + host + '/npm/@clerk/ui@1/dist/ui.browser.js');
      await loadScript('https://' + host + '/npm/@clerk/clerk-js@6/dist/clerk.browser.js', key);
      clerk = window.Clerk;
      await clerk.load({ ui: { ClerkUI: window.__internal_ClerkUICtor } });
      if (!clerk.user) {
        screen('Sign in to SCI-TRACK', 'Use the email address you were invited with.');
        clerk.addListener(function (state) { if (state.user) location.reload(); });
        clerk.mountSignIn(document.getElementById('signIn'));
        return never;
      }
      var me = await call('GET', '/api/me');
      return { db: store(roleLabels), me: me };
    } catch (err) {
      if (err.status === 403) screen('No access yet', err.message, true);
      else screen('SCI-TRACK could not start', err.message || 'Reload the page to try again.', !!(clerk && clerk.user));
      return never;
    }
  }

  return { edition: edition, start: start, signOut: signOut };
})();
