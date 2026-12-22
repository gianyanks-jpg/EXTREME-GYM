"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { apiRequest } from "@/lib/api";
import { useApiResource } from "@/lib/useApiResource";
import { MetricCard, PageHeading, Panel, PrimaryButton, SecondaryButton, StatusBadge, inputClass } from "./PortalShell";

type CoachStats = { members: number; today_schedules: number; pending_reschedules: number };
type ScheduleRecord = {
  id: number;
  start_at: string;
  end_at: string;
  status: string;
  member: { id: number; name: string };
  membership: { package: { name: string; class_category: string | null } };
};
type MembershipRecord = {
  id: number;
  sessions_remaining: number | null;
  sessions_total: number | null;
  planned_sessions: number;
  end_date: string;
  user: { id: number; name: string; email: string };
  package: { name: string; class_category: string; sessions_count: number };
};

function localDate(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function formatDateTime(value: string) {
  return new Date(value.replace(" ", "T")).toLocaleString("id-ID", {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function CoachDashboardPage() {
  const date = localDate(new Date());
  const { data: dashboard, loading, error } = useApiResource<{ stats: CoachStats }>("/coach/dashboard");
  const schedulesResource = useApiResource<{ schedules: ScheduleRecord[] }>(`/coach/schedules?date=${date}`);
  const rescheduleResource = useApiResource<{ requests: RescheduleRecord[] }>("/coach/reschedules");
  const stats = dashboard?.stats;

  return (
    <>
      <PageHeading eyebrow="Coach workspace" title="Ringkasan latihan" description="Agenda hari ini dan permintaan member yang perlu ditinjau." />
      {(error || schedulesResource.error || rescheduleResource.error) && <p role="alert" className="mb-4 rounded-xl bg-rose-50 p-4 text-xs text-rose-700">{error || schedulesResource.error || rescheduleResource.error}</p>}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <MetricCard label="Member binaan aktif" value={loading ? "…" : String(stats?.members ?? 0)} note="Membership kelas aktif" tone="blue" />
        <MetricCard label="Jadwal hari ini" value={loading ? "…" : String(stats?.today_schedules ?? 0)} note="Sesi terjadwal" />
        <MetricCard label="Menunggu respons" value={loading ? "…" : String(stats?.pending_reschedules ?? 0)} note="Permintaan reschedule" tone="amber" />
      </div>
      <div className="mt-5 grid gap-5 xl:grid-cols-[1.25fr_0.75fr]">
        <Panel title="Agenda latihan" description="Jadwal tersimpan untuk hari ini">
          {schedulesResource.loading ? <p className="py-6 text-center text-xs text-slate-400">Memuat agenda…</p> : (schedulesResource.data?.schedules.length ?? 0) === 0 ? <p className="py-6 text-center text-xs text-slate-400">Belum ada sesi hari ini.</p> :
            <div className="space-y-3">{schedulesResource.data?.schedules.map((schedule) => <div key={schedule.id} className="flex items-center gap-4 rounded-xl border border-slate-100 p-3.5"><span className="w-24 shrink-0 text-[11px] font-extrabold text-slate-700">{new Date(schedule.start_at.replace(" ", "T")).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })}</span><span className="h-9 w-px bg-slate-100" /><div className="min-w-0 flex-1"><p className="text-xs font-bold text-slate-800">{schedule.member.name}</p><p className="mt-1 text-[10px] text-slate-400">{schedule.membership.package.class_category} · {schedule.membership.package.name}</p></div><StatusBadge>{schedule.status}</StatusBadge></div>)}</div>}
          <Link href="/coach/members" className="mt-4 inline-flex text-xs font-bold text-emerald-700">Kelola jadwal member →</Link>
        </Panel>
        <Panel title="Permintaan terbaru" description="Reschedule yang menunggu keputusan">
          {(rescheduleResource.data?.requests.length ?? 0) === 0 ? <p className="py-5 text-xs text-slate-400">Tidak ada permintaan tertunda.</p> : <div className="space-y-3">{rescheduleResource.data?.requests.slice(0, 3).map((item) => <div key={item.id} className="rounded-xl border border-amber-100 bg-amber-50/50 p-4"><div className="flex items-center justify-between"><p className="text-xs font-bold">{item.member.name}</p><StatusBadge tone="amber">Baru</StatusBadge></div><p className="mt-2 text-[11px] leading-5 text-slate-500">Usulan {formatDateTime(item.proposed_start_at)}</p></div>)}</div>}
          <Link href="/coach/reschedules" className="mt-4 inline-flex text-xs font-bold text-emerald-700">Tinjau permintaan →</Link>
        </Panel>
      </div>
    </>
  );
}

export function CoachMembersPage() {
  const resource = useApiResource<{ memberships: MembershipRecord[] }>("/coach/members");
  const [showForm, setShowForm] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  async function scheduleMember(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setError("");
    setNotice("");
    try {
      await apiRequest("/coach/schedules", {
        method: "POST",
        body: JSON.stringify({
          member_id: Number(form.get("member_id")),
          start_at: `${form.get("date")} ${form.get("start")}:00`,
          end_at: `${form.get("date")} ${form.get("end")}:00`,
        }),
      });
      setShowForm(false);
      setNotice("Jadwal latihan berhasil dibuat dan dapat dilihat member.");
      resource.reload();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Jadwal gagal dibuat.");
    }
  }

  const memberships = resource.data?.memberships ?? [];
  return (
    <>
      <PageHeading eyebrow="Member binaan · Coach" title="Member & jadwal latihan" description="Pantau kuota dan buat jadwal untuk member kelas yang ditugaskan kepada Anda." action={<PrimaryButton onClick={() => { setShowForm(!showForm); setError(""); setNotice(""); }} disabled={memberships.length === 0}>＋ Buat jadwal</PrimaryButton>} />
      {notice && <p role="status" className="mb-4 rounded-xl bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800">{notice}</p>}
      {(error || resource.error) && <p role="alert" className="mb-4 rounded-xl bg-rose-50 px-4 py-3 text-xs text-rose-700">{error || resource.error}</p>}
      <div className="mb-5 grid gap-4 sm:grid-cols-3"><MetricCard label="Member binaan" value={String(memberships.length).padStart(2, "0")} note="Membership kelas aktif" tone="blue" /><MetricCard label="Sesi terjadwal" value={String(memberships.reduce((sum, item) => sum + item.planned_sessions, 0)).padStart(2, "0")} note="Belum selesai" /><MetricCard label="Kuota menipis" value={String(memberships.filter((item) => item.sessions_remaining !== null && item.sessions_remaining - item.planned_sessions <= 2).length).padStart(2, "0")} note="Sisa 2 sesi atau kurang" tone="amber" /></div>
      {showForm && <Panel title="Buat jadwal latihan" description="Sistem menolak jadwal bentrok dan jadwal melebihi sisa kuota." className="mb-5">
        <form onSubmit={(event) => void scheduleMember(event)} className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
          <label className="text-xs font-bold text-slate-600">Pilih member<select name="member_id" required className={`${inputClass} mt-2`}>{memberships.map((item) => <option key={item.id} value={item.user.id}>{item.user.name} · sisa {item.sessions_remaining === null ? "∞" : item.sessions_remaining - item.planned_sessions}</option>)}</select></label>
          <label className="text-xs font-bold text-slate-600">Tanggal<input name="date" type="date" required className={`${inputClass} mt-2`} /></label>
          <label className="text-xs font-bold text-slate-600">Jam mulai<input name="start" type="time" required defaultValue="16:00" className={`${inputClass} mt-2`} /></label>
          <label className="text-xs font-bold text-slate-600">Jam selesai<input name="end" type="time" required defaultValue="17:00" className={`${inputClass} mt-2`} /></label>
          <div className="flex items-end gap-2"><PrimaryButton type="submit">Simpan jadwal</PrimaryButton><SecondaryButton type="button" onClick={() => setShowForm(false)}>Batal</SecondaryButton></div>
        </form>
      </Panel>}
      <Panel title="Daftar member binaan" description="Jadwal mendatang dihitung terhadap sisa kuota">
        {resource.loading ? <p className="py-6 text-center text-xs text-slate-400">Memuat member…</p> : memberships.length === 0 ? <p className="py-6 text-center text-xs text-slate-400">Belum ada member kelas yang ditugaskan kepada Anda.</p> :
          <div className="overflow-x-auto"><table className="w-full min-w-[650px] text-left text-xs">
            <thead className="text-[10px] uppercase tracking-wider text-slate-400"><tr><th className="pb-3">Member</th><th className="pb-3">Kategori</th><th className="pb-3">Sisa kuota</th><th className="pb-3">Terjadwal</th><th className="pb-3">Membership berakhir</th></tr></thead>
            <tbody className="divide-y divide-slate-100">{memberships.map((item) => <tr key={item.id}><td className="py-4"><p className="font-bold text-slate-700">{item.user.name}</p><p className="mt-1 text-[10px] text-slate-400">{item.user.email}</p></td><td className="py-4 text-slate-500">{item.package.class_category}</td><td className="py-4 font-bold text-slate-700">{item.sessions_remaining === null ? "Unlimited" : `${item.sessions_remaining} sesi`}</td><td className="py-4 text-slate-500">{item.planned_sessions} sesi</td><td className="py-4 text-slate-500">{new Date(`${item.end_date}T00:00:00`).toLocaleDateString("id-ID")}</td></tr>)}</tbody>
          </table></div>}
      </Panel>
    </>
  );
}

type RescheduleRecord = {
  id: number;
  reason: string;
  proposed_start_at: string;
  proposed_end_at: string;
  member: { id: number; name: string; phone: string };
  schedule: { start_at: string; end_at: string; membership: { package: { class_category: string } } };
};

export function ReschedulesPage() {
  const resource = useApiResource<{ requests: RescheduleRecord[] }>("/coach/reschedules");
  const [rejecting, setRejecting] = useState<number | null>(null);
  const [notes, setNotes] = useState<Record<number, string>>({});
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  async function approve(request: RescheduleRecord) {
    setError("");
    setNotice("");
    try {
      await apiRequest(`/coach/reschedules/${request.id}/approve`, { method: "POST" });
      setNotice("Reschedule disetujui. Jadwal dan reminder telah diperbarui.");
      resource.reload();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Persetujuan reschedule gagal.");
    }
  }

  async function reject(request: RescheduleRecord) {
    setError("");
    setNotice("");
    try {
      await apiRequest(`/coach/reschedules/${request.id}/reject`, {
        method: "POST",
        body: JSON.stringify({ coach_note: notes[request.id] ?? "" }),
      });
      setRejecting(null);
      setNotice("Reschedule ditolak dengan catatan. Jadwal lama tetap berlaku.");
      resource.reload();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Penolakan reschedule gagal.");
    }
  }

  const requests = resource.data?.requests ?? [];
  return (
    <>
      <PageHeading eyebrow="Jadwal · Coach" title="Permintaan reschedule" description="Pastikan slot baru tersedia. Keputusan akan dikirim kepada member." />
      {notice && <p role="status" className="mb-4 rounded-xl bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800">{notice}</p>}
      {(error || resource.error) && <p role="alert" className="mb-4 rounded-xl bg-rose-50 px-4 py-3 text-xs text-rose-700">{error || resource.error}</p>}
      {resource.loading ? <Panel><p className="py-8 text-center text-xs text-slate-400">Memuat pengajuan…</p></Panel> : requests.length === 0 ? <Panel><p className="py-8 text-center text-sm text-slate-500">Tidak ada permintaan reschedule yang menunggu.</p></Panel> :
        <div className="space-y-4">{requests.map((request) => <Panel key={request.id} className="!p-0">
          <div className="p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3"><div className="flex items-center gap-3"><span className="grid size-10 place-items-center rounded-full bg-sky-50 text-xs font-extrabold text-sky-700">{request.member.name.split(" ").map((word) => word[0]).join("")}</span><div><h2 className="text-sm font-bold">{request.member.name}</h2><p className="mt-1 text-[10px] text-slate-400">{request.schedule.membership.package.class_category} · +{request.member.phone}</p></div></div><StatusBadge tone="amber">Menunggu respons</StatusBadge></div>
            <div className="mt-5 grid gap-3 sm:grid-cols-[1fr_auto_1fr] sm:items-center"><div className="rounded-xl bg-slate-50 p-3.5"><p className="text-[9px] font-bold uppercase tracking-wider text-slate-400">Jadwal saat ini</p><p className="mt-2 text-xs font-bold text-slate-700">{formatDateTime(request.schedule.start_at)} – {new Date(request.schedule.end_at.replace(" ", "T")).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })}</p></div><span className="hidden text-slate-300 sm:block">→</span><div className="rounded-xl bg-emerald-50 p-3.5"><p className="text-[9px] font-bold uppercase tracking-wider text-emerald-600">Jadwal usulan</p><p className="mt-2 text-xs font-bold text-slate-700">{formatDateTime(request.proposed_start_at)} – {new Date(request.proposed_end_at.replace(" ", "T")).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })}</p></div></div>
            <p className="mt-4 text-xs leading-5 text-slate-500"><span className="font-bold text-slate-700">Alasan member:</span> {request.reason}</p>
            <div className="mt-4 flex gap-2"><PrimaryButton onClick={() => void approve(request)}>Setujui perubahan</PrimaryButton><SecondaryButton onClick={() => { setRejecting(rejecting === request.id ? null : request.id); setError(""); }}>Tolak</SecondaryButton></div>
            {rejecting === request.id && <div className="mt-4 border-t border-slate-100 pt-4"><label className="block text-xs font-bold text-slate-700">Catatan / alasan penolakan <span className="text-rose-500">*</span><textarea value={notes[request.id] ?? ""} onChange={(event) => setNotes((current) => ({ ...current, [request.id]: event.target.value }))} className={`${inputClass} mt-2 min-h-20 resize-y`} placeholder="Berikan alternatif waktu atau alasan" /></label><div className="mt-3 flex gap-2"><PrimaryButton disabled={(notes[request.id] ?? "").trim().length < 5} onClick={() => void reject(request)}>Kirim penolakan</PrimaryButton><SecondaryButton onClick={() => setRejecting(null)}>Batal</SecondaryButton></div></div>}
          </div>
        </Panel>)}</div>}
    </>
  );
}

