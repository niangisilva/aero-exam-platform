import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { runExpiryReports } from "@/lib/reports";

// Endpoint accionado por um agendador (cron) para enviar relatórios consolidados
// dos planos que expiraram. Protegido por CRON_SECRET.
//
// Uso: GET /api/cron/expiry-reports com cabeçalho `Authorization: Bearer <CRON_SECRET>`
// ou query `?secret=<CRON_SECRET>`.
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    return NextResponse.json(
      { error: "CRON_SECRET não está configurado no servidor." },
      { status: 500 },
    );
  }

  const auth = request.headers.get("authorization");
  const bearer = auth?.startsWith("Bearer ") ? auth.slice(7) : null;
  const querySecret = request.nextUrl.searchParams.get("secret");

  if (bearer !== secret && querySecret !== secret) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  const result = await runExpiryReports();
  return NextResponse.json(result);
}
