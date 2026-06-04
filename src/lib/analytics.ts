import { prisma } from "@/lib/prisma";
import type { ExamType, ExamResult } from "@/generated/prisma/enums";

// Resumo de uma simulação concluída.
export type SimulationSummary = {
  id: string;
  type: ExamType;
  startedAt: Date;
  finishedAt: Date | null;
  score: number;
  correctCount: number;
  wrongCount: number;
  totalQuestions: number;
  timeUsedSeconds: number;
  result: ExamResult;
};

// Desempenho agregado por disciplina.
export type DisciplinePerformance = {
  disciplineId: string;
  name: string;
  correct: number;
  total: number;
  accuracy: number; // %
};

// Ponto da evolução temporal da nota.
export type TrendPoint = { date: Date; score: number };

// Conjunto completo de métricas de um candidato.
export type UserAnalytics = {
  simulations: SimulationSummary[]; // ordem cronológica (mais antiga → mais recente)
  totalSimulations: number;
  averageScore: number;
  bestScore: number;
  worstScore: number;
  passRate: number; // % de simulações aprovadas
  passingScore: number; // nota mínima média/representativa
  byDiscipline: DisciplinePerformance[]; // ordenado por precisão ascendente
  trend: TrendPoint[];
  improvement: number | null; // diferença entre a última e a primeira nota
  lastSimulationAt: Date | null;
};

function round(n: number, decimals = 1): number {
  const f = 10 ** decimals;
  return Math.round(n * f) / f;
}

// Calcula todas as métricas de um utilizador a partir das simulações concluídas.
export async function getUserAnalytics(userId: string): Promise<UserAnalytics> {
  const sims = await prisma.simulation.findMany({
    where: { userId, status: "COMPLETED" },
    orderBy: { startedAt: "asc" },
    include: {
      questions: {
        include: {
          question: {
            select: {
              discipline: { select: { id: true, name: true } },
            },
          },
        },
      },
    },
  });

  // Nota mínima por licença (para taxa de aprovação coerente com a licença).
  const licenseIds = [
    ...new Set(sims.map((s) => s.licenseId).filter((id): id is string => !!id)),
  ];
  const licenses = licenseIds.length
    ? await prisma.license.findMany({
        where: { id: { in: licenseIds } },
        select: { id: true, passingScore: true },
      })
    : [];
  const passingByLicense = new Map(licenses.map((l) => [l.id, l.passingScore]));
  const passingScores = licenses.map((l) => l.passingScore);
  const representativePassing =
    passingScores.length > 0
      ? Math.round(
          passingScores.reduce((a, b) => a + b, 0) / passingScores.length,
        )
      : 75;

  const summaries: SimulationSummary[] = sims.map((s) => ({
    id: s.id,
    type: s.type,
    startedAt: s.startedAt,
    finishedAt: s.finishedAt,
    score: s.score ?? 0,
    correctCount: s.correctCount ?? 0,
    wrongCount: s.wrongCount ?? 0,
    totalQuestions: s.totalQuestions,
    timeUsedSeconds: s.timeUsedSeconds ?? 0,
    result: s.result ?? "FAILED",
  }));

  const total = summaries.length;
  const scores = summaries.map((s) => s.score);
  const averageScore = total > 0 ? round(scores.reduce((a, b) => a + b, 0) / total) : 0;
  const bestScore = total > 0 ? round(Math.max(...scores)) : 0;
  const worstScore = total > 0 ? round(Math.min(...scores)) : 0;

  const passedCount = sims.filter((s) => {
    const passing = s.licenseId
      ? (passingByLicense.get(s.licenseId) ?? representativePassing)
      : representativePassing;
    return (s.score ?? 0) >= passing;
  }).length;
  const passRate = total > 0 ? round((passedCount / total) * 100, 0) : 0;

  // Agregação por disciplina (todas as questões de todas as simulações).
  const byDisciplineMap = new Map<string, DisciplinePerformance>();
  for (const s of sims) {
    for (const sq of s.questions) {
      const d = sq.question.discipline;
      const entry =
        byDisciplineMap.get(d.id) ??
        ({ disciplineId: d.id, name: d.name, correct: 0, total: 0, accuracy: 0 } as DisciplinePerformance);
      entry.total += 1;
      if (sq.correct) entry.correct += 1;
      byDisciplineMap.set(d.id, entry);
    }
  }
  const byDiscipline = [...byDisciplineMap.values()].map((d) => ({
    ...d,
    accuracy: d.total > 0 ? round((d.correct / d.total) * 100, 0) : 0,
  }));
  byDiscipline.sort((a, b) => a.accuracy - b.accuracy);

  const trend: TrendPoint[] = summaries.map((s) => ({
    date: s.startedAt,
    score: round(s.score, 0),
  }));

  const improvement =
    total >= 2 ? round(scores[total - 1] - scores[0], 0) : null;

  return {
    simulations: summaries,
    totalSimulations: total,
    averageScore,
    bestScore,
    worstScore,
    passRate,
    passingScore: representativePassing,
    byDiscipline,
    trend,
    improvement,
    lastSimulationAt: total > 0 ? summaries[total - 1].startedAt : null,
  };
}
