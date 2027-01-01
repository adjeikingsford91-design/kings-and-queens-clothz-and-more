/**
 * KINGS AND QUEENS CLOTHZ AND MORE - Storefront Script
 * ----------------------------------------------------
 * Professional dress shop (Ghana) with cart + Mobile Money checkout.
 *
 * PAYMENT SETUP:
 * 1) Set PAYSTACK_PUBLIC_KEY to your Paystack public key (pk_test_... or pk_live_...)
 * 2) Enable Mobile Money (GHS) in your Paystack dashboard
 * 3) For production, verify transactions on a backend/webhook before fulfilling orders
 */
(function () {
  'use strict';

  // ===========================
  // CONFIG
  // ===========================
  var STORE = {
    name: 'Kings and Queens Clothz and More',
    currency: 'GHS',
    phone: '+233248394592',
    phoneDisplay: '+233 24 839 4592',
    email: 'adjeikingsford91@gmail.com',
    location: 'Ablekuma & UCC Campus, Accra, Ghana',
    whatsapp: 'https://wa.me/233248394592',
    pickupLocations: ['Ablekuma', 'UCC Campus']
  };

  // Add your Paystack public key to enable real Mobile Money checkout.
  // Leave empty to use demo checkout mode (no real charge).
  // Test key (safe for testing): pk_test_... | Live key: pk_live_...
  var PAYSTACK_PUBLIC_KEY = 'pk_test_d7ff20353d4a334cd5cb4abfe3cf3fb9de0563d1';

  // Secure backend API (optional but recommended for real orders & accounts)
  var API_URL = (window.KQ_API_URL || '').replace(/\/+$/, '');
  var apiOnline = false;

  var DELIVERY_FEES = {
    pickup: 0,
    'Greater Accra': 30,
    'Ashanti': 50,
    'Western': 60,
    'Central': 55,
    'Eastern': 55,
    'Volta': 65,
    'Northern': 80,
    'Upper East': 90,
    'Upper West': 90,
    'Bono': 70,
    'Bono East': 75,
    'Ahafo': 75,
    'Savannah': 85,
    'North East': 90,
    'Oti': 75,
    'Western North': 70,
    'default': 60
  };

  // ===========================
  // PRODUCTS
  // ===========================
  var PRODUCTS = [
    {
        "id": "ad-001",
        "name": "Premium Colorful Bedsheets",
        "category": "bedsheets",
        "price": 320,
        "badge": "Bestseller",
        "badgeClass": "",
        "colors": [
            {
                "name": "Teal",
                "value": "#2f8f8b"
            },
            {
                "name": "Rose",
                "value": "#d86c8a"
            },
            {
                "name": "Gold",
                "value": "#d6a84f"
            },
            {
                "name": "Navy",
                "value": "#2f3a4a"
            },
            {
                "name": "Lavender",
                "value": "#9b8bc4"
            },
            {
                "name": "Cream",
                "value": "#efe6d8"
            }
        ],
        "sizes": [
            "Double",
            "Queen",
            "King"
        ],
        "image": "https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?q=80&w=1200&auto=format&fit=crop",
        "description": "Soft, colorful premium bedsheets to brighten your bedroom. Choose your favorite color and size."
    },
    {
        "id": "ad-002",
        "name": "Floral Colorful Bedsheet Set",
        "category": "bedsheets",
        "price": 340,
        "badge": "New",
        "badgeClass": "badge-accent",
        "colors": [
            {
                "name": "Blue Floral",
                "value": "#5b8fd6"
            },
            {
                "name": "Pink Floral",
                "value": "#e39ab7"
            },
            {
                "name": "Green Floral",
                "value": "#7aa36a"
            },
            {
                "name": "Yellow Floral",
                "value": "#e6c86e"
            }
        ],
        "sizes": [
            "Double",
            "Queen",
            "King"
        ],
        "image": "https://images.unsplash.com/photo-1522771739844-6a9f6d5f14af?q=80&w=1200&auto=format&fit=crop",
        "description": "A beautiful floral bedsheet set with a smooth feel and vibrant colors. Perfect for a fresh, cozy bedroom look."
    },
    {
        "id": "ad-010",
        "name": "Plain Bedsheets",
        "category": "bedsheets",
        "price": 280,
        "badge": "Popular",
        "badgeClass": "",
        "colors": [
            {
                "name": "White",
                "value": "#f3f0ea"
            },
            {
                "name": "Cream",
                "value": "#efe6d8"
            },
            {
                "name": "Grey",
                "value": "#b8b8b8"
            },
            {
                "name": "Sky Blue",
                "value": "#9ec5e8"
            },
            {
                "name": "Peach",
                "value": "#efc3b2"
            },
            {
                "name": "Beige",
                "value": "#d8c4a8"
            },
            {
                "name": "Blush Pink",
                "value": "#e7b7c2"
            },
            {
                "name": "Navy",
                "value": "#2f3a4a"
            }
        ],
        "sizes": [
            "Single",
            "Double",
            "Queen",
            "King"
        ],
        "image": "https://images.unsplash.com/photo-1631049307264-da0ec9d70304?q=80&w=1200&auto=format&fit=crop",
        "description": "Classic plain bedsheets in many beautiful solid colors. Choose your color and size. Soft, neat, and perfect for any bedroom."
    },
    {
        "id": "ad-020",
        "name": "Premium Colorful Pillows",
        "category": "pillows",
        "price": 120,
        "badge": "Bestseller",
        "badgeClass": "",
        "colors": [
            {
                "name": "White",
                "value": "#f5f3ef"
            },
            {
                "name": "Cream",
                "value": "#efe6d8"
            },
            {
                "name": "Grey",
                "value": "#bfc3c7"
            },
            {
                "name": "Sky Blue",
                "value": "#9ec5e8"
            },
            {
                "name": "Peach",
                "value": "#efc3b2"
            },
            {
                "name": "Rose",
                "value": "#d86c8a"
            },
            {
                "name": "Navy",
                "value": "#2f3a4a"
            }
        ],
        "sizes": [
            "Standard",
            "Queen",
            "King"
        ],
        "image": "https://images.unsplash.com/photo-1584100936595-c0654b55a2e2?q=80&w=1200&auto=format&fit=crop",
        "description": "Soft, colorful premium pillows for a comfortable night sleep. Choose your favorite color and size."
    },
    {
        "id": "ad-021",
        "name": "Plain Comfort Pillow",
        "category": "pillows",
        "price": 100,
        "badge": "Popular",
        "badgeClass": "",
        "colors": [
            {
                "name": "White",
                "value": "#f5f3ef"
            },
            {
                "name": "Cream",
                "value": "#efe6d8"
            },
            {
                "name": "Grey",
                "value": "#b8b8b8"
            },
            {
                "name": "Navy",
                "value": "#2f3a4a"
            }
        ],
        "sizes": [
            "Standard",
            "Queen",
            "King"
        ],
        "image": "https://images.unsplash.com/photo-1631049552057-403cdb8f0658?q=80&w=1200&auto=format&fit=crop",
        "description": "Simple plain pillow in solid colors. Soft support and a neat look for any bedroom."
    },
    {
        "id": "ad-022",
        "name": "Soft Pattern Pillow",
        "category": "pillows",
        "price": 130,
        "badge": "New",
        "badgeClass": "badge-accent",
        "colors": [
            {
                "name": "Blue Pattern",
                "value": "#6f9fc6"
            },
            {
                "name": "Pink Pattern",
                "value": "#e7b7c2"
            },
            {
                "name": "Green Pattern",
                "value": "#7fa87a"
            }
        ],
        "sizes": [
            "Standard",
            "Queen",
            "King"
        ],
        "image": "https://images.unsplash.com/photo-1592789705501-f9ae4278a9c9?q=80&w=1200&auto=format&fit=crop",
        "description": "Soft patterned pillow to add style and comfort to your bed. Choose your design and size."
    },
    {
        "id": "ad-030",
        "name": "Comfy Lounge Dress",
        "category": "comfy-dress",
        "price": 250,
        "badge": "Comfy",
        "badgeClass": "",
        "colors": [
            {
                "name": "Peach",
                "value": "#efc3b2"
            },
            {
                "name": "Lilac",
                "value": "#c7bfd6"
            },
            {
                "name": "Sky Blue",
                "value": "#9ec5e8"
            },
            {
                "name": "Black",
                "value": "#2a2a2a"
            }
        ],
        "sizes": [
            "S",
            "M",
            "L",
            "XL",
            "XXL"
        ],
        "image": "https://images.unsplash.com/photo-1515372039744-b8f02a3ae446?q=80&w=1200&auto=format&fit=crop",
        "description": "A relaxed, comfy dress you can wear at home or out. Easy fit, soft feel, and beautiful colors."
    },
    {
        "id": "ad-031",
        "name": "Soft Home Comfy Dress",
        "category": "comfy-dress",
        "price": 230,
        "badge": "New",
        "badgeClass": "badge-accent",
        "colors": [
            {
                "name": "Cream",
                "value": "#efe6d8"
            },
            {
                "name": "Olive",
                "value": "#8a8a6a"
            },
            {
                "name": "Rose",
                "value": "#d8a0a8"
            },
            {
                "name": "Brown",
                "value": "#8a6a52"
            }
        ],
        "sizes": [
            "S",
            "M",
            "L",
            "XL",
            "XXL"
        ],
        "image": "https://images.unsplash.com/photo-1496747611176-843222e1e57c?q=80&w=1200&auto=format&fit=crop",
        "description": "A soft, loose comfy dress for relaxing at home or stepping out. Easy fit and beautiful colors."
    },
    {
        "id": "ad-032",
        "name": "Relaxed Weekend Comfy Dress",
        "category": "comfy-dress",
        "price": 260,
        "badge": "Popular",
        "badgeClass": "",
        "colors": [
            {
                "name": "Blue",
                "value": "#7ea6c9"
            },
            {
                "name": "Peach",
                "value": "#efc3b2"
            },
            {
                "name": "Black",
                "value": "#2a2a2a"
            },
            {
                "name": "Lilac",
                "value": "#c7bfd6"
            }
        ],
        "sizes": [
            "S",
            "M",
            "L",
            "XL",
            "XXL"
        ],
        "image": "https://images.unsplash.com/photo-1539008835657-9e8e9680c956?q=80&w=1200&auto=format&fit=crop",
        "description": "A relaxed weekend dress with a comfy fit. Light, breathable, and easy to wear all day."
    },
    {
        "id": "ad-040",
        "name": "Night Wear Set",
        "category": "nightwear",
        "price": 220,
        "badge": "Popular",
        "badgeClass": "",
        "colors": [
            {
                "name": "Pink",
                "value": "#e7b7c2"
            },
            {
                "name": "Navy",
                "value": "#2f3a4a"
            },
            {
                "name": "Wine",
                "value": "#7a3a4a"
            },
            {
                "name": "Cream",
                "value": "#efe6d8"
            }
        ],
        "sizes": [
            "S",
            "M",
            "L",
            "XL",
            "XXL"
        ],
        "image": "https://images.unsplash.com/photo-1616627547584-bf28cee262db?q=80&w=1200&auto=format&fit=crop",
        "description": "Comfortable night wear for a good night rest. Soft fabric with a relaxed fit."
    },
    {
        "id": "ad-041",
        "name": "Cozy Sleepwear Set",
        "category": "nightwear",
        "price": 240,
        "badge": "New",
        "badgeClass": "badge-accent",
        "colors": [
            {
                "name": "Light Blue",
                "value": "#bcd7ea"
            },
            {
                "name": "Lavender",
                "value": "#c7bfd6"
            },
            {
                "name": "White",
                "value": "#f5f3ef"
            }
        ],
        "sizes": [
            "S",
            "M",
            "L",
            "XL",
            "XXL"
        ],
        "image": "https://images.unsplash.com/photo-1594938298603-c8148c4dae35?q=80&w=1200&auto=format&fit=crop",
        "description": "Cozy sleepwear set made for comfort. Light, soft, and perfect for bedtime."
    },
    {
        "id": "ad-042",
        "name": "Silky Night Wear",
        "category": "nightwear",
        "price": 260,
        "badge": "Luxe",
        "badgeClass": "",
        "colors": [
            {
                "name": "Wine",
                "value": "#7a3a4a"
            },
            {
                "name": "Champagne",
                "value": "#eadfce"
            },
            {
                "name": "Black",
                "value": "#2a2a2a"
            },
            {
                "name": "Navy",
                "value": "#2f3a4a"
            }
        ],
        "sizes": [
            "S",
            "M",
            "L",
            "XL",
            "XXL"
        ],
        "image": "https://images.unsplash.com/photo-1583496661160-fb5886a0aaaa?q=80&w=1200&auto=format&fit=crop",
        "description": "Smooth silky night wear for a comfortable and elegant night rest. Soft feel on the skin."
    },
    {
        "id": "ad-050",
        "name": "Soft Bath Towel",
        "category": "towels",
        "price": 150,
        "badge": "Essentials",
        "badgeClass": "",
        "colors": [
            {
                "name": "White",
                "value": "#f5f3ef"
            },
            {
                "name": "Brown",
                "value": "#8a6a52"
            },
            {
                "name": "Grey",
                "value": "#9a9a9a"
            },
            {
                "name": "Blue",
                "value": "#7ea6c9"
            }
        ],
        "sizes": [
            "Small",
            "Medium",
            "Large"
        ],
        "image": "https://images.unsplash.com/photo-1600369672770-985fd30004eb?q=80&w=1200&auto=format&fit=crop",
        "description": "Soft, absorbent bath towel for everyday comfort. Pick your color and size."
    },
    {
        "id": "ad-051",
        "name": "Premium Hand Towel",
        "category": "towels",
        "price": 80,
        "badge": "New",
        "badgeClass": "badge-accent",
        "colors": [
            {
                "name": "White",
                "value": "#f5f3ef"
            },
            {
                "name": "Cream",
                "value": "#efe6d8"
            },
            {
                "name": "Blue",
                "value": "#7ea6c9"
            },
            {
                "name": "Pink",
                "value": "#e7b7c2"
            }
        ],
        "sizes": [
            "Small",
            "Medium"
        ],
        "image": "https://images.unsplash.com/photo-1600369672770-985fd30004eb?q=80&w=1200&auto=format&fit=crop",
        "description": "Soft hand towel, gentle and absorbent. Perfect for everyday use in beautiful colors."
    },
    {
        "id": "ad-052",
        "name": "Large Bath Towel",
        "category": "towels",
        "price": 180,
        "badge": "Popular",
        "badgeClass": "",
        "colors": [
            {
                "name": "White",
                "value": "#f5f3ef"
            },
            {
                "name": "Grey",
                "value": "#9a9a9a"
            },
            {
                "name": "Brown",
                "value": "#8a6a52"
            },
            {
                "name": "Teal",
                "value": "#2f8f8b"
            }
        ],
        "sizes": [
            "Large",
            "Extra Large"
        ],
        "image": "https://images.unsplash.com/photo-1631889993959-41b4e9c6e3c5?q=80&w=1200&auto=format&fit=crop",
        "description": "Large, fluffy bath towel with great absorbency. Wrap yourself in comfort after every bath."
    }
];

  // ===========================
  // STATE
  // ===========================
  var cart = loadCart();
  var activeCategory = 'all';
  var activeSearch = '';
  var activeSort = 'featured';
  var currentProduct = null;
  var selectedSize = null;
  var selectedColor = null;
  var selectedQty = 1;
  var lastFocusBeforeModal = null;

  // ===========================
  // HELPERS
  // ===========================
  function formatMoney(amount) {
    var n = Number(amount) || 0;
    return STORE.currency + ' ' + n.toFixed(2);
  }

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function uid() {
    return 'AD' + Date.now().toString(36).toUpperCase() + Math.random().toString(36).slice(2, 6).toUpperCase();
  }

  function $(id) {
    return document.getElementById(id);
  }

  function qs(sel, root) {
    return (root || document).querySelector(sel);
  }

  function qsa(sel, root) {
    return Array.prototype.slice.call((root || document).querySelectorAll(sel));
  }

  function getProductById(id) {
    for (var i = 0; i < PRODUCTS.length; i++) {
      if (PRODUCTS[i].id === id) return PRODUCTS[i];
    }
    return null;
  }

  function getCartCount() {
    var total = 0;
    for (var i = 0; i < cart.length; i++) total += cart[i].qty;
    return total;
  }

  function getCartSubtotal() {
    var total = 0;
    for (var i = 0; i < cart.length; i++) total += cart[i].price * cart[i].qty;
    return total;
  }

  function getDeliveryFee(region, method) {
    if (method === 'pickup') return 0;
    if (!region) return 0;
    if (Object.prototype.hasOwnProperty.call(DELIVERY_FEES, region)) {
      return DELIVERY_FEES[region];
    }
    return DELIVERY_FEES['default'];
  }

  function getCustomerFormData() {
    return {
      name: ($('custName').value || '').trim(),
      phone: ($('custPhone').value || '').trim(),
      email: ($('custEmail').value || '').trim(),
      deliveryMethod: $('deliveryMethod').value,
      region: $('custRegion').value,
      address: ($('custAddress').value || '').trim(),
      note: ($('custNote').value || '').trim(),
      momoNetwork: (qs('input[name="momoNetwork"]:checked') || {}).value || 'mtn'
    };
  }

  function getOrderTotal() {
    var data = getCustomerFormData();
    var subtotal = getCartSubtotal();
    var delivery = getDeliveryFee(data.region, data.deliveryMethod);
    return { subtotal: subtotal, delivery: delivery, total: subtotal + delivery };
  }

  function normalizePhone(phone) {
    var p = String(phone || '').replace(/[^\d+]/g, '');
    // Convert local Ghana format 0XXXXXXXXX to +233XXXXXXXXX
    if (/^0\d{9}$/.test(p)) {
      return '+233' + p.slice(1);
    }
    if (/^233\d{9}$/.test(p)) {
      return '+' + p;
    }
    return p;
  }

  function isValidGhanaPhone(phone) {
    var p = normalizePhone(phone);
    return /^\+233\d{9}$/.test(p);
  }

  function isValidEmail(email) {
    if (!email) return true; // optional
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  }

  function networkLabel(value) {
    var map = {
      mtn: 'MTN MoMo',
      telecel: 'Telecel Cash',
      airteltigo: 'AirtelTigo Money'
    };
    return map[value] || 'Mobile Money';
  }

  function scrollToShop() {
    var shop = $('shop');
    if (shop) shop.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  // ===========================
  // STORAGE
  // ===========================
  function loadCart() {
    try {
      var raw = localStorage.getItem('kq_cart') || localStorage.getItem('adora_cart');
      if (!raw) return [];
      var parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed.filter(function (item) {
        return item && item.productId && item.size && item.qty;
      }).map(function (item) {
        return {
          productId: item.productId,
          name: item.name,
          price: Number(item.price) || 0,
          image: item.image || '',
          size: item.size,
          color: item.color || 'Default',
          colorValue: item.colorValue || '#cccccc',
          qty: Math.max(1, Math.min(10, parseInt(item.qty, 10) || 1))
        };
      });
    } catch (e) {
      return [];
    }
  }

  function saveCart() {
    try {
      localStorage.setItem('kq_cart', JSON.stringify(cart));
    } catch (e) {
      // ignore storage errors
    }
  }

  function saveOrder(order) {
    try {
      var raw = localStorage.getItem('kq_orders') || localStorage.getItem('adora_orders');
      var orders = [];
      if (raw) {
        orders = JSON.parse(raw);
        if (!Array.isArray(orders)) orders = [];
      }
      orders.unshift(order);
      // keep last 20 orders
      if (orders.length > 20) orders = orders.slice(0, 20);
      localStorage.setItem('kq_orders', JSON.stringify(orders));
    } catch (e) {
      // ignore
    }
  }

  // ===========================
  // RENDERING
  // ===========================
  function renderProducts() {
    var grid = $('productsGrid');
    var noResults = $('noResults');
    if (!grid) return;

    var items = PRODUCTS.slice();

    // filter by category
    if (activeCategory && activeCategory !== 'all') {
      items = items.filter(function (p) { return p.category === activeCategory; });
    }

    // filter by search
    if (activeSearch) {
      var q = activeSearch.toLowerCase();
      items = items.filter(function (p) {
        var hay = (p.name + ' ' + p.category + ' ' + p.description + ' ' + (p.colors || []).map(function(c){return c.name;}).join(' ')).toLowerCase();
        return hay.indexOf(q) !== -1;
      });
    }

    // sort
    if (activeSort === 'price-low') {
      items.sort(function (a, b) { return a.price - b.price; });
    } else if (activeSort === 'price-high') {
      items.sort(function (a, b) { return b.price - a.price; });
    } else if (activeSort === 'name') {
      items.sort(function (a, b) { return a.name.localeCompare(b.name); });
    }
    // featured = default order

    if (items.length === 0) {
      grid.innerHTML = '';
      if (noResults) noResults.hidden = false;
      return;
    }
    if (noResults) noResults.hidden = true;

    grid.innerHTML = items.map(function (p) {
      var badgeHtml = p.badge
        ? '<span class="product-badge ' + escapeHtml(p.badgeClass || '') + '">' + escapeHtml(p.badge) + '</span>'
        : '';
      var colorsHtml = (p.colors || []).slice(0, 4).map(function (c) {
        return '<span class="product-color-dot" style="background:' + escapeHtml(c.value) + '" title="' + escapeHtml(c.name) + '"></span>';
      }).join('');

      return '' +
        '<article class="product-card" data-product-id="' + escapeHtml(p.id) + '" tabindex="0" role="button" aria-label="View ' + escapeHtml(p.name) + '">' +
          '<div class="product-media">' +
            badgeHtml +
            '<button class="product-wish" type="button" aria-label="Save ' + escapeHtml(p.name) + '" data-wish-id="' + escapeHtml(p.id) + '">' +
              '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78L12 21.23l8.84-8.84a5.5 5.5 0 0 0 0-7.78z"/></svg>' +
            '</button>' +
            '<img class="product-img" src="' + escapeHtml(p.image) + '" alt="' + escapeHtml(p.name) + '" loading="lazy" />' +
            '<button class="product-quick-add" type="button" data-quick-add="' + escapeHtml(p.id) + '">Quick view</button>' +
          '</div>' +
          '<div class="product-info">' +
            '<span class="product-category">' + escapeHtml(p.category) + '</span>' +
            '<h3 class="product-name"><a class="product-name-link" href="#product-' + escapeHtml(p.id) + '" data-product-link="' + escapeHtml(p.id) + '">' + escapeHtml(p.name) + '</a></h3>' +
            '<div class="product-price-row">' +
              '<span class="product-price">' + formatMoney(p.price) + '</span>' +
            '</div>' +
            '<div class="product-colors" aria-label="Available colors">' + colorsHtml + '</div>' +
          '</div>' +
        '</article>';
    }).join('');
  }

  function renderCart() {
    var container = $('cartItems');
    var countEl = $('cartCount');
    var subtotalEl = $('cartSubtotal');
    var totalEl = $('cartTotal');
    var deliveryEl = $('cartDelivery');
    var checkoutBtn = $('checkoutBtn');

    var count = getCartCount();
    var subtotal = getCartSubtotal();

    if (countEl) countEl.textContent = String(count);
    if (subtotalEl) subtotalEl.textContent = formatMoney(subtotal);
    if (totalEl) totalEl.textContent = formatMoney(subtotal);
    if (deliveryEl) deliveryEl.textContent = 'Calculated at checkout';
    if (checkoutBtn) checkoutBtn.disabled = cart.length === 0;

    if (!container) return;

    if (cart.length === 0) {
      container.innerHTML =
        '<div class="cart-empty">' +
          '<div class="cart-empty-icon">' +
            '<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 8V6a6 6 0 1 1 12 0v2"/><path d="M3 8h18l-1 13H4L3 8z"/></svg>' +
          '</div>' +
          '<h3 class="cart-empty-title">Your bag is empty</h3>' +
          '<p class="cart-empty-text">Discover something beautiful and add it to your bag.</p>' +
          '<button class="btn btn-primary" type="button" id="emptyCartShop">Start shopping</button>' +
        '</div>';

      var emptyBtn = $('emptyCartShop');
      if (emptyBtn) {
        emptyBtn.addEventListener('click', function () {
          closeCart();
          scrollToShop();
        });
      }
      return;
    }

    container.innerHTML = cart.map(function (item, index) {
      return '' +
        '<div class="cart-item">' +
          '<img class="cart-item-img" src="' + escapeHtml(item.image) + '" alt="' + escapeHtml(item.name) + '" />' +
          '<div class="cart-item-info">' +
            '<div class="cart-item-top">' +
              '<div>' +
                '<h3 class="cart-item-name">' + escapeHtml(item.name) + '</h3>' +
              '</div>' +
              '<button class="cart-item-remove" type="button" aria-label="Remove ' + escapeHtml(item.name) + '" data-remove-index="' + index + '">' +
                '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>' +
              '</button>' +
            '</div>' +
            '<p class="cart-item-meta">Size: ' + escapeHtml(item.size) + ' / Color: ' + escapeHtml(item.color) + '</p>' +
            '<div class="cart-item-bottom">' +
              '<div class="cart-qty" aria-label="Quantity controls">' +
                '<button class="cart-qty-btn" type="button" data-cart-dec="' + index + '" aria-label="Decrease quantity">−</button>' +
                '<span class="cart-qty-num">' + item.qty + '</span>' +
                '<button class="cart-qty-btn" type="button" data-cart-inc="' + index + '" aria-label="Increase quantity">+</button>' +
              '</div>' +
              '<span class="cart-item-price">' + formatMoney(item.price * item.qty) + '</span>' +
            '</div>' +
          '</div>' +
        '</div>';
    }).join('');
  }

  function renderCheckoutSummary() {
    var itemsEl = $('summaryItems');
    var subtotalEl = $('summarySubtotal');
    var deliveryEl = $('summaryDelivery');
    var totalEl = $('summaryTotal');
    var payBtnAmount = $('payBtnAmount');

    var totals = getOrderTotal();

    if (subtotalEl) subtotalEl.textContent = formatMoney(totals.subtotal);
    if (deliveryEl) deliveryEl.textContent = totals.delivery === 0 ? (getCustomerFormData().deliveryMethod === 'pickup' ? 'Free' : formatMoney(0)) : formatMoney(totals.delivery);
    if (totalEl) totalEl.textContent = formatMoney(totals.total);
    if (payBtnAmount) payBtnAmount.textContent = formatMoney(totals.total);

    if (!itemsEl) return;

    if (cart.length === 0) {
      itemsEl.innerHTML = '<p style="font-size:14px;color:#6a625c;">Your bag is empty.</p>';
      return;
    }

    itemsEl.innerHTML = cart.map(function (item) {
      return '' +
        '<div class="summary-item">' +
          '<img class="summary-item-img" src="' + escapeHtml(item.image) + '" alt="' + escapeHtml(item.name) + '" />' +
          '<div>' +
            '<p class="summary-item-name">' + escapeHtml(item.name) + '</p>' +
            '<p class="summary-item-meta">' + escapeHtml(item.size) + ' / ' + escapeHtml(item.color) + ' &middot; Qty ' + item.qty + '</p>' +
          '</div>' +
          '<div class="summary-item-price">' + formatMoney(item.price * item.qty) + '</div>' +
        '</div>';
    }).join('');
  }

  // ===========================
  // PRODUCT MODAL
  // ===========================
  function isCollectionProduct(product) {
    if (!product) return false;
    var cat = String(product.category || '').toLowerCase();
    return cat === 'bedsheets' || cat === 'pillows' || cat === 'comfy-dress' || cat === 'nightwear' || cat === 'towels';
  }

  function collectionMeta(category) {
    var cat = String(category || '').toLowerCase();
    if (cat === 'pillows') {
      return { eyebrow: 'Pillows Collection', title: 'Choose your pillow', lead: 'Browse our pillows below. Tap one you like to select size, color, and add it to your bag.', itemLabel: 'Pillow', cta: 'Select this pillow' };
    }
    if (cat === 'comfy-dress') {
      return { eyebrow: 'Comfy Dresses Collection', title: 'Choose your comfy dress', lead: 'Browse our comfy dresses below. Tap one you like to select size, color, and add it to your bag.', itemLabel: 'Comfy Dress', cta: 'Select this dress' };
    }
    if (cat === 'nightwear') {
      return { eyebrow: 'Night Wear Collection', title: 'Choose your night wear', lead: 'Browse our night wear below. Tap one you like to select size, color, and add it to your bag.', itemLabel: 'Night Wear', cta: 'Select this night wear' };
    }
    if (cat === 'towels') {
      return { eyebrow: 'Towels Collection', title: 'Choose your towel', lead: 'Browse our towels below. Tap one you like to select size, color, and add it to your bag.', itemLabel: 'Towel', cta: 'Select this towel' };
    }
    return { eyebrow: 'Bedsheets Collection', title: 'Choose your bedsheet', lead: 'Browse our colorful bedsheets below. Tap one you like to select size, color, and add it to your bag.', itemLabel: 'Bedsheet', cta: 'Select this bedsheet' };
  }

  function renderCategoryCollection(category) {
    var grid = bedsheetsGrid;
    if (!grid) return;
    var cat = String(category || '').toLowerCase();
    var meta = collectionMeta(cat);
    var items = PRODUCTS.filter(function (p) { return String(p.category || '').toLowerCase() === cat; });
    var title = bedsheetsModalTitle;
    var eyebrow = document.querySelector('#bedsheetsModal .eyebrow');
    var lead = document.querySelector('#bedsheetsModal .checkout-lead');
    if (title) title.textContent = meta.title;
    if (eyebrow) eyebrow.innerHTML = '<span class="eyebrow-line"></span>' + escapeHtml(meta.eyebrow);
    if (lead) lead.textContent = meta.lead;

    if (!items.length) {
      grid.innerHTML = '<p class="empty-state">No items available right now. Please check back soon.</p>';
      return;
    }
    grid.innerHTML = items.map(function (p) {
      var colors = (p.colors || []).slice(0, 5).map(function (c) {
        return '<span class="product-color-dot" style="background:' + escapeHtml(c.value) + '" title="' + escapeHtml(c.name) + '"></span>';
      }).join('');
      return '' +
        '<button type="button" class="collection-card" data-collection-pick="' + escapeHtml(p.id) + '">' +
          '<img class="collection-card-img" src="' + escapeHtml(p.image) + '" alt="' + escapeHtml(p.name) + '" loading="lazy" />' +
          '<div class="collection-card-body">' +
            '<p class="collection-card-cat">' + escapeHtml(meta.itemLabel) + '</p>' +
            '<h3 class="collection-card-name">' + escapeHtml(p.name) + '</h3>' +
            '<p class="collection-card-price">' + formatMoney(p.price) + '</p>' +
            '<div class="product-colors" aria-label="Available colors">' + colors + '</div>' +
            '<span class="collection-card-cta">' + escapeHtml(meta.cta) + '</span>' +
          '</div>' +
        '</button>';
    }).join('');
  }

  function openCategoryCollection(category, preselectId) {
    renderCategoryCollection(category);
    openModal('bedsheetsModal');
    if (preselectId) {
      var el = document.querySelector('[data-collection-pick="' + preselectId + '"]');
      if (el && el.scrollIntoView) {
        try { el.scrollIntoView({ block: 'nearest' }); } catch (_) {}
      }
    }
  }

  function openProductModal(productId, options) {
    var product = getProductById(productId);
    if (!product) return;
    options = options || {};

    // For categories with multiple options (bedsheets/pillows), show collection first
    if (isCollectionProduct(product) && !options.fromCollection) {
      openCategoryCollection(product.category, product.id);
      return;
    }

    currentProduct = product;
    selectedSize = null;
    selectedColor = product.colors && product.colors.length ? product.colors[0] : { name: 'Default', value: '#cccccc' };
    selectedQty = 1;

    productModalImage.src = product.image;
    productModalImage.alt = product.name;
    productModalCategory.textContent = product.category;
    productModalTitle.textContent = product.name;
    productModalPrice.textContent = formatMoney(product.price);
    productModalDesc.textContent = product.description;
    productModalNote.textContent = '';
    productModalNote.className = 'product-modal-note';
    qtyInput.value = '1';

    renderSizeOptions(product);
    renderColorOptions(product);
    updateSelectedLabels();

    openModal('productModal');
  }

  function renderSizeOptions(product) {
    var container = $('sizeOptions');
    container.innerHTML = (product.sizes || []).map(function (size) {
      return '<button type="button" class="size-btn" data-size="' + escapeHtml(size) + '">' + escapeHtml(size) + '</button>';
    }).join('');
  }

  function renderColorOptions(product) {
    var container = $('colorOptions');
    var colors = product.colors || [];
    container.innerHTML = colors.map(function (color, index) {
      var selected = index === 0 ? ' selected' : '';
      var lightClass = isLightColor(color.value) ? ' is-light' : '';
      return '<button type="button" class="color-btn' + lightClass + selected + '" data-color-index="' + index + '" aria-label="' + escapeHtml(color.name) + '" title="' + escapeHtml(color.name) + '" style="background:' + escapeHtml(color.value) + ';"></button>';
    }).join('');
  }

  function isLightColor(hex) {
    if (!hex) return false;
    var c = hex.replace('#', '');
    if (c.length === 3) c = c[0]+c[0]+c[1]+c[1]+c[2]+c[2];
    if (c.length !== 6) return false;
    var r = parseInt(c.substr(0,2), 16);
    var g = parseInt(c.substr(2,2), 16);
    var b = parseInt(c.substr(4,2), 16);
    var yiq = ((r * 299) + (g * 587) + (b * 114)) / 1000;
    return yiq > 210;
  }

  function updateSelectedLabels() {
    $('selectedSizeLabel').textContent = selectedSize ? 'Selected: ' + selectedSize : 'Select a size';
    $('selectedColorLabel').textContent = selectedColor ? selectedColor.name : '';
  }

  function selectSize(size) {
    selectedSize = size;
    qsa('.size-btn', $('sizeOptions')).forEach(function (btn) {
      btn.classList.toggle('selected', btn.getAttribute('data-size') === size);
    });
    updateSelectedLabels();
    $('productModalNote').textContent = '';
    $('productModalNote').className = 'product-modal-note';
  }

  function selectColor(index) {
    if (!currentProduct || !currentProduct.colors) return;
    selectedColor = currentProduct.colors[index];
    qsa('.color-btn', $('colorOptions')).forEach(function (btn) {
      btn.classList.toggle('selected', Number(btn.getAttribute('data-color-index')) === index);
    });
    updateSelectedLabels();
  }

  function setQty(val) {
    var n = parseInt(val, 10);
    if (isNaN(n) || n < 1) n = 1;
    if (n > 10) n = 10;
    selectedQty = n;
    $('qtyInput').value = String(n);
  }

  // ===========================
  // CART OPERATIONS
  // ===========================
  function addToCart(product, size, color, qty) {
    var existingIndex = -1;
    for (var i = 0; i < cart.length; i++) {
      if (cart[i].productId === product.id && cart[i].size === size && cart[i].color === color.name) {
        existingIndex = i;
        break;
      }
    }

    if (existingIndex > -1) {
      cart[existingIndex].qty = Math.min(10, cart[existingIndex].qty + qty);
    } else {
      cart.push({
        productId: product.id,
        name: product.name,
        price: product.price,
        image: product.image,
        size: size,
        color: color.name,
        colorValue: color.value,
        qty: qty
      });
    }

    saveCart();
    renderCart();
  }

  function updateCartQty(index, delta) {
    if (!cart[index]) return;
    cart[index].qty += delta;
    if (cart[index].qty <= 0) {
      cart.splice(index, 1);
    } else if (cart[index].qty > 10) {
      cart[index].qty = 10;
    }
    saveCart();
    renderCart();
    renderCheckoutSummary();
  }

  function removeFromCart(index) {
    if (!cart[index]) return;
    cart.splice(index, 1);
    saveCart();
    renderCart();
    renderCheckoutSummary();
  }

  function clearCart() {
    cart = [];
    saveCart();
    renderCart();
    renderCheckoutSummary();
  }

  // ===========================
  // UI: TOASTS
  // ===========================
  function showToast(message, type) {
    var container = $('toastContainer');
    if (!container) return;
    var el = document.createElement('div');
    el.className = 'toast ' + (type === 'error' ? 'toast-error' : type === 'success' ? 'toast-success' : '');
    el.textContent = message;
    container.appendChild(el);
    setTimeout(function () {
      if (el && el.parentNode) el.parentNode.removeChild(el);
    }, 3000);
  }

  // ===========================
  // MODALS / DRAWER
  // ===========================
  function getFocusable(container) {
    if (!container) return [];
    return qsa('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])', container)
      .filter(function (el) {
        return !el.disabled && el.offsetParent !== null && getComputedStyle(el).visibility !== 'hidden';
      });
  }

  function trapFocus(e, container) {
    if (e.key !== 'Tab') return;
    var focusable = getFocusable(container);
    if (focusable.length === 0) return;
    var first = focusable[0];
    var last = focusable[focusable.length - 1];
    if (e.shiftKey) {
      if (document.activeElement === first) {
        e.preventDefault();
        last.focus();
      }
    } else {
      if (document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  }

  function openModal(id) {
    var modal = $(id);
    if (!modal) return;
    lastFocusBeforeModal = document.activeElement;
    closeAllModals(false);
    modal.classList.add('open');
    modal.setAttribute('aria-hidden', 'false');
    document.body.classList.add('modal-open');

    // focus first focusable
    window.requestAnimationFrame(function () {
      var focusable = getFocusable(modal);
      if (focusable.length) focusable[0].focus();
    });
  }

  function closeModal(id, restoreFocus) {
    var modal = $(id);
    if (!modal) return;
    modal.classList.remove('open');
    modal.setAttribute('aria-hidden', 'true');
    // if no other modals/drawer open, unlock body
    if (!anyOverlayOpen()) {
      document.body.classList.remove('modal-open');
      if (restoreFocus !== false && lastFocusBeforeModal && typeof lastFocusBeforeModal.focus === 'function') {
        lastFocusBeforeModal.focus();
        lastFocusBeforeModal = null;
      }
    }
  }

  function closeAllModals(restoreFocus) {
    ['productModal', 'checkoutModal', 'successModal'].forEach(function (id) {
      var m = $(id);
      if (m && m.classList.contains('open')) {
        m.classList.remove('open');
        m.setAttribute('aria-hidden', 'true');
      }
    });
    if (!anyOverlayOpen()) {
      document.body.classList.remove('modal-open');
      if (restoreFocus !== false && lastFocusBeforeModal && typeof lastFocusBeforeModal.focus === 'function') {
        lastFocusBeforeModal.focus();
        lastFocusBeforeModal = null;
      }
    }
  }

  function anyOverlayOpen() {
    var cartOpen = $('cartDrawer') && $('cartDrawer').classList.contains('open');
    var modalOpen = ['productModal', 'checkoutModal', 'successModal'].some(function (id) {
      var m = $(id);
      return m && m.classList.contains('open');
    });
    return cartOpen || modalOpen;
  }

  function openCart() {
    var drawer = $('cartDrawer');
    if (!drawer) return;
    lastFocusBeforeModal = document.activeElement;
    drawer.classList.add('open');
    drawer.setAttribute('aria-hidden', 'false');
    document.body.classList.add('modal-open');
    renderCart();
    window.requestAnimationFrame(function () {
      var focusable = getFocusable(drawer);
      if (focusable.length) focusable[0].focus();
    });
  }

  function closeCart(restoreFocus) {
    var drawer = $('cartDrawer');
    if (!drawer) return;
    drawer.classList.remove('open');
    drawer.setAttribute('aria-hidden', 'true');
    if (!anyOverlayOpen()) {
      document.body.classList.remove('modal-open');
      if (restoreFocus !== false && lastFocusBeforeModal && typeof lastFocusBeforeModal.focus === 'function') {
        lastFocusBeforeModal.focus();
        lastFocusBeforeModal = null;
      }
    }
  }

  // ===========================
  // CHECKOUT / PAYMENT
  // ===========================
  function openCheckout() {
    if (cart.length === 0) {
      showToast('Your bag is empty. Add a dress to continue.', 'error');
      return;
    }
    closeCart(false);
    $('checkoutError').textContent = '';
    renderCheckoutSummary();
    openModal('checkoutModal');
    syncDeliveryFields();
  }

  function syncDeliveryFields() {
    var method = $('deliveryMethod').value;
    var regionField = $('custRegion');
    var addressField = $('custAddress');
    var regionLabel = qs('label[for="custRegion"]');

    if (method === 'pickup') {
      // Pickup: region/address still useful but adjust labels
      if (regionLabel) regionLabel.textContent = 'Region';
      addressField.placeholder = 'e.g. Ablekuma or UCC Campus';
      // default region to Greater Accra for pickup convenience
      if (!regionField.value) regionField.value = 'Greater Accra';
      if (!addressField.value) addressField.value = 'Ablekuma';
    } else {
      if (regionLabel) regionLabel.textContent = 'Region';
      addressField.placeholder = 'e.g. East Legon, near A&C Mall';
      if (addressField.value === 'Pickup in Accra' || addressField.value === 'Pickup at Adora Boutique, Accra' || addressField.value === 'Ablekuma') addressField.value = '';
    }
    renderCheckoutSummary();
  }

  function validateCheckout(data) {
    if (!data.name || data.name.trim().length < 2) return 'Please enter your full name.';
    if (!data.phone) return 'Please enter your phone number.';
    if (!isValidGhanaPhone(data.phone)) return 'Please enter a valid Ghana phone number (e.g. 024 123 4567).';
    if (data.email && !isValidEmail(data.email)) return 'Please enter a valid email address.';
    if (!data.deliveryMethod) return 'Please select a delivery method.';
    if (!data.region) return 'Please select your region.';
    if (data.deliveryMethod === 'pickup' && data.region !== 'Greater Accra') {
      return 'Pickup is currently available in Accra (Greater Accra) only. Please select Greater Accra or choose delivery.';
    }
    if (!data.address || data.address.trim().length < 4) return 'Please enter your delivery address or area.';
    if (cart.length === 0) return 'Your bag is empty.';
    return '';
  }

  function setPayLoading(loading) {
    var btn = $('payBtn');
    if (!btn) return;
    btn.disabled = loading;
    var label = btn.querySelector('.btn-pay-label');
    if (label) label.textContent = loading ? 'Processing...' : 'Place order & pay';
  }

  function generateReference() {
    return 'KQ-' + Date.now().toString(36).toUpperCase() + '-' + Math.random().toString(36).slice(2, 7).toUpperCase();
  }

  function buildOrder(reference, data, totals, paymentStatus, providerResponse) {
    return {
      id: reference,
      createdAt: new Date().toISOString(),
      status: paymentStatus,
      currency: STORE.currency,
      subtotal: totals.subtotal,
      delivery: totals.delivery,
      total: totals.total,
      customer: {
        name: data.name,
        phone: normalizePhone(data.phone),
        email: data.email || '',
        region: data.region,
        address: data.address,
        deliveryMethod: data.deliveryMethod,
        note: data.note || ''
      },
      payment: {
        method: 'Mobile Money',
        network: networkLabel(data.momoNetwork),
        networkCode: data.momoNetwork,
        reference: reference,
        provider: PAYSTACK_PUBLIC_KEY ? 'Paystack' : 'Demo',
        providerResponse: providerResponse || null
      },
      items: cart.map(function (item) {
        return {
          productId: item.productId,
          name: item.name,
          price: item.price,
          qty: item.qty,
          size: item.size,
          color: item.color,
          lineTotal: item.price * item.qty
        };
      })
    };
  }

  function apiRequest(path, options) {
    if (!window.KQAuth || !API_URL) return Promise.reject(new Error('API unavailable'));
    return window.KQAuth.api(path, options);
  }

  async function handleCheckoutSubmit(e) {
    e.preventDefault();
    var data = getCustomerFormData();
    var err = validateCheckout(data);
    var errEl = $('checkoutError');
    if (err) {
      errEl.textContent = err;
      showToast(err, 'error');
      return;
    }
    errEl.textContent = '';

    var totals = getOrderTotal();
    var reference = generateReference();

    // Prefer server-created order + server-verified Paystack payment when API is online
    if (apiOnline) {
      setPayLoading(true);
      try {
        var res = await apiRequest('/api/orders', {
          method: 'POST',
          body: {
            name: data.name,
            phone: data.phone,
            email: data.email || '',
            region: data.region,
            address: data.address,
            deliveryMethod: data.deliveryMethod,
            note: data.note,
            momoNetwork: data.momoNetwork,
            items: cart.map(function (item) {
              return { productId: item.productId, qty: item.qty, size: item.size, color: item.color };
            })
          }
        });
        setPayLoading(false);
        if (res.mode === 'server_verified' && res.authorizationUrl) {
          clearCart();
          window.location.href = res.authorizationUrl;
          return;
        }
        if (PAYSTACK_PUBLIC_KEY && typeof PaystackPop !== 'undefined' && PaystackPop) {
          payWithPaystack(data, totals, res.orderId, true);
        } else {
          payDemo(data, totals, res.orderId);
        }
        return;
      } catch (apiErr) {
        setPayLoading(false);
        errEl.textContent = apiErr.message || 'Could not place your order. Please try again.';
        showToast(errEl.textContent, 'error');
        return;
      }
    }

    // Offline fallback: original client-side flow
    if (PAYSTACK_PUBLIC_KEY && typeof PaystackPop !== 'undefined' && PaystackPop && typeof PaystackPop.setup === 'function') {
      payWithPaystack(data, totals, reference, false);
    } else if (PAYSTACK_PUBLIC_KEY && (typeof PaystackPop === 'undefined' || !PaystackPop)) {
      errEl.textContent = 'Payment system could not load. Please check your connection and try again.';
      showToast('Payment system could not load.', 'error');
    } else {
      payDemo(data, totals, reference);
    }
  }

  function payDemo(data, totals, reference) {
    setPayLoading(true);
    // Simulate processing
    setTimeout(function () {
      setPayLoading(false);
      var order = buildOrder(reference, data, totals, 'Paid (Demo)', { demo: true, message: 'Demo payment successful' });
      saveOrder(order);
      completeOrder(order);
    }, 1200);
  }

  function payWithPaystack(data, totals, reference, serverOrder) {
    var email = data.email || STORE.email;
    var amountPesewas = Math.round(totals.total * 100);

    setPayLoading(true);

    try {
      var handler = PaystackPop.setup({
        key: PAYSTACK_PUBLIC_KEY,
        email: email,
        amount: amountPesewas,
        currency: 'GHS',
        ref: reference,
        channels: ['mobile_money'],
        metadata: {
          custom_fields: [
            { display_name: 'Customer Name', variable_name: 'customer_name', value: data.name },
            { display_name: 'Phone', variable_name: 'phone', value: normalizePhone(data.phone) },
            { display_name: 'Delivery Method', variable_name: 'delivery_method', value: data.deliveryMethod },
            { display_name: 'Region', variable_name: 'region', value: data.region },
            { display_name: 'Address', variable_name: 'address', value: data.address },
            { display_name: 'MoMo Network', variable_name: 'momo_network', value: networkLabel(data.momoNetwork) }
          ],
          cart_items: cart.map(function (item) {
            return { name: item.name, size: item.size, color: item.color, qty: item.qty, price: item.price };
          }),
          order_note: data.note || ''
        },
        callback: function (response) {
          setPayLoading(false);
          var statusLabel = serverOrder ? 'Awaiting verification' : 'Paid';
          var order = buildOrder(reference, data, totals, statusLabel, {
            reference: response.reference,
            status: response.status,
            trans: response.trans,
            transaction: response.transaction,
            message: response.message
          });
          saveOrder(order);
          if (serverOrder && apiOnline) {
            apiRequest('/api/orders/' + encodeURIComponent(reference) + '/client-confirm', {
              method: 'POST',
              body: { reference: response.reference }
            }).catch(function () {});
          }
          completeOrder(order);
        },
        onClose: function () {
          setPayLoading(false);
          showToast('Payment window closed. You can try again when ready.', 'error');
        }
      });
      handler.openIframe();
    } catch (err) {
      setPayLoading(false);
      $('checkoutError').textContent = 'Could not start payment. Please try again.';
      showToast('Could not start payment. Please try again.', 'error');
      console.error('Paystack error:', err);
    }
  }

  function completeOrder(order) {
    clearCart();
    closeModal('checkoutModal', false);
    closeCart(false);

    // Reset checkout form (but keep it friendly)
    $('checkoutForm').reset();
    $('deliveryMethod').value = 'delivery';
    $('checkoutError').textContent = '';
    renderCheckoutSummary();

    // Fill success modal
    $('successOrderId').textContent = order.id;
    $('successAmount').textContent = formatMoney(order.total);
    $('successMethod').textContent = order.payment.network + ' (Mobile Money)';

    var msg = 'Your payment was successful and your order has been received.';
    if (order.status === 'Awaiting verification') {
      msg = 'Your payment was submitted. We will confirm it in Paystack and send your order shortly. You can check your order status on the My Account page.';
    }
    if (order.payment.provider === 'Demo') {
      msg = 'Your demo order has been placed successfully. To accept real Mobile Money payments, add your Paystack public key in app.js.';
    }
    $('successMessage').textContent = msg;

    openModal('successModal');
    showToast('Order placed successfully!', 'success');
  }

  // ===========================
  // EVENTS
  // ===========================
  function bindEvents() {
    // Footer year
    var yearEl = $('footerYear');
    if (yearEl) yearEl.textContent = String(new Date().getFullYear());

    // Mobile nav
    var mobileToggle = $('mobileNavToggle');
    var mainNav = $('mainNav');
    if (mobileToggle && mainNav) {
      mobileToggle.addEventListener('click', function () {
        var isOpen = mainNav.classList.toggle('open');
        mobileToggle.setAttribute('aria-expanded', String(isOpen));
        mobileToggle.setAttribute('aria-label', isOpen ? 'Close menu' : 'Open menu');
      });

      // Close nav when clicking a link
      qsa('a.nav-link', mainNav).forEach(function (link) {
        link.addEventListener('click', function () {
          mainNav.classList.remove('open');
          mobileToggle.setAttribute('aria-expanded', 'false');
          mobileToggle.setAttribute('aria-label', 'Open menu');
        });
      });

      // Close nav on outside click
      document.addEventListener('click', function (e) {
        if (!mainNav.classList.contains('open')) return;
        if (mainNav.contains(e.target) || mobileToggle.contains(e.target)) return;
        mainNav.classList.remove('open');
        mobileToggle.setAttribute('aria-expanded', 'false');
        mobileToggle.setAttribute('aria-label', 'Open menu');
      });
    }

    // Visible shop search
    var searchInput = $('searchInput');
    if (searchInput) {
      searchInput.addEventListener('input', function (e) {
        activeSearch = (e.target.value || '').trim();
        renderProducts();
      });
      searchInput.addEventListener('keydown', function (e) {
        if (e.key === 'Escape') {
          searchInput.value = '';
          activeSearch = '';
          renderProducts();
        }
      });
    }

    // Easy mobile bag button
    var bottomCartBtn = $('bottomCartBtn');
    if (bottomCartBtn) bottomCartBtn.addEventListener('click', openCart);

    // Category filters
    var filterWrap = $('categoryFilters');
    if (filterWrap) {
      filterWrap.addEventListener('click', function (e) {
        var btn = e.target.closest('[data-category]');
        if (!btn) return;
        activeCategory = btn.getAttribute('data-category') || 'all';
        qsa('.pill', filterWrap).forEach(function (p) {
          p.classList.toggle('active', p.getAttribute('data-category') === activeCategory);
        });
        renderProducts();
      });
    }

    // Footer category links
    qsa('[data-filter-link]').forEach(function (link) {
      link.addEventListener('click', function () {
        var cat = link.getAttribute('data-filter-link') || 'all';
        activeCategory = cat;
        var filterWrap2 = $('categoryFilters');
        if (filterWrap2) {
          qsa('.pill', filterWrap2).forEach(function (p) {
            p.classList.toggle('active', p.getAttribute('data-category') === activeCategory);
          });
        }
        renderProducts();
      });
    });

    // Sort
    var sortSelect = $('sortSelect');
    if (sortSelect) {
      sortSelect.addEventListener('change', function (e) {
        activeSort = e.target.value;
        renderProducts();
      });
    }

    // Product grid interactions (delegation)
    var grid = $('productsGrid');
    if (grid) {
      grid.addEventListener('click', function (e) {
        var wishBtn = e.target.closest('[data-wish-id]');
        if (wishBtn) {
          e.preventDefault();
          e.stopPropagation();
          wishBtn.classList.toggle('liked');
          var liked = wishBtn.classList.contains('liked');
          wishBtn.setAttribute('aria-label', (liked ? 'Saved ' : 'Save ') + 'item');
          return;
        }

        var quickAdd = e.target.closest('[data-quick-add]');
        if (quickAdd) {
          e.preventDefault();
          e.stopPropagation();
          openProductModal(quickAdd.getAttribute('data-quick-add'));
          return;
        }

        var nameLink = e.target.closest('[data-product-link]');
        if (nameLink) {
          e.preventDefault();
          e.stopPropagation();
          openProductModal(nameLink.getAttribute('data-product-link'));
          return;
        }

        var card = e.target.closest('[data-product-id]');
        if (card) {
          openProductModal(card.getAttribute('data-product-id'));
        }
      });

      // Keyboard support for product cards
      grid.addEventListener('keydown', function (e) {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        var wishBtn = e.target.closest('[data-wish-id]');
        var quickAdd = e.target.closest('[data-quick-add]');
        if (wishBtn || quickAdd) return; // let buttons handle themselves
        var card = e.target.closest('[data-product-id]');
        if (card) {
          e.preventDefault();
          openProductModal(card.getAttribute('data-product-id'));
        }
      });
    }

    // Product modal controls
    $('productModalClose').addEventListener('click', function () { closeModal('productModal'); });
    $('productModalBackdrop').addEventListener('click', function () { closeModal('productModal'); });

    // Bedsheets collection modal
    var bedsheetsClose = $('bedsheetsClose');
    var bedsheetsBackdrop = $('bedsheetsBackdrop');
    var bedsheetsGrid = $('bedsheetsGrid');
    if (bedsheetsClose) bedsheetsClose.addEventListener('click', function () { closeModal('bedsheetsModal'); });
    if (bedsheetsBackdrop) bedsheetsBackdrop.addEventListener('click', function () { closeModal('bedsheetsModal'); });
    if (bedsheetsGrid) {
      bedsheetsGrid.addEventListener('click', function (e) {
        var pick = e.target.closest('[data-collection-pick]');
        if (!pick) return;
        e.preventDefault();
        var id = pick.getAttribute('data-collection-pick');
        closeModal('bedsheetsModal');
        openProductModal(id, { fromCollection: true });
      });
    }

    $('sizeOptions').addEventListener('click', function (e) {
      var btn = e.target.closest('[data-size]');
      if (!btn) return;
      selectSize(btn.getAttribute('data-size'));
    });

    $('colorOptions').addEventListener('click', function (e) {
      var btn = e.target.closest('[data-color-index]');
      if (!btn) return;
      selectColor(Number(btn.getAttribute('data-color-index')));
    });

    $('qtyDecr').addEventListener('click', function () { setQty(selectedQty - 1); });
    $('qtyIncr').addEventListener('click', function () { setQty(selectedQty + 1); });
    $('qtyInput').addEventListener('input', function (e) { setQty(e.target.value); });

    $('addToCartBtn').addEventListener('click', function () {
      if (!currentProduct) return;
      if (!selectedSize) {
        var note = $('productModalNote');
        note.textContent = 'Please select a size before adding to bag.';
        note.className = 'product-modal-note';
        return;
      }
      var color = selectedColor || (currentProduct.colors && currentProduct.colors[0]) || { name: 'Default', value: '#ccc' };
      addToCart(currentProduct, selectedSize, color, selectedQty);
      closeModal('productModal');
      showToast(currentProduct.name + ' added to your bag.', 'success');
      openCart();
    });

    // Cart drawer
    $('cartTrigger').addEventListener('click', openCart);
    $('cartClose').addEventListener('click', function () { closeCart(); });
    $('cartBackdrop').addEventListener('click', function () { closeCart(); });

    $('cartItems').addEventListener('click', function (e) {
      var removeBtn = e.target.closest('[data-remove-index]');
      if (removeBtn) {
        removeFromCart(Number(removeBtn.getAttribute('data-remove-index')));
        return;
      }
      var dec = e.target.closest('[data-cart-dec]');
      if (dec) {
        updateCartQty(Number(dec.getAttribute('data-cart-dec')), -1);
        return;
      }
      var inc = e.target.closest('[data-cart-inc]');
      if (inc) {
        updateCartQty(Number(inc.getAttribute('data-cart-inc')), 1);
        return;
      }
    });

    $('checkoutBtn').addEventListener('click', function () {
      openCheckout();
    });

    // Checkout modal
    $('checkoutClose').addEventListener('click', function () { closeModal('checkoutModal'); });
    $('checkoutBackdrop').addEventListener('click', function () { closeModal('checkoutModal'); });

    $('deliveryMethod').addEventListener('change', syncDeliveryFields);
    $('custRegion').addEventListener('change', renderCheckoutSummary);

    $('checkoutForm').addEventListener('submit', handleCheckoutSubmit);

    // Success modal
    $('successClose').addEventListener('click', function () { closeModal('successModal'); });
    $('successBackdrop').addEventListener('click', function () { closeModal('successModal'); });

    // Contact form (demo handler)
    var contactForm = $('contactForm');
    if (contactForm) {
      contactForm.addEventListener('submit', function (e) {
        e.preventDefault();
        var name = ($('contactName').value || '').trim();
        var phone = ($('contactPhone').value || '').trim();
        var message = ($('contactMessage').value || '').trim();
        var note = $('contactFormNote');

        if (!name || !phone || !message) {
          note.textContent = 'Please fill in all fields so we can help you.';
          note.className = 'form-note error';
          return;
        }

        // Build a WhatsApp link as a convenient "send"
        var text = 'Hello Kings and Queens Clothz and More, my name is ' + name + ' (' + phone + '). ' + message;
        var wa = STORE.whatsapp + '?text=' + encodeURIComponent(text);

        note.textContent = 'Thank you! Opening WhatsApp so you can send your message...';
        note.className = 'form-note';

        // Open WhatsApp in a new tab (user can also just see the message)
        window.open(wa, '_blank', 'noopener');

        contactForm.reset();
        setTimeout(function () {
          note.textContent = '';
        }, 6000);
      });
    }

    // Global escape key handler
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        // Close top-most overlay
        if ($('successModal').classList.contains('open')) { closeModal('successModal'); return; }
        if ($('checkoutModal').classList.contains('open')) { closeModal('checkoutModal'); return; }
        if ($('productModal').classList.contains('open')) { closeModal('productModal'); return; }
        if ($('bedsheetsModal') && $('bedsheetsModal').classList.contains('open')) { closeModal('bedsheetsModal'); return; }
        if ($('cartDrawer').classList.contains('open')) { closeCart(); return; }
        if (mainNav && mainNav.classList.contains('open')) {
          mainNav.classList.remove('open');
          mobileToggle.setAttribute('aria-expanded', 'false');
        }
        return;
      }

      // Focus trap for open overlays
      if ($('successModal').classList.contains('open')) { trapFocus(e, $('successModal')); return; }
      if ($('checkoutModal').classList.contains('open')) { trapFocus(e, $('checkoutModal')); return; }
      if ($('productModal').classList.contains('open')) { trapFocus(e, $('productModal')); return; }
      if ($('bedsheetsModal') && $('bedsheetsModal').classList.contains('open')) { trapFocus(e, $('bedsheetsModal')); return; }
      if ($('cartDrawer').classList.contains('open')) { trapFocus(e, $('cartDrawer')); return; }
    });
  }

  // ===========================
  // INIT
  // ===========================
  function prefillCustomer(user, addresses) {
    if (!user) return;
    if ($('custName') && !$('custName').value) $('custName').value = user.name || '';
    if ($('custEmail') && !$('custEmail').value) $('custEmail').value = user.email || '';
    if ($('custPhone') && !$('custPhone').value) $('custPhone').value = user.phone || '';
    var def = (addresses || []).find(function (a) { return a.is_default; }) || (addresses || [])[0];
    if (def) {
      if ($('custRegion') && !$('custRegion').value) $('custRegion').value = def.region;
      if ($('custAddress') && !$('custAddress').value) $('custAddress').value = def.address;
      if ($('custName') && !$('custName').value) $('custName').value = def.recipient_name;
      if ($('custPhone') && !$('custPhone').value) $('custPhone').value = def.phone;
    }
  }

  async function syncWithServer() {
    if (!API_URL || !window.KQAuth) return;
    try {
      var authData = await apiRequest('/api/auth/csrf');
      apiOnline = true;
      try {
        var health = await apiRequest('/api/health');
        if (health && health.paystackPublicKey) PAYSTACK_PUBLIC_KEY = health.paystackPublicKey;
      } catch (_) {}
      if (authData.user) {
        var extra = Promise.resolve({ addresses: [] });
        try { extra = apiRequest('/api/account/addresses'); } catch (_) {}
        extra.then(function (addrData) { prefillCustomer(authData.user, addrData.addresses); }).catch(function () {});
      }
      var prodData = await apiRequest('/api/products');
      if (prodData.products && prodData.products.length) {
        PRODUCTS = prodData.products;
        renderProducts();
      }
    } catch (_) {
      apiOnline = false;
    }
  }

  function init() {
    renderProducts();
    renderCart();
    renderCheckoutSummary();
    bindEvents();
    syncWithServer();

    // Expose a tiny API for debugging/customization
    window.KQStore = {
      getCart: function () { return cart.slice(); },
      clearCart: clearCart,
      getOrders: function () {
        try { return JSON.parse(localStorage.getItem('kq_orders') || localStorage.getItem('adora_orders') || '[]'); } catch (e) { return []; }
      },
      config: STORE
    };
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

})();
