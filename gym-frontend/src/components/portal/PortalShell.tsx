"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import LogoutButton from "@/components/LogoutButton";
import type { ApiUser } from "@/lib/api";
import { useApiResource } from "@/lib/useApiResource";

export type PortalRole = "admin" | "coach" | "member";

const navigation: Record<PortalRole, { label: string; href: string }[]> = {
  admin: [
    { label: "Ringkasan", href: "/admin/dashboard" },
    { label: "Persetujuan", href: "/admin/approvals" },
    { label: "Scanner & walk-in", href: "/admin/scanner" },
    { label: "Paket membership", href: "/admin/packages" },
    { label: "Data pelatih", href: "/admin/coaches" },
    { label: "Data member", href: "/admin/members" },
    { label: "Keuangan", href: "/admin/finances" },
  ],
  coach: [
    { label: "Ringkasan", href: "/coach/dashboard" },
    { label: "Member binaan", href: "/coach/members" },
    { label: "Reschedule", href: "/coach/reschedules" },
    { label: "Harga Pilates", href: "/coach/packages" },
  ],
  member: [
    { label: "Kartu member", href: "/member/dashboard" },
    { label: "Paket & upgrade", href: "/member/packages" },
    { label: "Jadwal latihan", href: "/member/schedules" },
  ],
};

const roleLabels: Record<PortalRole, string> = {
  admin: "Admin workspace",
  coach: "Coach workspace",
  member: "Member workspace",
};

function ApprovalBadge({ className = "ml-auto" }: { className?: string }) {
  const { data } = useApiResource<{ requests: unknown[] }>("/admin/approvals");
  const count = data?.requests.length ?? 0;

  if (count === 0) return null;

  return <span className={`${className} rounded-full bg-amber-100 px-2 py-0.5 text-[10px] text-amber-800`}>{count}</span>;
}

