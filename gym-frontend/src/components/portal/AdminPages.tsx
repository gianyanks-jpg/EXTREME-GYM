"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { apiBlob, apiRequest } from "@/lib/api";
import { useApiResource } from "@/lib/useApiResource";
import { MetricCard, PageHeading, Panel, PrimaryButton, SecondaryButton, StatusBadge, inputClass } from "./PortalShell";

const money = (value: number | string) => new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(Number(value));

type AdminStats = { members: number; coaches: number; active_members: number; pending_approvals: number; monthly_revenue: number };

export function AdminDashboardPage() {
  const { data, loading, error } = useApiResource<{ stats: AdminStats }>("/admin/dashboard");
  const stats = data?.stats;

  return (
    <>
      <PageHeading eyebrow="Operasional · Admin" title="Ringkasan operasional" description="Pantau member aktif, persetujuan, dan pemasukan gym." />
      {error && <p role="alert" className="mb-4 rounded-xl bg-rose-50 p-4 text-xs text-rose-700">{error}</p>}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard label="Total member" value={loading ? "…" : String(stats?.members ?? 0)} note="Akun member terdaftar" tone="blue" />
        <MetricCard label="Member aktif" value={loading ? "…" : String(stats?.active_members ?? 0)} note="Membership aktif hari ini" />
        <MetricCard label="Menunggu persetujuan" value={loading ? "…" : String(stats?.pending_approvals ?? 0)} note="Perlu ditinjau admin" tone="amber" />
        <MetricCard label="Pemasukan bulan ini" value={loading ? "…" : money(stats?.monthly_revenue ?? 0)} note="Transaksi yang sudah dibayar" tone="violet" />
      </div>
      <div className="mt-5 grid gap-5 xl:grid-cols-[1.2fr_0.8fr]">
        <Panel title="Akses cepat" description="Menu operasional utama">
          <div className="grid gap-3 sm:grid-cols-2">
            {[
              ["/admin/approvals", "Verifikasi pendaftaran", "Tinjau pembayaran dan assign coach."],
              ["/admin/scanner", "Scanner & walk-in", "Catat kehadiran dan pemasukan harian."],
              ["/admin/packages", "Paket membership", "Kelola harga, masa aktif, dan kuota."],
              ["/admin/members", "Data member", "Lihat, tambah, aktifkan, atau hapus akun member."],
              ["/admin/finances", "Laporan keuangan", "Filter dan ekspor transaksi."],
            ].map(([href, title, description]) => <Link key={href} href={href} className="rounded-xl border border-slate-100 p-4 transition hover:border-emerald-200 hover:bg-emerald-50/40"><p className="text-xs font-bold text-slate-800">{title} <span className="text-emerald-600">→</span></p><p className="mt-1 text-[10px] leading-5 text-slate-400">{description}</p></Link>)}
          </div>
        </Panel>
        <Panel title="Status sistem" description="Data operasional tersimpan melalui API">
          <div className="space-y-3">
            <div className="flex items-center justify-between rounded-xl bg-slate-50 p-3.5"><span className="text-xs font-medium text-slate-600">Akun pelatih</span><strong className="text-sm">{loading ? "…" : stats?.coaches ?? 0}</strong></div>
            <div className="flex items-center justify-between rounded-xl bg-slate-50 p-3.5"><span className="text-xs font-medium text-slate-600">Pengingat WhatsApp antre</span><StatusBadge tone="blue">Outbox</StatusBadge></div>
            <p className="text-[10px] leading-5 text-slate-400">Pengiriman WhatsApp memerlukan konfigurasi gateway di backend.</p>
          </div>
        </Panel>
      </div>
    </>
  );
}

type ApprovalRequest = {
  id: number;
  status: string;
  request_type: string;
  payment_method: "cash" | "transfer";
  submitted_at: string;
  package_price: string;
  registration_fee: number;
  payment_proof_url: string | null;
  user: { id: number; name: string; email: string; phone: string };
  package: { name: string; package_type: "gym_only" | "class"; class_category: string | null; price: string; duration_days: number; sessions_count: number | null };
};
type Coach = { id: number; name: string; is_active: boolean; coach_categories: { class_category: string }[] };

