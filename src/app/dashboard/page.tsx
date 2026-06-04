import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getActiveAccesses } from "@/lib/access";
import { Badge, Card, EmptyState, LinkButton, PageHeader } from "@/components/ui";
import { REQUEST_STATUS_LABELS } from "@/lib/constants";
import { formatDate, daysRemaining } from "@/lib/format";

const requestStatusColor: Record<string, "amber" | "sky" | "green" | "red"> = {
  PENDING: "amber",
  CONTACTED: "sky",
  PROOF_SUBMITTED: "sky",
  ACTIVATED: "green",
  REJECTED: "red",
};

export default async function DashboardPage() {
  const user = await requireUser();
  const [accesses, requests, simulations] = await Promise.all([
    getActiveAccesses(user.id),
    prisma.packageRequest.findMany({
      where: { userId: user.id },
      include: { package: true, license: true },
      orderBy: { createdAt: "desc" },
    }),
    prisma.simulation.findMany({
      where: { userId: user.id, status: "COMPLETED" },
      orderBy: { startedAt: "desc" },
      take: 5,
    }),
  ]);

  const isActive = accesses.length > 0;

  return (
    <>
      <PageHeader
        title={`Olá, ${user.name.split(" ")[0]}`}
        description="A sua área pessoal de estudo e simulação."
        action={
          isActive ? (
            <LinkButton href="/dashboard/simulador">Iniciar simulação</LinkButton>
          ) : (
            <LinkButton href="/#planos" variant="secondary">
              Ver planos
            </LinkButton>
          )
        }
      />

      {/* Estado da conta */}
      <Card className={`mb-6 p-5 ${isActive ? "border-green-200" : "border-amber-200"}`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm text-slate-500">Estado da conta</p>
            <div className="mt-1 flex items-center gap-2">
              <Badge color={isActive ? "green" : "amber"}>
                {isActive ? "Activo" : "Passivo"}
              </Badge>
              <span className="text-sm text-slate-600">
                {isActive
                  ? "Tem acesso a conteúdos e simulações."
                  : "Solicite um pacote para aceder aos simuladores."}
              </span>
            </div>
          </div>
          {isActive ? (
            <LinkButton href="/dashboard/simulador">Simulador</LinkButton>
          ) : (
            <LinkButton href="/#planos">Solicitar pacote</LinkButton>
          )}
        </div>
      </Card>

      {/* Acessos activos */}
      <section className="mb-8">
        <h2 className="mb-3 text-lg font-semibold text-slate-900">Acessos activos</h2>
        {accesses.length === 0 ? (
          <EmptyState>Ainda não tem acessos activos.</EmptyState>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {accesses.map((access) => (
              <Card key={access.id} className="p-5">
                <div className="flex items-center justify-between">
                  <h3 className="font-semibold text-slate-900">
                    {access.license.name} ({access.license.code})
                  </h3>
                  <Badge color="green">{daysRemaining(access.endDate)} dias</Badge>
                </div>
                <p className="text-sm text-slate-500">
                  {access.license.specialty.name}
                </p>
                <p className="mt-2 text-sm text-slate-600">
                  {access.disciplines.length > 0
                    ? `${access.disciplines.length} disciplina(s) autorizada(s)`
                    : "Todas as disciplinas da licença"}
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  Válido até {formatDate(access.endDate)}
                </p>
              </Card>
            ))}
          </div>
        )}
      </section>

      {/* Histórico de simulações */}
      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-slate-900">
            Histórico de simulações
          </h2>
          <Link
            href="/dashboard/historico"
            className="text-sm text-sky-600 hover:underline"
          >
            Histórico e analytics
          </Link>
        </div>
        {simulations.length === 0 ? (
          <EmptyState>
            Ainda não realizou simulações.{" "}
            {isActive && (
              <Link href="/dashboard/simulador" className="text-sky-600 hover:underline">
                Iniciar a primeira
              </Link>
            )}
          </EmptyState>
        ) : (
          <Card className="divide-y divide-slate-100">
            {simulations.map((sim) => (
              <Link
                key={sim.id}
                href={`/dashboard/simulador/${sim.id}/resultado`}
                className="flex items-center justify-between p-4 transition hover:bg-slate-50"
              >
                <div>
                  <p className="text-sm font-medium text-slate-900">
                    {formatDate(sim.startedAt)}
                  </p>
                  <p className="text-xs text-slate-500">
                    {sim.correctCount}/{sim.totalQuestions} correctas
                  </p>
                </div>
                <Badge color={sim.result === "PASSED" ? "green" : "red"}>
                  {sim.score?.toFixed(0)}%
                </Badge>
              </Link>
            ))}
          </Card>
        )}
      </section>

      {/* Pedidos */}
      <section className="mt-8">
        <h2 className="mb-3 text-lg font-semibold text-slate-900">Meus pedidos</h2>
        {requests.length === 0 ? (
          <EmptyState>
            Não tem pedidos. <Link href="/#planos" className="text-sky-600 hover:underline">Ver planos</Link>
          </EmptyState>
        ) : (
          <Card className="divide-y divide-slate-100">
            {requests.map((req) => (
              <div key={req.id} className="flex items-center justify-between p-4">
                <div>
                  <p className="text-sm font-medium text-slate-900">
                    {req.package?.name ?? "Pacote"}
                  </p>
                  <p className="text-xs text-slate-500">{formatDate(req.createdAt)}</p>
                </div>
                <Badge color={requestStatusColor[req.status] ?? "slate"}>
                  {REQUEST_STATUS_LABELS[req.status]}
                </Badge>
              </div>
            ))}
          </Card>
        )}
      </section>
    </>
  );
}
