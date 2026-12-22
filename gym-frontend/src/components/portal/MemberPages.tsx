"use client";

import Link from "next/link";
import { QRCodeSVG } from "qrcode.react";
import { useState, type FormEvent } from "react";
import { apiRequest } from "@/lib/api";
import { useApiResource } from "@/lib/useApiResource";
import { MetricCard, PageHeading, Panel, PrimaryButton, SecondaryButton, StatusBadge, inputClass } from "./PortalShell";

const money = (value: number | string) => new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(Number(value));

type MembershipRecord = {
  id: number;
  status: "active" | "expired" | "superseded";
  start_date: string;
  end_date: string;
  sessions_total: number | null;
  sessions_remaining: number | null;
  qr_token: string;
  package: { id: number; name: string; package_type: "gym_only" | "class"; class_category: string | null };
  coach: { id: number; name: string } | null;
};
type PendingRequest = { id: number; status: string; rejection_reason: string | null; package: { name: string } };
type ScheduleSummary = { id: number; start_at: string; end_at: string; membership: { package: { class_category: string | null } }; coach: { name: string } };
type MemberDashboardData = { membership: MembershipRecord | null; pending_request: PendingRequest | null; next_schedule: ScheduleSummary | null; attendance_count: number; remaining_days: number };

function formatDate(value: string) {
  return new Date(`${value.slice(0, 10)}T00:00:00`).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });
}