export function ApprovalsPage() {
  const requestsResource = useApiResource<{ requests: ApprovalRequest[] }>("/admin/approvals");
  const coachesResource = useApiResource<{ coaches: Coach[] }>("/admin/coaches");
  const [coachById, setCoachById] = useState<Record<number, string>>({});
  const [reasonById, setReasonById] = useState<Record<number, string>>({});
  const [rejecting, setRejecting] = useState<number | null>(null);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const requests = requestsResource.data?.requests ?? [];

  async function approve(request: ApprovalRequest) {
    setNotice("");
    setError("");
    try {
      await apiRequest(`/admin/approvals/${request.id}/approve`, {
        method: "POST",
        body: JSON.stringify({ assigned_coach_id: coachById[request.id] ? Number(coachById[request.id]) : null }),
      });
      setNotice(`${request.user.name} berhasil disetujui. Membership dan transaksi sudah dicatat.`);
      requestsResource.reload();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Persetujuan gagal.");
    }
  }

  async function reject(request: ApprovalRequest) {
    setNotice("");
    setError("");
    try {
      await apiRequest(`/admin/approvals/${request.id}/reject`, {
        method: "POST",
        body: JSON.stringify({ reason: reasonById[request.id] ?? "" }),
      });
      setRejecting(null);
      setReasonById((current) => ({ ...current, [request.id]: "" }));
      setNotice("Pengajuan ditolak dan alasan sudah dikirim ke member.");
      requestsResource.reload();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Penolakan gagal.");
    }
  }

  async function viewProof(request: ApprovalRequest) {
    if (!request.payment_proof_url) return;
    setError("");
    try {
      const blob = await apiBlob(request.payment_proof_url);
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = objectUrl;
      link.download = `bukti-pembayaran-${request.id}`;
      link.click();
      URL.revokeObjectURL(objectUrl);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Bukti pembayaran gagal dibuka.");
    }
  }

  return (
    <>
      <PageHeading eyebrow="Operasional · Admin" title="Persetujuan pendaftaran" description="Verifikasi bukti bayar, assign coach untuk member kelas, dan catat keputusan." />
      {notice && <p role="status" className="mb-4 rounded-xl bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800">{notice}</p>}
      {(error || requestsResource.error || coachesResource.error) && <p role="alert" className="mb-4 rounded-xl bg-rose-50 px-4 py-3 text-xs text-rose-700">{error || requestsResource.error || coachesResource.error}</p>}
      <div className="mb-5 grid gap-3 sm:grid-cols-3">
        <MetricCard label="Menunggu ditinjau" value={String(requests.length).padStart(2, "0")} note="Pendaftaran baru" tone="amber" />
        <MetricCard label="Member kelas" value={String(requests.filter((item) => item.package.package_type === "class").length).padStart(2, "0")} note="Perlu assign pelatih" tone="blue" />
        <MetricCard label="Pembayaran tunai" value={String(requests.filter((item) => item.payment_method === "cash").length).padStart(2, "0")} note="Konfirmasi pembayaran kasir" />
      </div>
      {requestsResource.loading ? <Panel><p className="py-8 text-center text-xs text-slate-400">Memuat pengajuan…</p></Panel> : requests.length === 0 ? <Panel><p className="py-8 text-center text-sm text-slate-500">Tidak ada pengajuan yang menunggu verifikasi.</p></Panel> :
        <div className="space-y-4">{requests.map((request) => {
          const eligibleCoaches = (coachesResource.data?.coaches ?? []).filter((coach) => coach.is_active !== false && coach.coach_categories.some((category) => category.class_category === request.package.class_category));
          return <Panel key={request.id} className="!p-0">
            <div className="flex flex-col gap-5 p-5 sm:p-6 xl:flex-row xl:items-center xl:justify-between">
              <div className="flex items-start gap-4">
                <div className="grid size-12 shrink-0 place-items-center rounded-2xl bg-slate-100 text-sm font-extrabold text-slate-500">{request.user.name.split(" ").map((word) => word[0]).slice(0, 2).join("")}</div>
                <div>
                  <div className="flex flex-wrap items-center gap-2"><h2 className="text-sm font-bold">{request.user.name}</h2><StatusBadge tone={request.package.package_type === "class" ? "blue" : "green"}>{request.package.package_type === "class" ? request.package.class_category : "Gym reguler"}</StatusBadge><StatusBadge tone={request.status === "pending_cash" ? "amber" : "slate"}>{request.status === "pending_cash" ? "Pending cash" : "Menunggu"}</StatusBadge></div>
                  <p className="mt-1 text-xs text-slate-500">{request.user.email} <span className="mx-1.5 text-slate-300">·</span> +{request.user.phone}</p>
                  <p className="mt-3 text-xs font-semibold text-slate-700">{request.package.name} · {money(request.package_price)}</p>
                  {request.registration_fee > 0 && <p className="mt-1 text-[10px] text-slate-500">Biaya pendaftaran {money(request.registration_fee)} · total {money(Number(request.package_price) + request.registration_fee)}</p>}
                  <p className="mt-1 text-[10px] text-slate-400">Diajukan {new Date(request.submitted_at).toLocaleString("id-ID")} · {request.payment_method === "cash" ? "Bayar tunai" : request.payment_proof_url ? "Bukti transfer diunggah" : "Bukti belum tersedia"}</p>
                  {request.payment_proof_url && <button onClick={() => void viewProof(request)} className="mt-2 text-[10px] font-bold text-emerald-700">Unduh bukti pembayaran</button>}
                </div>
              </div>
              <div className="flex flex-col gap-3 sm:min-w-[280px] sm:flex-row sm:items-end xl:min-w-[390px]">
                {request.package.package_type === "class" && <label className="flex-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">Pelatih {request.package.class_category}
                  <select value={coachById[request.id] ?? ""} onChange={(event) => setCoachById((current) => ({ ...current, [request.id]: event.target.value }))} className={`${inputClass} mt-2`}>
                    <option value="">Pilih coach…</option>
                    {eligibleCoaches.map((coach) => <option key={coach.id} value={coach.id}>{coach.name}</option>)}
                  </select>
                </label>}
                <div className="flex gap-2">
                  <PrimaryButton onClick={() => void approve(request)}>Setujui</PrimaryButton>
                  <SecondaryButton onClick={() => { setRejecting(rejecting === request.id ? null : request.id); setError(""); }}>Tolak</SecondaryButton>
                </div>
              </div>
            </div>
            {rejecting === request.id && <div className="border-t border-slate-100 bg-slate-50/70 p-5 sm:px-6">
              <label className="block text-xs font-bold text-slate-700">Alasan penolakan <span className="text-rose-500">*</span>
                <textarea value={reasonById[request.id] ?? ""} onChange={(event) => setReasonById((current) => ({ ...current, [request.id]: event.target.value }))} className={`${inputClass} mt-2 min-h-20 resize-y`} placeholder="Contoh: Bukti transfer buram atau nominal kurang" />
              </label>
              <div className="mt-3 flex gap-2"><PrimaryButton disabled={(reasonById[request.id] ?? "").trim().length < 5} onClick={() => void reject(request)}>Kirim penolakan</PrimaryButton><SecondaryButton onClick={() => setRejecting(null)}>Batal</SecondaryButton></div>
            </div>}
          </Panel>;
        })}</div>}
    </>
  );
}

