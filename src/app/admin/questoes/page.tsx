import { prisma } from "@/lib/prisma";
import {
  createQuestion,
  deleteQuestion,
  setQuestionMaterials,
} from "@/actions/admin";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  Label,
  PageHeader,
  Select,
  Textarea,
} from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import {
  DIFFICULTY_LABELS,
  MATERIAL_TYPE_LABELS,
  OPTION_KEYS,
} from "@/lib/constants";

const difficultyColor: Record<string, "green" | "amber" | "red"> = {
  EASY: "green",
  MEDIUM: "amber",
  HARD: "red",
};

export default async function QuestionsPage() {
  const [disciplines, questions, materials] = await Promise.all([
    prisma.discipline.findMany({
      include: { module: { include: { license: true } } },
      orderBy: { name: "asc" },
    }),
    prisma.question.findMany({
      include: { discipline: true, materials: { select: { id: true } } },
      orderBy: { createdAt: "desc" },
      take: 50,
    }),
    prisma.material.findMany({ orderBy: { title: "asc" } }),
  ]);

  return (
    <>
      <PageHeader
        title="Questões"
        description="Banco de questões com opções, resposta correcta e dificuldade."
      />

      <Card className="mb-6 p-5">
        <h2 className="mb-4 font-semibold text-slate-900">Nova questão</h2>
        {disciplines.length === 0 ? (
          <p className="text-sm text-slate-500">Crie primeiro uma disciplina.</p>
        ) : (
          <form action={createQuestion} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="disciplineId">Disciplina</Label>
                <Select id="disciplineId" name="disciplineId" required>
                  {disciplines.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.module.license.code} · {d.name}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <Label htmlFor="difficulty">Dificuldade</Label>
                <Select id="difficulty" name="difficulty" defaultValue="MEDIUM">
                  {Object.entries(DIFFICULTY_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            <div>
              <Label htmlFor="statement">Enunciado</Label>
              <Textarea id="statement" name="statement" rows={2} required />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              {OPTION_KEYS.map((key) => (
                <div key={key}>
                  <Label htmlFor={`option${key}Text`}>Opção {key}</Label>
                  <Input id={`option${key}Text`} name={`option${key}Text`} />
                </div>
              ))}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="correctOption">Resposta correcta</Label>
                <Select id="correctOption" name="correctOption" required>
                  {OPTION_KEYS.map((key) => (
                    <option key={key} value={key}>
                      Opção {key}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="flex items-end">
                <label className="flex items-center gap-2 text-sm text-slate-700">
                  <input type="checkbox" name="requiresMaterial" className="h-4 w-4" />
                  Requer material permitido
                </label>
              </div>
            </div>

            {materials.length > 0 && (
              <div>
                <Label htmlFor="materialIds">
                  Materiais permitidos (Ctrl/Cmd para seleccionar vários)
                </Label>
                <Select id="materialIds" name="materialIds" multiple size={3}>
                  {materials.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.title} · {MATERIAL_TYPE_LABELS[m.type] ?? m.type}
                    </option>
                  ))}
                </Select>
                <p className="mt-1 text-xs text-slate-400">
                  Só são associados se &quot;Requer material permitido&quot;
                  estiver marcado.
                </p>
              </div>
            )}

            <div>
              <Label htmlFor="explanation">Explicação (opcional)</Label>
              <Textarea id="explanation" name="explanation" rows={2} />
            </div>

            <SubmitButton>Adicionar questão</SubmitButton>
          </form>
        )}
      </Card>

      {questions.length === 0 ? (
        <EmptyState>Ainda não há questões.</EmptyState>
      ) : (
        <Card className="divide-y divide-slate-100">
          {questions.map((q) => {
            return (
              <div key={q.id} className="p-4">
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-900">
                      {q.statement}
                    </p>
                    <div className="mt-1 flex flex-wrap items-center gap-2">
                      <Badge color="violet">{q.discipline.name}</Badge>
                      <Badge color={difficultyColor[q.difficulty]}>
                        {DIFFICULTY_LABELS[q.difficulty]}
                      </Badge>
                      <span className="text-xs text-slate-500">
                        Resposta: {q.correctOption}
                      </span>
                      {q.requiresMaterial && (
                        <Badge color="amber">
                          {q.materials.length} material(is)
                        </Badge>
                      )}
                    </div>
                  </div>
                  <form action={deleteQuestion}>
                    <input type="hidden" name="id" value={q.id} />
                    <Button type="submit" variant="danger">
                      Remover
                    </Button>
                  </form>
                </div>

                {materials.length > 0 && (
                  <details className="mt-3">
                    <summary className="cursor-pointer text-xs font-medium text-sky-700">
                      Gerir materiais permitidos
                    </summary>
                    <form
                      action={setQuestionMaterials}
                      className="mt-2 flex flex-wrap items-end gap-3"
                    >
                      <input type="hidden" name="questionId" value={q.id} />
                      <div className="min-w-[240px] flex-1">
                        <Select
                          name="materialIds"
                          multiple
                          size={3}
                          defaultValue={q.materials.map((m) => m.id)}
                        >
                          {materials.map((m) => (
                            <option key={m.id} value={m.id}>
                              {m.title} · {MATERIAL_TYPE_LABELS[m.type] ?? m.type}
                            </option>
                          ))}
                        </Select>
                      </div>
                      <SubmitButton variant="secondary">Guardar</SubmitButton>
                    </form>
                  </details>
                )}
              </div>
            );
          })}
        </Card>
      )}
    </>
  );
}
