/* Shared API configuration for all pages.
   Point this at your Render Web Service (server/). */
(function () {
  'use strict';
  var defaultUrl = 'https://kings-and-queens-api.onrender.com';
  var params = new URLSearchParams(window.location.search);
  var override = params.get('api') || localStorage.getItem('kq_api_url') || '';
  window.KQ_API_URL = (override || defaultUrl).replace(/\/+$/, '');
})();
