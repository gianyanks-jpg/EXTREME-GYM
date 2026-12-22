"use client";

import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { apiRequest, ApiUser } from "@/lib/api";
import { saveSession } from "@/lib/auth";
import PasswordInput from "@/components/PasswordInput";

export default function LoginPage() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError("");
    const form = new FormData(event.currentTarget);
    try {
      const result = await apiRequest<{ token: string; user: ApiUser }>("/auth/login", {
        method: "POST",
        body: JSON.stringify({ email: form.get("email"), password: form.get("password") }),
      });
      saveSession(result.token, result.user);
      router.push(`/${result.user.role}/dashboard`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Login gagal.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#f5f7f8]">
      <div className="grid min-h-screen w-full overflow-hidden bg-white md:grid-cols-[0.85fr_1.15fr]">
        <aside className="relative hidden overflow-hidden bg-slate-950 p-9 text-white md:flex md:flex-col md:justify-center">
          <div className="absolute -bottom-16 -right-24 size-64 rounded-full border-[40px] border-white/[0.04]" />
          <Link href="/" className="relative flex items-center gap-3">
            <Image src="/images/extreme-gym-logo-transparent.png" alt="Extreme Gym" width={40} height={40} className="size-10 rounded-xl object-contain brightness-0 invert" />
            <span className="text-sm font-extrabold tracking-tight">GYM XTRAME</span>
          </Link>
          <div className="relative mt-20">
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-emerald-300">Member portal</p>
            <h1 className="mt-4 text-3xl font-extrabold leading-tight">Fokus pada latihan. Biar kami urus sisanya.</h1>
            <p className="mt-4 text-xs leading-6 text-slate-400">Akses membership, jadwal coach, dan informasi latihan Anda dalam satu tempat.</p>
          </div>
          <p className="absolute bottom-8 left-9 text-[10px] text-slate-500">Latihan teratur, progres terukur.</p>
        </aside>
        <form onSubmit={handleSubmit} className="mx-auto flex w-full max-w-xl flex-col justify-center p-7 sm:p-10">
          <Link href="/" className="flex items-center gap-2 text-xs font-extrabold text-slate-700 md:hidden"><Image src="/images/extreme-gym-logo-transparent.png" alt="Extreme Gym" width={32} height={32} className="size-8 rounded-lg object-contain" /> GYM XTRAME</Link>
          <p className="mt-8 text-[10px] font-bold uppercase tracking-[0.2em] text-emerald-700 md:mt-2">Selamat datang kembali</p>
          <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-slate-950">Masuk ke akun Anda</h2>
          <p className="mt-2 text-xs text-slate-500">Gunakan email dan password terdaftar untuk melanjutkan.</p>
          {error && <p role="alert" className="mt-5 rounded-xl border border-rose-100 bg-rose-50 p-3 text-xs leading-5 text-rose-700">{error}</p>}
          <label className="mt-6 block text-xs font-bold text-slate-600">Email
            <input name="email" type="email" autoComplete="email" required placeholder="nama@email.com" className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 text-sm font-normal text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10" />
          </label>
          <PasswordInput
            label="Password"
            name="password"
            autoComplete="current-password"
            required
            placeholder="Masukkan password"
            labelClassName="mt-4 block text-xs font-bold text-slate-600"
            inputClassName="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm font-normal text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10"
          />
          <button disabled={loading} className="mt-6 w-full rounded-xl bg-emerald-600 px-4 py-3 text-xs font-bold text-white transition hover:bg-emerald-700 disabled:opacity-50">
            {loading ? "Memproses..." : "Masuk ke dashboard"}
          </button>
          <p className="mt-5 text-center text-xs text-slate-500">Belum punya akun? <Link href="/register" className="font-bold text-emerald-700">Daftar member</Link></p>
        </form>
      </div>
    </main>
  );
}
