(function () {
  'use strict';
  var auth = window.KQAuth;
  var $ = function (id) { return document.getElementById(id); };
  var STATUS_OPTIONS = ['pending', 'awaiting_verification', 'paid', 'processing', 'shipped', 'delivered', 'cancelled', 'failed'];

  function alertBox(msg, type) {
    var el = $('globalAlert');
    el.className = 'alert ' + (type || 'error') + ' show';
    el.textContent = msg;
  }
  function money(n) { return 'GH₵ ' + Number(n || 0).toFixed(2); }
  function dateStr(s) {
    try { return new Date(s).toLocaleString('en-GH', { dateStyle: 'short', timeStyle: 'short' }); }
    catch (_) { return s; }
  }

  async function loadOrders() {
    var status = $('statusFilter').value;
    var data = await auth.api('/api/admin/orders' + (status ? '?status=' + encodeURIComponent(status) : ''));
    if (!data.orders.length) {
      $('ordersContainer').innerHTML = '<p class="empty-state">No orders found.</p>';
      return;
    }
    var rows = data.orders.map(function (o) {
      var items = (o.items || []).map(function (i) {
        return auth.escapeHtml(i.qty + '× ' + i.name + ' (' + i.size + ', ' + i.color + ')');
      }).join('<br>');
      var opts = STATUS_OPTIONS.map(function (s) {
        return '<option value="' + s + '"' + (o.status === s ? ' selected' : '') + '>' + s.replace('_', ' ') + '</option>';
      }).join('');
      return '<tr>' +
        '<td><strong>' + auth.escapeHtml(o.id) + '</strong><br><span class="order-meta">' + dateStr(o.created_at) + '</span></td>' +
        '<td>' + auth.escapeHtml(o.customer_name) + '<br><span class="order-meta">' + auth.escapeHtml(o.customer_phone) + '<br>' + auth.escapeHtml(o.customer_email) + '</span></td>' +
        '<td>' + items + '</td>' +
        '<td>' + money(o.total) + '<br><span class="order-meta">' + auth.escapeHtml(o.momo_network) + '</span></td>' +
        '<td>' + auth.escapeHtml(o.region) + '<br><span class="order-meta">' + auth.escapeHtml(o.address) + '</span></td>' +
        '<td><select data-order-status="' + auth.escapeHtml(o.id) + '" class="account-link" style="padding:6px 8px">' + opts + '</select></td>' +
        '</tr>';
    }).join('');
    $('ordersContainer').innerHTML = '<div class="table-scroll"><table class="data-table"><thead><tr>' +
      '<th>Order</th><th>Customer</th><th>Items</th><th>Total</th><th>Delivery</th><th>Status</th>' +
      '</tr></thead><tbody>' + rows + '</tbody></table></div>';
    var selects = document.querySelectorAll('[data-order-status]');
    for (var i = 0; i < selects.length; i++) {
      selects[i].addEventListener('change', function () {
        var id = this.getAttribute('data-order-status');
        var status = this.value;
        auth.api('/api/admin/orders/' + encodeURIComponent(id) + '/status', { method: 'PATCH', body: { status: status } })
          .then(function () { alertBox('Order ' + id + ' set to ' + status.replace('_', ' '), 'success'); })
          .catch(function (e) { alertBox(e.message); loadOrders(); });
      });
    }
  }

  function resetProductForm() {
    $('prodEditMode').value = 'new';
    $('productForm').reset();
    $('prodId').disabled = false;
    $('prodSubmit').textContent = 'Save dress';
  }

  async function loadProducts() {
    var data = await auth.api('/api/admin/products');
    $('productsContainer').innerHTML = '<table class="data-table"><thead><tr>' +
      '<th>ID</th><th>Product</th><th>Category</th><th>Price</th><th>Actions</th></tr></thead><tbody>' +
      data.products.map(function (p) {
        return '<tr><td>' + auth.escapeHtml(p.id) + '</td><td><strong>' + auth.escapeHtml(p.name) + '</strong>' +
          '<br><span class="order-meta">' + auth.escapeHtml((p.sizes || []).join(', ')) + '</span></td>' +
          '<td>' + auth.escapeHtml(p.category) + '</td><td>' + money(p.price) + '</td>' +
          '<td><button class="text-link" type="button" data-edit-prod="' + auth.escapeHtml(p.id) + '">Edit</button> · ' +
          '<button class="text-link" type="button" data-del-prod="' + auth.escapeHtml(p.id) + '">Delete</button></td></tr>';
      }).join('') + '</tbody></table>';
    var byId = {};
    data.products.forEach(function (p) { byId[p.id] = p; });
    var edits = document.querySelectorAll('[data-edit-prod]');
    for (var i = 0; i < edits.length; i++) {
      edits[i].addEventListener('click', function () {
        var p = byId[this.getAttribute('data-edit-prod')];
        $('prodEditMode').value = 'edit';
        $('prodId').value = p.id;
        $('prodId').disabled = true;
        $('prodName').value = p.name;
        $('prodCategory').value = p.category;
        $('prodPrice').value = p.price;
        $('prodImage').value = p.image;
        $('prodSizes').value = (p.sizes || []).join(', ');
        $('prodColors').value = (p.colors || []).map(function (c) { return typeof c === 'string' ? c : c.name; }).join(', ');
        $('prodBadge').value = p.badge || '';
        $('prodBadgeClass').value = p.badgeClass || '';
        $('prodDescription').value = p.description || '';
        $('prodSubmit').textContent = 'Update dress';
        $('productForm').style.display = 'block';
        $('productForm').scrollIntoView({ behavior: 'smooth' });
      });
    }
    var dels = document.querySelectorAll('[data-del-prod]');
    for (var j = 0; j < dels.length; j++) {
      dels[j].addEventListener('click', function () {
        var id = this.getAttribute('data-del-prod');
        if (!confirm('Delete product ' + id + '?')) return;
        auth.api('/api/admin/products/' + encodeURIComponent(id), { method: 'DELETE' })
          .then(function () { alertBox('Product deleted. It will disappear from the store after refresh.', 'success'); loadProducts(); })
          .catch(function (e) { alertBox(e.message); });
      });
    }
  }

  async function loadCustomers() {
    var data = await auth.api('/api/admin/customers');
    $('customersContainer').innerHTML = '<table class="data-table"><thead><tr>' +
      '<th>Name</th><th>Email</th><th>Phone</th><th>Role</th><th>Joined</th></tr></thead><tbody>' +
      data.customers.map(function (c) {
        return '<tr><td>' + auth.escapeHtml(c.name) + '</td><td>' + auth.escapeHtml(c.email) + '</td>' +
          '<td>' + auth.escapeHtml(c.phone || '—') + '</td><td>' + auth.escapeHtml(c.role) +
          (c.two_factor_enabled ? ' <span class="badge paid">2FA</span>' : '') + '</td>' +
          '<td>' + dateStr(c.created_at) + '</td></tr>';
      }).join('') + '</tbody></table>';
  }

  document.querySelectorAll('[data-admin-tab]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var tab = this.getAttribute('data-admin-tab');
      document.querySelectorAll('[data-admin-tab]').forEach(function (b) { b.classList.remove('active'); });
      this.classList.add('active');
      $('adminOrdersPanel').style.display = tab === 'orders' ? 'block' : 'none';
      $('adminProductsPanel').style.display = tab === 'products' ? 'block' : 'none';
      $('adminCustomersPanel').style.display = tab === 'customers' ? 'block' : 'none';
      if (tab === 'products') loadProducts().catch(function (e) { alertBox(e.message); });
      if (tab === 'customers') loadCustomers().catch(function (e) { alertBox(e.message); });
    });
  });

  $('statusFilter').addEventListener('change', function () { loadOrders().catch(function (e) { alertBox(e.message); }); });
  $('refreshOrders').addEventListener('click', function () { loadOrders().catch(function (e) { alertBox(e.message); }); });

  $('toggleProductForm').addEventListener('click', function () {
    var form = $('productForm');
    var opening = form.style.display === 'none';
    if (opening) resetProductForm();
    form.style.display = opening ? 'block' : 'none';
  });
  $('prodCancel').addEventListener('click', function () { $('productForm').style.display = 'none'; resetProductForm(); });

  $('productForm').addEventListener('submit', async function (e) {
    e.preventDefault();
    var isEdit = $('prodEditMode').value === 'edit';
    var payload = {
      id: $('prodId').value.trim(),
      name: $('prodName').value.trim(),
      category: $('prodCategory').value,
      price: Number($('prodPrice').value),
      image: $('prodImage').value.trim(),
      sizes: $('prodSizes').value.split(',').map(function (s) { return s.trim(); }).filter(Boolean),
      colors: $('prodColors').value.split(',').map(function (s) { return s.trim(); }).filter(Boolean),
      badge: $('prodBadge').value.trim(),
      badgeClass: $('prodBadgeClass').value,
      description: $('prodDescription').value.trim()
    };
    var btn = $('prodSubmit');
    btn.disabled = true;
    try {
      await auth.api(isEdit ? '/api/admin/products/' + encodeURIComponent(payload.id) : '/api/admin/products', {
        method: isEdit ? 'PUT' : 'POST',
        body: payload
      });
      alertBox('Product saved.', 'success');
      $('productForm').style.display = 'none';
      resetProductForm();
      loadProducts();
    } catch (err) {
      alertBox(err.message);
    } finally {
      btn.disabled = false;
    }
  });

  $('signOutBtn').addEventListener('click', async function () {
    try { await auth.api('/api/auth/logout', { method: 'POST' }); } catch (_) {}
    location.href = 'login.html';
  });

  async function init() {
    try {
      var data = await auth.api('/api/auth/csrf');
      if (!data.user) { location.href = 'login.html'; return; }
      if (data.user.role !== 'admin') { location.href = 'account.html'; return; }
      $('adminContent').style.display = 'block';
      await loadOrders();
    } catch (err) {
      alertBox(err.message || 'Could not load admin dashboard.');
    }
  }
  init();
})();
