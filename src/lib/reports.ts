import { prisma } from "@/lib/prisma";
import { getUserAnalytics } from "@/lib/analytics";
import { getRecommendationBundle } from "@/lib/recommendations";
import {
  buildConsolidatedReportHtml,
  sendEmail,
  type SendEmailResult,
} from "@/lib/email";

// Gera e envia o relatório consolidado de um utilizador.
export async function sendConsolidatedReport(
  userId: string,
  options: { licenseName?: string | null } = {},
): Promise<SendEmailResult> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { name: true, email: true },
  });
  if (!user) return { ok: false, provider: "logged", error: "Utilizador não encontrado." };

  const analytics = await getUserAnalytics(userId);
  const recommendations = await getRecommendationBundle(userId, analytics);

  const html = buildConsolidatedReportHtml({
    userName: user.name,
    licenseName: options.licenseName ?? null,
    analytics,
    recommendations,
  });

  return sendEmail({
    to: user.email,
    subject: "AeroExam — O seu relatório consolidado",
    html,
  });
}

export type ExpiryReportRun = {
  processed: number;
  sent: number;
  failed: number;
  errors: string[];
};

// Processa acessos que expiraram e ainda não receberam o relatório consolidado.
// Idempotente: marca `reportSentAt` para não reenviar. Desactiva o acesso expirado.
export async function runExpiryReports(): Promise<ExpiryReportRun> {
  const now = new Date();
  const expired = await prisma.access.findMany({
    where: {
      endDate: { lte: now },
      reportSentAt: null,
    },
    include: { license: { select: { name: true } } },
  });

  const run: ExpiryReportRun = { processed: 0, sent: 0, failed: 0, errors: [] };

  for (const access of expired) {
    run.processed += 1;
    const result = await sendConsolidatedReport(access.userId, {
      licenseName: access.license?.name ?? null,
    });
    if (result.ok) {
      run.sent += 1;
      await prisma.access.update({
        where: { id: access.id },
        data: { reportSentAt: new Date(), active: false },
      });
    } else {
      run.failed += 1;
      if (result.error) run.errors.push(result.error);
    }
  }

  return run;
}
