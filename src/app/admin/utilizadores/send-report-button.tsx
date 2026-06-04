"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { sendUserReportAction } from "@/actions/reports";
import { Button } from "@/components/ui";

export function SendReportButton({ userId }: { userId: string }) {
  const [state, action] = useActionState(sendUserReportAction, {});

  return (
    <form action={action} className="flex flex-col items-end gap-1">
      <input type="hidden" name="userId" value={userId} />
      <SubmitInner />
      {state.message && (
        <span
          className={`text-xs ${state.ok ? "text-green-600" : "text-red-600"}`}
        >
          {state.message}
        </span>
      )}
    </form>
  );
}

function SubmitInner() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variant="secondary" disabled={pending} className="text-xs">
      {pending ? "A enviar..." : "Enviar relatório"}
    </Button>
  );
}
