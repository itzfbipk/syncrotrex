'use strict';

const { createHash } = require('node:crypto');
const buckets = new Map();
const submissions = new Map();
const WINDOW = 10 * 60 * 1000;
const MAX_BODY = 16 * 1024;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function reply(res, status, body) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  return res.status(status).json(body);
}

function allowedOrigin(req) {
  const allowed = new Set(['https://www.syncrotrex.com', 'https://syncrotrex.com']);
  for (const host of [process.env.VERCEL_URL, process.env.VERCEL_BRANCH_URL]) {
    if (host) allowed.add('https://' + host);
  }
  if (process.env.NODE_ENV !== 'production') {
    allowed.add('http://127.0.0.1:4173');
    allowed.add('http://localhost:4173');
  }
  return allowed.has(req.headers.origin);
}

async function readBody(req) {
  if (Number(req.headers['content-length']) > MAX_BODY) throw new Error('size');
  let body = req.body;
  if (body === undefined) {
    const chunks = []; let size = 0;
    for await (const chunk of req) {
      size += Buffer.byteLength(chunk);
      if (size > MAX_BODY) throw new Error('size');
      chunks.push(Buffer.from(chunk));
    }
    body = Buffer.concat(chunks).toString('utf8');
  }
  if (Buffer.isBuffer(body)) body = body.toString('utf8');
  if (typeof body === 'string') {
    if (Buffer.byteLength(body) > MAX_BODY) throw new Error('size');
    body = JSON.parse(body);
  }
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new Error('body');
  if (Buffer.byteLength(JSON.stringify(body)) > MAX_BODY) throw new Error('size');
  return body;
}

function text(value, min, max) {
  if (typeof value !== 'string') return null;
  const clean = value.trim();
  return clean.length >= min && clean.length <= max && !/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(clean) ? clean : null;
}

async function sendDiscord(webhookUrl, kind, fields) {
  if (!webhookUrl || !/^https:\/\/(?:canary\.|ptb\.)?discord\.com\/api\/webhooks\/\d+\/[\w-]+$/i.test(webhookUrl)) {
    return false;
  }
  const embed = kind === 'contact'
    ? {
        title: '🚀 New Website Lead!',
        description: 'A potential client just submitted the contact form.',
        color: 0x814ac8,
        fields: [
          { name: '👤 First Name', value: fields['First Name'], inline: false },
          { name: '👤 Last Name', value: fields['Last Name'], inline: false },
          { name: '✉️ Email Address', value: fields.Email, inline: false },
          { name: '📞 Phone Number', value: fields.Phone, inline: false },
          { name: '💬 Message', value: fields.Message.slice(0, 1024), inline: false },
        ],
        footer: { text: 'Syncrotrex Agency Form' },
        timestamp: new Date().toISOString(),
      }
    : {
        title: '📬 New Newsletter Subscriber!',
        description: 'Someone just subscribed to the Syncrotrex newsletter.',
        color: 0x814ac8,
        fields: [{ name: '✉️ Email Address', value: fields.email, inline: false }],
        footer: { text: 'Syncrotrex Newsletter' },
        timestamp: new Date().toISOString(),
      };
  const res = await fetch(webhookUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ embeds: [embed] }),
    signal: AbortSignal.timeout(10000),
    redirect: 'error',
  });
  return res.ok;
}