type Attendance = { id: number; guest_name: string | null; attendance_type: string; amount: string | null; checked_in_at: string; user: { name: string } | null; membership: { package: { name: string } } | null };
type BarcodeDetectorConstructor = new (options?: { formats: string[] }) => {
  detect(source: HTMLVideoElement): Promise<{ rawValue: string }[]>;
};

export function ScannerPage() {
  const [token, setToken] = useState("");
  const [scanMessage, setScanMessage] = useState("");
  const [scanError, setScanError] = useState(false);
  const [walkInName, setWalkInName] = useState("");
  const [cameraActive, setCameraActive] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const animationFrameRef = useRef<number | null>(null);
  const processingRef = useRef(false);
  const attendances = useApiResource<{ attendances: Attendance[] }>("/admin/attendances");
  const pricing = useApiResource<{ fees: { walk_in_daily_fee: number; gym_member_visit_fee: number } }>("/public/packages");

  function stopCamera() {
    if (animationFrameRef.current !== null) {
      window.cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = null;
    }
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setCameraActive(false);
  }

  useEffect(() => () => {
    if (animationFrameRef.current !== null) window.cancelAnimationFrame(animationFrameRef.current);
    streamRef.current?.getTracks().forEach((track) => track.stop());
  }, []);

  async function checkToken(qrToken = token) {
    const value = qrToken.trim();
    if (!value) return;
    setScanMessage("");
    setScanError(false);
    try {
      const result = await apiRequest<{ message: string; user?: { name: string }; membership?: { end_date: string }; attendance_type?: string; amount_charged?: number }>("/admin/scanner/check-in", {
        method: "POST",
        body: JSON.stringify({ qr_token: value }),
      });
      setScanMessage(`${result.message} ${result.user?.name ?? ""}${result.attendance_type ? ` · ${result.attendance_type}` : ""}${result.amount_charged ? ` · Dibayar ${money(result.amount_charged)}` : ""}`);
      setToken("");
      attendances.reload();
    } catch (cause) {
      setScanError(true);
      setScanMessage(cause instanceof Error ? cause.message : "Scan gagal.");
    }
  }

  async function startCamera() {
    const Detector = (window as Window & { BarcodeDetector?: BarcodeDetectorConstructor }).BarcodeDetector;
    if (!Detector) {
      setScanError(true);
      setScanMessage("Browser ini belum mendukung pemindaian QR kamera. Gunakan Chrome/Edge terbaru atau masukkan token QR secara manual.");
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia || !window.isSecureContext) {
      setScanError(true);
      setScanMessage("Kamera memerlukan akses HTTPS atau localhost dan izin kamera dari browser.");
      return;
    }

    setScanMessage("");
    setScanError(false);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false });
      streamRef.current = stream;
      const video = videoRef.current;
      if (!video) {
        stopCamera();
        throw new Error("Area kamera tidak tersedia.");
      }
      video.srcObject = stream;
      await video.play();
      const detector = new Detector({ formats: ["qr_code"] });
      setCameraActive(true);

      const scanFrame = async () => {
        if (!streamRef.current) return;
        try {
          if (video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) {
            const [barcode] = await detector.detect(video);
            const scannedToken = barcode?.rawValue.trim();
            if (scannedToken && !processingRef.current) {
              processingRef.current = true;
              stopCamera();
              setToken(scannedToken);
              await checkToken(scannedToken);
              processingRef.current = false;
              return;
            }
          }
          animationFrameRef.current = window.requestAnimationFrame(() => { void scanFrame(); });
        } catch (cause) {
          stopCamera();
          setScanError(true);
          setScanMessage(cause instanceof Error ? `Pemindaian QR gagal: ${cause.message}` : "Pemindaian QR gagal.");
        }
      };
      animationFrameRef.current = window.requestAnimationFrame(() => { void scanFrame(); });
    } catch (cause) {
      stopCamera();
      setScanError(true);
      setScanMessage(cause instanceof Error ? `Kamera tidak dapat dibuka: ${cause.message}` : "Kamera tidak dapat dibuka.");
    }
  }

  async function addWalkIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setScanMessage("");
    setScanError(false);
    try {
      const result = await apiRequest<{ message: string }>("/admin/scanner/walk-ins", {
        method: "POST",
        body: JSON.stringify({ guest_name: walkInName }),
      });
      setWalkInName("");
      setScanMessage(result.message);
      attendances.reload();
    } catch (cause) {
      setScanError(true);
      setScanMessage(cause instanceof Error ? cause.message : "Kunjungan walk-in gagal dicatat.");
    }
  }

  return (
    <>
      <PageHeading eyebrow="Meja depan · Admin" title="Scanner & walk-in" description={`Validasi QR member dan catat pemasukan. Gym Reguler ${money(pricing.data?.fees.gym_member_visit_fee ?? 15000)} per masuk; walk-in ${money(pricing.data?.fees.walk_in_daily_fee ?? 20000)} per kunjungan.`} action={<StatusBadge tone="green">API tersambung</StatusBadge>} />
      {scanMessage && <p role={scanError ? "alert" : "status"} className={`mb-4 rounded-xl px-4 py-3 text-xs font-semibold ${scanError ? "bg-rose-50 text-rose-700" : "bg-emerald-50 text-emerald-700"}`}>{scanMessage}</p>}
      <div className="grid gap-5 xl:grid-cols-[1.2fr_0.8fr]">
        <Panel title="Pemindai QR member" description="Arahkan kamera ke QR pada kartu member. Pastikan akses kamera diizinkan.">
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-950">
            <video ref={videoRef} className={`aspect-video w-full object-cover ${cameraActive ? "" : "hidden"}`} muted playsInline />
            {!cameraActive && <div className="grid aspect-video place-items-center bg-slate-50"><div className="text-center"><span className="mx-auto grid size-14 place-items-center rounded-2xl bg-emerald-100 text-xl text-emerald-700">⌗</span><p className="mt-3 text-sm font-bold text-slate-700">Kamera siap dipindai</p><p className="mt-1 text-xs text-slate-400">Scan otomatis akan memvalidasi masa aktif dan jadwal member.</p></div></div>}
          </div>
          <div className="mt-3 flex gap-2">
            {cameraActive ? <SecondaryButton type="button" onClick={stopCamera}>Hentikan kamera</SecondaryButton> : <PrimaryButton type="button" onClick={() => void startCamera()}>Mulai scan kamera</PrimaryButton>}
          </div>
          <form onSubmit={(event) => { event.preventDefault(); void checkToken(); }} className="mt-4 flex flex-col gap-2 sm:flex-row">
            <input required value={token} onChange={(event) => setToken(event.target.value)} className={inputClass} placeholder="Token QR member" aria-label="Token QR" />
            <PrimaryButton type="submit" className="shrink-0">Proses check-in</PrimaryButton>
          </form>
        </Panel>
        <Panel title="Input tamu harian" description="Kehadiran walk-in dan transaksi dicatat bersamaan.">
          <form onSubmit={(event) => void addWalkIn(event)} className="space-y-4">
            <label className="block text-xs font-bold text-slate-600">Nama tamu<input required value={walkInName} onChange={(event) => setWalkInName(event.target.value)} className={`${inputClass} mt-2`} placeholder="Nama panggilan" /></label>
            <p className="rounded-xl bg-slate-50 px-4 py-3 text-xs font-semibold text-slate-600">Biaya tetap: {money(pricing.data?.fees.walk_in_daily_fee ?? 20000)} per kunjungan</p>
            <PrimaryButton type="submit" className="w-full">Simpan kunjungan walk-in</PrimaryButton>
          </form>
        </Panel>
      </div>
      <Panel title="Kehadiran hari ini" description="Log check-in dan walk-in yang tercatat di database" className="mt-5">
        {attendances.error && <p role="alert" className="mb-3 text-xs text-rose-700">{attendances.error}</p>}
        {attendances.loading ? <p className="py-6 text-center text-xs text-slate-400">Memuat kehadiran…</p> : (attendances.data?.attendances.length ?? 0) === 0 ? <p className="py-6 text-center text-xs text-slate-400">Belum ada kehadiran hari ini.</p> :
          <div className="divide-y divide-slate-100">{attendances.data?.attendances.map((attendance) => <div key={attendance.id} className="flex items-center justify-between gap-3 py-3.5 first:pt-0 last:pb-0"><div><p className="text-xs font-bold text-slate-700">{attendance.user?.name ?? attendance.guest_name}</p><p className="mt-1 text-[10px] text-slate-400">{attendance.membership?.package.name ?? (attendance.attendance_type === "walk_in" ? `Walk-in · ${money(attendance.amount ?? 0)}` : attendance.attendance_type)}{attendance.amount && attendance.attendance_type !== "walk_in" ? ` · ${money(attendance.amount)} dibayar` : ""}</p></div><span className="text-xs font-semibold text-slate-500">{new Date(attendance.checked_in_at).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })}</span></div>)}</div>}
      </Panel>
    </>
  );
}

