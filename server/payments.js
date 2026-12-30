'use strict';

const config = require('./config');

async function paystackRequest(path, options = {}) {
  if (!config.paystackSecretKey) throw new Error('PAYSTACK_SECRET_KEY is not configured');
  const res = await fetch(`${config.paystackBaseUrl}${path}`, {
    method: options.method || 'GET',
    headers: {
      Authorization: `Bearer ${config.paystackSecretKey}`,
      'Content-Type': 'application/json'
    },
    body: options.body ? JSON.stringify(options.body) : undefined,
    signal: AbortSignal.timeout(15000)
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.status) {
    throw new Error(data.message || `Paystack request failed (${res.status})`);
  }
  return data.data;
}

async function initializeTransaction({ email, amountPesewas, reference, callbackUrl, metadata }) {
  return paystackRequest('/transaction/initialize', {
    method: 'POST',
    body: {
      email,
      amount: amountPesewas,
      currency: 'GHS',
      reference,
      channels: ['mobile_money'],
      callback_url: callbackUrl,
      metadata
    }
  });
}

async function verifyTransaction(reference) {
  return paystackRequest(`/transaction/verify/${encodeURIComponent(reference)}`);
}

module.exports = { paystackRequest, initializeTransaction, verifyTransaction, isConfigured: Boolean(config.paystackSecretKey) };
