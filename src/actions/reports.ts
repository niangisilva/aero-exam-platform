"use server";

import { requireAdmin } from "@/lib/auth";
import { sendConsolidatedReport } from "@/lib/reports";

export type SendReportState = { ok?: boolean; message?: string };

// Acção de admin: envia (ou gera, em modo log) o relatório consolidado de um utilizador.
export async function sendUserReportAction(
  _prev: SendReportState,
  formData: FormData,
): Promise<SendReportState> {
  await requireAdmin();
  const userId = String(formData.get("userId") ?? "");
  if (!userId) return { ok: false, message: "Utilizador inválido." };

  const res = await sendConsolidatedReport(userId);
  if (res.ok) {
    return {
      ok: true,
      message:
        res.provider === "logged"
          ? "Relatório gerado (modo log — configure RESEND_API_KEY e EMAIL_FROM para enviar)."
          : "Relatório enviado por email.",
    };
  }
  return { ok: false, message: res.error ?? "Falha ao enviar o relatório." };
}