type MemberRecord = {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  is_active: boolean;
  memberships_count: number;
  latest_membership: { status: string; end_date: string; package: { name: string } } | null;
};

export function MembersPage() {
  const resource = useApiResource<{ members: MemberRecord[] }>("/admin/members");
  const [showForm, setShowForm] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  async function addMember(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setError("");
    setNotice("");
    try {
      await apiRequest("/admin/members", {
        method: "POST",
        body: JSON.stringify({
          name: form.get("name"),
          email: form.get("email"),
          phone: form.get("phone"),
          password: form.get("password"),
          password_confirmation: form.get("password_confirmation"),
        }),
      });
      setShowForm(false);
      setNotice("Akun member berhasil dibuat.");
      resource.reload();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Akun member gagal dibuat.");
    }
  }

  async function toggleActive(member: MemberRecord) {
    setError("");
    setNotice("");
    try {
      await apiRequest(`/admin/members/${member.id}/active`, {
        method: "PATCH",
        body: JSON.stringify({ is_active: !member.is_active }),
      });
      setNotice(`Akun ${member.name} berhasil ${member.is_active ? "dinonaktifkan" : "diaktifkan"}.`);
      resource.reload();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Status member gagal diperbarui.");
    }
  }

  async function deleteMember(member: MemberRecord) {
    if (!window.confirm(`Hapus akun ${member.name}? Penghapusan hanya tersedia bila belum ada riwayat membership/transaksi.`)) return;
    setError("");
    setNotice("");
    try {
      await apiRequest(`/admin/members/${member.id}`, { method: "DELETE" });
      setNotice(`Akun ${member.name} berhasil dihapus.`);
      resource.reload();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Akun member gagal dihapus.");
    }
  }

  return (
    <>
      <PageHeading eyebrow="Master data · Admin" title="Data member" description="Lihat data akun dan membership, tambah akun, ubah status akses, atau hapus akun tanpa riwayat." action={<PrimaryButton onClick={() => setShowForm(!showForm)}>＋ Tambah member</PrimaryButton>} />
      {notice && <p role="status" className="mb-4 rounded-xl bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-700">{notice}</p>}
      {(error || resource.error) && <p role="alert" className="mb-4 rounded-xl bg-rose-50 px-4 py-3 text-xs text-rose-700">{error || resource.error}</p>}
      {showForm && <Panel title="Tambah member" description="Akun baru dapat digunakan untuk login. Membership dapat diproses melalui persetujuan pendaftaran." className="mb-5">
        <form onSubmit={(event) => void addMember(event)} className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <label className="text-xs font-bold text-slate-600">Nama lengkap<input required name="name" className={`${inputClass} mt-2`} /></label>
          <label className="text-xs font-bold text-slate-600">Email login<input required name="email" type="email" className={`${inputClass} mt-2`} /></label>
          <label className="text-xs font-bold text-slate-600">WhatsApp<input required name="phone" type="tel" className={`${inputClass} mt-2`} placeholder="08…" /></label>
          <label className="text-xs font-bold text-slate-600">Password sementara<input required name="password" type="password" minLength={8} className={`${inputClass} mt-2`} /></label>
          <label className="text-xs font-bold text-slate-600">Konfirmasi password<input required name="password_confirmation" type="password" minLength={8} className={`${inputClass} mt-2`} /></label>
          <div className="flex items-end gap-2"><PrimaryButton type="submit">Buat akun</PrimaryButton><SecondaryButton type="button" onClick={() => setShowForm(false)}>Batal</SecondaryButton></div>
        </form>
      </Panel>}
      <Panel title="Daftar member" description={`${resource.data?.members.length ?? 0} akun member terdaftar`}>
        {resource.loading ? <p className="py-8 text-center text-xs text-slate-400">Memuat data member…</p> : (resource.data?.members.length ?? 0) === 0 ? <p className="py-8 text-center text-xs text-slate-400">Belum ada data member.</p> :
          <div className="overflow-x-auto"><table className="w-full min-w-[900px] text-left text-xs">
            <thead className="text-[10px] uppercase tracking-wider text-slate-400"><tr><th className="pb-3">Nama member</th><th className="pb-3">Kontak</th><th className="pb-3">Membership terakhir</th><th className="pb-3">Akun</th><th className="pb-3 text-right">Tindakan</th></tr></thead>
            <tbody className="divide-y divide-slate-100">{resource.data?.members.map((member) => <tr key={member.id} className={!member.is_active ? "opacity-60" : ""}>
              <td className="py-4"><p className="font-bold text-slate-800">{member.name}</p><p className="mt-1 text-[10px] text-slate-400">{member.memberships_count} membership</p></td>
              <td className="py-4 text-slate-500">{member.email}<p className="mt-1 text-[10px] text-slate-400">{member.phone ? `+${member.phone}` : "Nomor telepon belum tersedia"}</p></td>
              <td className="py-4 text-slate-500">{member.latest_membership ? <>{member.latest_membership.package.name}<p className="mt-1 text-[10px] text-slate-400">{member.latest_membership.status} · s.d. {member.latest_membership.end_date}</p></> : "Belum ada membership"}</td>
              <td className="py-4"><StatusBadge tone={member.is_active ? "green" : "slate"}>{member.is_active ? "Aktif" : "Nonaktif"}</StatusBadge></td>
              <td className="py-4 text-right"><div className="flex justify-end gap-2"><SecondaryButton onClick={() => void toggleActive(member)}>{member.is_active ? "Nonaktifkan" : "Aktifkan"}</SecondaryButton><SecondaryButton disabled={member.memberships_count > 0} onClick={() => void deleteMember(member)}>Hapus</SecondaryButton></div></td>
            </tr>)}</tbody>
          </table></div>}
      </Panel>
    </>
  );
}

