(function () {
  'use strict';
  var auth = window.KQAuth;
  var $ = function (id) { return document.getElementById(id); };

  function alertBox(msg, type) {
    var el = $('globalAlert');
    el.className = 'alert ' + (type || 'error') + ' show';
    el.textContent = msg;
    el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }
  function money(n) { return 'GH₵ ' + Number(n || 0).toFixed(2); }
  function dateStr(s) {
    try { return new Date(s).toLocaleString('en-GH', { dateStyle: 'medium', timeStyle: 'short' }); }
    catch (_) { return s; }
  }

  function renderAddresses(addresses) {
    if (!addresses.length) {
      $('addressesList').innerHTML = '<p class="empty-state">No saved addresses yet. Add one for faster checkout.</p>';
      return;
    }
    $('addressesList').innerHTML = addresses.map(function (a) {
      return '<div class="order-card">' +
        '<div class="order-card-top"><strong>' + auth.escapeHtml(a.label) +
        (a.is_default ? ' <span class="badge paid">Default</span>' : '') + '</strong>' +
        '<button class="text-link" type="button" data-del-address="' + auth.escapeHtml(a.id) + '">Remove</button></div>' +
        '<div class="order-meta">' + auth.escapeHtml(a.recipient_name) + ' · ' + auth.escapeHtml(a.phone) + '</div>' +
        '<div>' + auth.escapeHtml(a.address) + ', ' + auth.escapeHtml(a.region) + ' Region</div>' +
        '</div>';
    }).join('');
    var btns = document.querySelectorAll('[data-del-address]');
    for (var i = 0; i < btns.length; i++) {
      btns[i].addEventListener('click', function () {
        var id = this.getAttribute('data-del-address');
        if (!confirm('Remove this saved address?')) return;
        auth.api('/api/account/addresses/' + encodeURIComponent(id), { method: 'DELETE' })
          .then(loadAddresses)
          .catch(function (e) { alertBox(e.message); });
      });
    }
  }

  function renderOrders(orders) {
    $('orderCount').textContent = orders.length + ' order' + (orders.length === 1 ? '' : 's');
    if (!orders.length) {
      $('ordersList').innerHTML = '<p class="empty-state">You have not placed any orders yet. <a href="index.html#shop">Browse dresses</a></p>';
      return;
    }
    $('ordersList').innerHTML = orders.map(function (o) {
      var items = (o.items || []).map(function (i) {
        return '<li><span>' + auth.escapeHtml(i.qty) + ' × ' + auth.escapeHtml(i.name) +
          ' (' + auth.escapeHtml(i.size) + ', ' + auth.escapeHtml(i.color) + ')</span><span>' + money(i.price * i.qty) + '</span></li>';
      }).join('');
      return '<div class="order-card">' +
        '<div class="order-card-top"><span class="order-id">' + auth.escapeHtml(o.id) + '</span>' +
        '<span class="badge ' + auth.escapeHtml(o.status) + '">' + auth.escapeHtml(o.status.replace('_', ' ')) + '</span></div>' +
        '<div class="order-meta">' + dateStr(o.created_at) + ' · ' + auth.escapeHtml(o.delivery_method) +
        ' · ' + auth.escapeHtml(o.region) + ' · Total <strong>' + money(o.total) + '</strong></div>' +
        '<ul class="order-items">' + items + '</ul>' +
        '</div>';
    }).join('');
  }

  async function loadAddresses() {
    var data = await auth.api('/api/account/addresses');
    renderAddresses(data.addresses);
  }
  async function loadOrders() {
    var data = await auth.api('/api/account/orders');
    renderOrders(data.orders);
  }

  $('signOutBtn').addEventListener('click', async function () {
    try { await auth.api('/api/auth/logout', { method: 'POST' }); } catch (_) {}
    location.href = 'login.html';
  });

  $('toggleAddressForm').addEventListener('click', function () {
    var form = $('addressForm');
    form.style.display = form.style.display === 'none' ? 'block' : 'none';
  });

  $('profileForm').addEventListener('submit', async function (e) {
    e.preventDefault();
    var btn = $('profileSubmit');
    btn.disabled = true;
    try {
      var data = await auth.api('/api/account/me', {
        method: 'PATCH',
        body: { name: $('profileName').value.trim(), phone: $('profilePhone').value.trim() }
      });
      $('greeting').textContent = 'Hello, ' + data.user.name.split(' ')[0];
      alertBox('Profile updated.', 'success');
    } catch (err) {
      alertBox(err.message);
    } finally {
      btn.disabled = false;
    }
  });

  $('addressForm').addEventListener('submit', async function (e) {
    e.preventDefault();
    var btn = $('addrSubmit');
    btn.disabled = true;
    try {
      await auth.api('/api/account/addresses', {
        method: 'POST',
        body: {
          label: $('addrLabel').value.trim(),
          name: $('addrName').value.trim(),
          phone: $('addrPhone').value.trim(),
          region: $('addrRegion').value,
          address: $('addrAddress').value.trim(),
          isDefault: $('addrDefault').checked
        }
      });
      $('addressForm').reset();
      $('addressForm').style.display = 'none';
      alertBox('Address saved.', 'success');
      await loadAddresses();
    } catch (err) {
      alertBox(err.message);
    } finally {
      btn.disabled = false;
    }
  });

  async function init() {
    try {
      var data = await auth.api('/api/auth/csrf');
      if (!data.user) { location.href = 'login.html'; return; }
      var u = data.user;
      $('accountContent').style.display = 'block';
      $('greeting').textContent = 'Hello, ' + u.name.split(' ')[0];
      $('profileName').value = u.name || '';
      $('profilePhone').value = u.phone || '';
      $('profileEmail').value = u.email || '';
      $('addrName').value = u.name || '';
      $('addrPhone').value = u.phone || '';
      var secBadge = $('securityBadge');
      secBadge.textContent = u.twoFactorEnabled ? '2FA enabled' : '2FA off · Enable in Security';
      secBadge.className = u.twoFactorEnabled ? 'badge paid' : 'badge pending';

      if (u.role === 'admin') {
        var adminLink = document.createElement('a');
        adminLink.className = 'account-link';
        adminLink.href = 'admin.html';
        adminLink.textContent = 'Admin dashboard';
        document.querySelector('.auth-header-inner .header-actions').prepend(adminLink);
      }
      await Promise.all([loadAddresses(), loadOrders()]);
    } catch (err) {
      alertBox(err.message || 'Could not load your account.');
    }
  }
  init();
})();
