import { createFileRoute, Link } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";

export const Route = createFileRoute("/privacy")({
  head: () => ({
    meta: [
      { title: "Privacy Policy — FoodRhythm" },
      {
        name: "description",
        content:
          "How FoodRhythm handles account data, meal logs, photos, SaviAI chats, analytics, and account deletion.",
      },
      { property: "og:title", content: "Privacy Policy — FoodRhythm" },
      {
        property: "og:description",
        content:
          "How FoodRhythm handles account data, meal logs, photos, SaviAI chats, analytics, and account deletion.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: PrivacyPage,
});

function PrivacyPage() {
  return (
    <AppShell title="Privacy Policy" subtitle="Privacy & Account">
      <div className="space-y-7 pb-8 text-sm leading-6 text-foreground">
        <p className="text-muted-foreground">Last updated: November 29, 2026</p>
        <p>
          This policy describes what the current FoodRhythm app does with information. Items that
          cannot be verified from the app and its available settings are marked below.
        </p>

        <section className="space-y-2">
          <h2 className="text-xl">Information FoodRhythm handles</h2>
          <ul className="list-disc space-y-2 pl-5">
            <li>
              <strong>Account:</strong> your email address and sign-in credentials are handled by
              FoodRhythm’s authentication service. If you choose Google, Google provides the account
              details needed to sign you in. FoodRhythm does not store a readable copy of your
              password in its meal or profile records.
            </li>
            <li>
              <strong>Profile:</strong> your name, sex, age, weight, height, activity level, and
              nutrition goal. These stay on your device until you choose to save the profile to your
              account.
            </li>
            <li>
              <strong>Meals:</strong> food names, portions, nutrition values, cooking oil, meal
              dates and times, and whether values were estimated. Signed-in meal logs sync to your
              private account. Water entries are stored on the device.
            </li>
            <li>
              <strong>Photos and food descriptions:</strong> a meal photo and optional note are sent
              for AI analysis when you request a photo estimate. Typed food descriptions are sent
              when you request an AI nutrition estimate. The current app does not save the original
              photo in the meal log or account database.
            </li>
            <li>
              <strong>SaviAI:</strong> your messages and completed SaviAI replies are saved as one
              private conversation. When you send a message, FoodRhythm also sends relevant current
              meal, profile, and water context so SaviAI can respond.
            </li>
          </ul>
        </section>

        <section className="space-y-2">
          <h2 className="text-xl">How information is used</h2>
          <p>
            FoodRhythm uses this information to provide sign-in, cross-device sync, nutrition
            calculations, food and photo estimates, barcode results, reports, and SaviAI responses.
            Account records are restricted to the signed-in account by server-side access rules.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-xl">Services that receive information</h2>
          <ul className="list-disc space-y-2 pl-5">
            <li>
              Lovable provides hosting, authentication, the account database, and the AI gateway.
            </li>
            <li>
              AI model providers process meal photos, food descriptions, SaviAI messages, and the
              supplied nutrition context through Lovable’s AI gateway.
            </li>
            <li>
              Open Food Facts receives packaged-food searches and barcode lookups from your device.
            </li>
            <li>Google handles Google sign-in and delivers the fonts used by the website.</li>
          </ul>
          <p>The current app code does not include advertising trackers.</p>
        </section>

        <section className="space-y-2">
          <h2 className="text-xl">Visitor analytics</h2>
          <p>
            Lovable’s analytics uses no cookies, stores nothing on your device, doesn’t keep IP
            addresses, and doesn’t identify you. Lovable collects this data for us.{" "}
            <a
              className="text-primary underline"
              href="https://lovable.dev/privacy"
              target="_blank"
              rel="noreferrer"
            >
              Lovable’s privacy policy
            </a>{" "}
            explains how it handles it.
          </p>
          <p>
            On the published site it records pages visited, where visitors came from, country,
            browser, operating system and device type, time on site, page speed, errors, and clicks.
            Detailed data is kept for 90 days and daily summaries for a year.
          </p>
          <p>
            We record clicks and other actions for every visitor, unless your browser sends a Global
            Privacy Control signal. We count basic visit statistics for every visitor: pages
            visited, time on page, page speed and errors. This uses no cookies and doesn’t identify
            you.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-xl">Cookies and device storage</h2>
          <p>
            Our hosting provider sets one strictly necessary cookie. It makes sure every page you
            load comes from the same version of the site. It holds no information about you and
            expires within 7 days.
          </p>
          <p>
            FoodRhythm uses browser storage for sign-in sessions, meal and profile caches, pending
            sync changes, and temporary mobile sign-in attempts. Signing out does not erase the
            account’s meal cache from the device. You can clear site data in your browser, or use
            account deletion to clear the current account’s cache on that device.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-xl">Retention and deletion</h2>
          <p>
            Saved profiles, meal logs, and SaviAI messages remain in your account until you delete
            the records or delete your account. Individual meal deletions sync to the account.
            Temporary mobile sign-in handoffs are encrypted, expire after 120 seconds, and can be
            redeemed only once.
          </p>
          <p>
            You can permanently delete your account from the Profile screen or the public{" "}
            <Link className="text-primary underline" to="/delete-account">
              Delete account page
            </Link>
            . After server confirmation, FoodRhythm deletes the account and its meal logs, profile,
            SaviAI conversation, and pending mobile handoffs, then clears the current account’s
            session and local cache on that device.
          </p>
          <p className="rounded-2xl bg-muted p-4">
            <strong>Not verified:</strong> the app’s available code and settings do not establish
            the downstream AI processors or how long hosting backups, AI providers, Open Food Facts,
            or other service-provider operational logs retain information. Their applicable policies
            and settings govern that sharing and retention; account deletion may not immediately
            remove backup copies.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-xl">Your choices</h2>
          <p>
            You can use FoodRhythm without signing in, keep meal data only on your device, decline
            camera access and type a barcode instead, avoid AI features, or delete your account. AI
            nutrition values and portions can be wrong; review estimated values before relying on
            them.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-xl">Privacy contact</h2>
          <p className="rounded-2xl bg-muted p-4">
            <strong>Not verified:</strong> a privacy contact email has not been supplied yet. You
            can still start deletion directly on the{" "}
            <Link className="text-primary underline" to="/delete-account">
              Delete account page
            </Link>
            .
          </p>
        </section>
      </div>
    </AppShell>
  );
}
