import crypto from 'node:crypto';

export const ALLOWED_USER = 'KEN';
const SESSION_COOKIE = 'toeic_ken_session';
const TOKEN_TTL_MS = 30 * 24 * 60 * 60 * 1000;

function getPassword() {
  return process.env.KEN_PASSWORD || '88888888';
}

function getSecret() {
  return process.env.AUTH_SECRET || process.env.KEN_PASSWORD || 'toeic-ken-950-secret';
}

function safeEqual(a, b) {
  const bufA = Buffer.from(String(a));
  const bufB = Buffer.from(String(b));
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function verifyCredentials(username, password) {
  const normalizedUser = String(username || '').trim().toUpperCase();
  if (normalizedUser !== ALLOWED_USER) return false;
  return safeEqual(String(password || ''), getPassword());
}

export function signSessionToken() {
  const payload = {
    sub: ALLOWED_USER,
    exp: Date.now() + TOKEN_TTL_MS
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSecret())
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token) {
  if (!token || typeof token !== 'string' || !token.includes('.')) return null;
  const [encoded, sig] = token.split('.');
  if (!encoded || !sig) return null;
  const expectedSig = crypto
    .createHmac('sha256', getSecret())
    .update(encoded)
    .digest('base64url');
  if (!safeEqual(sig, expectedSig)) return null;
  try {
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    if (payload.sub !== ALLOWED_USER) return null;
    if (!payload.exp || payload.exp < Date.now()) return null;
    return payload;
  } catch {
    return null;
  }
}

function parseCookies(cookieHeader) {
  const map = {};
  if (!cookieHeader) return map;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    if (k) map[k] = decodeURIComponent(v);
  }
  return map;
}

export function getSessionFromRequest(req) {
  const authHeader = req.headers?.authorization || '';
  if (authHeader.startsWith('Bearer ')) {
    const bearer = verifySessionToken(authHeader.slice(7).trim());
    if (bearer) return bearer;
  }
  const cookies = parseCookies(req.headers?.cookie || '');
  if (cookies[SESSION_COOKIE]) {
    return verifySessionToken(cookies[SESSION_COOKIE]);
  }
  return null;
}

export function requireAuth(req, res) {
  const session = getSessionFromRequest(req);
  if (!session) {
    res.status(401).json({ error: '未登入或登入已過期，請以 KEN 身份登入' });
    return null;
  }
  return session;
}

export function setSessionCookie(res, token) {
  const isProd = Boolean(process.env.VERCEL);
  const parts = [
    `${SESSION_COOKIE}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${Math.floor(TOKEN_TTL_MS / 1000)}`
  ];
  if (isProd) parts.push('Secure');
  res.setHeader('Set-Cookie', parts.join('; '));
}

export function clearSessionCookie(res) {
  const isProd = Boolean(process.env.VERCEL);
  const parts = [
    `${SESSION_COOKIE}=`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    'Max-Age=0'
  ];
  if (isProd) parts.push('Secure');
  res.setHeader('Set-Cookie', parts.join('; '));
}
