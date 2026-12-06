---
name: auth-best-practices
description: Authentication and authorization best practices for web, mobile and API apps. Helps choose between server-side sessions, JWT or opaque access tokens, OAuth 2.0 and OpenID Connect, and store tokens safely. Use when designing, building or reviewing login, signup, logout, Sign in with Google or Microsoft, JWT, access and refresh tokens, refresh token rotation, auth cookies (HttpOnly, Secure, SameSite), tokens in localStorage, XSS and CSRF defenses, PKCE, CORS with credentials, or auth for React, Express, Node, MERN, Android, iOS or microservices.
license: MIT
metadata:
  author: SSujitX
  version: "1.0.0"
  category: security
---

# Auth best practices: sessions vs JWT vs OAuth vs OIDC

Pick the simplest auth architecture that meets the security needs, then implement it without the classic mistakes. For **where to store tokens in a browser** (localStorage vs memory vs cookies, refresh-token flow, Axios interceptor, deployment issues), read [references/browser-token-storage.md](references/browser-token-storage.md).

## Core idea

Sessions, JWTs and OAuth are **not three competing answers to the same question**. They solve different parts of the problem:

| Concept | Question it answers / role |
|---|---|
| **Authentication** | *Who are you?* (verifying identity, e.g. email + password) |
| **Authorization** | *What are you allowed to do?* (user sees own profile; admin manages all users) |
| **Sessions / JWTs** | Two ways to **maintain or represent authenticated state** |
| **OAuth 2.0** | **Delegated authorization**: an app gets *limited* access to a resource with the user's permission, without the user's password |
| **OpenID Connect (OIDC)** | An **identity layer on top of OAuth 2.0**: standardized login via an identity provider (Google, Microsoft, etc.) |

The best architecture isn't the most fashionable one; it's the one that solves the actual problem with the **least unnecessary complexity** while meeting security requirements. **Don't pick JWT by default.**

## Quick decision

| Building | Use |
|---|---|
| Traditional / server-rendered website, or SPA + API on the same site | Server-side session (or token) in one `HttpOnly; Secure; SameSite=Lax` cookie |
| API also used by mobile apps or other bearer-token clients | Short-lived access token (JWT or opaque) + rotating refresh token |
| Several backend services that must verify the caller | JWT access tokens from a trusted authorization server, audience-scoped per service |
| Your app needs access to another service's resources | OAuth 2.0 (authorization code + PKCE; client credentials for machine-to-machine) |
| Users sign in via Google / Microsoft / another IdP | OpenID Connect, then your own session or tokens |
| Several of the above | Combine them: OIDC login, then a server session, then OAuth tokens for downstream calls |

## Server-side sessions

**Flow:**
1. User submits credentials.
2. Server verifies them and creates a session in a store (database, Redis, etc.).
3. Server sends a session ID to the browser in a cookie.
4. Browser sends the cookie on later requests; server looks up the session to identify the user.

Session data lives **on the server**; the browser holds only an identifier.

- **Pros:** straightforward; **easy to revoke** (lost laptop: invalidate the session server-side); natural fit for server-rendered apps with no token machinery.
- **Cons:** needs a session store; multiple servers need **shared session state** (a well-understood, widely used solution).
- **Hardening:** a stolen session cookie lets an attacker impersonate the user, so use `HttpOnly`, `Secure`, an appropriate `SameSite`, HTTPS, **session ID regeneration after login and privilege changes**, and **CSRF protection**.

Sessions are **not outdated**; they're an excellent default for many apps.

## JWTs (JSON Web Tokens)

**Structure:** `header.payload.signature` (encoded, dot-separated)
- **Header:** token type and signing algorithm.
- **Payload:** claims (`sub`, `iss`, `aud`, `exp`, permissions/scopes).
- **Signature:** proves the token wasn't altered and was signed by a trusted party.

**A normal signed JWT is not encrypted.** Anyone holding it can decode the header and payload. Never put passwords, secret API keys or sensitive personal data in it.

**Typical flow (e.g. mobile app calling an API):**
1. User logs in; server verifies and issues an access token (possibly a JWT).
2. Client stores it using the platform's secure storage.
3. Client sends `Authorization: Bearer <access token>`.
4. API validates the **signature** and checks **issuer, audience, expiry**, then applies authorization rules.

**Why people use them:** a service can often validate a JWT **without a session lookup per request**, useful when many distributed services verify tokens; standardized claims give a portable, signed identity.

**Don't assume they're faster or more scalable.** Validation, key management, revocation and authorization checks still cost something. If you need **immediate revocation**, you end up with a denylist, token versioning or similar server-side state, and much of the statelessness advantage disappears.

**Downsides:**
- **Revocation:** logout that deletes the client's token doesn't invalidate a stolen copy; it works until expiry. Hence **short-lived access tokens + refresh tokens**, and refresh tokens need their own controls: secure storage, **rotation**, **reuse detection**.
- **Browser storage:** `localStorage` is readable by any script on the page, so one XSS bug or compromised npm package can steal the token. See [references/browser-token-storage.md](references/browser-token-storage.md).
- **JWT is a token format, not an auth system.** It doesn't solve login, logout, refresh, account recovery or authorization for you.

## OAuth 2.0

Primarily an **authorization framework**, not a login protocol (despite the "Continue with Google" association).

**Example:** a calendar app needs to read the user's Google Calendar. Don't ask for (or store) their Google password. Redirect the user to Google's authorization server; they sign in if needed and approve the requested scopes; Google issues an **access token** limited to those scopes; the app calls the permitted APIs with it.