function formatDateTime(value: string) {
  return new Date(value.replace(" ", "T")).toLocaleString("id-ID", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}

export function MemberDashboardPage() {
  const resource = useApiResource<MemberDashboardData>("/member/dashboard");
  const data = resource.data;
  const membership = data?.membership;
  const active = membership?.status === "active";
  const pending = data?.pending_request;
  const remainingDays = data?.remaining_days ?? 0;

  return (
    <>
      <PageHeading eyebrow="Member area" title="Kartu membership" description="Status keanggotaan, jadwal berikutnya, dan akses check-in Anda." action={active ? <StatusBadge>Membership aktif</StatusBadge> : undefined} />
      {resource.error && <p role="alert" className="mb-4 rounded-xl bg-rose-50 p-4 text-xs text-rose-700">{resource.error}</p>}
      {pending && <div className={`mb-5 rounded-2xl border px-5 py-4 ${pending.status === "rejected" ? "border-rose-200 bg-rose-50" : "border-amber-200 bg-amber-50"}`}>
        <p className="text-sm font-bold text-slate-800">{pending.status === "rejected" ? "Pengajuan perlu diperbaiki" : "Pendaftaran Anda sedang diverifikasi Admin"}</p>
        <p className="mt-1 text-xs text-slate-600">Paket: {pending.package.name}{pending.rejection_reason ? ` · Alasan: ${pending.rejection_reason}` : ""}</p>
        {pending.status === "rejected" && <Link href="/member/packages" className="mt-2 inline-flex text-xs font-bold text-emerald-700">Ajukan kembali →</Link>}
      </div>}
      {resource.loading ? <Panel><p className="py-12 text-center text-xs text-slate-400">Memuat membership…</p></Panel> : !membership || !active ?
        <Panel className="!p-0">
          <div className="rounded-2xl bg-slate-950 p-7 text-white sm:p-10">
            <StatusBadge tone={membership?.status === "expired" ? "red" : "amber"}>{membership?.status === "expired" ? "Membership expired" : "Belum ada membership aktif"}</StatusBadge>
            <h2 className="mt-5 text-2xl font-extrabold">{membership?.status === "expired" ? "Masa aktif paket telah berakhir." : "Paket aktif akan tampil di sini."}</h2>
            <p className="mt-2 max-w-xl text-xs leading-5 text-slate-400">{membership?.status === "expired" ? `Paket ${membership.package.name} berakhir ${formatDate(membership.end_date)}. Perpanjang untuk mengaktifkan kembali akses latihan.` : "Pilih program latihan dan kirim pengajuan pembayaran. QR check-in muncul setelah Admin menyetujui."}</p>
            <Link href="/member/packages" className="mt-6 inline-flex rounded-xl bg-emerald-500 px-4 py-3 text-xs font-bold text-white hover:bg-emerald-600">Lihat paket <span className="ml-2">→</span></Link>
          </div>
        </Panel> :
        <div className="grid gap-5 xl:grid-cols-[1.2fr_0.8fr]">
          <Panel className="overflow-hidden !border-0 !bg-slate-950 !p-0 text-white">
            <div className="relative grid min-h-[310px] gap-6 p-6 sm:grid-cols-[1fr_auto] sm:items-center sm:p-8">
              <div className="absolute -right-10 -top-20 size-64 rounded-full border-[35px] border-white/[0.04]" />
              <div className="relative">
                <div className="flex items-center gap-2"><span className="size-2 rounded-full bg-emerald-400" /><span className="text-[10px] font-bold uppercase tracking-[0.18em] text-emerald-300">{membership.package.class_category ?? "Gym reguler"} · aktif</span></div>
                <h2 className="mt-5 text-2xl font-extrabold tracking-tight">Akses latihan terbuka</h2>
                <p className="mt-2 max-w-sm text-xs leading-5 text-slate-400">Tunjukkan QR aktif ini kepada petugas saat check-in di meja depan.</p>
                <div className="mt-7 grid max-w-sm grid-cols-2 gap-4 border-t border-white/10 pt-5">
                  <div><p className="text-[10px] text-slate-400">Berlaku sampai</p><p className="mt-1 text-xs font-bold">{formatDate(membership.end_date)}</p></div>
                  <div><p className="text-[10px] text-slate-400">Sisa masa aktif</p><p className="mt-1 text-xs font-bold">{remainingDays} hari</p></div>
                </div>
                <Link href="/member/packages" className="mt-5 inline-flex text-xs font-bold text-emerald-300 hover:text-emerald-200">Lihat pilihan perpanjangan →</Link>
              </div>
              <div className="relative mx-auto w-fit rounded-2xl bg-white p-3 shadow-xl">
                <QRCodeSVG value={membership.qr_token} size={164} level="H" includeMargin />
                <p className="mt-2 text-center text-[8px] font-bold uppercase tracking-widest text-slate-400">QR membership</p>
              </div>
            </div>
          </Panel>
          <div className="grid gap-4">
            <Panel title="Jadwal latihan berikutnya" description={data?.next_schedule ? data.next_schedule.membership.package.class_category ?? "Sesi latihan" : "Jadwal kelas Anda"}>
              {data?.next_schedule ? <div className="rounded-xl bg-emerald-50/70 p-4"><p className="text-xs font-bold">{formatDateTime(data.next_schedule.start_at)}</p><p className="mt-1 text-[10px] text-slate-500">{data.next_schedule.coach.name} · {data.next_schedule.membership.package.class_category}</p></div> : <p className="text-xs text-slate-400">Belum ada jadwal mendatang.</p>}
              <Link href="/member/schedules" className="mt-4 inline-flex text-xs font-bold text-emerald-700">Buka semua jadwal →</Link>
            </Panel>
            {membership.sessions_total !== null && <Panel title="Sisa kuota kelas" description={membership.package.name}>
              <div className="flex items-end justify-between"><p className="text-3xl font-extrabold text-slate-900">{membership.sessions_remaining ?? 0} <span className="text-sm font-semibold text-slate-400">/ {membership.sessions_total} sesi</span></p><span className="text-[10px] text-slate-400">{membership.sessions_total - (membership.sessions_remaining ?? 0)} sesi digunakan</span></div>
              <div className="mt-4 h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-emerald-500" style={{ width: `${membership.sessions_total ? 100 * (membership.sessions_remaining ?? 0) / membership.sessions_total : 0}%` }} /></div>
            </Panel>}
          </div>
        </div>}
      <div className="mt-5 grid gap-4 sm:grid-cols-3"><MetricCard label="Total kehadiran" value={`${data?.attendance_count ?? 0}x`} note="Check-in tercatat" /><MetricCard label="Paket aktif" value={membership?.package.class_category ?? (membership?.status === "active" ? "Gym" : "—")} note={membership?.package.name ?? "Belum memiliki paket"} tone="blue" /><MetricCard label="Coach" value={membership?.coach?.name ?? "—"} note={membership?.coach ? "Pelatih penanggung jawab" : "Tidak ada coach khusus"} tone="violet" /></div>
      <p className="mt-3 text-[10px] text-slate-400">QR hanya aktif saat membership berstatus aktif dan belum melewati tanggal akhir.</p>
    </>
  );
}

type PackageRecord = { id: number; name: string; package_type: "gym_only" | "class"; class_category: string | null; duration_days: number; sessions_count: number | null; price: string };
type MembershipRequestRecord = { id: number; request_type: string; status: string; submitted_at: string; rejection_reason: string | null; package: { name: string } };

export function MemberPackagesPage() {
  const packagesResource = useApiResource<{ packages: PackageRecord[]; fees: { gym_member_visit_fee: number } }>("/member/packages");
  const dashboardResource = useApiResource<MemberDashboardData>("/member/dashboard");
  const requestsResource = useApiResource<{ requests: { data: MembershipRequestRecord[] } }>("/member/membership-requests");
  const [selectedPackageId, setSelectedPackageId] = useState("");
  const [cash, setCash] = useState(false);
  const [proof, setProof] = useState<File | null>(null);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const packages = packagesResource.data?.packages ?? [];
  const gymVisitFee = packagesResource.data?.fees.gym_member_visit_fee ?? 15000;
  const selected = packages.find((item) => String(item.id) === selectedPackageId)
    ?? packages.find((item) => item.package_type === "gym_only" || Number(item.price) > 0)
    ?? packages[0];
  const pending = requestsResource.data?.requests.data.find((item) => item.status === "pending" || item.status === "pending_cash");

  async function submitRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected) return;
    if (selected.package_type === "class" && Number(selected.price) <= 0) {
      setError("Harga kelas ini belum ditentukan. Silakan pilih kelas lain.");
      return;
    }
    if (!cash && !proof) {
      setError("Unggah bukti transfer atau pilih opsi bayar tunai di tempat.");
      return;
    }

    const form = new FormData();
    form.set("package_id", String(selected.id));
    form.set("payment_method", cash ? "cash" : "transfer");
    if (!cash && proof) form.set("payment_proof", proof);

    setError("");
    setNotice("");
    try {
      const result = await apiRequest<{ message: string }>("/member/membership-requests", { method: "POST", body: form });
      setNotice(result.message);
      setProof(null);
      requestsResource.reload();
      dashboardResource.reload();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Pengajuan membership gagal dikirim.");
    }
  }

  return (
    <>
      <PageHeading eyebrow="Membership · Member" title="Paket & perpanjangan" description="Perpanjang paket aktif atau ajukan upgrade. Paket diaktifkan setelah Admin memverifikasi pembayaran." />
      {dashboardResource.error && <p role="alert" className="mb-4 rounded-xl bg-rose-50 p-4 text-xs text-rose-700">{dashboardResource.error}</p>}
      <div className="mb-5 rounded-2xl border border-sky-100 bg-sky-50 p-4 sm:flex sm:items-center sm:justify-between"><div><p className="text-xs font-bold text-sky-900">Membership saat ini</p><p className="mt-1 text-[11px] text-sky-700">{dashboardResource.data?.membership ? `${dashboardResource.data.membership.package.name} · berakhir ${new Date(`${dashboardResource.data.membership.end_date.slice(0, 10)}T00:00:00`).toLocaleDateString("id-ID")}` : "Belum ada membership aktif"}</p></div>{dashboardResource.data?.membership && <StatusBadge tone={dashboardResource.data.membership.status === "active" ? "blue" : "red"}>{dashboardResource.data.membership.status}</StatusBadge>}</div>
      {pending && <p className="mb-4 rounded-xl bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-800">Anda masih memiliki pengajuan {pending.package.name} yang menunggu verifikasi. Tunggu keputusan Admin sebelum mengajukan lagi.</p>}
      {notice && <p role="status" className="mb-4 rounded-xl bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800">{notice}</p>}
      {(error || packagesResource.error || requestsResource.error) && <p role="alert" className="mb-4 rounded-xl bg-rose-50 px-4 py-3 text-xs text-rose-700">{error || packagesResource.error || requestsResource.error}</p>}
      {packagesResource.loading ? <Panel><p className="py-8 text-center text-xs text-slate-400">Memuat paket…</p></Panel> : <div className="grid gap-4 md:grid-cols-3">
        {packages.map((item) => <button key={item.id} type="button" disabled={item.package_type === "class" && Number(item.price) <= 0} onClick={() => setSelectedPackageId(String(item.id))} className={`relative rounded-2xl border p-5 text-left shadow-[0_3px_14px_rgba(15,23,42,0.03)] transition disabled:cursor-not-allowed disabled:opacity-60 ${String(selected?.id) === String(item.id) ? "border-emerald-500 bg-emerald-50/40 ring-2 ring-emerald-500/10" : "border-slate-200 bg-white hover:border-slate-300"}`}>
          <div className="flex items-center justify-between"><span className="grid size-9 place-items-center rounded-xl bg-slate-100 text-xs font-extrabold text-slate-600">{(item.class_category ?? "GY").slice(0, 2).toUpperCase()}</span><span className={`size-4 rounded-full border-2 ${String(selected?.id) === String(item.id) ? "border-emerald-600 bg-emerald-600 ring-2 ring-white ring-offset-1" : "border-slate-300"}`} /></div>
          <h2 className="mt-5 text-sm font-bold text-slate-900">{item.name}</h2><p className="mt-1 text-[11px] text-slate-500">{item.duration_days} hari · {item.sessions_count === null ? "akses unlimited" : `${item.sessions_count} sesi`}</p><p className="mt-5 text-lg font-extrabold text-slate-900">{item.package_type === "gym_only" ? `${money(gymVisitFee)} / kunjungan` : Number(item.price) > 0 ? `${money(item.price)} / bulan` : "Harga belum ditentukan"}</p>
        </button>)}
      </div>}
      {packages.length === 0 && !packagesResource.loading && <Panel><p className="py-6 text-center text-xs text-slate-400">Belum ada paket aktif untuk dipilih.</p></Panel>}
      <Panel title="Konfirmasi pengajuan" description={`Paket dipilih: ${selected?.name ?? "—"}`} className="mt-5">
        <form onSubmit={(event) => void submitRequest(event)} className="grid gap-5 lg:grid-cols-[1fr_1fr_auto] lg:items-end">
          <label className="block text-xs font-bold text-slate-600">Bukti pembayaran <span className="font-normal text-slate-400">(JPG/PNG, maks. 2 MB)</span><input type="file" accept="image/jpeg,image/png" disabled={cash} onChange={(event) => {
            const file = event.target.files?.[0] ?? null;
            if (file && file.size > 2 * 1024 * 1024) { setProof(null); setError("Ukuran gambar melebihi 2 MB."); event.currentTarget.value = ""; return; }
            setProof(file); setError("");
          }} className={`${inputClass} mt-2 file:mr-3 file:rounded-lg file:border-0 file:bg-slate-100 file:px-3 file:py-2 file:text-[10px] file:font-bold`} /></label>
          <label className="flex items-center gap-3 rounded-xl border border-slate-200 px-4 py-3 text-xs font-semibold text-slate-600"><input type="checkbox" checked={cash} onChange={(event) => { setCash(event.target.checked); setError(""); if (event.target.checked) setProof(null); }} className="size-4 accent-emerald-600" />Bayar tunai di tempat<span className="ml-auto"><StatusBadge tone="amber">Pending cash</StatusBadge></span></label>
          <PrimaryButton type="submit" disabled={!selected || Boolean(pending) || (selected.package_type === "class" && Number(selected.price) <= 0)}>Kirim pengajuan</PrimaryButton>
        </form>
        <p className="mt-4 text-[10px] leading-5 text-slate-400">Perpanjangan paket yang sama menambahkan durasi ke sisa masa aktif. Upgrade mengganti membership setelah persetujuan.</p>
      </Panel>
      <Panel title="Riwayat pengajuan" description="Status permintaan paket Anda" className="mt-5">
        {requestsResource.loading ? <p className="py-5 text-center text-xs text-slate-400">Memuat riwayat…</p> : (requestsResource.data?.requests.data.length ?? 0) === 0 ? <p className="py-5 text-center text-xs text-slate-400">Belum ada pengajuan membership.</p> : <div className="divide-y divide-slate-100">{requestsResource.data?.requests.data.map((item) => <div key={item.id} className="flex items-center justify-between gap-4 py-3"><div><p className="text-xs font-bold">{item.package.name} · {item.request_type}</p><p className="mt-1 text-[10px] text-slate-400">{new Date(item.submitted_at).toLocaleString("id-ID")}{item.rejection_reason ? ` · ${item.rejection_reason}` : ""}</p></div><StatusBadge tone={item.status === "approved" ? "green" : item.status === "rejected" ? "red" : "amber"}>{item.status}</StatusBadge></div>)}</div>}
      </Panel>
    </>
  );
}