type PackageRecord = { id: number; name: string; package_type: "gym_only" | "class"; class_category: string | null; duration_days: number; sessions_count: number | null; price: string; is_active: boolean };

export function PackagesPage() {
  const resource = useApiResource<{ packages: PackageRecord[] }>("/admin/packages");
  const [showForm, setShowForm] = useState(false);
  const [packageType, setPackageType] = useState<"gym_only" | "class">("gym_only");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [priceDrafts, setPriceDrafts] = useState<Record<number, string>>({});

  async function addPackage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setError("");
    try {
      await apiRequest("/admin/packages", {
        method: "POST",
        body: JSON.stringify({
          name: form.get("name"),
          package_type: packageType,
          class_category: packageType === "class" ? form.get("class_category") : null,
          duration_days: Number(form.get("duration_days")),
          sessions_count: packageType === "class" ? Number(form.get("sessions_count")) : null,
          price: packageType === "class" ? Number(form.get("price")) : 0,
        }),
      });
      setShowForm(false);
      setNotice("Paket berhasil ditambahkan.");
      resource.reload();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Paket gagal dibuat.");
    }
  }

  async function archive(item: PackageRecord) {
    if (!window.confirm(`Arsipkan paket ${item.name}? Paket tidak akan dihapus dari histori member.`)) return;
    try {
      await apiRequest(`/admin/packages/${item.id}/archive`, { method: "PATCH" });
      setNotice("Paket diarsipkan; histori membership tetap dipertahankan.");
      resource.reload();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Paket gagal diarsipkan.");
    }
  }

  async function savePilatesPrice(item: PackageRecord) {
    const price = Number(priceDrafts[item.id] ?? item.price);
    if (!Number.isFinite(price) || price <= 0) {
      setError("Harga Pilates harus lebih besar dari Rp0.");
      return;
    }

    setError("");
    setNotice("");
    try {
      await apiRequest(`/admin/packages/${item.id}/price`, {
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
      <PageHeading eyebrow="Master data · Admin" title="Paket membership" description="Kelola harga, durasi, dan kuota. Paket lama diarsipkan agar riwayat tidak rusak." action={<PrimaryButton onClick={() => setShowForm(!showForm)}>＋ Tambah paket</PrimaryButton>} />
      {notice && <p role="status" className="mb-4 rounded-xl bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-700">{notice}</p>}
      {(error || resource.error) && <p role="alert" className="mb-4 rounded-xl bg-rose-50 px-4 py-3 text-xs text-rose-700">{error || resource.error}</p>}
      {showForm && <Panel title="Buat paket baru" className="mb-5">
        <form onSubmit={(event) => void addPackage(event)} className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <label className="text-xs font-bold text-slate-600">Nama paket<input required name="name" className={`${inputClass} mt-2`} placeholder="Contoh: Kickboxing Pro" /></label>
          <label className="text-xs font-bold text-slate-600">Tipe paket<select value={packageType} onChange={(event) => setPackageType(event.target.value as "gym_only" | "class")} className={`${inputClass} mt-2`}><option value="gym_only">Gym reguler</option><option value="class">Paket kelas</option></select></label>
          {packageType === "class" && <label className="text-xs font-bold text-slate-600">Kategori kelas<select name="class_category" className={`${inputClass} mt-2`}><option>Boxing</option><option>Kickboxing</option><option>Pilates</option></select></label>}
          <label className="text-xs font-bold text-slate-600">Durasi (hari)<input required name="duration_days" type="number" min="1" defaultValue="30" className={`${inputClass} mt-2`} /></label>
          {packageType === "class" && <label className="text-xs font-bold text-slate-600">Jumlah sesi<input required name="sessions_count" type="number" min="1" className={`${inputClass} mt-2`} placeholder="8" /></label>}
          {packageType === "class" ? <label className="text-xs font-bold text-slate-600">Harga bulanan (Rp)<input required name="price" type="number" min="0" className={`${inputClass} mt-2`} placeholder="175000" /></label> : <p className="rounded-xl bg-slate-50 px-4 py-3 text-xs font-medium text-slate-600">Gym Reguler tidak memiliki biaya paket bulanan. Member membayar Rp15.000 setiap check-in.</p>}
          <div className="flex items-end gap-2"><PrimaryButton type="submit">Simpan paket</PrimaryButton><SecondaryButton type="button" onClick={() => setShowForm(false)}>Batal</SecondaryButton></div>
        </form>
      </Panel>}
      <Panel title="Daftar paket" description="Termasuk paket arsip untuk menjaga histori transaksi">
        {resource.loading ? <p className="py-6 text-center text-xs text-slate-400">Memuat paket…</p> : <div className="overflow-x-auto"><table className="w-full min-w-[680px] text-left text-xs">
          <thead className="text-[10px] uppercase tracking-wider text-slate-400"><tr><th className="pb-3">Nama paket</th><th className="pb-3">Kategori</th><th className="pb-3">Durasi</th><th className="pb-3">Kuota</th><th className="pb-3">Harga</th><th className="pb-3 text-right">Status</th></tr></thead>
          <tbody className="divide-y divide-slate-100">{(resource.data?.packages ?? []).map((item) => <tr key={item.id} className={!item.is_active ? "opacity-50" : ""}><td className="py-4 font-bold text-slate-800">{item.name}</td><td className="py-4 text-slate-500">{item.class_category ?? "Gym only"}</td><td className="py-4 text-slate-500">{item.duration_days} hari</td><td className="py-4 text-slate-500">{item.sessions_count === null ? "Unlimited" : `${item.sessions_count} sesi`}</td><td className="py-4 font-semibold text-slate-700">{item.class_category === "Pilates" && item.is_active ? <div className="flex items-center gap-2"><input aria-label="Harga Pilates" type="number" min="1" value={priceDrafts[item.id] ?? (Number(item.price) > 0 ? String(item.price) : "")} onChange={(event) => setPriceDrafts((current) => ({ ...current, [item.id]: event.target.value }))} placeholder="Belum ditentukan" className={`${inputClass} max-w-36 py-2`} /><PrimaryButton onClick={() => void savePilatesPrice(item)}>Simpan harga</PrimaryButton></div> : item.class_category === "Pilates" && Number(item.price) <= 0 ? "Belum ditentukan" : money(item.price)}</td><td className="py-4 text-right">{item.is_active ? <SecondaryButton onClick={() => void archive(item)}>Arsipkan</SecondaryButton> : <StatusBadge tone="slate">Diarsipkan</StatusBadge>}</td></tr>)}</tbody>
        </table></div>}
      </Panel>
    </>
  );
}

type CoachRecord = { id: number; name: string; email: string; phone: string; is_active: boolean; active_members_count: number; coach_categories: { class_category: string }[] };

export function CoachesPage() {
  const resource = useApiResource<{ coaches: CoachRecord[] }>("/admin/coaches");
  const [showForm, setShowForm] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  async function addCoach(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setError("");
    try {
      await apiRequest("/admin/coaches", {
        method: "POST",
        body: JSON.stringify({
          name: form.get("name"),
          email: form.get("email"),
          phone: form.get("phone"),
          password: form.get("password"),
          password_confirmation: form.get("password_confirmation"),
          class_categories: form.getAll("class_categories"),
        }),
      });
      setShowForm(false);
      setNotice("Akun coach berhasil dibuat.");
      resource.reload();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Akun coach gagal dibuat.");
    }
  }

  async function toggleActive(coach: CoachRecord) {
    try {
      await apiRequest(`/admin/coaches/${coach.id}/active`, {
        method: "PATCH",
        body: JSON.stringify({ is_active: !coach.is_active }),
      });
      resource.reload();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Status coach gagal diperbarui.");
    }
  }

  return (
    <>
      <PageHeading eyebrow="Master data · Admin" title="Data pelatih" description="Kelola akun coach dan kategori kelas yang dapat diampu." action={<PrimaryButton onClick={() => setShowForm(!showForm)}>＋ Tambah coach</PrimaryButton>} />
      {notice && <p role="status" className="mb-4 rounded-xl bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-700">{notice}</p>}
      {(error || resource.error) && <p role="alert" className="mb-4 rounded-xl bg-rose-50 px-4 py-3 text-xs text-rose-700">{error || resource.error}</p>}
      {showForm && <Panel title="Tambah coach" className="mb-5">
        <form onSubmit={(event) => void addCoach(event)} className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <label className="text-xs font-bold text-slate-600">Nama lengkap<input required name="name" className={`${inputClass} mt-2`} /></label>
          <label className="text-xs font-bold text-slate-600">Email login<input required name="email" type="email" className={`${inputClass} mt-2`} /></label>
          <label className="text-xs font-bold text-slate-600">WhatsApp<input required name="phone" type="tel" className={`${inputClass} mt-2`} placeholder="08…" /></label>
          <label className="text-xs font-bold text-slate-600">Password sementara<input required name="password" type="password" minLength={8} className={`${inputClass} mt-2`} /></label>
          <label className="text-xs font-bold text-slate-600">Konfirmasi password<input required name="password_confirmation" type="password" minLength={8} className={`${inputClass} mt-2`} /></label>
          <fieldset className="text-xs font-bold text-slate-600"><legend>Kelas yang diampu</legend><div className="mt-2 flex flex-wrap gap-3">{["Boxing", "Kickboxing", "Pilates"].map((item) => <label key={item} className="flex items-center gap-1.5 font-medium"><input type="checkbox" name="class_categories" value={item} className="accent-emerald-600" />{item}</label>)}</div></fieldset>
          <div className="flex items-end gap-2"><PrimaryButton type="submit">Buat akun</PrimaryButton><SecondaryButton type="button" onClick={() => setShowForm(false)}>Batal</SecondaryButton></div>
        </form>
      </Panel>}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {(resource.data?.coaches ?? []).map((coach) => <Panel key={coach.id}>
          <div className="flex items-start justify-between"><div className="grid size-12 place-items-center rounded-2xl bg-sky-50 text-sm font-extrabold text-sky-700">{coach.name.split(" ").map((word) => word[0]).slice(0, 2).join("")}</div><StatusBadge tone={coach.is_active ? "green" : "slate"}>{coach.is_active ? "Aktif" : "Nonaktif"}</StatusBadge></div>
          <h2 className="mt-4 text-sm font-bold text-slate-900">{coach.name}</h2><p className="mt-1 text-xs text-slate-400">{coach.email}</p><p className="mt-1 text-xs text-slate-400">+{coach.phone}</p>
          <div className="mt-5 grid grid-cols-2 gap-3 border-t border-slate-100 pt-4"><div><p className="text-[10px] text-slate-400">Kelas diampu</p><p className="mt-1 text-xs font-semibold text-slate-700">{coach.coach_categories.map((item) => item.class_category).join(", ")}</p></div><div><p className="text-[10px] text-slate-400">Member binaan</p><p className="mt-1 text-xs font-semibold text-slate-700">{coach.active_members_count}</p></div></div>
          <button onClick={() => void toggleActive(coach)} className="mt-4 text-xs font-bold text-emerald-700">{coach.is_active ? "Nonaktifkan akun" : "Aktifkan akun"} →</button>
        </Panel>)}
      </div>
      {resource.loading && <p className="py-8 text-center text-xs text-slate-400">Memuat data coach…</p>}
    </>
  );
}

type Transaction = { id: number; occurred_at: string; user: { name: string } | null; category: string; description: string; amount: string; payment_method: string };

function localDate(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export function FinancesPage() {
  const now = new Date();
  const [category, setCategory] = useState("");
  const [period, setPeriod] = useState("Bulan ini");
  const [fromDate, setFromDate] = useState(localDate(new Date(now.getFullYear(), now.getMonth(), 1)));
  const [toDate, setToDate] = useState(localDate(now));
  const today = localDate(now);
  const query = new URLSearchParams();
  if (period === "Hari ini") { query.set("from", today); query.set("to", today); }
  if (period === "Bulan ini") { query.set("from", fromDate); query.set("to", today); }
  if (period === "Custom") { query.set("from", fromDate); query.set("to", toDate); }
  if (category) query.set("category", category);
  const resource = useApiResource<{ total: number; transactions: { data: Transaction[] } }>(`/admin/finances?${query.toString()}`);
  const transactions = resource.data?.transactions.data ?? [];

  function exportCsv() {
    const csv = ["Tanggal,Nama,Kategori,Deskripsi,Nominal", ...transactions.map((item) => `${new Date(item.occurred_at).toLocaleDateString("id-ID")},${item.user?.name ?? "Walk-in"},${item.category},${item.description},${item.amount}`)].join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "laporan-keuangan.csv";
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <>
      <PageHeading eyebrow="Laporan · Admin" title="Keuangan" description="Filter transaksi berdasarkan periode dan kategori, lalu ekspor laporan CSV." action={<SecondaryButton onClick={exportCsv} disabled={transactions.length === 0}>↓ Ekspor CSV</SecondaryButton>} />
      {resource.error && <p role="alert" className="mb-4 rounded-xl bg-rose-50 p-4 text-xs text-rose-700">{resource.error}</p>}
      <div className="mb-5 grid gap-4 sm:grid-cols-3"><MetricCard label="Total pemasukan sesuai filter" value={money(resource.data?.total ?? 0)} note="Transaksi berstatus paid" /><MetricCard label="Transaksi ditampilkan" value={String(transactions.length)} note="Pada halaman saat ini" tone="blue" /><MetricCard label="Periode" value={period} note={period === "Custom" ? `${fromDate} – ${toDate}` : "Tanggal lokal aplikasi"} tone="violet" /></div>
      <Panel title="Riwayat transaksi" description="Sumber data: transaksi yang sudah disimpan setelah approval atau walk-in.">
        <div className="mb-5 flex flex-col gap-3 sm:flex-row">
          <select className={`${inputClass} sm:max-w-56`} value={category} onChange={(event) => setCategory(event.target.value)} aria-label="Filter kategori"><option value="">Semua kategori</option><option value="walk_in">Walk-in</option><option value="member_gym">Member Gym</option><option value="member_gym_visit">Kunjungan Member Gym</option><option value="member_class">Member Kelas</option><option value="upgrade">Upgrade</option><option value="renewal">Perpanjangan</option></select>
          <select className={`${inputClass} sm:max-w-52`} value={period} onChange={(event) => setPeriod(event.target.value)} aria-label="Filter periode"><option>Hari ini</option><option>Bulan ini</option><option>Custom</option></select>
          {period === "Custom" && <><input type="date" value={fromDate} onChange={(event) => setFromDate(event.target.value)} className={`${inputClass} sm:max-w-44`} aria-label="Dari tanggal" /><input type="date" value={toDate} onChange={(event) => setToDate(event.target.value)} className={`${inputClass} sm:max-w-44`} aria-label="Sampai tanggal" /></>}
        </div>
        {resource.loading ? <p className="py-8 text-center text-xs text-slate-400">Memuat transaksi…</p> : transactions.length === 0 ? <p className="py-8 text-center text-xs text-slate-400">Belum ada transaksi pada filter ini.</p> :
          <div className="overflow-x-auto"><table className="w-full min-w-[680px] text-left text-xs">
            <thead className="text-[10px] uppercase tracking-wider text-slate-400"><tr><th className="pb-3">Tanggal</th><th className="pb-3">Pelanggan</th><th className="pb-3">Kategori</th><th className="pb-3">Keterangan</th><th className="pb-3 text-right">Nominal</th></tr></thead>
            <tbody className="divide-y divide-slate-100">{transactions.map((item) => <tr key={item.id}><td className="py-4 text-slate-500">{new Date(item.occurred_at).toLocaleDateString("id-ID")}</td><td className="py-4 font-bold text-slate-700">{item.user?.name ?? "Tamu walk-in"}</td><td className="py-4"><StatusBadge tone={item.category === "walk_in" ? "blue" : item.category === "upgrade" ? "amber" : "green"}>{item.category}</StatusBadge></td><td className="py-4 text-slate-500">{item.description}</td><td className="py-4 text-right font-bold text-slate-800">{money(item.amount)}</td></tr>)}</tbody>
          </table></div>}
      </Panel>
    </>
  );
}