**Authorization code flow + PKCE:**
- The **authorization code flow** is the central OAuth pattern for web, mobile and native apps.
- **Public clients** (browser SPAs, native/mobile apps) **must use PKCE** (Proof Key for Code Exchange), so an intercepted authorization code can't be redeemed by an attacker.
- **Confidential clients** (can keep a secret server-side): use proper confidential-client configuration and server-side handling.
- Always: HTTPS, exact **redirect URIs**, and validate protocol parameters (`state`, and `nonce` for OIDC). Security depends on implementing the protocol correctly.

## OpenID Connect (OIDC): "Sign in with Google"

- OIDC builds on OAuth 2.0 and adds **identity**, including an **ID token** describing the authenticated user.
- For "Sign in with Google/Microsoft", use **OIDC**, not bare OAuth.
- **Different tokens, different purposes:** an **OAuth access token** is for calling protected resources and is **not proof of identity**; an **OIDC ID token** carries authentication claims for the client it was issued to.
- Validate ID tokens: **signature, issuer, audience, time claims** (`exp`, `iat`) and `nonce`.

## Side-by-side comparison

| Question | Sessions | JWT access tokens | OAuth 2.0 |
|---|---|---|---|
| Where is state? | Server; browser holds session ID | Client holds token; resource server validates signed claims without a lookup | Authorization server issues tokens (JWT **or opaque**); client uses them per flow |
| Logout / revocation | Server-side invalidation: easy | Immediate revocation needs extra mechanisms; short expiry limits but doesn't revoke | Depends on token type and provider; refresh tokens often revocable, issued access tokens may live until expiry |
| Scaling | Shared session store across instances | Convenient across services that trust the same issuer and keys | Built for delegation across clients, authorization servers and resource servers |
| Use when | Conventional web app wanting simple, centrally managed login | Portable tokens that many services validate, **and** you'll manage expiry, keys, revocation | One app needs authorized access to **another service's** resources |

## Scenarios

### 1. Traditional web app (dashboard, e-commerce, SaaS)
**Start with server-side sessions + secure cookies.** Don't use JWT just because it's popular.
- HTTPS everywhere; cookie flags `HttpOnly`, `Secure`, `SameSite`.
- Regenerate the session ID after login and privilege changes.
- CSRF defenses appropriate to your cookie setup.
- Invalidate the session server-side on logout.

For a React SPA with its own API on the same site, the same advice holds: one `HttpOnly; Secure; SameSite=Lax` cookie, no localStorage, no refresh logic. Details in [references/browser-token-storage.md](references/browser-token-storage.md).

### 2. Mobile app calling an API (Android / iOS)
- **Short-lived access token + refresh token.** JWT is *one* option; **opaque tokens** work well too, especially with centralized introspection/control.
- Authenticating against your own backend: design a first-party auth flow.
- Needs Google/Microsoft/etc.: use the provider's supported OAuth/OIDC flow (**authorization code + PKCE**).
- Store long-lived credentials in OS secure storage (Android Keystore, iOS Keychain).
- **Never embed confidential client secrets in a mobile app.**

### 3. Multiple backend services (gateway, orders, payments, reporting)
- A **JWT access token from a trusted authorization server**: each resource server validates **signature, issuer, audience, expiry, scopes**.
- **Don't forward the same token to every service.** Tokens should be intended (audience) for the resource receiving them; each service enforces its own authorization rules.
- **Machine-to-machine:** OAuth **client credentials** flow where an authorization server fits; otherwise workload identity or other service authentication (e.g. mTLS).
- Choose by **trust boundaries and infrastructure**, not by the number of services.

### 4. Login with Google
- Use **OIDC** via Google's supported sign-in flow; validate the ID token (signature, issuer, audience, time claims).
- Then decide how **your** app keeps login state: a **server-side session** for a website, or a token-based session for a mobile app.
- OAuth/OIDC handle the *external identity*; sessions/tokens handle access to *your* app. Complementary, not competing.

## Review checklist: common mistakes

1. **"JWTs are more secure than sessions."** Security depends on implementation, storage, expiry, key management and revocation.
2. **"JWT payloads are secret."** A signed JWT is readable by whoever holds it. No sensitive data unless you deliberately use encryption (JWE).
3. **Using an OAuth 2.0 access token as login proof.** Use OpenID Connect for user authentication.
4. **Forgetting token theft and logout.** Deleting a client-side token doesn't kill a stolen copy. Design expiry, revocation, refresh-token rotation and session invalidation deliberately.
5. **Storing credentials carelessly.** Long-lived JWT in `localStorage`; auth cookies without `HttpOnly`/`Secure`/`SameSite`; refresh tokens stored unhashed in the database.
6. **Treating XSS and CSRF as the same threat.** XSS needs sanitized HTML, updated dependencies and a Content Security Policy; CSRF needs `SameSite` cookies, CSRF tokens or `Origin` checks.
7. **Missing PKCE, loose redirect URIs, or client secrets shipped in mobile/SPA code.**
8. **Cross-site cookie setups in production** (frontend and API on different domains): Safari blocks third-party cookies, so put both on the same site.
9. **Rolling your own crypto or auth protocol.** Use mature frameworks, trusted identity providers and established security libraries.

## Sources

- "Stop Choosing JWT by Default! Sessions vs JWT vs OAuth Explained" by Time To Program ([YouTube](https://www.youtube.com/watch?v=KKlLRN58Dhw))
- "Stop Storing JWTs in localStorage (Do This Instead)" by Time To Program ([YouTube](https://www.youtube.com/watch?v=7Nn7q5G11jk))