async function postJSON(url, payload) {
  return fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json', Accept: 'application/json',
      // The provider requires the genuine website context when a server forwards
      // a form. Use fixed, trusted values after validating the incoming origin.
      Origin: 'https://www.syncrotrex.com', Referer: 'https://www.syncrotrex.com/contact/',
    },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(10000),
    redirect: 'error',
  });
}

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return reply(res, 405, { ok: false, error: 'Method not allowed.' });
  }
  if (!allowedOrigin(req) || req.headers['sec-fetch-site'] === 'cross-site') {
    return reply(res, 403, { ok: false, error: 'Please submit this form from our website.' });
  }
  if (!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type'] || '')) {
    return reply(res, 415, { ok: false, error: 'JSON is required.' });
  }

  // This protects a warm function instance. Configure an edge rate limit as well;
  // serverless instances do not share this memory.
  const now = Date.now();
  for (const [key, value] of buckets) if (value.until <= now) buckets.delete(key);
  for (const [key, value] of submissions) if (value.until <= now) submissions.delete(key);
  const ip = String(req.headers['x-vercel-forwarded-for'] || req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'unknown').split(',')[0].trim();
  const client = createHash('sha256').update(ip).digest('hex');
  const bucket = buckets.get(client) || { count: 0, until: now + WINDOW };
  if (bucket.count >= 5 || (!buckets.has(client) && buckets.size >= 10000)) {
    res.setHeader('Retry-After', String(Math.ceil((bucket.until - now) / 1000)));
    return reply(res, 429, { ok: false, error: 'Too many attempts. Please try again in a few minutes.' });
  }
  bucket.count++; buckets.set(client, bucket);

  let data;
  try { data = await readBody(req); }
  catch (error) { return reply(res, error.message === 'size' ? 413 : 400, { ok: false, error: 'Invalid form data.' }); }
  if (!['contact', 'newsletter'].includes(data.kind)) return reply(res, 400, { ok: false, error: 'Unknown form.' });
  if (typeof data.website !== 'string' || data.website.trim()) return reply(res, 400, { ok: false, error: 'Unable to submit this form.' });
  const email = text(data.email, 3, 254);
  if (!email || !EMAIL.test(email)) return reply(res, 400, { ok: false, error: 'Please enter a valid email address.' });
  let payload, endpoint;
  if (data.kind === 'contact') {
    const first = text(data.firstName, 1, 100), last = text(data.lastName, 1, 100);
    const phone = text(data.phone, 1, 50), message = text(data.message, 1, 5000);
    if (!first || !last || !phone || !message || /[\r\n]/.test(first + last + phone)) {
      return reply(res, 400, { ok: false, error: 'Please complete all fields. Messages must be under 5,000 characters.' });
    }
    endpoint = 'https://formsubmit.co/ajax/support@syncrotrex.com';
    payload = { 'First Name': first, 'Last Name': last, Email: email, Phone: phone, Message: message,
      _subject: 'New Syncrotrex website inquiry', _replyto: email, _template: 'table', _captcha: 'false',
      _url: 'https://www.syncrotrex.com/contact/' };
  } else {
    // A newsletter can use Formspark or server-side Discord webhook.
    const id = process.env.NEWSLETTER_FORMSPARK_ID;
    const hasDiscord = Boolean(process.env.DISCORD_WEBHOOK_URL);
    if ((!id || !/^[A-Za-z0-9_-]{1,100}$/.test(id)) && !hasDiscord) {
      return reply(res, 503, { ok: false, error: 'Newsletter signup is temporarily unavailable. Please try again later.' });
    }
    endpoint = id && /^[A-Za-z0-9_-]{1,100}$/.test(id) ? ('https://submit-form.com/' + id) : null;
    payload = { email };
  }

  const requestId = text(data.requestId, 16, 80);
  if (!requestId || !/^[A-Za-z0-9-]+$/.test(requestId)) return reply(res, 400, { ok: false, error: 'Invalid request identifier.' });
  const key = createHash('sha256').update(client + ':' + requestId).digest('hex');
  const fingerprint = createHash('sha256').update(JSON.stringify(payload)).digest('hex');
  const previous = submissions.get(key);
  if (previous) {
    if (previous.fingerprint !== fingerprint) return reply(res, 409, { ok: false, error: 'Please submit the updated form again.' });
    if (previous.done) return reply(res, 200, { ok: true });
    return reply(res, 409, { ok: false, error: 'Your submission is still processing. Please wait before retrying.' });
  }
  if (submissions.size >= 10000) return reply(res, 503, { ok: false, error: 'Please try again shortly.' });
  submissions.set(key, { fingerprint, done: false, until: now + WINDOW });
  let deliveryCode = 'PROVIDER_UNREACHABLE', providerStatus;
  try {
    let discordOk = false;
    const discordUrl = (process.env.DISCORD_WEBHOOK_URL || '').trim();
    if (discordUrl) {
      try { discordOk = await sendDiscord(discordUrl, data.kind, payload); } catch {}
    }

    let providerOk = false;
    if (endpoint) {
      const response = await postJSON(endpoint, payload);
      providerStatus = response.status;
      deliveryCode = response.ok ? 'PROVIDER_INVALID_RESPONSE' : 'PROVIDER_HTTP_ERROR';
      const result = await response.json().catch(() => null);
      const accepted = data.kind === 'contact'
        ? result && (result.success === true || result.success === 'true')
        : result && result.email === email && !result.error;
      providerOk = Boolean(response.ok && accepted);
      if (!providerOk && !discordOk) {
        const message = typeof result?.message === 'string' ? result.message : '';
        deliveryCode = /activat|confirm your (?:form|email)/i.test(message) ? 'PROVIDER_ACTIVATION_REQUIRED'
          : /web server|HTML files/i.test(message) ? 'PROVIDER_ORIGIN_REQUIRED'
          : /captcha/i.test(message) ? 'PROVIDER_CAPTCHA_REQUIRED' : response.ok ? 'PROVIDER_REJECTED' : 'PROVIDER_HTTP_ERROR';
      }
    }

    if (!discordOk && !providerOk) {
      throw new Error('delivery');
    }
    submissions.set(key, { fingerprint, done: true, until: Date.now() + WINDOW });
    return reply(res, 200, { ok: true });
  } catch {
    submissions.delete(key);
    // Do not log submitted personal information or upstream response bodies.
    return reply(res, 502, { ok: false, error: 'We could not confirm delivery. Please retry or email support@syncrotrex.com.', code: deliveryCode, ...(providerStatus ? { providerStatus } : {}) });
  }
};
