import { prisma } from "@/lib/prisma";
import { createMaterial, deleteMaterial } from "@/actions/admin";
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
import { MATERIAL_TYPE_LABELS } from "@/lib/constants";

export default async function MateriaisPage() {
  const materials = await prisma.material.findMany({
    orderBy: { createdAt: "desc" },
    include: { _count: { select: { questions: true } } },
  });

  return (
    <>
      <PageHeader
        title="Materiais permitidos"
        description="Cartas, manuais e tabelas disponibilizados em questões com material permitido."
      />

      <Card className="mb-6 p-5">
        <h2 className="mb-4 font-semibold text-slate-900">Novo material</h2>
        <form action={createMaterial} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="title">Título</Label>
              <Input id="title" name="title" required />
            </div>
            <div>
              <Label htmlFor="type">Tipo</Label>
              <Select id="type" name="type" defaultValue="DOCUMENT">
                {Object.entries(MATERIAL_TYPE_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </Select>
            </div>
          </div>
          <div>
            <Label htmlFor="url">URL (PDF, imagem ou documento)</Label>
            <Input id="url" name="url" type="url" placeholder="https://..." required />
          </div>
          <div>
            <Label htmlFor="description">Descrição (opcional)</Label>
            <Textarea id="description" name="description" rows={2} />
          </div>
          <SubmitButton>Adicionar material</SubmitButton>
        </form>
      </Card>

      {materials.length === 0 ? (
        <EmptyState>
          Ainda não há materiais. Crie um e associe-o a questões na secção
          Questões.
        </EmptyState>
      ) : (
        <Card className="divide-y divide-slate-100">
          {materials.map((m) => (
            <div key={m.id} className="flex items-start justify-between gap-4 p-4">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-medium text-slate-900">{m.title}</p>
                  <Badge color="amber">
                    {MATERIAL_TYPE_LABELS[m.type] ?? m.type}
                  </Badge>
                  <Badge color="slate">{m._count.questions} questão(ões)</Badge>
                </div>
                {m.description && (
                  <p className="mt-1 text-sm text-slate-500">{m.description}</p>
                )}
                <a
                  href={m.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-1 inline-block break-all text-xs text-sky-600 hover:underline"
                >
                  {m.url}
                </a>
              </div>
              <form action={deleteMaterial}>
                <input type="hidden" name="id" value={m.id} />
                <Button type="submit" variant="danger">
                  Remover
                </Button>
              </form>
            </div>
          ))}
        </Card>
      )}
    </>
  );
}
