/* Shared secure API client (CSRF + credentials) for Empire Homes and Beddings pages. */
(function () {
  'use strict';

  var csrfToken = null;
  var csrfPromise = null;

  function apiBase() {
    return (window.KQ_API_URL || '').replace(/\/+$/, '');
  }

  async function fetchCsrf(force) {
    if (!force && csrfToken) return csrfToken;
    if (csrfPromise) return csrfPromise;
    csrfPromise = fetch(apiBase() + '/api/auth/csrf', {
      credentials: 'include',
      cache: 'no-store'
    })
      .then(function (r) {
        if (!r.ok) throw new Error('Could not connect to the security server.');
        return r.json();
      })
      .then(function (data) {
        csrfToken = data.csrfToken;
        return data;
      })
      .finally(function () { csrfPromise = null; });
    return csrfPromise;
  }

  async function request(path, options) {
    options = options || {};
    var method = (options.method || 'GET').toUpperCase();
    var body = options.body;
    var headers = Object.assign({ Accept: 'application/json' }, options.headers || {});
    if (body != null && typeof body !== 'string') {
      headers['Content-Type'] = 'application/json';
      body = JSON.stringify(body);
    }
    if (!['GET', 'HEAD', 'OPTIONS'].includes(method)) {
      var info = await fetchCsrf(method === 'POST' && path === '/api/auth/logout' ? true : false);
      headers['X-CSRF-Token'] = info.csrfToken;
    }

    var res = await fetch(apiBase() + path, {
      method: method,
      headers: headers,
      body: body,
      credentials: 'include',
      cache: 'no-store'
    });
    var data = {};
    try { data = await res.json(); } catch (_) {}

    // Retry once if CSRF token expired
    if (res.status === 403 && data.error && /Security token/i.test(data.error) && !options._retried) {
      csrfToken = null;
      return request(path, Object.assign({}, options, { _retried: true }));
    }
    if (!res.ok) {
      var err = new Error(data.error || 'Request failed (' + res.status + ').');
      err.status = res.status;
      err.data = data;
      throw err;
    }
    return data;
  }

  function escapeHtml(str) {
    return String(str == null ? '' : str).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  async function refreshHeaderAuth() {
    var slot = document.getElementById('accountNavSlot');
    if (!slot) return;
    try {
      var data = await request('/api/auth/csrf');
      var user = data.user;
      if (user) {
        var link = user.role === 'admin' ? 'admin.html' : 'account.html';
        var label = user.role === 'admin' ? 'Admin' : 'My Account';
        slot.innerHTML = '<a class="account-link" href="' + link + '">' + escapeHtml(label) + '</a>' +
          '<button class="account-link account-logout" type="button" id="headerLogoutBtn">Sign out</button>';
        var btn = document.getElementById('headerLogoutBtn');
        if (btn) btn.addEventListener('click', function () {
          request('/api/auth/logout', { method: 'POST' }).finally(function () { location.reload(); });
        });
      } else {
        slot.innerHTML = '<a class="account-link" href="login.html">Sign in / Register</a>';
      }
    } catch (_) {
      slot.innerHTML = '<a class="account-link" href="login.html">Sign in / Register</a>';
    }
  }

  window.KQAuth = {
    api: request,
    csrf: fetchCsrf,
    escapeHtml: escapeHtml,
    refreshHeaderAuth: refreshHeaderAuth
  };
})();
