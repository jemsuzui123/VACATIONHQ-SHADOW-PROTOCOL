import { createHmac, timingSafeEqual } from 'node:crypto';

const COOKIE_NAME = 'vhq_session';
const SESSION_SECONDS = 60 * 60 * 24 * 30;

function sendJson(response, status, payload) {
  response.statusCode = status;
  response.setHeader('Content-Type', 'application/json; charset=utf-8');
  response.setHeader('Cache-Control', 'no-store, max-age=0');
  response.end(JSON.stringify(payload));
}

function secureEqual(left, right) {
  const a = Buffer.from(String(left));
  const b = Buffer.from(String(right));
  return a.length === b.length && timingSafeEqual(a, b);
}

function signature(expiry, password) {
  return createHmac('sha256', password).update(String(expiry)).digest('hex');
}

function cookieValue(request) {
  const cookieHeader = request.headers.cookie ?? '';
  const prefix = `${COOKIE_NAME}=`;
  const pair = cookieHeader.split(';').map((part) => part.trim()).find((part) => part.startsWith(prefix));
  return pair ? decodeURIComponent(pair.slice(prefix.length)) : '';
}

function isAuthenticated(request, password) {
  const token = cookieValue(request);
  const separator = token.indexOf('.');
  if (separator < 1) return false;
  const expiry = token.slice(0, separator);
  const providedSignature = token.slice(separator + 1);
  if (!/^\d+$/.test(expiry) || !/^[a-f\d]{64}$/i.test(providedSignature)) return false;
  if (Number(expiry) <= Date.now()) return false;
  return secureEqual(providedSignature, signature(expiry, password));
}

export default function handler(request, response) {
  response.setHeader('Vary', 'Cookie');
  const password = process.env.VACATION_HQ_PASSWORD;
  if (!password) return sendJson(response, 503, { error: 'Password access is not configured.' });

  if (request.method === 'GET') {
    return isAuthenticated(request, password)
      ? sendJson(response, 200, { authenticated: true })
      : sendJson(response, 401, { authenticated: false });
  }

  if (request.method === 'POST') {
    const supplied = typeof request.body?.password === 'string' ? request.body.password : '';
    if (!supplied || !secureEqual(supplied, password)) return sendJson(response, 401, { error: 'Invalid password.' });
    const expiry = Date.now() + SESSION_SECONDS * 1000;
    const token = `${expiry}.${signature(expiry, password)}`;
    response.setHeader('Set-Cookie', `${COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${SESSION_SECONDS}`);
    return sendJson(response, 200, { authenticated: true });
  }

  if (request.method === 'DELETE') {
    response.setHeader('Set-Cookie', `${COOKIE_NAME}=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0`);
    return sendJson(response, 200, { authenticated: false });
  }

  response.setHeader('Allow', 'GET, POST, DELETE');
  return sendJson(response, 405, { error: 'Method not allowed.' });
}
