import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useAccount } from "@/components/AccountProvider";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { deleteCloudAccount } from "@/lib/account-deletion.functions";
import { isAccountDeletionConfirmed } from "@/lib/account-deletion";
import { mealSync } from "@/lib/store";

export function DeleteAccount() {
  const { user } = useAccount();
  const deleteAccount = useServerFn(deleteCloudAccount);
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [confirmation, setConfirmation] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  if (!user) return null;

  async function confirmDeletion() {
    if (!user || !isAccountDeletionConfirmed(confirmation) || busy) return;
    setBusy(true);
    setError("");
    try {
      await deleteAccount();
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "We couldn't delete your account. Your local data was not cleared; please try again.",
      );
      setBusy(false);
      return;
    }

    let localCacheFailed = false;
    await queryClient.cancelQueries();
    queryClient.clear();
    try {
      mealSync.clearAccount(user.id);
    } catch {
      localCacheFailed = true;
    }
    await supabase.auth.signOut({ scope: "local" });
    if (localCacheFailed) {
      toast.error(
        "Account deleted. Clear this site's browser data to remove its remaining local cache.",
      );
    } else {
      toast.success("Your FoodRhythm account and data were deleted");
    }
    await navigate({ to: "/delete-account", search: { deleted: true }, replace: true });
  }

  return (
    <AlertDialog
      open={open}
      onOpenChange={(next) => {
        if (busy) return;
        setOpen(next);
        if (!next) {
          setConfirmation("");
          setError("");
        }
      }}
    >
      <AlertDialogTrigger asChild>
        <Button variant="outline" className="w-full justify-start text-destructive">
          <Trash2 aria-hidden="true" />
          Delete account
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Permanently delete your account?</AlertDialogTitle>
          <AlertDialogDescription>
            This deletes {user.email ?? "this account"}, its meal logs, saved profile, SaviAI
            conversation, and pending mobile sign-in handoffs. This cannot be undone.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <label className="space-y-2 text-sm font-semibold text-foreground">
          <span>Type DELETE to confirm</span>
          <Input
            aria-label="Account deletion confirmation"
            autoComplete="off"
            disabled={busy}
            value={confirmation}
            onChange={(event) => setConfirmation(event.target.value)}
          />
        </label>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={busy}>Keep my account</AlertDialogCancel>
          <AlertDialogAction
            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            disabled={!isAccountDeletionConfirmed(confirmation) || busy}
            onClick={(event) => {
              event.preventDefault();
              void confirmDeletion();
            }}
          >
            {busy ? "Deleting account…" : "Delete my account"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
