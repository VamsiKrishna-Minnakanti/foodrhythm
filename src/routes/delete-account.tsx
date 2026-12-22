import { createFileRoute, Link } from "@tanstack/react-router";
import { z } from "zod";
import { AppShell } from "@/components/AppShell";
import { CoachSignIn } from "@/components/CoachSignIn";
import { DeleteAccount } from "@/components/DeleteAccount";
import { useAccount } from "@/components/AccountProvider";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/delete-account")({
  validateSearch: z.object({ deleted: z.boolean().optional() }),
  head: () => ({
    meta: [
      { title: "Delete account — FoodRhythm" },
      {
        name: "description",
        content:
          "Sign in and permanently delete your FoodRhythm account, meal logs, profile, and SaviAI conversation.",
      },
      { property: "og:title", content: "Delete account — FoodRhythm" },
      {
        property: "og:description",
        content:
          "Sign in and permanently delete your FoodRhythm account, meal logs, profile, and SaviAI conversation.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: DeleteAccountPage,
});

function DeleteAccountPage() {
  const { user, ready } = useAccount();
  const { deleted } = Route.useSearch();

  return (
    <AppShell title="Delete account" subtitle="Privacy & Account">
      {deleted ? (
        <section className="space-y-4 py-6">
          <h2 className="text-2xl">Your account was deleted</h2>
          <p className="text-sm text-muted-foreground">
            The account’s FoodRhythm data was deleted and its session and local meal cache were
            cleared on this device. You can no longer sign in with the deleted account.
          </p>
          <Button asChild>
            <Link to="/">Return to FoodRhythm</Link>
          </Button>
        </section>
      ) : (
        <>
          <p className="mb-5 text-sm leading-6 text-muted-foreground">
            Start here without reinstalling FoodRhythm. After you sign in, you must confirm the
            deletion. This permanently removes the account and its meal logs, saved profile, SaviAI
            conversation, and pending mobile sign-in handoffs.
          </p>
          {!ready ? (
            <p role="status">Checking your sign-in…</p>
          ) : user ? (
            <section className="space-y-4">
              <p className="text-sm text-foreground">
                Signed in as <strong>{user.email ?? "your account"}</strong>
              </p>
              <DeleteAccount />
            </section>
          ) : (
            <CoachSignIn heading="Sign in to delete your account" redirectPath="/delete-account" />
          )}
        </>
      )}
      <p className="mt-6 border-t border-border pt-5 text-sm">
        <Link to="/privacy" className="text-primary underline">
          Read the Privacy Policy
        </Link>
      </p>
    </AppShell>
  );
}
