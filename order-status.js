(function () {
  'use strict';
  var auth = window.KQAuth;
  var $ = function (id) { return document.getElementById(id); };
  var ref = new URLSearchParams(location.search).get('ref') || '';
  var checks = 0;

  function show(msg, type) {
    var el = $('statusAlert');
    el.className = 'alert ' + type + ' show';
    el.textContent = msg;
  }

  async function check() {
    if (!ref) return show('No order reference was provided.', 'error');
    try {
      var data = await auth.api('/api/orders/' + encodeURIComponent(ref) + '/status');
      var o = data.order;
      $('statusDetails').style.display = 'block';
      $('orderIdText').textContent = o.id;
      $('orderStatusBadge').textContent = o.status.replace(/_/g, ' ');
      $('orderStatusBadge').className = 'badge ' + o.status;
      $('orderTotalText').textContent = 'GH₵ ' + Number(o.total || 0).toFixed(2);
      if (o.status === 'paid') {
        show('Payment confirmed by Paystack. Thank you — your order is being prepared!', 'success');
        $('statusHint').textContent = 'We will contact you on ' + 'your phone to arrange delivery or pickup.';
      } else if (o.status === 'pending' || o.status === 'awaiting_verification') {
        show('We are confirming your Mobile Money payment with Paystack. This page updates automatically.', 'info');
        $('statusHint').textContent = 'If you believe you paid, please wait a moment or contact us on WhatsApp +233 24 839 4592 with your order ID.';
        if (++checks < 5) setTimeout(check, 6000);
      } else {
        show('Current status: ' + o.status.replace(/_/g, ' '), 'info');
      }
    } catch (err) {
      show(err.message || 'Could not load your order status.', 'error');
    }
  }
  check();
})();
