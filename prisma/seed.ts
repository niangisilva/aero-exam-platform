import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import type { OptionKey } from "../src/generated/prisma/enums";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

async function main() {
  // Utilizadores
  const adminPassword = await bcrypt.hash("admin123", 10);
  const candidatePassword = await bcrypt.hash("candidato123", 10);

  const admin = await prisma.user.upsert({
    where: { email: "admin@aeroexam.ao" },
    update: { passwordHash: adminPassword, role: "ADMIN" },
    create: {
      name: "Administrador",
      email: "admin@aeroexam.ao",
      passwordHash: adminPassword,
      role: "ADMIN",
    },
  });

  const candidate = await prisma.user.upsert({
    where: { email: "candidato@aeroexam.ao" },
    update: {},
    create: {
      name: "João Candidato",
      email: "candidato@aeroexam.ao",
      phone: "+244 900 000 000",
      passwordHash: candidatePassword,
      role: "CANDIDATE",
    },
  });

  // Especialidade: Piloto
  const piloto = await prisma.specialty.upsert({
    where: { slug: "piloto" },
    update: {},
    create: {
      name: "Piloto",
      slug: "piloto",
      description: "Licenças de pilotagem (PPL, CPL, ATPL, IR).",
    },
  });

  await prisma.specialty.upsert({
    where: { slug: "manutencao" },
    update: {},
    create: {
      name: "Técnico de Manutenção",
      slug: "manutencao",
      description: "Aircraft Maintenance Engineer (AME).",
    },
  });

  // Licença PPL
  const ppl = await prisma.license.upsert({
    where: { specialtyId_code: { specialtyId: piloto.id, code: "PPL" } },
    update: {},
    create: {
      name: "Licença de Piloto Privado",
      code: "PPL",
      description: "Private Pilot Licence.",
      specialtyId: piloto.id,
      passingScore: 75,
      standardExamQuestionCount: 40,
      standardExamDurationMinutes: 60,
    },
  });

  // Módulos e disciplinas
  const disciplineData: Record<string, string[]> = {
    "Módulo 1 — Conhecimentos Gerais": ["Teoria do Voo", "Conhecimentos Gerais da Aeronave"],
    "Módulo 2 — Operações": ["Meteorologia", "Navegação Aérea", "Regulamentação Aeronáutica"],
  };

  const disciplinesByName: Record<string, string> = {};
  let moduleOrder = 0;
  for (const [moduleName, disciplines] of Object.entries(disciplineData)) {
    const existingModule = await prisma.module.findFirst({
      where: { licenseId: ppl.id, name: moduleName },
    });
    const mod =
      existingModule ??
      (await prisma.module.create({
        data: { name: moduleName, licenseId: ppl.id, order: moduleOrder },
      }));
    moduleOrder += 1;

    let disciplineOrder = 0;
    for (const disciplineName of disciplines) {
      const existing = await prisma.discipline.findFirst({
        where: { moduleId: mod.id, name: disciplineName },
      });
      const discipline =
        existing ??
        (await prisma.discipline.create({
          data: { name: disciplineName, moduleId: mod.id, order: disciplineOrder },
        }));
      disciplinesByName[disciplineName] = discipline.id;
      disciplineOrder += 1;
    }
  }

  // Questões de exemplo
  const sampleQuestions: {
    discipline: string;
    statement: string;
    a: string;
    b: string;
    c: string;
    d: string;
    correct: OptionKey;
    explanation?: string;
  }[] = [
    {
      discipline: "Teoria do Voo",
      statement: "Qual a força que se opõe ao peso de uma aeronave em voo nivelado?",
      a: "Arrasto",
      b: "Sustentação",
      c: "Tracção",
      d: "Impulso",
      correct: "B",
      explanation: "A sustentação opõe-se ao peso; em voo nivelado são iguais.",
    },
    {
      discipline: "Meteorologia",
      statement: "O QNH é a pressão atmosférica:",
      a: "ao nível do mar (corrigida)",
      b: "à altitude do aeródromo",
      c: "padrão (1013,25 hPa)",
      d: "na tropopausa",
      correct: "A",
      explanation: "QNH é a pressão reduzida ao nível médio do mar.",
    },
    {
      discipline: "Navegação Aérea",
      statement: "Uma rota verdadeira corrigida da declinação magnética dá origem à:",
      a: "rota da bússola",
      b: "rota magnética",
      c: "proa verdadeira",
      d: "deriva",
      correct: "B",
    },
    {
      discipline: "Regulamentação Aeronáutica",
      statement: "A autoridade aeronáutica responsável pela aviação civil em Angola é:",
      a: "IATA",
      b: "ICAO",
      c: "INAVIC/ANAC",
      d: "EASA",
      correct: "C",
    },
  ];

  for (const q of sampleQuestions) {
    const disciplineId = disciplinesByName[q.discipline];
    if (!disciplineId) continue;
    const exists = await prisma.question.findFirst({
      where: { disciplineId, statement: q.statement },
    });
    if (exists) continue;
    await prisma.question.create({
      data: {
        statement: q.statement,
        disciplineId,
        correctOption: q.correct,
        explanation: q.explanation,
        optionAText: q.a,
        optionBText: q.b,
        optionCText: q.c,
        optionDText: q.d,
      },
    });
  }

  // Materiais permitidos (Fase 3) e associação a uma questão de navegação.
  const carta =
    (await prisma.material.findFirst({ where: { title: "Carta VFR — Angola" } })) ??
    (await prisma.material.create({
      data: {
        title: "Carta VFR — Angola",
        type: "CHART",
        url: "https://example.com/cartas/vfr-angola.pdf",
        description: "Carta de navegação visual para uso durante a simulação.",
      },
    }));

  const navQuestion = await prisma.question.findFirst({
    where: { discipline: { name: "Navegação Aérea" } },
  });
  if (navQuestion) {
    await prisma.question.update({
      where: { id: navQuestion.id },
      data: {
        requiresMaterial: true,
        materials: { connect: { id: carta.id } },
      },
    });
  }

  // Pacotes
  const existingComplete = await prisma.package.findFirst({
    where: { licenseId: ppl.id, name: "PPL Completo — Premium" },
  });
  if (!existingComplete) {
    await prisma.package.create({
      data: {
        name: "PPL Completo — Premium",
        description: "Acesso a todas as disciplinas do PPL com feedback e histórico avançado.",
        licenseId: ppl.id,
        tier: "PREMIUM",
        type: "COMPLETE",
        price: "45000",
        currency: "AOA",
        validityDays: 90,
        detailedFeedback: true,
        advancedHistory: true,
      },
    });
  }

  const existingBasic = await prisma.package.findFirst({
    where: { licenseId: ppl.id, name: "PPL Básico — Meteorologia" },
  });
  if (!existingBasic) {
    await prisma.package.create({
      data: {
        name: "PPL Básico — Meteorologia",
        description: "Ideal para recurso: apenas a disciplina de Meteorologia.",
        licenseId: ppl.id,
        tier: "BASIC",
        type: "PARTIAL",
        price: "12000",
        currency: "AOA",
        validityDays: 30,
        maxSimulationsPerDiscipline: 10,
        disciplines: { connect: [{ id: disciplinesByName["Meteorologia"] }] },
      },
    });
  }

  console.log("Seed concluído.");
  console.log("Admin:     admin@aeroexam.ao / admin123");
  console.log("Candidato: candidato@aeroexam.ao / candidato123");
  console.log(`Utilizadores: ${admin.email}, ${candidate.email}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
