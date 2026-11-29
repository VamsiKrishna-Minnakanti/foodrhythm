# FoodRhythm Capacitor managed Google sign-in

## Supported approach
Keep Google **Managed by Lovable** and existing email/password authentication. Android and iOS package/bundle identifiers are `app.foodrhythm.mobile`. Both shells load `https://foodrhythm.lovable.app`.

Use the system browser, not the WebView and not native Google ID-token exchange. The earlier guide's additional authorized-client-ID list and native token-exchange instructions were incorrect for this managed configuration and are superseded by this contract.

## Deployment / preview
This implementation is **unpublished**. The database migration and server encryption secret have been applied through Lovable; Google was confirmed already enabled. Existing account data and website sign-in code were not changed.

Preview entry (replace placeholders, never include the verifier):
`https://id-preview--cbc007bd-7523-4fa2-8865-0634dc7f71b0.lovable.app/auth/mobile?code_challenge=<S256_CHALLENGE>&code_challenge_method=S256&state=<STATE>`

Local browser validation uses `http://localhost:8080/auth/mobile` with the same parameters. The editor preview is not a distribution URL and may need editor access when opened externally.

After an explicit future publish, the native integration entry is:
`https://foodrhythm.lovable.app/auth/mobile?code_challenge=<S256_CHALLENGE>&code_challenge_method=S256&state=<STATE>`

All issue/redemption requests MUST use the same deployment origin as the entry. Do not mix preview sign-in with published redemption while validating.

## Exact app contract
1. Generate a fresh cryptographically random verifier for every attempt. RFC 7636 format: 43–128 characters from `[A-Za-z0-9._~-]`; recommended: base64url without padding of 32 random bytes (43 characters).
2. Compute `code_challenge = BASE64URL_WITHOUT_PADDING(SHA256(ASCII(code_verifier)))` (43 characters). Only `S256` is accepted.
3. Generate independent random state: base64url without padding of 32 random bytes. Accepted length: 32–128 URL-safe characters. Retain state, verifier, deployment origin and start time privately in the initiating app; never put the verifier in the browser URL or logs. Expire the pending attempt after 10 minutes and replace it on each new attempt.
4. Open the entry URL in the **system browser**, using Capacitor Browser or the platform browser API. Do not navigate the WebView to it. The browser page starts the existing managed Google helper with a same-origin public return of `/auth/mobile`. It remembers the pending challenge/state in that browser tab's session storage. A second explicit browser click confirms the signed-in account before issuing the handoff.
5. The browser returns to the exact fixed URL:
   `foodrhythm://auth-callback?code=<HANDOFF_CODE>&state=<STATE>`
   There are only two success parameters. `code` is 43-character base64url; `state` exactly echoes the app's initiating state. No access/refresh tokens, user IDs, email addresses, verifier or arbitrary return URL are included. No failure deep link is sent; cancellation/errors stay in the browser and the app expires/restarts its pending attempt.
6. Accept only scheme `foodrhythm`, host `auth-callback`, empty path, no fragment, exactly one `code` and `state`, and no unexpected parameters. Compare state with the pending app attempt before redeeming. Reject unsolicited/stale/duplicate callbacks. Register callback handlers before opening the browser and handle both warm launches and cold starts.
7. Redeem using HTTPS POST to `<ENTRY_ORIGIN>/api/public/mobile-auth/v1/redeem`, `Content-Type: application/json`, `Cache-Control: no-store`, no cookies and no bearer needed:

```json
{
  "code": "<HANDOFF_CODE>",
  "code_verifier": "<ORIGINAL_PRIVATE_VERIFIER>"
}
```

Success, HTTP 200:
```json
{
  "session": {
    "access_token": "<ACCESS_TOKEN>",
    "refresh_token": "<REFRESH_TOKEN>",
    "expires_at": 1900000000,
    "token_type": "bearer"
  },
  "state": "<ORIGINAL_STATE>"
}
```

`expires_at` is the access-token expiry as Unix seconds, not the handoff expiry. Verify returned state before installing the session. Tokens are returned only in this no-store JSON body. Never log requests/responses or use URL parameters to transfer them into the WebView.

8. Install `session` through the existing FoodRhythm WebView auth client's `supabase.auth.setSession({access_token, refresh_token})` using a trusted app-to-WebView bridge. Confirm `supabase.auth.getUser()` succeeds before navigating the WebView to `/coach`. Native session storage alone does not sign in the WebView. Preserve the existing auth listener so meal/profile/account caches hydrate normally. Use structured bridge messaging, never interpolate token strings into executable JavaScript. Close the system browser where supported. Clear pending verifier/state after success or any terminal failure; preserve them only while waiting for a callback.
9. Let the existing auth client refresh the session. If tokens are held natively as well, protect them in Keychain/Keystore and coordinate refresh rather than having independent browser/native/WebView refresh loops. Sign-out must clear the installed session and pending attempts.

