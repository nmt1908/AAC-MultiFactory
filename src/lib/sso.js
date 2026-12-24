// src/lib/sso.js
// Keycloak OAuth 2.1 / OIDC (PKCE S256) client for static Vite+React SPA.
// Matches endpoints and claims used in sgcs-production-dashboard-management.

export const OAUTH_ISSUER = (
  import.meta.env.VITE_OAUTH_ISSUER || "http://10.17.1.180:4150/oauth/realms/spg"
).trim();

export const OAUTH_AUTHORIZE_URL = (
  import.meta.env.VITE_OAUTH_AUTHORIZE_URL ||
  "http://10.17.1.180:4150/oauth/realms/spg/protocol/openid-connect/auth"
).trim();

export const OAUTH_TOKEN_URL = (
  import.meta.env.VITE_OAUTH_TOKEN_URL ||
  "http://10.17.1.180:4151/oauth/realms/spg/protocol/openid-connect/token"
).trim();

export const OAUTH_USERINFO_URL = (
  import.meta.env.VITE_OAUTH_USERINFO_URL ||
  "http://10.17.1.180:4151/oauth/realms/spg/protocol/openid-connect/userinfo"
).trim();

export const OAUTH_LOGOUT_URL = (
  import.meta.env.VITE_OAUTH_LOGOUT_URL ||
  "http://10.17.1.180:4150/oauth/realms/spg/protocol/openid-connect/logout"
).trim();

export const OAUTH_CLIENT_ID = (import.meta.env.VITE_OAUTH_CLIENT_ID || "").trim();

const SSO_TX_STORAGE_KEY = "aac_sso_tx";

export function getAppBaseUrl() {
  const configured = (import.meta.env.VITE_APP_URL || "").trim().replace(/\/+$/, "");
  if (configured) return configured;

  const base = (import.meta.env.BASE_URL || "/").replace(/\/+$/, "");
  return `${window.location.origin}${base}`;
}

export function getRedirectUri() {
  return `${getAppBaseUrl()}/auth/callback`;
}

export function sanitizeReturnTo(value) {
  if (!value || typeof value !== "string" || !value.startsWith("/") || value.startsWith("//")) {
    return "/home";
  }
  if (value === "/login" || value.startsWith("/auth/callback")) {
    return "/home";
  }
  return value;
}

function bytesToBase64Url(bytes) {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function randomBase64Url(byteLength) {
  const bytes = new Uint8Array(byteLength);
  window.crypto.getRandomValues(bytes);
  return bytesToBase64Url(bytes);
}

// Pure-JS SHA-256 fallback for plain HTTP contexts where window.crypto.subtle is unavailable.
function sha256PureJs(bytes) {
  const K = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ]);

  const rotr = (n, x) => (x >>> n) | (x << (32 - n));

  const bitLen = bytes.length * 8;
  const paddedLen = Math.ceil((bytes.length + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLen);
  padded.set(bytes);
  padded[bytes.length] = 0x80;

  const view = new DataView(padded.buffer);
  view.setUint32(paddedLen - 8, Math.floor(bitLen / 0x100000000), false);
  view.setUint32(paddedLen - 4, bitLen >>> 0, false);

  let h0 = 0x6a09e667;
  let h1 = 0xbb67ae85;
  let h2 = 0x3c6ef372;
  let h3 = 0xa54ff53a;
  let h4 = 0x510e527f;
  let h5 = 0x9b05688c;
  let h6 = 0x1f83d9ab;
  let h7 = 0x5be0cd19;

  const w = new Uint32Array(64);

  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i++) {
      w[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(7, w[i - 15]) ^ rotr(18, w[i - 15]) ^ (w[i - 15] >>> 3);
      const s1 = rotr(17, w[i - 2]) ^ rotr(19, w[i - 2]) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }

    let a = h0;
    let b = h1;
    let c = h2;
    let d = h3;
    let e = h4;
    let f = h5;
    let g = h6;
    let h = h7;

    for (let i = 0; i < 64; i++) {
      const S1 = rotr(6, e) ^ rotr(11, e) ^ rotr(25, e);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + K[i] + w[i]) >>> 0;
      const S0 = rotr(2, a) ^ rotr(13, a) ^ rotr(22, a);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;

      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    h0 = (h0 + a) >>> 0;
    h1 = (h1 + b) >>> 0;
    h2 = (h2 + c) >>> 0;
    h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0;
    h5 = (h5 + f) >>> 0;
    h6 = (h6 + g) >>> 0;
    h7 = (h7 + h) >>> 0;
  }

  const out = new Uint8Array(32);
  const outView = new DataView(out.buffer);
  outView.setUint32(0, h0, false);
  outView.setUint32(4, h1, false);
  outView.setUint32(8, h2, false);
  outView.setUint32(12, h3, false);
  outView.setUint32(16, h4, false);
  outView.setUint32(20, h5, false);
  outView.setUint32(24, h6, false);
  outView.setUint32(28, h7, false);
  return out;
}

