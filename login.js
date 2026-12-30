  (function () {
    'use strict';
    var auth = window.KQAuth;
    var $ = function (id) { return document.getElementById(id); };
    var params = new URLSearchParams(location.search);
    var resetToken = params.get('reset') || '';
    var pending2fa = false;
    var loggedInUser = null;

    function showAlert(message, type, target) {
      var el = target || $('globalAlert');
      el.className = 'alert ' + (type || 'error') + ' show';
      el.textContent = message;
    }
    function clearAlert(el) {
      if (el) { el.className = 'alert'; el.textContent = ''; }
    }
    function view(name) {
      var views = document.querySelectorAll('.view');
      for (var i = 0; i < views.length; i++) views[i].classList.remove('active');
      $('view' + name).classList.add('active');
    }
    function busy(btn, label, loading) {
      btn.disabled = loading;
      btn.textContent = loading ? 'Please wait...' : label;
    }

    function switchTab(tab) {
      clearAlert();
      $('tabLogin').classList.toggle('active', tab === 'login');
      $('tabRegister').classList.toggle('active', tab === 'register');
      $('tabLogin').setAttribute('aria-selected', String(tab === 'login'));
      $('tabRegister').setAttribute('aria-selected', String(tab === 'register'));
      $('loginForm').style.display = tab === 'login' ? 'block' : 'none';
      $('registerForm').style.display = tab === 'register' ? 'block' : 'none';
    }

    function showSecurityView(user) {
      loggedInUser = user;
      view('Security');
      var status = $('securityStatus');
      if (user.twoFactorEnabled) {
        status.className = 'alert success show';
        status.textContent = 'Two-factor authentication is ON for ' + user.email + '.';
        $('setupStartBlock').style.display = 'none';
        $('setupQrBlock').style.display = 'none';
        $('backupBlock').style.display = 'none';
        $('disableBlock').style.display = 'block';
      } else {
        status.className = 'alert info show';
        status.textContent = 'Signed in as ' + user.email + '. 2FA is not enabled yet.';
        $('setupStartBlock').style.display = 'block';
        $('setupQrBlock').style.display = 'none';
        $('backupBlock').style.display = 'none';
        $('disableBlock').style.display = 'none';
      }
    }

    function afterLogin(user) {
      if (user.role === 'admin') location.href = 'admin.html';
      else if (params.get('setup') === '2fa') showSecurityView(user);
      else location.href = 'account.html';
    }

    $('tabLogin').addEventListener('click', function () { switchTab('login'); });
    $('tabRegister').addEventListener('click', function () { switchTab('register'); });
    $('showForgotBtn').addEventListener('click', function () { clearAlert(); view('Forgot'); });
    $('forgotBackBtn').addEventListener('click', function () { clearAlert(); view('Auth'); });
    $('mfaBackBtn').addEventListener('click', function () { clearAlert(); pending2fa = false; view('Auth'); });

    $('loginForm').addEventListener('submit', async function (e) {
      e.preventDefault();
      clearAlert();
      var btn = $('loginSubmit');
      busy(btn, 'Sign in securely', true);
      try {
        var data = await auth.api('/api/auth/login', {
          method: 'POST',
          body: { email: $('loginEmail').value.trim(), password: $('loginPassword').value }
        });
        if (data.mfaRequired) {
          pending2fa = true;
          view('Mfa');
          $('mfaCode').focus();
        } else {
          afterLogin(data.user);
        }
      } catch (err) {
        showAlert(err.message);
      } finally {
        busy(btn, 'Sign in securely', false);
      }
    });

    $('mfaForm').addEventListener('submit', async function (e) {
      e.preventDefault();
      clearAlert();
      var btn = $('mfaSubmit');
      busy(btn, 'Verify & sign in', true);
      try {
        var data = await auth.api('/api/auth/verify-2fa', {
          method: 'POST',
          body: { code: $('mfaCode').value.trim() }
        });
        afterLogin(data.user);
      } catch (err) {
        showAlert(err.message);
      } finally {
        busy(btn, 'Verify & sign in', false);
      }
    });

    $('registerForm').addEventListener('submit', async function (e) {
      e.preventDefault();
      clearAlert();
      var pass = $('regPassword').value;
      if (pass !== $('regConfirm').value) return showAlert('Passwords do not match.');
      var btn = $('registerSubmit');
      busy(btn, 'Create my account', true);
      try {
        var data = await auth.api('/api/auth/register', {
          method: 'POST',
          body: {
            name: $('regName').value.trim(),
            email: $('regEmail').value.trim(),
            phone: $('regPhone').value.trim(),
            password: pass
          }
        });
        if (data.autoLogin) {
          location.href = 'account.html';
        } else {
          showAlert(data.message || 'Account created. Check your email to verify it.', 'success');
          switchTab('login');
        }
      } catch (err) {
        showAlert(err.message);
      } finally {
        busy(btn, 'Create my account', false);
      }
    });

    $('forgotForm').addEventListener('submit', async function (e) {
      e.preventDefault();
      clearAlert();
      var btn = $('forgotSubmit');
      busy(btn, 'Send reset link', true);
      try {
        var data = await auth.api('/api/auth/forgot-password', {
          method: 'POST',
          body: { email: $('forgotEmail').value.trim() }
        });
        showAlert(data.message, 'success');
      } catch (err) {
        showAlert(err.message);
      } finally {
        busy(btn, 'Send reset link', false);
      }
    });

    $('resetForm').addEventListener('submit', async function (e) {
      e.preventDefault();
      clearAlert();
      var pass = $('resetPassword').value;
      if (pass !== $('resetConfirm').value) return showAlert('Passwords do not match.');
      var btn = $('resetSubmit');
      busy(btn, 'Update password', true);
      try {
        var data = await auth.api('/api/auth/reset-password', {
          method: 'POST',
          body: { token: resetToken, password: pass }
        });
        showAlert(data.message, 'success');
        setTimeout(function () { location.href = 'login.html'; }, 2000);
      } catch (err) {
        showAlert(err.message);
      } finally {
        busy(btn, 'Update password', false);
      }
    });

    // 2FA management
    $('start2faBtn').addEventListener('click', async function () {
      clearAlert();
      var btn = $('start2faBtn');
      busy(btn, 'Set up 2FA', true);
      try {
        var data = await auth.api('/api/auth/2fa/setup', { method: 'POST' });
        $('qrImage').src = data.qrDataUrl;
        $('secretKey').textContent = data.secret;
        $('setupStartBlock').style.display = 'none';
        $('setupQrBlock').style.display = 'block';
      } catch (err) {
        showAlert(err.message);
      } finally {
        busy(btn, 'Set up 2FA', false);
      }
    });

    $('enable2faForm').addEventListener('submit', async function (e) {
      e.preventDefault();
      clearAlert();
      var btn = $('enable2faSubmit');
      busy(btn, 'Enable 2FA', true);
      try {
        var data = await auth.api('/api/auth/2fa/enable', {
          method: 'POST',
          body: { code: $('enableCode').value.trim() }
        });
        $('setupQrBlock').style.display = 'none';
        $('backupCodesList').innerHTML = data.backupCodes.map(function (c) {
          return '<code>' + auth.escapeHtml(c) + '</code>';
        }).join('');
        $('backupBlock').style.display = 'block';
      } catch (err) {
        showAlert(err.message);
      } finally {
        busy(btn, 'Enable 2FA', false);
      }
    });

    $('doneBackupBtn').addEventListener('click', function () { location.href = 'account.html'; });

    $('disable2faForm').addEventListener('submit', async function (e) {
      e.preventDefault();
      clearAlert();
      var btn = $('disable2faSubmit');
      busy(btn, 'Turn off 2FA', true);
      try {
        await auth.api('/api/auth/2fa/disable', {
          method: 'POST',
          body: { password: $('disablePassword').value, code: $('disableCode').value.trim() }
        });
        showSecurityView(Object.assign({}, loggedInUser, { twoFactorEnabled: false }));
        showAlert('2FA has been turned off.', 'success');
      } catch (err) {
        showAlert(err.message);
      } finally {
        busy(btn, 'Turn off 2FA', false);
      }
    });

    $('toAccountBtn').addEventListener('click', function () { location.href = 'account.html'; });
    $('signOutBtn').addEventListener('click', async function () {
      try { await auth.api('/api/auth/logout', { method: 'POST' }); } catch (_) {}
      location.href = 'login.html';
    });

    // Initial state
    if (resetToken) {
      view('Reset');
    } else if (params.get('message') === 'verified') {
      view('Auth');
      showAlert('Email verified! You can now sign in.', 'success');
    } else if (params.get('message') === 'verify-failed') {
      view('Auth');
      showAlert('Verification link is invalid or expired.');
    } else if (params.get('setup') === '2fa') {
      auth.api('/api/auth/csrf').then(function (data) {
        if (data.user) showSecurityView(data.user);
        else location.href = 'login.html';
      });
    }
  })();