type ClassPackage = { id: number; name: string; class_category: string; duration_days: number; price: string };

export function CoachPilatesPricingPage() {
  const resource = useApiResource<{ packages: ClassPackage[] }>("/coach/packages");
  const [priceDrafts, setPriceDrafts] = useState<Record<number, string>>({});
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  async function savePrice(item: ClassPackage) {
    const price = Number(priceDrafts[item.id] ?? item.price);
    if (!Number.isFinite(price) || price <= 0) {
      setError("Harga Pilates harus lebih besar dari Rp0.");
      return;
    }

    setError("");
    setNotice("");
    try {
      await apiRequest(`/coach/packages/${item.id}/price`, {
        method: "PATCH",
        body: JSON.stringify({ price }),
      });
      setNotice("Harga Pilates berhasil diperbarui.");
      resource.reload();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Harga Pilates gagal diperbarui.");
    }
  }

  return (
    <>
      <PageHeading eyebrow="Program kelas · Coach" title="Harga kelas Pilates" description="Atur harga bulanan Pilates. Harga baru berlaku untuk pengajuan membership berikutnya." />
      {notice && <p role="status" className="mb-4 rounded-xl bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800">{notice}</p>}
      {(error || resource.error) && <p role="alert" className="mb-4 rounded-xl bg-rose-50 px-4 py-3 text-xs text-rose-700">{error || resource.error}</p>}
      {resource.loading ? <Panel><p className="py-6 text-center text-xs text-slate-400">Memuat harga kelas…</p></Panel> : resource.data?.packages.length ? (
        <div className="space-y-4">
          {resource.data.packages.map((item) => (
            <Panel key={item.id} title={item.name} description={`${item.duration_days} hari · harga per bulan`}>
              <form onSubmit={(event) => { event.preventDefault(); void savePrice(item); }} className="flex flex-col gap-3 sm:flex-row sm:items-end">
                <label className="flex-1 text-xs font-bold text-slate-600">Harga Pilates (Rp)
                  <input
                    aria-label="Harga Pilates"
                    type="number"
                    min="1"
                    required
                    value={priceDrafts[item.id] ?? (Number(item.price) > 0 ? String(item.price) : "")}
                    onChange={(event) => setPriceDrafts((current) => ({ ...current, [item.id]: event.target.value }))}
                    placeholder="Masukkan harga bulanan"
                    className={`${inputClass} mt-2`}
                  />
                </label>
                <PrimaryButton type="submit">Simpan harga</PrimaryButton>
              </form>
              {Number(item.price) <= 0 && <p className="mt-3 text-[11px] text-amber-700">Harga belum ditentukan; pendaftaran kelas belum dibuka.</p>}
            </Panel>
          ))}
        </div>
      ) : <Panel><p className="py-6 text-center text-xs text-slate-500">Akun coach ini belum ditugaskan untuk mengelola kelas Pilates.</p></Panel>}
    </>
  );
}
