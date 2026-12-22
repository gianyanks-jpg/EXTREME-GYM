"use client";

import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { apiRequest, type ApiUser } from "@/lib/api";
import { saveSession } from "@/lib/auth";
import PasswordInput from "@/components/PasswordInput";
import { inputClass, PrimaryButton, StatusBadge } from "./PortalShell";

type Package = {
  id: number;
  name: string;
  package_type: "gym_only" | "class";
  class_category: string | null;
  duration_days: number;
  sessions_count: number | null;
  price: string;
};

type PackageResponse = {
  packages: Package[];
  fees: {
    registration_fee: number;
    walk_in_daily_fee: number;
    gym_member_visit_fee: number;
  };
};

const plans = [
  { value: "gym_only", label: "Gym Reguler", detail: "Daftar Rp20.000 · Rp15.000 setiap masuk gym" },
  { value: "class", label: "Paket Kelas", detail: "Latihan bersama coach kelas" },
];

export default function RegisterPrototype() {
  const router = useRouter();
  const [packageType, setPackageType] = useState<"gym_only" | "class">("gym_only");
  const [packages, setPackages] = useState<Package[]>([]);
  const [registrationFee, setRegistrationFee] = useState(20000);
  const [gymVisitFee, setGymVisitFee] = useState(15000);
  const [selectedPackageId, setSelectedPackageId] = useState("");
  const [cash, setCash] = useState(false);
  const [phone, setPhone] = useState("");
  const [proof, setProof] = useState<File | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const availablePackages = packages.filter((item) => item.package_type === packageType);
  const selectedPackage = availablePackages.find((item) => String(item.id) === selectedPackageId) ?? availablePackages[0];

  useEffect(() => {
    apiRequest<PackageResponse>("/public/packages")
      .then(({ packages: available, fees }) => {
        setPackages(available);
        setRegistrationFee(fees.registration_fee);
        setGymVisitFee(fees.gym_member_visit_fee);
        const firstGymPackage = available.find((item) => item.package_type === "gym_only");
        if (firstGymPackage) setSelectedPackageId(String(firstGymPackage.id));
      })
      .catch((cause: unknown) => setError(cause instanceof Error ? cause.message : "Paket gagal dimuat."));
  }, []);

  function normalizePhone(value: string) {
    let normalized = value.replace(/[^\d+]/g, "");
    if (normalized.startsWith("+")) normalized = normalized.slice(1);
    if (normalized.startsWith("0")) normalized = `62${normalized.slice(1)}`;
    if (!normalized.startsWith("62") && normalized) normalized = `62${normalized}`;
    return normalized;
  }

  async function submitRegistration(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedPackage) {
      setError("Paket belum tersedia. Silakan coba beberapa saat lagi.");
      return;
    }
    if (selectedPackage.package_type === "class" && Number(selectedPackage.price) <= 0) {
      setError("Harga kelas ini belum ditentukan. Silakan pilih kelas lain.");
      return;
    }
    if (!cash && !proof) {
      setError("Unggah bukti transfer atau pilih opsi bayar tunai di tempat.");
      return;
    }
    const form = new FormData(event.currentTarget);
    const payload = new FormData();
    payload.set("name", String(form.get("name") ?? ""));
    payload.set("email", String(form.get("email") ?? ""));
    payload.set("phone", normalizePhone(phone));
    payload.set("password", String(form.get("password") ?? ""));
    payload.set("password_confirmation", String(form.get("password_confirmation") ?? ""));
    payload.set("package_id", String(selectedPackage.id));
    payload.set("payment_method", cash ? "cash" : "transfer");
    if (selectedPackage.class_category) payload.set("class_category", selectedPackage.class_category);
    if (!cash && proof) payload.set("payment_proof", proof);

    setLoading(true);
    setError("");
    try {
      const result = await apiRequest<{ token: string; user: ApiUser }>("/auth/register", {
        method: "POST",
        body: payload,
      });
      saveSession(result.token, result.user);
      router.push("/member/dashboard");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Pendaftaran gagal.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#f5f7f8]">
      <div className="mx-auto w-full">
        <div className="sticky top-0 z-50 flex items-center justify-between border-b border-slate-200/80 bg-[#f5f7f8]/95 px-4 py-5 backdrop-blur sm:px-6 lg:px-8">
          <Link href="/" className="flex items-center gap-3">
            <Image src="/images/extreme-gym-logo-transparent.png" alt="Extreme Gym" width={40} height={40} className="size-10 rounded-xl object-contain" />
            <span><span className="block text-sm font-extrabold tracking-tight text-slate-950">GYM XTRAME</span><span className="mt-0.5 block text-[9px] font-semibold uppercase tracking-[0.18em] text-slate-400">Member registration</span></span>
          </Link>
          <Link href="/login" className="text-xs font-bold text-slate-500 hover:text-emerald-700">Sudah punya akun? <span className="text-emerald-700">Masuk →</span></Link>
        </div>
        <div className="grid overflow-hidden border-y border-slate-200 bg-white lg:min-h-[calc(100vh-80px)] lg:grid-cols-[0.72fr_1.28fr]">
          <aside className="relative overflow-hidden bg-slate-950 p-7 text-white sm:p-10 lg:flex lg:flex-col lg:justify-center">
            <div className="absolute -right-20 top-14 size-64 rounded-full border-[40px] border-white/[0.04]" />
            <div className="relative">
              <StatusBadge tone="green">Mulai perjalanan Anda</StatusBadge>
              <h1 className="mt-8 max-w-sm text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">Satu langkah lebih dekat ke versi terbaik dirimu.</h1>
              <p className="mt-4 max-w-sm text-sm leading-6 text-slate-400">Daftar membership Gym Xtrame dan pilih program latihan yang cocok untuk tujuan Anda.</p>
              <div className="mt-10 space-y-5">
                {[
                  ["01", "Pilih program", "Gym reguler atau kelas bersama coach."],
                  ["02", "Lengkapi profil", "Kami gunakan WhatsApp untuk informasi penting."],
                  ["03", "Tunggu verifikasi", "Admin akan meninjau pembayaran Anda."],
                ].map(([number, title, detail]) => <div key={number} className="flex gap-3"><span className="grid size-8 shrink-0 place-items-center rounded-lg bg-white/10 text-[10px] font-bold text-emerald-300">{number}</span><div><p className="text-xs font-bold">{title}</p><p className="mt-1 text-[10px] leading-4 text-slate-400">{detail}</p></div></div>)}
              </div>
              <p className="mt-12 text-[10px] text-slate-500">Akun dan pengajuan disimpan ke sistem setelah formulir dikirim.</p>
            </div>
          </aside>
          <form onSubmit={submitRegistration} className="p-6 sm:p-10">
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-emerald-700">Form pendaftaran</p>
            <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-slate-950">Buat akun member</h2>
            <p className="mt-2 text-xs text-slate-500">Isi data dengan benar untuk memudahkan proses aktivasi.</p>
            {error && <p role="alert" className="mt-5 rounded-xl border border-rose-100 bg-rose-50 px-4 py-3 text-xs leading-5 text-rose-700">{error}</p>}

            <fieldset className="mt-6">
              <legend className="mb-2 text-xs font-bold text-slate-700">Pilih program membership</legend>
              <div className="grid gap-3 sm:grid-cols-2">
                {plans.map((plan) => <label key={plan.value} className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 transition ${packageType === plan.value ? "border-emerald-500 bg-emerald-50/50" : "border-slate-200 hover:border-slate-300"}`}>
                  <input type="radio" name="package_type" value={plan.value} checked={packageType === plan.value} onChange={(event) => {
                    const nextType = event.target.value as "gym_only" | "class";
                    setPackageType(nextType);
                    setSelectedPackageId(String(packages.find((item) => item.package_type === nextType)?.id ?? ""));
                  }} className="mt-0.5 accent-emerald-600" />
                  <span><span className="block text-xs font-bold text-slate-800">{plan.label}</span><span className="mt-1 block text-[10px] text-slate-500">{plan.detail}</span></span>
                </label>)}
              </div>
            </fieldset>

            <label className="mt-4 block text-xs font-bold text-slate-600">{packageType === "class" ? "Pilih kategori kelas / paket" : "Pilih paket"}
              <select required disabled={availablePackages.length === 0} value={selectedPackage?.id ?? ""} onChange={(event) => setSelectedPackageId(event.target.value)} className={`${inputClass} mt-2 disabled:bg-slate-50`}>
                {availablePackages.length === 0 && <option value="">Paket belum tersedia</option>}
                {availablePackages.map((item) => {
                  const unpriced = item.package_type === "class" && Number(item.price) <= 0;
                  const label = item.package_type === "gym_only"
                    ? `${item.name} · Rp ${gymVisitFee.toLocaleString("id-ID")} / kunjungan`
                    : unpriced
                      ? `${item.class_category} · Harga belum ditentukan`
                      : `${item.class_category} · Rp ${Number(item.price).toLocaleString("id-ID")} / bulan`;
                  return <option key={item.id} value={item.id} disabled={unpriced}>{label}</option>;
                })}
              </select>
            </label>

            {selectedPackage && <div className="mt-4 rounded-xl border border-emerald-100 bg-emerald-50/50 p-4">
              {selectedPackage.package_type === "gym_only"
                ? <div className="flex items-center justify-between text-xs"><span className="text-slate-500">Biaya masuk gym tiap kunjungan</span><span className="font-bold text-slate-800">Rp {gymVisitFee.toLocaleString("id-ID")}</span></div>
                : <div className="flex items-center justify-between text-xs"><span className="text-slate-500">{selectedPackage.name}</span><span className="font-bold text-slate-800">{Number(selectedPackage.price) > 0 ? `Rp ${Number(selectedPackage.price).toLocaleString("id-ID")} / bulan` : "Harga belum ditentukan"}</span></div>}
              <div className="mt-2 flex items-center justify-between text-xs"><span className="text-slate-500">Biaya pendaftaran member baru</span><span className="font-bold text-slate-800">Rp {registrationFee.toLocaleString("id-ID")}</span></div>
              <div className="mt-3 flex items-center justify-between border-t border-emerald-100 pt-3 text-xs"><span className="font-extrabold text-slate-700">Total pembayaran awal</span><span className="font-extrabold text-emerald-800">Rp {((selectedPackage.package_type === "gym_only" ? 0 : Number(selectedPackage.price)) + registrationFee).toLocaleString("id-ID")}</span></div>
              <p className="mt-2 text-[10px] text-slate-500">Biaya pendaftaran dibayar satu kali. Member Gym Reguler membayar biaya masuk setiap check-in.</p>
            </div>}

            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <label className="text-xs font-bold text-slate-600">Nama lengkap<input required name="name" className={`${inputClass} mt-2`} placeholder="Nama sesuai identitas" /></label>
              <label className="text-xs font-bold text-slate-600">Email<input required name="email" type="email" autoComplete="email" className={`${inputClass} mt-2`} placeholder="nama@email.com" /></label>
              <label className="text-xs font-bold text-slate-600">Nomor WhatsApp<input required name="phone" type="tel" value={phone} onChange={(event) => setPhone(event.target.value)} onBlur={() => setPhone(normalizePhone(phone))} className={`${inputClass} mt-2`} placeholder="08123456789" /><span className="mt-1 block text-[10px] font-normal text-slate-400">Akan disimpan dengan format 62…</span></label>
              <PasswordInput label="Password akun" required name="password" autoComplete="new-password" minLength={8} labelClassName="text-xs font-bold text-slate-600" inputClassName={inputClass} placeholder="Minimal 8 karakter" />
              <PasswordInput label="Konfirmasi password" required name="password_confirmation" autoComplete="new-password" minLength={8} labelClassName="text-xs font-bold text-slate-600 sm:col-span-2" inputClassName={inputClass} placeholder="Ulangi password" />
            </div>

            <div className="mt-5 rounded-2xl border border-slate-200 p-4">
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <div><p className="text-xs font-bold text-slate-800">Pembayaran</p><p className="mt-1 text-[10px] text-slate-400">Unggah bukti transfer JPG/PNG, maksimal 2 MB.</p></div>
                <label className="flex items-center gap-2 text-[10px] font-semibold text-slate-600"><input type="checkbox" checked={cash} onChange={(event) => { setCash(event.target.checked); setError(""); if (event.target.checked) setProof(null); }} className="size-4 accent-emerald-600" />Bayar tunai di tempat</label>
              </div>
              <input aria-label="Bukti pembayaran" type="file" accept="image/jpeg,image/png" disabled={cash} onChange={(event) => {
                const file = event.target.files?.[0] ?? null;
                if (file && file.size > 2 * 1024 * 1024) { setProof(null); setError("Ukuran file maksimal 2 MB."); event.currentTarget.value = ""; return; }
                setProof(file); setError("");
              }} className={`${inputClass} mt-3 file:mr-3 file:rounded-lg file:border-0 file:bg-slate-100 file:px-3 file:py-2 file:text-[10px] file:font-bold disabled:bg-slate-50`} />
              {cash && <p className="mt-2 text-[10px] font-medium text-amber-700">Status pembayaran akan menjadi pending_cash.</p>}
            </div>
            <PrimaryButton type="submit" disabled={loading || packages.length === 0 || (selectedPackage?.package_type === "class" && Number(selectedPackage.price) <= 0)} className="mt-5 w-full py-3">{loading ? "Mengirim pendaftaran…" : "Kirim pendaftaran"} <span className="ml-2">→</span></PrimaryButton>
            <p className="mt-3 text-center text-[10px] leading-5 text-slate-400">Dengan mendaftar, Anda setuju dihubungi terkait membership dan jadwal latihan.</p>
          </form>
        </div>
      </div>
    </main>
  );
}
