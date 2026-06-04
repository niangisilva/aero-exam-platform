"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import type {
  Difficulty,
  MaterialType,
  OptionKey,
  PackageTier,
  PackageType,
  RequestStatus,
} from "@/generated/prisma/enums";

function slugify(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

function str(formData: FormData, key: string): string {
  return (formData.get(key) as string | null)?.trim() ?? "";
}

function optionalStr(formData: FormData, key: string): string | undefined {
  const v = str(formData, key);
  return v.length > 0 ? v : undefined;
}

function int(formData: FormData, key: string, fallback: number): number {
  const v = Number(formData.get(key));
  return Number.isFinite(v) ? v : fallback;
}

// --- Especialidades ---

export async function createSpecialty(formData: FormData) {
  await requireAdmin();
  const name = str(formData, "name");
  if (!name) return;
  const slug = slugify(name);
  await prisma.specialty.create({
    data: { name, slug, description: optionalStr(formData, "description") },
  });
  revalidatePath("/admin/especialidades");
}

export async function toggleSpecialty(formData: FormData) {
  await requireAdmin();
  const id = str(formData, "id");
  const specialty = await prisma.specialty.findUnique({ where: { id } });
  if (!specialty) return;
  await prisma.specialty.update({
    where: { id },
    data: { active: !specialty.active },
  });
  revalidatePath("/admin/especialidades");
}

// --- Licencas ---

export async function createLicense(formData: FormData) {
  await requireAdmin();
  const name = str(formData, "name");
  const code = str(formData, "code");
  const specialtyId = str(formData, "specialtyId");
  if (!name || !code || !specialtyId) return;
  await prisma.license.create({
    data: {
      name,
      code,
      specialtyId,
      description: optionalStr(formData, "description"),
      passingScore: int(formData, "passingScore", 75),
      standardExamQuestionCount: int(formData, "standardExamQuestionCount", 40),
      standardExamDurationMinutes: int(formData, "standardExamDurationMinutes", 60),
    },
  });
  revalidatePath("/admin/licencas");
}

// --- Modulos ---

export async function createModule(formData: FormData) {
  await requireAdmin();
  const name = str(formData, "name");
  const licenseId = str(formData, "licenseId");
  if (!name || !licenseId) return;
  await prisma.module.create({
    data: {
      name,
      licenseId,
      description: optionalStr(formData, "description"),
      order: int(formData, "order", 0),
    },
  });
  revalidatePath("/admin/modulos");
}

// --- Disciplinas ---

export async function createDiscipline(formData: FormData) {
  await requireAdmin();
  const name = str(formData, "name");
  const moduleId = str(formData, "moduleId");
  if (!name || !moduleId) return;
  await prisma.discipline.create({
    data: {
      name,
      moduleId,
      description: optionalStr(formData, "description"),
      order: int(formData, "order", 0),
    },
  });
  revalidatePath("/admin/disciplinas");
}

// --- Questoes ---

export async function createQuestion(formData: FormData) {
  await requireAdmin();
  const statement = str(formData, "statement");
  const disciplineId = str(formData, "disciplineId");
  const correctOption = str(formData, "correctOption") as OptionKey;
  if (!statement || !disciplineId || !correctOption) return;
  const materialIds = formData.getAll("materialIds").map(String).filter(Boolean);
  const requiresMaterial = formData.get("requiresMaterial") === "on";
  await prisma.question.create({
    data: {
      statement,
      disciplineId,
      correctOption,
      difficulty: (str(formData, "difficulty") || "MEDIUM") as Difficulty,
      explanation: optionalStr(formData, "explanation"),
      requiresMaterial,
      optionAText: optionalStr(formData, "optionAText"),
      optionBText: optionalStr(formData, "optionBText"),
      optionCText: optionalStr(formData, "optionCText"),
      optionDText: optionalStr(formData, "optionDText"),
      materials:
        requiresMaterial && materialIds.length > 0
          ? { connect: materialIds.map((id) => ({ id })) }
          : undefined,
    },
  });
  revalidatePath("/admin/questoes");
}

export async function deleteQuestion(formData: FormData) {
  await requireAdmin();
  const id = str(formData, "id");
  if (!id) return;
  await prisma.question.delete({ where: { id } });
  revalidatePath("/admin/questoes");
}

// Define (substitui) os materiais permitidos associados a uma questão.
export async function setQuestionMaterials(formData: FormData) {
  await requireAdmin();
  const questionId = str(formData, "questionId");
  if (!questionId) return;
  const materialIds = formData.getAll("materialIds").map(String).filter(Boolean);
  await prisma.question.update({
    where: { id: questionId },
    data: {
      requiresMaterial: materialIds.length > 0,
      materials: { set: materialIds.map((id) => ({ id })) },
    },
  });
  revalidatePath("/admin/questoes");
}

// --- Materiais permitidos ---

export async function createMaterial(formData: FormData) {
  await requireAdmin();
  const title = str(formData, "title");
  const url = str(formData, "url");
  if (!title || !url) return;
  await prisma.material.create({
    data: {
      title,
      url,
      type: (str(formData, "type") || "DOCUMENT") as MaterialType,
      description: optionalStr(formData, "description"),
    },
  });
  revalidatePath("/admin/materiais");
  revalidatePath("/admin/questoes");
}

export async function deleteMaterial(formData: FormData) {
  await requireAdmin();
  const id = str(formData, "id");
  if (!id) return;
  await prisma.material.delete({ where: { id } });
  revalidatePath("/admin/materiais");
  revalidatePath("/admin/questoes");
}

// --- Pacotes ---

export async function createPackage(formData: FormData) {
  await requireAdmin();
  const name = str(formData, "name");
  const licenseId = str(formData, "licenseId");
  if (!name || !licenseId) return;
  const type = (str(formData, "type") || "COMPLETE") as PackageType;
  const disciplineIds = formData.getAll("disciplineIds").map(String).filter(Boolean);
  const maxSims = str(formData, "maxSimulationsPerDiscipline");

  await prisma.package.create({
    data: {
      name,
      licenseId,
      type,
      description: optionalStr(formData, "description"),
      tier: (str(formData, "tier") || "BASIC") as PackageTier,
      price: str(formData, "price") || "0",
      currency: str(formData, "currency") || "AOA",
      validityDays: int(formData, "validityDays", 30),
      maxSimulationsPerDiscipline: maxSims ? Number(maxSims) : null,
      detailedFeedback: formData.get("detailedFeedback") === "on",
      advancedHistory: formData.get("advancedHistory") === "on",
      disciplines:
        type === "PARTIAL" && disciplineIds.length > 0
          ? { connect: disciplineIds.map((id) => ({ id })) }
          : undefined,
    },
  });
  revalidatePath("/admin/pacotes");
}

// --- Pedidos / activacao de acesso ---

export async function updateRequestStatus(formData: FormData) {
  await requireAdmin();
  const id = str(formData, "id");
  const status = str(formData, "status") as RequestStatus;
  if (!id || !status) return;
  await prisma.packageRequest.update({ where: { id }, data: { status } });
  revalidatePath("/admin/pedidos");
}

// Confirma o pagamento e activa o acesso (conteúdo × tempo × perfil).
export async function activateRequest(formData: FormData) {
  await requireAdmin();
  const requestId = str(formData, "id");
  const request = await prisma.packageRequest.findUnique({
    where: { id: requestId },
    include: { package: { include: { disciplines: true } } },
  });
  if (!request || !request.userId || !request.package || !request.licenseId) {
    return;
  }

  const pkg = request.package;
  const endDate = new Date();
  endDate.setDate(endDate.getDate() + pkg.validityDays);

  await prisma.$transaction([
    prisma.access.create({
      data: {
        userId: request.userId,
        licenseId: request.licenseId,
        packageId: pkg.id,
        endDate,
        disciplines:
          pkg.type === "PARTIAL"
            ? { connect: pkg.disciplines.map((d) => ({ id: d.id })) }
            : undefined,
      },
    }),
    prisma.packageRequest.update({
      where: { id: requestId },
      data: { status: "ACTIVATED" },
    }),
  ]);

  revalidatePath("/admin/pedidos");
}