type ScheduleRecord = {
  id: number;
  start_at: string;
  end_at: string;
  status: "scheduled" | "completed" | "cancelled";
  can_reschedule: boolean;
  membership: { package: { name: string; class_category: string | null } };
  coach: { name: string };
  reschedule_requests: { id: number; status: string; proposed_start_at: string; proposed_end_at: string }[];
};
type MemberSchedulesResponse = { schedules: { data: ScheduleRecord[] }; reschedule_cutoff_hours: number };

function localDateTime(date: Date) {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:00`;
}

export function MemberSchedulesPage() {
  const resource = useApiResource<MemberSchedulesResponse>("/member/schedules");
  const [selected, setSelected] = useState<number | null>(null);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const schedules = resource.data?.schedules.data ?? [];
  const upcoming = schedules.filter((item) => item.status === "scheduled");
  const completed = schedules.filter((item) => item.status === "completed");
  const cutoffHours = resource.data?.reschedule_cutoff_hours ?? 4;

  async function submitReschedule(event: FormEvent<HTMLFormElement>, schedule: ScheduleRecord) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const newStart = new Date(`${form.get("date")}T${form.get("time")}:00`);
    const originalStart = new Date(schedule.start_at.replace(" ", "T"));
    const originalEnd = new Date(schedule.end_at.replace(" ", "T"));
    const duration = originalEnd.getTime() - originalStart.getTime();
    const newEnd = new Date(newStart.getTime() + duration);
    setError("");
    setNotice("");
    try {
      await apiRequest(`/member/schedules/${schedule.id}/reschedules`, {
        method: "POST",
        body: JSON.stringify({
          proposed_start_at: localDateTime(newStart),
          proposed_end_at: localDateTime(newEnd),
          reason: form.get("reason"),
        }),
      });
      setSelected(null);
      setNotice("Permintaan reschedule sudah dikirim kepada coach.");
      resource.reload();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Pengajuan reschedule gagal.");
    }
  }

  return (
    <>
      <PageHeading eyebrow="Jadwal latihan · Member" title="Jadwal saya" description="Lihat sesi mendatang dan ajukan perubahan sebelum batas waktu." />
      {notice && <p role="status" className="mb-4 rounded-xl bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800">{notice}</p>}
      {(error || resource.error) && <p role="alert" className="mb-4 rounded-xl bg-rose-50 px-4 py-3 text-xs text-rose-700">{error || resource.error}</p>}
      <Panel title="Sesi mendatang" description={`${upcoming.length} jadwal latihan`}>
        {resource.loading ? <p className="py-6 text-center text-xs text-slate-400">Memuat jadwal…</p> : upcoming.length === 0 ? <p className="py-6 text-center text-xs text-slate-400">Belum ada jadwal latihan berikutnya.</p> :
          <div className="space-y-3">{upcoming.map((schedule) => {
            const pending = schedule.reschedule_requests.some((item) => item.status === "pending");
            const startsAt = new Date(schedule.start_at.replace(" ", "T"));
            const cutoffReached = !schedule.can_reschedule;
            return <div key={schedule.id} className="rounded-xl border border-slate-100 p-4 sm:flex sm:items-center sm:justify-between sm:gap-4">
              <div className="flex items-center gap-4"><div className="grid size-12 shrink-0 place-items-center rounded-xl bg-emerald-50 text-center"><span className="text-[9px] font-bold uppercase text-emerald-700">{startsAt.toLocaleDateString("id-ID", { weekday: "short" })}</span><span className="text-sm font-extrabold text-emerald-800">{startsAt.getDate()}</span></div><div><h2 className="text-xs font-bold">{schedule.membership.package.class_category ?? schedule.membership.package.name} <span className="font-medium text-slate-400">· {schedule.coach.name}</span></h2><p className="mt-1 text-[10px] text-slate-500">{formatDateTime(schedule.start_at)} – {new Date(schedule.end_at.replace(" ", "T")).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })}</p><p className="mt-1 text-[10px] text-slate-400">Status: Terjadwal</p></div></div>
              <div className="mt-4 sm:mt-0">{pending ? <StatusBadge tone="amber">Menunggu coach</StatusBadge> : cutoffReached ? <span className="text-[10px] font-semibold text-slate-400">Reschedule ditutup · kurang dari {cutoffHours} jam</span> : <SecondaryButton onClick={() => { setSelected(selected === schedule.id ? null : schedule.id); setError(""); }}>Ajukan ubah jadwal</SecondaryButton>}</div>
              {selected === schedule.id && <form onSubmit={(event) => void submitReschedule(event, schedule)} className="mt-4 grid w-full gap-3 border-t border-slate-100 pt-4 sm:grid-cols-3">
                <label className="text-[10px] font-bold text-slate-500">Tanggal baru<input name="date" type="date" required min={localDateTime(new Date()).slice(0, 10)} className={`${inputClass} mt-1.5`} /></label>
                <label className="text-[10px] font-bold text-slate-500">Jam baru<input name="time" type="time" required className={`${inputClass} mt-1.5`} /></label>
                <label className="text-[10px] font-bold text-slate-500">Alasan<textarea name="reason" required minLength={5} className={`${inputClass} mt-1.5 min-h-11 resize-y`} placeholder="Alasan perubahan" /></label>
                <div className="flex gap-2 sm:col-span-3"><PrimaryButton type="submit">Kirim permintaan</PrimaryButton><SecondaryButton type="button" onClick={() => setSelected(null)}>Batal</SecondaryButton></div>
              </form>}
            </div>;
          })}</div>}
      </Panel>
      <Panel title="Riwayat sesi selesai" description="Sesi dengan status completed" className="mt-5">
        {completed.length === 0 ? <p className="py-5 text-center text-xs text-slate-400">Belum ada sesi selesai.</p> : <div className="divide-y divide-slate-100">{completed.map((schedule) => <div key={schedule.id} className="flex items-center justify-between py-3.5 first:pt-0 last:pb-0"><div><p className="text-xs font-bold">{schedule.membership.package.class_category ?? schedule.membership.package.name} · {schedule.coach.name}</p><p className="mt-1 text-[10px] text-slate-400">{formatDateTime(schedule.start_at)}</p></div><StatusBadge tone="slate">Selesai</StatusBadge></div>)}</div>}
      </Panel>
    </>
  );
}
