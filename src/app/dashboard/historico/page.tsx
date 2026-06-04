import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { getActiveAccesses } from "@/lib/access";
import { getUserAnalytics } from "@/lib/analytics";
import { getRecommendationBundle } from "@/lib/recommendations";
import {
  Badge,
  Card,
  EmptyState,
  LinkButton,
  PageHeader,
} from "@/components/ui";
import { LineChart } from "@/components/charts";
import { EXAM_TYPE_LABELS } from "@/lib/constants";
import { formatCurrency, formatDateTime } from "@/lib/format";

function formatClock(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}m ${String(s).padStart(2, "0")}s`;
}

const recColors: Record<string, "sky" | "amber" | "green"> = {
  info: "sky",
  warning: "amber",
  success: "green",
};

export default async function HistoricoPage() {
  const user = await requireUser();
  const [accesses, analytics] = await Promise.all([
    getActiveAccesses(user.id),
    getUserAnalytics(user.id),
  ]);
  const bundle = await getRecommendationBundle(user.id, analytics);

  const isActive = accesses.length > 0;
  const hasAdvancedHistory = accesses.some((a) => a.package?.advancedHistory);

  if (analytics.totalSimulations === 0) {
    return (
      <>
        <PageHeader
          title="Histórico e analytics"
          description="A evolução do seu desempenho ao longo do tempo."
          action={
            <LinkButton href="/dashboard" variant="secondary">
              Voltar
            </LinkButton>
          }
        />
        <EmptyState>
          Ainda não realizou simulações.{" "}
          {isActive && (
            <Link href="/dashboard/simulador" className="text-sky-600 hover:underline">
              Iniciar a primeira
            </Link>
          )}
        </EmptyState>
      </>
    );
  }

  // Etiquetas curtas (nº sequencial) para o gráfico.
  const trendPoints = analytics.trend.map((t, i) => ({
    label: `#${i + 1}`,
    value: t.score,
  }));

  return (
    <>
      <PageHeader
        title="Histórico e analytics"
        description="A evolução do seu desempenho ao longo do tempo."
        action={
          <LinkButton href="/dashboard" variant="secondary">
            Voltar
          </LinkButton>
        }
      />

      {/* Banner de modo consulta (plano expirado) */}
      {!isActive && (
        <Card className="mb-6 border-amber-200 bg-amber-50 p-4">
          <p className="text-sm text-amber-800">
            <strong>Modo de consulta.</strong> O seu plano expirou — o histórico
            permanece disponível apenas para leitura. Para voltar a simular,{" "}
            <Link href="/#planos" className="font-medium underline">
              solicite um pacote
            </Link>
            .
          </p>
        </Card>
      )}

      {/* Estatísticas gerais */}
      <div className="mb-6 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
        {[
          { label: "Simulações", value: analytics.totalSimulations },
          { label: "Nota média", value: `${analytics.averageScore}%` },
          { label: "Melhor nota", value: `${analytics.bestScore}%` },
          { label: "Aprovação", value: `${analytics.passRate}%` },
          {
            label: "Evolução",
            value:
              analytics.improvement === null
                ? "—"
                : `${analytics.improvement > 0 ? "+" : ""}${analytics.improvement} pts`,
          },
        ].map((s) => (
          <Card key={s.label} className="p-4">
            <p className="text-xs text-slate-500">{s.label}</p>
            <p className="mt-1 text-2xl font-bold text-slate-900">{s.value}</p>
          </Card>
        ))}
      </div>

      {/* Recomendações e feedback */}
      <section className="mb-8">
        <h2 className="mb-3 text-lg font-semibold text-slate-900">
          Feedback e recomendações
        </h2>
        <div className="grid gap-4 lg:grid-cols-2">
          <Card className="p-5">
            <h3 className="mb-3 text-sm font-semibold text-slate-700">
              Dicas personalizadas
            </h3>
            <ul className="space-y-3">
              {bundle.recommendations.map((r, i) => (
                <li key={i} className="flex items-start gap-2">
                  <Badge color={recColors[r.level] ?? "slate"}>{r.title}</Badge>
                  <span className="text-sm text-slate-600">{r.detail}</span>
                </li>
              ))}
            </ul>
          </Card>

          <Card className="p-5">
            <h3 className="mb-3 text-sm font-semibold text-slate-700">
              Pacotes sugeridos
            </h3>
            {bundle.suggestedPackages.length === 0 ? (
              <p className="text-sm text-slate-500">
                Sem sugestões de momento. Continue a praticar para recomendações
                mais precisas.
              </p>
            ) : (
              <ul className="space-y-3">
                {bundle.suggestedPackages.map((p) => (
                  <li
                    key={p.id}
                    className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 p-3"
                  >
                    <div>
                      <p className="text-sm font-medium text-slate-900">{p.name}</p>
                      <p className="text-xs text-slate-500">{p.reason}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-semibold text-slate-800">
                        {formatCurrency(p.price, p.currency)}
                      </p>
                      <Link
                        href={`/solicitar/${p.id}`}
                        className="text-xs text-sky-600 hover:underline"
                      >
                        Solicitar
                      </Link>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </section>

      {/* Evolução temporal (avançado) */}
      <section className="mb-8">
        <h2 className="mb-3 text-lg font-semibold text-slate-900">
          Evolução temporal
        </h2>
        {hasAdvancedHistory ? (
          <Card className="p-5">
            <LineChart points={trendPoints} passingScore={analytics.passingScore} />
            <p className="mt-2 text-center text-xs text-slate-400">
              Nota por simulação (linha tracejada = nota mínima {analytics.passingScore}%).
            </p>
          </Card>
        ) : (
          <Card className="p-5 text-sm text-slate-600">
            O gráfico de evolução e a comparação detalhada estão disponíveis nos
            pacotes com <strong>histórico avançado</strong> (Premium).
          </Card>
        )}
      </section>

      {/* Desempenho por disciplina */}
      <section className="mb-8">
        <h2 className="mb-3 text-lg font-semibold text-slate-900">
          Desempenho por disciplina
        </h2>
        <Card className="divide-y divide-slate-100">
          {analytics.byDiscipline.map((d) => (
            <div key={d.disciplineId} className="p-4">
              <div className="mb-1 flex items-center justify-between text-sm">
                <span className="font-medium text-slate-800">{d.name}</span>
                <span className="text-slate-500">
                  {d.correct}/{d.total} ({d.accuracy}%)
                </span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                <div
                  className={`h-full rounded-full ${
                    d.accuracy >= analytics.passingScore
                      ? "bg-green-500"
                      : "bg-amber-500"
                  }`}
                  style={{ width: `${d.accuracy}%` }}
                />
              </div>
            </div>
          ))}
        </Card>
      </section>

      {/* Comparação entre simulações */}
      <section>
        <h2 className="mb-3 text-lg font-semibold text-slate-900">
          Comparação entre simulações
        </h2>
        <Card className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-100 text-left text-xs uppercase text-slate-400">
                <th className="px-4 py-3">#</th>
                <th className="px-4 py-3">Data</th>
                <th className="px-4 py-3">Tipo</th>
                <th className="px-4 py-3 text-right">Correctas</th>
                <th className="px-4 py-3 text-right">Tempo</th>
                <th className="px-4 py-3 text-right">Nota</th>
                <th className="px-4 py-3 text-right">Resultado</th>
              </tr>
            </thead>
            <tbody>
              {[...analytics.simulations]
                .map((s, i) => ({ s, n: i + 1 }))
                .reverse()
                .map(({ s, n }) => (
                  <tr key={s.id} className="border-b border-slate-50 last:border-0">
                    <td className="px-4 py-3 text-slate-400">#{n}</td>
                    <td className="px-4 py-3">
                      <Link
                        href={`/dashboard/simulador/${s.id}/resultado`}
                        className="text-sky-600 hover:underline"
                      >
                        {formatDateTime(s.startedAt)}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {EXAM_TYPE_LABELS[s.type] ?? s.type}
                    </td>
                    <td className="px-4 py-3 text-right text-slate-600">
                      {s.correctCount}/{s.totalQuestions}
                    </td>
                    <td className="px-4 py-3 text-right text-slate-600">
                      {formatClock(s.timeUsedSeconds)}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold text-slate-900">
                      {s.score.toFixed(0)}%
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Badge color={s.result === "PASSED" ? "green" : "red"}>
                        {s.result === "PASSED" ? "Aprovado" : "Reprovado"}
                      </Badge>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </Card>
      </section>
    </>
  );
}
