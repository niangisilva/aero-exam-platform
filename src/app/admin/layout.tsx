import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { logoutAction } from "@/actions/auth";

const navItems = [
  { href: "/admin", label: "Painel" },
  { href: "/admin/especialidades", label: "Especialidades" },
  { href: "/admin/licencas", label: "Licenças" },
  { href: "/admin/modulos", label: "Módulos" },
  { href: "/admin/disciplinas", label: "Disciplinas" },
  { href: "/admin/questoes", label: "Questões" },
  { href: "/admin/materiais", label: "Materiais" },
  { href: "/admin/pacotes", label: "Pacotes" },
  { href: "/admin/pedidos", label: "Pedidos" },
  { href: "/admin/utilizadores", label: "Utilizadores" },
];

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const admin = await requireAdmin();

  return (
    <div className="flex min-h-screen">
      <aside className="hidden w-60 shrink-0 flex-col border-r border-slate-200 bg-white lg:flex">
        <div className="flex h-16 items-center gap-2 border-b border-slate-200 px-5 font-bold">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-sky-600 text-white">
            ✈
          </span>
          <span>
            Aero<span className="text-sky-600">Exam</span>
          </span>
        </div>
        <nav className="flex-1 space-y-1 p-3">
          {navItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="block rounded-lg px-3 py-2 text-sm text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="border-t border-slate-200 p-3 text-sm">
          <p className="px-3 text-xs text-slate-400">Sessão</p>
          <p className="truncate px-3 py-1 font-medium text-slate-700">{admin.name}</p>
          <form action={logoutAction}>
            <button
              type="submit"
              className="w-full rounded-lg px-3 py-2 text-left text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            >
              Sair
            </button>
          </form>
        </div>
      </aside>

      <div className="flex-1 bg-slate-50">
        {/* Mobile top nav */}
        <div className="flex items-center gap-3 overflow-x-auto border-b border-slate-200 bg-white px-4 py-3 lg:hidden">
          {navItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="whitespace-nowrap rounded-lg px-3 py-1.5 text-sm text-slate-600 hover:bg-slate-100"
            >
              {item.label}
            </Link>
          ))}
        </div>
        <div className="mx-auto max-w-5xl px-4 py-8">{children}</div>
      </div>
    </div>
  );
}
