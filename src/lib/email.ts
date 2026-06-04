import type { UserAnalytics } from "@/lib/analytics";
import type { RecommendationBundle } from "@/lib/recommendations";

export type EmailMessage = {
  to: string;
  subject: string;
  html: string;
};

export type SendEmailResult = {
  ok: boolean;
  // "resend" => enviado via Resend; "logged" => sem credenciais, registado em dev.
  provider: "resend" | "logged";
  error?: string;
};

// Abstração de envio de email.
// Usa Resend (via REST) quando RESEND_API_KEY e EMAIL_FROM estão definidos;
// caso contrário, faz fallback registando o email no log (modo desenvolvimento).
export async function sendEmail(message: EmailMessage): Promise<SendEmailResult> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;

  if (!apiKey || !from) {
    console.info(
      `[email] (modo log — defina RESEND_API_KEY e EMAIL_FROM para enviar) → para ${message.to}: ${message.subject}`,
    );
    return { ok: true, provider: "logged" };
  }

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: message.to,
        subject: message.subject,
        html: message.html,
      }),
    });
    if (!res.ok) {
      const text = await res.text();
      return { ok: false, provider: "resend", error: `Resend ${res.status}: ${text}` };
    }
    return { ok: true, provider: "resend" };
  } catch (e) {
    return {
      ok: false,
      provider: "resend",
      error: e instanceof Error ? e.message : "Erro de rede ao enviar email.",
    };
  }
}

function esc(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export type ConsolidatedReportData = {
  userName: string;
  licenseName: string | null;
  analytics: UserAnalytics;
  recommendations: RecommendationBundle;
};

// Gera o HTML do relatório consolidado de fim de plano.
export function buildConsolidatedReportHtml(data: ConsolidatedReportData): string {
  const { userName, licenseName, analytics, recommendations } = data;

  const disciplineRows =
    analytics.byDiscipline.length === 0
      ? `<tr><td colspan="2" style="padding:8px;color:#64748b">Sem dados.</td></tr>`
      : analytics.byDiscipline
          .map(
            (d) =>
              `<tr><td style="padding:6px 8px;border-top:1px solid #e2e8f0">${esc(d.name)}</td><td style="padding:6px 8px;border-top:1px solid #e2e8f0;text-align:right">${d.accuracy}% (${d.correct}/${d.total})</td></tr>`,
          )
          .join("");

  const weakList =
    recommendations.weakDisciplines.length === 0
      ? `<li style="color:#16a34a">Nenhuma disciplina abaixo da nota mínima. Bom trabalho!</li>`
      : recommendations.weakDisciplines
          .map((d) => `<li>${esc(d.name)} — ${d.accuracy}%</li>`)
          .join("");

  const recList = recommendations.recommendations
    .map(
      (r) =>
        `<li style="margin-bottom:6px"><strong>${esc(r.title)}:</strong> ${esc(r.detail)}</li>`,
    )
    .join("");

  const pkgList =
    recommendations.suggestedPackages.length === 0
      ? ""
      : `<h3 style="margin:20px 0 8px">Pacotes sugeridos</h3><ul style="margin:0;padding-left:18px">${recommendations.suggestedPackages
          .map(
            (p) =>
              `<li>${esc(p.name)} — ${esc(p.reason)}</li>`,
          )
          .join("")}</ul>`;

  const improvementText =
    analytics.improvement === null
      ? "—"
      : `${analytics.improvement > 0 ? "+" : ""}${analytics.improvement} pontos`;

  return `<!doctype html>
<html lang="pt">
<body style="margin:0;background:#f1f5f9;font-family:Arial,Helvetica,sans-serif;color:#0f172a">
  <div style="max-width:600px;margin:0 auto;padding:24px">
    <div style="background:#0284c7;color:#fff;padding:20px 24px;border-radius:12px 12px 0 0">
      <h1 style="margin:0;font-size:20px">AeroExam — Relatório consolidado</h1>
      <p style="margin:6px 0 0;font-size:13px;opacity:.9">${esc(userName)}${licenseName ? ` · ${esc(licenseName)}` : ""}</p>
    </div>
    <div style="background:#fff;padding:24px;border-radius:0 0 12px 12px;border:1px solid #e2e8f0;border-top:0">
      <h2 style="margin:0 0 12px;font-size:16px">Estatísticas gerais</h2>
      <table style="width:100%;border-collapse:collapse;font-size:14px">
        <tr><td style="padding:6px 8px">Simulações realizadas</td><td style="padding:6px 8px;text-align:right"><strong>${analytics.totalSimulations}</strong></td></tr>
        <tr><td style="padding:6px 8px;border-top:1px solid #e2e8f0">Nota média</td><td style="padding:6px 8px;border-top:1px solid #e2e8f0;text-align:right"><strong>${analytics.averageScore}%</strong></td></tr>
        <tr><td style="padding:6px 8px;border-top:1px solid #e2e8f0">Melhor nota</td><td style="padding:6px 8px;border-top:1px solid #e2e8f0;text-align:right">${analytics.bestScore}%</td></tr>
        <tr><td style="padding:6px 8px;border-top:1px solid #e2e8f0">Taxa de aprovação</td><td style="padding:6px 8px;border-top:1px solid #e2e8f0;text-align:right">${analytics.passRate}%</td></tr>
        <tr><td style="padding:6px 8px;border-top:1px solid #e2e8f0">Evolução</td><td style="padding:6px 8px;border-top:1px solid #e2e8f0;text-align:right">${improvementText}</td></tr>
      </table>

      <h3 style="margin:20px 0 8px">Desempenho por disciplina</h3>
      <table style="width:100%;border-collapse:collapse;font-size:14px">${disciplineRows}</table>

      <h3 style="margin:20px 0 8px">Disciplinas mais fracas</h3>
      <ul style="margin:0;padding-left:18px;font-size:14px">${weakList}</ul>

      <h3 style="margin:20px 0 8px">Sugestões de estudo</h3>
      <ul style="margin:0;padding-left:18px;font-size:14px">${recList}</ul>
      ${pkgList}

      <p style="margin:24px 0 0;font-size:12px;color:#94a3b8">
        Este é um relatório automático da plataforma AeroExam. O seu histórico
        permanece acessível em modo de consulta após a expiração do plano.
      </p>
    </div>
  </div>
</body>
</html>`;
}
