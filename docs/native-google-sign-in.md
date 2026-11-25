# Native Google sign-in (Android Kotlin Compose + iOS SwiftUI)

The web app keeps using the managed Lovable Google broker (`lovable.auth.signInWithOAuth("google")`) — nothing here changes it.
Native apps get a Google **ID token** on the device and exchange it with Supabase Auth via `signInWithIdToken`. The resulting `access_token` is the bearer for `/api/mobile/v1/*` and `/api/coach`.

## Placeholders
| Placeholder | Meaning |
|---|---|
| `<SUPABASE_URL>` / `<PUBLISHABLE_KEY>` | Backend URL and publishable key (never a service key) |
| `<GOOGLE_WEB_CLIENT_ID>` | Google "Web application" OAuth client ID (Android uses it as the token audience) |
| `<GOOGLE_ANDROID_CLIENT_ID>` | Google "Android" client (package `app.fittrack.mobile` + SHA-1 of the signing key) |
| `<GOOGLE_IOS_CLIENT_ID>` | Google "iOS" client (bundle ID `app.fittrack.mobile`) |
| `<GOOGLE_IOS_REVERSED_CLIENT_ID>` | `com.googleusercontent.apps.<...>` from the iOS client |

## 1. Google Cloud (owner, one time)
1. OAuth consent screen: scopes `openid`, `userinfo.email`, `userinfo.profile`.
2. Create three OAuth clients: Web, Android (package name + debug and release SHA-1: `keytool -list -v -keystore <KEYSTORE>`), iOS (bundle ID).

## 2. Backend auth settings (owner, one time)
Cloud → Users → Auth settings → Sign In Methods → Google: add `<GOOGLE_WEB_CLIENT_ID>`, `<GOOGLE_IOS_CLIENT_ID>` (and `<GOOGLE_ANDROID_CLIENT_ID>`) to the **authorized client IDs** list, keeping the existing web configuration. Enable **Skip nonce check** only if your iOS SDK version cannot pass a nonce (prefer passing one).

## 3. Android (Credential Manager + supabase-kt)
```kotlin
// build.gradle: androidx.credentials:credentials, credentials-play-services-auth,
// com.google.android.libraries.identity.googleid:googleid, io.github.jan-tennert.supabase:auth-kt
val supabase = createSupabaseClient("<SUPABASE_URL>", "<PUBLISHABLE_KEY>") { install(Auth) }

suspend fun signInWithGoogle(context: Context) {
    val rawNonce = UUID.randomUUID().toString()
    val hashedNonce = MessageDigest.getInstance("SHA-256")
        .digest(rawNonce.toByteArray()).joinToString("") { "%02x".format(it) }
    val option = GetGoogleIdOption.Builder()
        .setServerClientId("<GOOGLE_WEB_CLIENT_ID>")
        .setFilterByAuthorizedAccounts(false)
        .setNonce(hashedNonce)
        .build()
    val result = CredentialManager.create(context).getCredential(
        context, GetCredentialRequest.Builder().addCredentialOption(option).build())
    val idToken = GoogleIdTokenCredential.createFrom(result.credential.data).idToken
    supabase.auth.signInWith(IDToken) {
        this.idToken = idToken; provider = Google; nonce = rawNonce
    }
    // supabase.auth.currentAccessTokenOrNull() -> Authorization: Bearer <token>
}
```

## 4. iOS (GoogleSignIn-iOS + supabase-swift)
Info.plist: `GIDClientID = <GOOGLE_IOS_CLIENT_ID>` and a URL type with scheme `<GOOGLE_IOS_REVERSED_CLIENT_ID>`.
```swift
import GoogleSignIn; import Supabase; import CryptoKit
let supabase = SupabaseClient(supabaseURL: URL(string: "<SUPABASE_URL>")!, supabaseKey: "<PUBLISHABLE_KEY>")

@MainActor func signInWithGoogle(presenting vc: UIViewController) async throws {
    let rawNonce = UUID().uuidString
    let hashed = SHA256.hash(data: Data(rawNonce.utf8)).map { String(format: "%02x", $0) }.joined()
    let result = try await GIDSignIn.sharedInstance.signIn(
        withPresenting: vc, hint: nil, additionalScopes: nil, nonce: hashed)
    guard let idToken = result.user.idToken?.tokenString else { throw URLError(.userAuthenticationRequired) }
    try await supabase.auth.signInWithIdToken(credentials: .init(
        provider: .google, idToken: idToken,
        accessToken: result.user.accessToken.tokenString, nonce: rawNonce))
}
// SwiftUI: .onOpenURL { GIDSignIn.sharedInstance.handle($0) }
```

## 5. Button
Follow Google branding: multicolor "G" logo, white/dark/neutral theme, label "Continue with Google".

## Capacitor shell note
The `mobile/` Capacitor shell loads the web app in a WebView, where Google blocks OAuth. Use email sign-in there, or add a native Google plugin following the same ID-token exchange. Native Kotlin/SwiftUI apps should use the code above.

## Checks
- Sign in on device → `GET /api/mobile/v1/profile` with the bearer returns 200.
- Web "Continue with Google" still works unchanged.