export function PortalShell({ role, children }: { role: PortalRole; children: ReactNode }) {
  const pathname = usePathname();
  const links = navigation[role];
  const userResource = useApiResource<{ user: ApiUser }>("/auth/me");
  const currentUser = userResource.data?.user.role === role ? userResource.data.user : null;
  const displayName = currentUser?.name ?? roleLabels[role];

  return (
    <div className="min-h-screen bg-[#f5f7f8] text-slate-900">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[264px] flex-col border-r border-slate-200 bg-white lg:flex">
        <Link href="/" className="flex h-[84px] items-center gap-3 border-b border-slate-100 px-7">
          <Image src="/images/extreme-gym-logo-transparent.png" alt="Extreme Gym" width={48} height={48} className="size-12 rounded-lg object-contain" />
          <span>
            <span className="block text-sm font-extrabold tracking-tight">GYM XTRAME</span>
            <span className="mt-0.5 block text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-400">{roleLabels[role]}</span>
          </span>
        </Link>

        <div className="px-5 pt-7">
          <p className="px-3 text-[10px] font-bold uppercase tracking-[0.18em] text-slate-400">Menu utama</p>
          <nav className="mt-3 space-y-1">
            {links.map((item) => {
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`group flex items-center gap-3 rounded-xl px-3 py-3 text-[13px] font-semibold transition ${
                    active ? "bg-emerald-50 text-emerald-800" : "text-slate-500 hover:bg-slate-50 hover:text-slate-900"
                  }`}
                >
                  {item.label}
                  {item.href.endsWith("approvals") && role === "admin" && <ApprovalBadge />}
                  {item.href.endsWith("reschedules") && <span className="ml-auto rounded-full bg-amber-100 px-2 py-0.5 text-[10px] text-amber-800">2</span>}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="mt-auto border-t border-slate-100 p-5">
          <div className="mb-4 flex items-center gap-3 rounded-xl bg-slate-50 p-3">
            <div className="grid size-9 place-items-center rounded-full bg-slate-200 text-xs font-bold text-slate-600">
              {role === "admin" ? "AD" : role === "coach" ? "CO" : "MB"}
            </div>
            <div className="min-w-0">
              <p className="truncate text-xs font-bold">{displayName}</p>
              <p className="mt-0.5 text-[10px] capitalize text-slate-400">{role}</p>
            </div>
          </div>
          <LogoutButton />
        </div>
      </aside>

      <div className="lg:pl-[264px]">
        <header className="sticky top-0 z-20 border-b border-slate-200/80 bg-white/90 backdrop-blur">
          <div className="flex h-[68px] items-center justify-between px-4 sm:px-7">
            <Link href="/" className="flex items-center gap-2.5 lg:hidden">
              <Image src="/images/extreme-gym-logo-transparent.png" alt="Extreme Gym" width={32} height={32} className="size-8 rounded-md object-contain" />
              <span className="text-xs font-extrabold tracking-tight">GYM XTRAME</span>
            </Link>
            <div className="hidden text-xs font-medium text-slate-400 lg:block">{roleLabels[role]} <span className="mx-2 text-slate-300">/</span> Senin, 7 Desember 2026</div>
            <div className="flex items-center gap-3">
              <span className="inline-flex max-w-[50vw] truncate rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-[10px] font-bold text-slate-700 sm:max-w-64">{displayName}</span>
              <span className="grid size-8 place-items-center rounded-full bg-emerald-100 text-[10px] font-bold text-emerald-800 lg:hidden">{role.slice(0, 2).toUpperCase()}</span>
            </div>
          </div>
          {userResource.error && <p role="alert" className="border-t border-rose-100 bg-rose-50 px-4 py-2 text-[10px] text-rose-700">Nama akun gagal dimuat: {userResource.error}</p>}
        </header>
        <main className="mx-auto max-w-[1440px] px-4 pb-28 pt-6 sm:px-7 sm:pb-28 sm:pt-8 lg:pb-8">{children}</main>
      </div>

      <nav aria-label="Navigasi utama" className="fixed inset-x-0 bottom-0 z-40 flex overflow-x-auto border-t border-slate-200 bg-white/95 px-2 pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_18px_rgba(15,23,42,0.08)] backdrop-blur lg:hidden">
        {links.map((item) => {
          const active = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={`relative flex min-w-[78px] flex-1 flex-col items-center justify-center gap-1 px-2 py-3 text-[10px] font-semibold transition ${
                active ? "text-emerald-700" : "text-slate-500"
              }`}
            >
              <span className="whitespace-nowrap">{item.label}</span>
              {item.href.endsWith("approvals") && role === "admin" && <ApprovalBadge className="absolute right-2 top-2" />}
              {item.href.endsWith("reschedules") && <span className="absolute right-2 top-2 rounded-full bg-amber-100 px-1.5 py-0.5 text-[9px] text-amber-800">2</span>}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}

export function PageHeading({ eyebrow, title, description, action }: { eyebrow: string; title: string; description: string; action?: ReactNode }) {
  return (
    <div className="mb-7 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.2em] text-emerald-700">{eyebrow}</p>
        <h1 className="text-2xl font-extrabold tracking-tight text-slate-950 sm:text-[30px]">{title}</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">{description}</p>
      </div>
      {action}
    </div>
  );
}

export function Panel({ title, description, action, children, className = "" }: { title?: string; description?: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_3px_14px_rgba(15,23,42,0.03)] sm:p-6 ${className}`}>
      {(title || action) && <div className="mb-5 flex items-start justify-between gap-4">
        <div>{title && <h2 className="text-sm font-bold text-slate-900">{title}</h2>}{description && <p className="mt-1 text-xs leading-5 text-slate-500">{description}</p>}</div>
        {action}
      </div>}
      {children}
    </section>
  );
}

export function MetricCard({ label, value, note, tone = "green" }: { label: string; value: string; note: string; tone?: "green" | "blue" | "amber" | "violet" }) {
  const colors = {
    green: "bg-emerald-50 text-emerald-700",
    blue: "bg-sky-50 text-sky-700",
    amber: "bg-amber-50 text-amber-700",
    violet: "bg-violet-50 text-violet-700",
  };
  return (
    <article className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_3px_14px_rgba(15,23,42,0.03)]">
      <div className="flex items-start justify-between">
        <p className="text-xs font-semibold text-slate-500">{label}</p>
        <span className={`grid size-8 place-items-center rounded-lg text-xs font-black ${colors[tone]}`}>↗</span>
      </div>
      <p className="mt-4 text-3xl font-extrabold tracking-tight text-slate-950">{value}</p>
      <p className="mt-2 text-[11px] text-slate-400">{note}</p>
    </article>
  );
}

export function StatusBadge({ children, tone = "green" }: { children: ReactNode; tone?: "green" | "amber" | "red" | "blue" | "slate" }) {
  const colors = {
    green: "bg-emerald-50 text-emerald-700 ring-emerald-600/10",
    amber: "bg-amber-50 text-amber-700 ring-amber-600/10",
    red: "bg-rose-50 text-rose-700 ring-rose-600/10",
    blue: "bg-sky-50 text-sky-700 ring-sky-600/10",
    slate: "bg-slate-100 text-slate-600 ring-slate-500/10",
  };
  return <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-bold ring-1 ring-inset ${colors[tone]}`}><span className="size-1.5 rounded-full bg-current" />{children}</span>;
}

export function PrimaryButton({ children, ...props }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button {...props} className={`inline-flex items-center justify-center rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-45 ${props.className ?? ""}`}>{children}</button>;
}

export function SecondaryButton({ children, ...props }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button {...props} className={`inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-600 transition hover:border-slate-300 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45 ${props.className ?? ""}`}>{children}</button>;
}

export const inputClass = "w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10";
