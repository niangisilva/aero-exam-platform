import { prisma } from "@/lib/prisma";
import type { UserAnalytics } from "@/lib/analytics";

export type RecommendationLevel = "info" | "warning" | "success";

export type Recommendation = {
  level: RecommendationLevel;
  title: string;
  detail: string;
};

export type WeakDiscipline = {
  disciplineId: string;
  name: string;
  accuracy: number;
};

export type PackageSuggestion = {
  id: string;
  name: string;
  tier: string;
  price: string;
  currency: string;
  reason: string;
};

export type RecommendationBundle = {
  recommendations: Recommendation[];
  weakDisciplines: WeakDiscipline[];
  suggestedPackages: PackageSuggestion[];
};

// Disciplinas fracas: precisão abaixo da nota mínima representativa.
export function getWeakDisciplines(
  analytics: UserAnalytics,
): WeakDiscipline[] {
  return analytics.byDiscipline
    .filter((d) => d.total > 0 && d.accuracy < analytics.passingScore)
    .map((d) => ({
      disciplineId: d.disciplineId,
      name: d.name,
      accuracy: d.accuracy,
    }));
}

// Dicas personalizadas com base nos resultados do candidato.
export function buildRecommendations(analytics: UserAnalytics): Recommendation[] {
  const recs: Recommendation[] = [];

  if (analytics.totalSimulations === 0) {
    recs.push({
      level: "info",
      title: "Comece a praticar",
      detail:
        "Ainda não realizou simulações. Faça a sua primeira simulação para começarmos a gerar recomendações personalizadas.",
    });
    return recs;
  }

  // Tendência de evolução.
  if (analytics.improvement !== null) {
    if (analytics.improvement >= 5) {
      recs.push({
        level: "success",
        title: "Está a evoluir",
        detail: `A sua nota subiu ${analytics.improvement} pontos desde a primeira simulação. Continue assim!`,
      });
    } else if (analytics.improvement <= -5) {
      recs.push({
        level: "warning",
        title: "Atenção à consistência",
        detail: `A sua nota desceu ${Math.abs(analytics.improvement)} pontos face à primeira simulação. Reveja as disciplinas mais fracas.`,
      });
    }
  }

  // Proximidade da aprovação.
  if (analytics.averageScore >= analytics.passingScore) {
    recs.push({
      level: "success",
      title: "Acima da nota mínima",
      detail: `A sua média (${analytics.averageScore}%) já está acima da nota mínima (${analytics.passingScore}%). Mantenha o ritmo para garantir consistência no exame real.`,
    });
  } else {
    const gap = Math.max(0, analytics.passingScore - analytics.averageScore);
    recs.push({
      level: "warning",
      title: "Abaixo da nota mínima",
      detail: `Faltam ${gap.toFixed(0)} pontos para atingir a nota mínima (${analytics.passingScore}%). Foque-se nas disciplinas com menor precisão.`,
    });
  }

  // Alertas de fraqueza por disciplina.
  const weak = getWeakDisciplines(analytics);
  if (weak.length > 0) {
    const names = weak.slice(0, 3).map((d) => `${d.name} (${d.accuracy}%)`);
    recs.push({
      level: "warning",
      title: "Disciplinas a reforçar",
      detail: `Reforce o estudo em: ${names.join(", ")}${weak.length > 3 ? "…" : ""}.`,
    });
  } else if (analytics.totalSimulations > 0) {
    recs.push({
      level: "success",
      title: "Sem disciplinas críticas",
      detail:
        "Nenhuma disciplina está abaixo da nota mínima. Bom equilíbrio entre as áreas.",
    });
  }

  return recs;
}

// Sugere pacotes complementares com base no desempenho (foco nas disciplinas fracas).
export async function suggestPackages(
  userId: string,
  analytics: UserAnalytics,
): Promise<PackageSuggestion[]> {
  const weak = getWeakDisciplines(analytics);
  if (weak.length === 0) return [];

  const weakIds = new Set(weak.map((d) => d.disciplineId));

  // Disciplinas a que o utilizador já tem acesso activo (evitar sugerir o que já tem).
  const activeAccesses = await prisma.access.findMany({
    where: { userId, active: true, endDate: { gt: new Date() } },
    select: { disciplines: { select: { id: true } } },
  });
  const owned = new Set<string>();
  for (const a of activeAccesses) {
    for (const d of a.disciplines) owned.add(d.id);
  }

  // Pacotes parciais activos que cobrem disciplinas fracas ainda não detidas.
  const partials = await prisma.package.findMany({
    where: { active: true, type: "PARTIAL" },
    include: { disciplines: { select: { id: true, name: true } } },
  });

  const suggestions: PackageSuggestion[] = [];
  for (const pkg of partials) {
    const covered = pkg.disciplines.filter(
      (d) => weakIds.has(d.id) && !owned.has(d.id),
    );
    if (covered.length === 0) continue;
    suggestions.push({
      id: pkg.id,
      name: pkg.name,
      tier: pkg.tier,
      price: pkg.price.toString(),
      currency: pkg.currency,
      reason: `Reforça ${covered.map((d) => d.name).join(", ")}.`,
    });
  }

  // Limita a 3 sugestões.
  return suggestions.slice(0, 3);
}

// Junta tudo num único pacote de recomendações.
export async function getRecommendationBundle(
  userId: string,
  analytics: UserAnalytics,
): Promise<RecommendationBundle> {
  const [suggestedPackages] = await Promise.all([
    suggestPackages(userId, analytics),
  ]);
  return {
    recommendations: buildRecommendations(analytics),
    weakDisciplines: getWeakDisciplines(analytics),
    suggestedPackages,
  };
}
