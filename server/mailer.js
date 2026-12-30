'use strict';

const nodemailer = require('nodemailer');
const config = require('./config');

let transporter = null;
if (config.smtp.host && config.smtp.user) {
  transporter = nodemailer.createTransport({
    host: config.smtp.host,
    port: config.smtp.port,
    secure: config.smtp.secure,
    auth: { user: config.smtp.user, pass: config.smtp.pass },
    connectionTimeout: 8000,
    socketTimeout: 8000
  });
}

const isConfigured = Boolean(transporter);

async function sendMail(to, subject, text, html) {
  if (!transporter) {
    console.log(`[MAIL NOT CONFIGURED] To: ${to} | ${subject}`);
    return false;
  }
  try {
    await transporter.sendMail({ from: config.smtp.from, to, subject, text, html: html || text });
    return true;
  } catch (err) {
    console.error('Email delivery failed:', err.message);
    return false;
  }
}

module.exports = { isConfigured, sendMail };
