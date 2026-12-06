# Browser token storage: where to keep a JWT (and why not localStorage)

Reference for the [auth-best-practices](../SKILL.md) skill. Read this when the task involves storing auth tokens in a browser, cookie flags, access + refresh tokens in a SPA, Axios 401 interceptors, refresh-token rotation, or cookie auth breaking after deploy.

Based on "Stop Storing JWTs in localStorage (Do This Instead)" by Time To Program ([YouTube](https://www.youtube.com/watch?v=7Nn7q5G11jk)).

## Core idea

A JWT is a bearer credential: like a hotel key card, **whoever holds it gets in**. The server doesn't remember sessions; it only checks the signature. So the real question isn't "does the token work?" but **"who else can pick it up?"**

> The problem was never localStorage itself. It's storing a long-lived key card where any script can pick it up and walk away with it.

Ask of any token you store: *"If a script I didn't write read this right now, what could it do, and for how long?"* If the answer is "anything, for a week", move it.

## Why localStorage is dangerous

- **localStorage is private to the website, not to your code.** Any JS on the page can read it with one line (`localStorage.getItem('token')`): every npm package in the bundle, analytics, chat widgets, ad/tracking tags added later. No prompt, no console warning, no server log.
- **Your token is only as safe as the least trustworthy script on the page.**
- **How foreign scripts get in (XSS):**
  - React escapes `{text}`, but apps punch holes, e.g. rendering user Markdown/HTML with `dangerouslySetInnerHTML`; a hidden `<img onerror=…>` in a task description runs when someone opens it.
  - Supply-chain attacks: in September 2025, popular npm packages (e.g. `chalk`, `debug`, billions of weekly downloads) were hijacked to ship code that ran in users' browsers. You only ran `npm install`.
- **Why a stolen JWT is so bad:**
  - The server can't tell the real user from the thief; the signature is valid.
  - It works until expiry (often 7–30 days in tutorials), from any device, anywhere.
  - "Logout" usually just deletes the client's copy; the attacker's copy still works.
  - Changing the password doesn't help unless you built a way to revoke old tokens.
- `sessionStorage` has the same flaw (readable by any script); it only has a shorter life.

## The three places a browser can keep a token

| Option | Readable by page JS? | Survives refresh? | Sent automatically? | Main risk |
|---|---|---|---|---|
| Web storage (local/session) | Yes, one line | Yes / until tab closes | No | XSS **steals** it |
| Memory (variable, React state/context) | Only by code that can reach it; no one-line grab | No | No | Lost on refresh |
| Cookie with `HttpOnly; Secure; SameSite` | No | Yes | Yes | CSRF can **borrow** it (mitigated by SameSite) |

### Cookie flags
- **`HttpOnly`**: JS can't see the cookie at all (not your code, not React, not a hijacked package). The browser attaches it to requests; Express middleware reads and verifies it as before. Protects against **theft**.
- **`Secure`**: only sent over HTTPS. Protects against **snooping** (e.g. café Wi-Fi).
- **`SameSite`**: controls cross-site sending. Protects against **forgery**.
  - `Strict`: only sent on requests originating from your own site.
  - `Lax`: like Strict, but still sent on normal top-level link navigation from other sites (user arrives logged in). Cross-site form POSTs and background requests go without it. **Browsers default to Lax** when unspecified.
  - `None`: sent on every cross-site request; requires `Secure`. Use only when unavoidable, and then add extra CSRF protection (a CSRF token, or checking the `Origin` header on every request).

### What HttpOnly does NOT fix
- An XSS script can't *steal* the cookie, but it can still *use* it: call your API from the open tab and the browser attaches the cookie. The damage shrinks from "key card usable anywhere for 7 days" to "acting inside the victim's open tab while it's open".
- **Storage is not your XSS defense; preventing XSS is:**
  - Sanitize any HTML you render (e.g. DOMPurify before `dangerouslySetInnerHTML`).
  - Keep dependencies updated / audited.
  - Add a Content Security Policy. In Express, `helmet` gives a good one in one line.

### The new problem cookies bring: CSRF
Browsers attach cookies to every request to your server, regardless of which site started it. A malicious page can auto-submit a hidden form that POSTs to your API (e.g. "delete all tasks"), and the browser helpfully attaches the cookie. The attacker never sees the cookie; they trick the browser into using it.
- localStorage + `Authorization` header: no CSRF (nothing is sent automatically), but XSS steals the token.
- Cookies: XSS can't steal it, but CSRF can borrow it. **`SameSite` is the fix.**

## Recommended architecture

### Decision: what to actually use
1. **React app and API are one project on the same site (most MERN apps): keep it simple.**
   Put the token (or a session ID) in **one `HttpOnly; Secure; SameSite=Lax` cookie**. No localStorage, no interceptors, no refresh logic. Protected against theft and forgery.
2. **API also serves mobile apps or other clients that need a bearer token: use the two-token setup** below (access token in memory, refresh token in an HttpOnly cookie, with rotation).
3. **localStorage is acceptable only** for a prototype, hackathon project, or internal tool where the token is short-lived and nothing valuable sits behind it, *and* you understand the trade-off.

### Two-token setup (access + refresh)

| | Access token | Refresh token |
|---|---|---|
| Lifetime | Short (~15 min) | Long (~7 days) |
| Job | Checked by the API on every request | Only gets a new access token |
| Lives in | **Memory** (React variable/auth context) | **`HttpOnly; Secure; SameSite` cookie**, `path` limited to the refresh endpoint |
| Sent via | `Authorization: Bearer …` (never automatic, so CSRF can't use it) | Browser auto-attaches, only to the refresh path |

Hotel analogy: the access card opens your room for 15 minutes; the master pass stays locked at the front desk.

#### Login flow
1. User submits email + password.
2. Express verifies, then **sets the refresh token as an HttpOnly cookie** and **returns the access token in the response body**.
3. React keeps the access token in memory (e.g. auth context) and sends it on every API call.

#### Page refresh (silent re-auth)
Memory is wiped on refresh. On app start, **before rendering protected UI**, call the refresh endpoint once; the browser attaches the refresh cookie, the server returns a fresh access token. User sees a brief spinner and is back in, without retyping the password. *Memory forgets on every refresh; the cookie remembers for it.*

#### Access-token expiry mid-session
- Add an **Axios response interceptor**: on `401`, pause, call the refresh endpoint, store the new access token, **retry the original request**.
- **Trap: concurrent 401s.** A dashboard may fire 5 requests that all 401. Don't start 5 refreshes. Keep **a single refresh in flight**; the first 401 starts it, the others await the same promise, then retry.
- If the refresh itself fails, the session is truly over: redirect to login.
- Guard against loops: don't intercept 401s from the refresh call itself; mark retried requests.

#### Refresh-token rotation and real logout
- **Rotation:** every time a refresh token is used, issue a new one and invalidate the old one.
- Store refresh tokens server-side (e.g. MongoDB), **hashed like passwords**. This reintroduces a little state, but only on refreshes (~every 15 min), not every request.
- **Reuse detection:** if an already-used refresh token is presented, someone else has a copy. **Revoke all of that user's sessions** and force re-login.
- **Logout:** delete the refresh token from the DB **and** clear the cookie. Any lingering access tokens die within ≤15 minutes.

## Deployment trap: cross-site frontend and API

- Locally, `localhost:5173` (Vite) and `localhost:5000` (Express) are the **same site**, so cookies just work.
- Deployed to different domains (e.g. frontend on Vercel, API on Render), the API cookie becomes **third-party**: `SameSite=Lax/Strict` stops it being sent.
- Switching to `SameSite=None; Secure` "works" on desktop Chrome, but **Safari (iPhone) blocks third-party cookies by default**: users log in and bounce straight back to the login page.
- **Real fix: put both on the same site.**
  - Use one domain with subdomains: `app.yourdomain.com` + `api.yourdomain.com`, or
  - Use Vercel rewrites to proxy `/api/*` to the backend so the browser sees one origin.
- Server/client checklist:
  - CORS: `credentials: true` with the **exact** frontend origin (never `*`).
  - Axios: `withCredentials: true`.
  - Behind a proxy (Render, etc.): `app.set('trust proxy', 1)`, or the `Secure` cookie never gets set.

## Implementation sketch (Express + React)

Illustrative code for the architecture above (not from the video verbatim):

```js
// server: login, refresh (with rotation + reuse detection), logout
const REFRESH_COOKIE = {
  httpOnly: true,
  secure: true,
  sameSite: 'lax',              // 'strict' also fine; avoid 'none'
  path: '/api/auth/refresh',    // only sent to the refresh endpoint
  maxAge: 7 * 24 * 60 * 60 * 1000,
};

app.set('trust proxy', 1);
app.use(helmet());
app.use(cors({ origin: 'https://app.yourdomain.com', credentials: true }));
app.use(cookieParser());

app.post('/api/auth/login', async (req, res) => {
  const user = await verifyCredentials(req.body.email, req.body.password);
  if (!user) return res.sendStatus(401);
  const refresh = await issueRefreshToken(user.id);   // stores hash in DB
  res.cookie('rt', refresh, REFRESH_COOKIE);
  res.json({ accessToken: signAccess(user.id) });     // expiresIn: '15m'
});

app.post('/api/auth/refresh', async (req, res) => {
  const token = req.cookies.rt;
  const record = token && await findRefreshByHash(hash(token));
  if (!record) return res.sendStatus(401);
  if (record.used) {                                   // reuse => theft
    await revokeAllSessions(record.userId);
    res.clearCookie('rt', REFRESH_COOKIE);
    return res.sendStatus(401);
  }
  await markUsed(record);
  const next = await issueRefreshToken(record.userId); // rotate
  res.cookie('rt', next, REFRESH_COOKIE);
  res.json({ accessToken: signAccess(record.userId) });
});

app.post('/api/auth/logout', async (req, res) => {
  if (req.cookies.rt) await deleteRefreshByHash(hash(req.cookies.rt));
  res.clearCookie('rt', REFRESH_COOKIE);
  res.sendStatus(204);
});
```

```js
// client: access token in memory + single-flight refresh interceptor
let accessToken = null;
export const setAccessToken = (t) => { accessToken = t; };

export const api = axios.create({ baseURL: '/api', withCredentials: true });

api.interceptors.request.use((cfg) => {
  if (accessToken) cfg.headers.Authorization = `Bearer ${accessToken}`;
  return cfg;
});

let refreshing = null;  // the one refresh in flight
const refresh = () =>
  (refreshing ??= api.post('/auth/refresh')
    .then((r) => { setAccessToken(r.data.accessToken); return r.data.accessToken; })
    .finally(() => { refreshing = null; }));

api.interceptors.response.use(undefined, async (err) => {
  const { config, response } = err;
  if (response?.status !== 401 || config._retry || config.url.includes('/auth/refresh')) {
    throw err;
  }
  config._retry = true;
  try {
    await refresh();
    return api(config);              // retry original request
  } catch {
    setAccessToken(null);
    window.location.assign('/login'); // session truly over
    throw err;
  }
});

// On app start (before rendering protected routes): await refresh().catch(() => {});
```

## Review checklist

When reviewing auth code, flag:
- [ ] `localStorage.setItem('token', …)` / `sessionStorage` holding a long-lived JWT.
- [ ] Long-lived access tokens (days) with no revocation path.
- [ ] Logout that only clears client state (no server-side invalidation).
- [ ] Auth cookies missing `HttpOnly`, `Secure`, or an explicit `SameSite`.
- [ ] `SameSite=None` without CSRF token / `Origin` checks.
- [ ] `dangerouslySetInnerHTML` on unsanitized user content; no CSP (`helmet`).
- [ ] Refresh tokens stored in plaintext in the DB; no rotation or reuse detection.
- [ ] 401 interceptor that can launch parallel refreshes or loop on the refresh call.
- [ ] CORS `origin: '*'` with credentials; missing `withCredentials`; missing `trust proxy` behind a proxy.
- [ ] Frontend and API on different sites in production (Safari will break login).
