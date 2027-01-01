/* Animated hero dress carousel (autoplay, fade, controls, swipe). */
(function () {
  'use strict';

  var SLIDES = [
    { label: 'Bestseller', title: "Premium Colorful Bedsheets", price: 'GHS 320', text: "Bright, soft & cozy for your bedroom", productId: 'ad-001' },
    { label: 'Popular', title: "Plain Bedsheets", price: 'GHS 280', text: "Simple solid colors, many options", productId: 'ad-010' },
    { label: 'Comfort', title: "Premium Colorful Pillows", price: 'GHS 120', text: "Soft pillows for a comfortable sleep", productId: 'ad-020' },
    { label: 'New', title: "Floral Colorful Duvet Set", price: 'GHS 340', text: "Fresh floral style for a cozy bedroom", productId: 'ad-002' },
    { label: 'Comfy', title: "Soft Home Comfy Dress", price: 'GHS 230', text: "Easy fit for home and outings", productId: 'ad-031' },
    { label: 'Night Wear', title: "Night Wear Set", price: 'GHS 220', text: "Soft sleepwear for a good rest", productId: 'ad-040' },
    { label: 'Essentials', title: "Soft Bath Towel", price: 'GHS 150', text: "Absorbent and gentle on skin", productId: 'ad-050' },
    { label: 'Cozy', title: "Cozy Sleepwear Set", price: 'GHS 240', text: "Light, soft, and perfect for bedtime", productId: 'ad-041' }
  ];
  var INTERVAL_MS = 5500;

  var card = document.getElementById('heroSlider');
  if (!card) return;

  var slides = card.querySelectorAll('.hero-slide');
  var bgSlides = document.querySelectorAll('.hero-bg-slide');
  var dotsWrap = document.getElementById('heroDots');
  var badge = document.getElementById('heroBadge');
  var floatNote = document.getElementById('heroFloatNote');
  var labelEl = document.getElementById('heroBadgeLabel');
  var titleEl = document.getElementById('heroBadgeTitle');
  var priceEl = document.getElementById('heroFloatPrice');
  var textEl = document.getElementById('heroFloatText');
  var progress = document.querySelector('.hero-progress');
  var progressFill = document.getElementById('heroProgressFill');

  var current = 0;
  var timer = null;
  var paused = false;
  var total = Math.min(slides.length, SLIDES.length);

  function buildDots() {
    if (!dotsWrap) return;
    dotsWrap.innerHTML = '';
    for (var i = 0; i < total; i++) {
      var dot = document.createElement('button');
      dot.type = 'button';
      dot.className = 'hero-dot' + (i === 0 ? ' is-active' : '');
      dot.setAttribute('aria-label', 'Show dress ' + (i + 1) + ': ' + SLIDES[i].title);
      dot.setAttribute('role', 'tab');
      dot.setAttribute('aria-selected', String(i === 0));
      dot.addEventListener('click', function (idx) {
        return function () { goTo(idx); restart(); };
      }(i));
      dotsWrap.appendChild(dot);
    }
  }

  function animateCaption(el) {
    if (!el) return;
    el.classList.remove('animate');
    void el.offsetWidth; // trigger reflow
    el.classList.add('animate');
  }

  function goTo(index) {
    current = (index + total) % total;
    var s = SLIDES[current];

    for (var i = 0; i < slides.length; i++) slides[i].classList.toggle('is-active', i === current);
    // Show a different product image in the background for variety (all from items on the page)
    var bgIndex = (current + 1) % bgSlides.length;
    for (var j = 0; j < bgSlides.length; j++) bgSlides[j].classList.toggle('is-active', j === bgIndex);

    if (dotsWrap) {
      var dots = dotsWrap.querySelectorAll('.hero-dot');
      for (var k = 0; k < dots.length; k++) {
        dots[k].classList.toggle('is-active', k === current);
        dots[k].setAttribute('aria-selected', String(k === current));
      }
    }
    if (labelEl) labelEl.textContent = s.label;
    if (titleEl) titleEl.textContent = s.title;
    if (priceEl) priceEl.textContent = s.price;
    if (textEl) textEl.textContent = s.text;
    var shopBtn = document.getElementById('heroShopBtn');
    if (shopBtn && s.productId) shopBtn.setAttribute('data-product-id', s.productId);
    animateCaption(badge);
    animateCaption(floatNote);
  }

  function schedule() {
    clearTimeout(timer);
    if (paused || total < 2) return;
    if (progress) {
      progress.classList.remove('running');
      void progress.offsetWidth;
      progress.classList.add('running');
    }
    timer = setTimeout(function () {
      goTo(current + 1);
      schedule();
    }, INTERVAL_MS);
  }
  function restart() {
    if (progress) progress.classList.remove('running');
    schedule();
  }
  function pause() {
    paused = true;
    clearTimeout(timer);
    if (progress) progress.classList.remove('running');
  }
  function resume() {
    paused = false;
    restart();
  }

  buildDots();
  goTo(0);
  schedule();

  var prev = document.getElementById('heroPrev');
  var next = document.getElementById('heroNext');
  var shopBtnEl = document.getElementById('heroShopBtn');
  if (prev) prev.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); goTo(current - 1); restart(); });
  if (next) next.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); goTo(current + 1); restart(); });

  function openCurrentProduct() {
    var s = SLIDES[current];
    if (!s || !s.productId) return;
    if (window.KQStore && typeof window.KQStore.openProduct === 'function') {
      window.KQStore.openProduct(s.productId);
    } else {
      window.location.hash = '#shop';
    }
  }

  if (shopBtnEl) {
    shopBtnEl.addEventListener('click', function (e) {
      e.preventDefault();
      e.stopPropagation();
      openCurrentProduct();
    });
  }

  // Clicking the front hero image opens that product
  card.addEventListener('click', function (e) {
    if (e.target.closest('.hero-arrow') || e.target.closest('.hero-dot') || e.target.closest('#heroShopBtn')) return;
    var slide = e.target.closest('.hero-slide.is-active');
    if (slide) openCurrentProduct();
  });

  card.addEventListener('mouseenter', pause);
  card.addEventListener('mouseleave', resume);
  card.addEventListener('focusin', pause);
  card.addEventListener('focusout', function (e) {
    if (!card.contains(e.relatedTarget)) resume();
  });
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) pause();
    else resume();
  });

  // Touch swipe support
  var touchStartX = 0;
  card.addEventListener('touchstart', function (e) {
    touchStartX = e.changedTouches[0].screenX;
    pause();
  }, { passive: true });
  card.addEventListener('touchend', function (e) {
    var dx = e.changedTouches[0].screenX - touchStartX;
    if (Math.abs(dx) > 40) goTo(current + (dx < 0 ? 1 : -1));
    resume();
  }, { passive: true });

  // Update header sign-in / account link
  if (window.KQAuth && window.KQAuth.refreshHeaderAuth) window.KQAuth.refreshHeaderAuth();
})();
