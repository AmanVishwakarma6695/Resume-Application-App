"use client";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { signIn } from "@/lib/auth-client";

export function GoogleButton() {
  const [busy, setBusy] = useState(false);
  return (
    <Button
      type="button"
      variant="secondary"
      className="w-full"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        const { error } = await signIn.social({ provider: "google", callbackURL: "/dashboard" });
        if (error) {
          toast.error(error.message ?? "Google sign-in failed.");
          setBusy(false);
        }
      }}
    >
      Continue with Google
    </Button>
  );
}