## Expiry, replay and isolation
- Handoff lifetime: **120 seconds** from server database issuance; strict `expires_at > now()`. The client may expire sooner but never later.
- Matching code plus verifier is consumed by one atomic PostgreSQL `DELETE ... RETURNING`. Exactly one simultaneous redemption can succeed.
- A wrong verifier does not consume the handoff. Wrong code, wrong verifier, expired code and replay all return the same HTTP 400 `invalid_handoff`, without revealing which check failed.
- Once consumed, failures during decryption, session revalidation or network response delivery cannot be retried with that code. Start a new browser sign-in. There is no idempotent replay of token responses.
- At most **5 unexpired handoffs per account**; further issuance returns 429. The database serializes issuance per account. Expired ciphertext rows are purged on later issuance, not by a polling job.
- The issuing bearer is validated through Auth. Its refresh token is independently refreshed/validated, must identify the same account, and is rotated before escrow. The browser adopts the returned rotated credentials too.
- Escrow is AES-GCM encrypted with a server-only generated key. Authenticated associated data binds it to the hashed code and S256 challenge. Plaintext codes/verifiers are not stored; tokens are never persisted in plaintext. Redemption revalidates the access token and compares its account with the stored owner.
- Direct table access is locked with RLS and no anon/authenticated table grants. Narrow security-definer RPCs issue only for `auth.uid()` and atomically redeem only with both proofs. No service-role client or caller-supplied user ID is used. Existing application data remains protected by its existing RLS.

## Browser-only issuance endpoint
The browser uses `POST /api/public/mobile-auth/v1/issue` on the same origin. It requires a valid bearer AND a same-origin `Origin` header. Cookies alone never authorize it.

```json
{
  "code_challenge": "<S256_CHALLENGE>",
  "code_challenge_method": "S256",
  "state": "<STATE>",
  "refresh_token": "<BROWSER_REFRESH_TOKEN>"
}
```

HTTP 200:
```json
{
  "callback_url": "foodrhythm://auth-callback?code=<CODE>&state=<STATE>",
  "expires_in": 120,
  "browser_session": {
    "access_token": "<ROTATED_ACCESS_TOKEN>",
    "refresh_token": "<ROTATED_REFRESH_TOKEN>",
    "expires_at": 1900000000,
    "token_type": "bearer"
  }
}
```

The browser installs `browser_session` to keep its session current, then opens `callback_url`. Native apps should not call issuance themselves.

## Limits / errors / CORS
- Strict schemas reject extra fields, including owner IDs and arbitrary callback URLs.
- Issuance body ≤16,384 bytes; redemption body ≤1,024 bytes, enforced while streaming, including bodies without Content-Length.
- Responses: `Cache-Control: no-store, max-age=0`, `Pragma: no-cache`, `Referrer-Policy: no-referrer`, `X-Content-Type-Options: nosniff`.
- Errors: `{ "error": { "code": "<CODE>", "message": "<SAFE_MESSAGE>" } }`. Never inspect/log token-bearing request/response bodies or raw provider errors.
- 400: `invalid_json`, `validation_failed`, `invalid_handoff`; 401: `unauthorized`, `session_mismatch`; 403: `origin_not_allowed`; 404: `not_found`; 405: `method_not_allowed`; 413: `payload_too_large`; 415: `unsupported_media_type`; 429: `rate_limited`; 500: `handoff_failed`; 503: `not_configured`.
- Redemption allows native requests without Origin, same-origin fetch, and Capacitor defaults `capacitor://localhost`, `http://localhost`, `https://localhost`. Preflight OPTIONS is supported. Untrusted web origins are rejected. Do not use wildcard CORS or send cookies. A custom WebView origin needs an explicit server allowlist update.

## Lovable / Google redirect configuration
Keep Google **Managed by Lovable**. No new Google OAuth clients or secrets are needed.

Google's return is the already-allowed same-origin HTTPS page `/auth/mobile`. The **app's deep link is produced by FoodRhythm after authentication**, not passed as Google's or Lovable's OAuth redirect. Therefore this implementation does **not require adding `foodrhythm://auth-callback` to the Auth Redirect URLs list**. No Site URL, Google credentials or email settings were changed. The existing website origin is already allowed.

## Native wrapper work (not included in this web/backend change)
Use package/bundle ID `app.foodrhythm.mobile` for the actual Android/iOS apps. The historical checked-in packaging kit still carries its legacy ID; do not blindly rebuild that kit with the old ID.

Android intent filter inside the main activity:
```xml
<intent-filter>
  <action android:name="android.intent.action.VIEW" />
  <category android:name="android.intent.category.DEFAULT" />
  <category android:name="android.intent.category.BROWSABLE" />
  <data android:scheme="foodrhythm" android:host="auth-callback" />
</intent-filter>
```

For iOS, register `foodrhythm` in `CFBundleURLTypes` / `CFBundleURLSchemes`; the app validates host `auth-callback`. Wire Capacitor App `appUrlOpen` and `getLaunchUrl()`, browser opening, private pending-attempt persistence, redemption, and trusted WebView session installation. The web/backend code does not intercept the existing website button or inject an uninstalled native plugin.

## Validation status
All 35 automated tests pass, including 11 handoff security tests. The new browser entry renders in local preview. A signed-in temporary test account reaches the real issuer, but its sandbox-minted session cannot be refreshed; real issuance correctly rejects it with `401 session_mismatch`. Genuine managed Google -> refresh -> native callback -> installed WebView session is **not yet verified** and needs a real Google sign-in plus the Android/iOS wiring. The published site has not been updated.

Additional live database checks passed using a temporary test account: five pending handoffs allowed, sixth rejected, wrong verifier leaves the row intact, concurrent redemption yields exactly one winner, replay returns no row, direct table access is denied, and the account can still read its own profile. The signed-in SaviAI view was confirmed in the browser. Test ciphertext was consumed/cleaned; no real session tokens were stored by these database-only checks.