async function sha256(input) {
  const encoded = new TextEncoder().encode(input);
  if (window.crypto?.subtle?.digest) {
    const digest = await window.crypto.subtle.digest("SHA-256", encoded);
    return new Uint8Array(digest);
  }
  return sha256PureJs(encoded);
}

export async function generatePkcePair() {
  const state = randomBase64Url(24);
  const codeVerifier = randomBase64Url(32);
  const hashed = await sha256(codeVerifier);
  const codeChallenge = bytesToBase64Url(hashed);
  return { state, codeVerifier, codeChallenge };
}

export function saveSsoTransaction(tx) {
  sessionStorage.setItem(SSO_TX_STORAGE_KEY, JSON.stringify(tx));
}

export function readSsoTransaction() {
  try {
    const raw = sessionStorage.getItem(SSO_TX_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function clearSsoTransaction() {
  sessionStorage.removeItem(SSO_TX_STORAGE_KEY);
}

export async function startSsoLogin({ returnTo = "/home", uiLocales } = {}) {
  if (!OAUTH_CLIENT_ID) {
    throw new Error(
      "Chưa cấu hình VITE_OAUTH_CLIENT_ID. Vui lòng liên hệ DevOps để đăng ký client SSO và cập nhật file môi trường."
    );
  }

  const redirectUri = getRedirectUri();
  const safeReturnTo = sanitizeReturnTo(returnTo);
  const { state, codeVerifier, codeChallenge } = await generatePkcePair();

  saveSsoTransaction({
    state,
    codeVerifier,
    redirectUri,
    returnTo: safeReturnTo,
  });

  const authUrl = new URL(OAUTH_AUTHORIZE_URL);
  authUrl.searchParams.set("response_type", "code");
  authUrl.searchParams.set("client_id", OAUTH_CLIENT_ID);
  authUrl.searchParams.set("redirect_uri", redirectUri);
  authUrl.searchParams.set("scope", "openid profile email");
  authUrl.searchParams.set("state", state);
  authUrl.searchParams.set("code_challenge", codeChallenge);
  authUrl.searchParams.set("code_challenge_method", "S256");
  if (uiLocales) {
    authUrl.searchParams.set("ui_locales", uiLocales);
  }

  window.location.href = authUrl.toString();
}

export async function exchangeCodeForTokens(code, codeVerifier, redirectUri) {
  const params = new URLSearchParams({
    grant_type: "authorization_code",
    client_id: OAUTH_CLIENT_ID,
    code,
    redirect_uri: redirectUri,
    code_verifier: codeVerifier,
  });

  const res = await fetch(OAUTH_TOKEN_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: params.toString(),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Token exchange failed (${res.status}): ${errText}`);
  }

  return res.json();
}

export async function fetchUserInfo(accessToken) {
  try {
    const res = await fetch(OAUTH_USERINFO_URL, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (!res.ok) return {};
    return await res.json();
  } catch {
    return {};
  }
}

export function decodeJwtClaims(jwt) {
  if (!jwt || typeof jwt !== "string") return {};
  const parts = jwt.split(".");
  if (parts.length < 2) return {};
  try {
    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, "=");
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    const json = new TextDecoder().decode(bytes);
    return JSON.parse(json);
  } catch {
    return {};
  }
}

function strClaim(claims, key) {
  const val = claims[key];
  return typeof val === "string" && val.trim() ? val.trim() : undefined;
}

export function buildSsoUser(userInfo, idToken, accessToken) {
  const claims = {
    ...decodeJwtClaims(accessToken),
    ...decodeJwtClaims(idToken),
    ...(userInfo || {}),
  };

  const sub = strClaim(claims, "sub") || "unknown";
  const preferredUsername =
    strClaim(claims, "preferred_username") ||
    strClaim(claims, "ad_account") ||
    strClaim(claims, "employee_id") ||
    sub;
  const name = strClaim(claims, "name") || preferredUsername;

  return {
    sub,
    name,
    preferredUsername,
    email: strClaim(claims, "email"),
    adAccount: strClaim(claims, "ad_account"),
    employeeId: strClaim(claims, "employee_id"),
    dept: strClaim(claims, "dept"),
    highDept: strClaim(claims, "high_dept"),
    position: strClaim(claims, "position"),
    site: strClaim(claims, "site"),
    loginMethod: strClaim(claims, "login_method"),
  };
}

export function buildSsoLogoutUrl(idTokenHint) {
  const url = new URL(OAUTH_LOGOUT_URL);
  if (OAUTH_CLIENT_ID) {
    url.searchParams.set("client_id", OAUTH_CLIENT_ID);
  }
  url.searchParams.set("post_logout_redirect_uri", `${getAppBaseUrl()}/login`);
  if (idTokenHint) {
    url.searchParams.set("id_token_hint", idTokenHint);
  }
  return url.toString();
}
