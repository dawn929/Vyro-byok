'use strict';
/**
 * vyro_modules/auth.js
 * Access-token protection + host/port config for the Vyro backend.
 * No npm packages needed (Node 18+).
 *
 * Env vars:
 *   VYRO_ACCESS_TOKEN  secret token (24+ chars) - required when HOST is public
 *   PORT               port to listen on (default 8080)
 *   HOST               interface to bind (default 0.0.0.0)
 */
const crypto = require('crypto');

const PORT = Number(process.env.PORT) || 8080;
const HOST = process.env.HOST || '0.0.0.0';
const ACCESS_TOKEN = process.env.VYRO_ACCESS_TOKEN || '';
const MIN_TOKEN_LENGTH = 24;
const OPEN_PATHS = new Set(['/health']); // reachable without a token

const LOCAL_HOSTS = new Set(['127.0.0.1', 'localhost', '::1']);

/** Call once at startup. Exits if the server would be public without a strong token. */
function validateConfig() {
  if (LOCAL_HOSTS.has(HOST)) return; // local only: token optional
  if (ACCESS_TOKEN.length < MIN_TOKEN_LENGTH) {
    console.error(
      `[auth] Refusing to listen on ${HOST} without a strong VYRO_ACCESS_TOKEN ` +
      `(need ${MIN_TOKEN_LENGTH}+ chars). Set it in your host's environment variables.`
    );
    process.exit(1);
  }
}

function safeEqual(a, b) {
  const x = crypto.createHash('sha256').update(String(a)).digest();
  const y = crypto.createHash('sha256').update(String(b)).digest();
  return crypto.timingSafeEqual(x, y);
}

function extractToken(req) {
  const auth = req.headers['authorization'] || '';
  if (auth.startsWith('Bearer ')) return auth.slice(7).trim();
  return String(req.headers['x-vyro-token'] || '').trim();
}

/** Sets CORS headers. Returns true if it answered a preflight (caller should stop). */
function applyCors(req, res) {
  res.setHeader('Access-Control-Allow-Origin', process.env.VYRO_ALLOWED_ORIGIN || '*');
  res.setHeader('Access-Control-Allow-Headers', 'Authorization, X-Vyro-Token, Content-Type');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return true;
  }
  return false;
}

/** Returns true if the request is allowed. Otherwise sends 401 and returns false. */
function checkAuth(req, res) {
  if (!ACCESS_TOKEN) return true; // local-only mode (validateConfig blocks public use)
  const path = (req.url || '').split('?')[0];
  if (OPEN_PATHS.has(path)) return true;
  const token = extractToken(req);
  if (token && safeEqual(token, ACCESS_TOKEN)) return true;
  res.writeHead(401, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ error: 'Unauthorized' }));
  return false;
}

module.exports = { PORT, HOST, validateConfig, applyCors, checkAuth };
