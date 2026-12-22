"use client";

import Link from "next/link";
import Image from "next/image";
import { useApiResource } from "@/lib/useApiResource";

type PackageRecord = {
  id: number;
  name: string;
  package_type: "gym_only" | "class";
  class_category: string | null;
  duration_days: number;
  sessions_count: number | null;
  price: string | number;
};

type PackageResponse = {
  packages: PackageRecord[];
  fees: {
    registration_fee: number;
    walk_in_daily_fee: number;
    gym_member_visit_fee: number;
  };
};

const equipment = [
  {
    number: "01",
    category: "Strength",
    title: "Area angkat beban",
    detail: "Dumbbell, barbell, bench, dan kabel untuk membangun kekuatan secara bertahap.",
    icon: "01",
    image: "/images/angkat-beban.jpg",
  },
  {
    number: "02",
    category: "Cardio",
    title: "Area kardio",
    detail: "Pilihan latihan kardio untuk pemanasan, stamina, dan menjaga ritme latihan.",
    icon: "02",
    image: "/images/cardio.jpg",
  },
  {
    number: "03",
    category: "Combat",
    title: "Area combat sports",
    detail: "Ruang latihan kelas Boxing dan Kickboxing bersama coach.",
    icon: "03",
    image: "/images/combat-sports.jpg",
  },
  {
    number: "04",
    category: "Functional",
    title: "Area latihan fungsional",
    detail: "Matras dan perlengkapan latihan gerak untuk melengkapi sesi latihan Anda.",
    icon: "04",
    image: "/images/pilates.jpg",
  },
];

const money = (value: string | number) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(Number(value));

export default function Home() {
  const packagesResource = useApiResource<PackageResponse>("/public/packages");
  const packages = packagesResource.data?.packages ?? [];
  const fees = packagesResource.data?.fees;

  return (
    <main className="min-h-screen bg-[#f7f8f5] text-[#17211b]">
      <header className="fixed inset-x-0 top-0 z-50 bg-[#17211b]/90 shadow-sm backdrop-blur-md">
        <nav className="mx-auto flex max-w-7xl items-center justify-between px-5 py-5 sm:px-8">
          <Link href="/" className="flex items-center gap-3 text-white">
            <Image src="/images/extreme-gym-logo-transparent.png" alt="Extreme Gym" width={40} height={40} className="size-10 rounded-xl object-contain brightness-0 invert" />
            <span>
              <span className="block text-sm font-extrabold tracking-tight">GYM XTRAME</span>
              <span className="mt-0.5 block text-[9px] font-semibold uppercase tracking-[0.18em] text-white/55">Train with purpose</span>
            </span>
          </Link>
          <div className="hidden items-center gap-7 md:flex">
            <a href="#tentang" className="text-xs font-semibold text-white/75 transition hover:text-white">Tentang</a>
            <a href="#fasilitas" className="text-xs font-semibold text-white/75 transition hover:text-white">Fasilitas</a>
            <a href="#kelas" className="text-xs font-semibold text-white/75 transition hover:text-white">Kelas & harga</a>
          </div>
          <div className="flex items-center gap-2 sm:gap-3">
            <Link href="/login" className="rounded-full px-3 py-2 text-xs font-bold text-white transition hover:bg-white/10 sm:px-4">Masuk</Link>
            <Link href="/register" className="rounded-full bg-[#c4f06b] px-4 py-2.5 text-xs font-extrabold text-[#17211b] transition hover:bg-[#d4f798] sm:px-5">Daftar member</Link>
          </div>
        </nav>
      </header>

      <section
        className="relative isolate flex min-h-[690px] items-end overflow-hidden bg-[#17211b] bg-cover bg-center sm:min-h-[760px]"
        style={{
          backgroundImage:
            "linear-gradient(90deg, rgba(13,22,17,.92) 0%, rgba(13,22,17,.72) 48%, rgba(13,22,17,.22) 100%), linear-gradient(0deg, rgba(13,22,17,.55), transparent 55%), url('https://images.unsplash.com/photo-1534438327276-14e5300c3a48?auto=format&fit=crop&w=2200&q=85')",
        }}
      >
        <div className="mx-auto w-full max-w-7xl px-5 pb-16 pt-36 sm:px-8 sm:pb-24">
          <div className="max-w-3xl">
            <p className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 py-2 text-[10px] font-bold uppercase tracking-[0.17em] text-[#d3f49a] backdrop-blur-sm">
              <span className="size-1.5 rounded-full bg-[#c4f06b]" />
              Gym & combat sports studio
            </p>
            <h1 className="mt-7 text-5xl font-extrabold leading-[1.02] tracking-[-0.05em] text-white sm:text-7xl">
              Latihan lebih serius.
              <span className="mt-2 block text-[#c4f06b]">Versi terbaikmu.</span>
            </h1>
            <p className="mt-6 max-w-xl text-sm leading-7 text-white/70 sm:text-base">
              Ruang untuk membangun kekuatan, meningkatkan stamina, dan belajar combat sports dengan program yang terarah bersama coach.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/register" className="rounded-full bg-[#c4f06b] px-6 py-3.5 text-xs font-extrabold text-[#17211b] shadow-lg shadow-black/15 transition hover:-translate-y-0.5 hover:bg-[#d4f798]">
                Mulai jadi member <span className="ml-2">↗</span>
              </Link>
              <a href="#fasilitas" className="rounded-full border border-white/25 bg-white/5 px-6 py-3.5 text-xs font-bold text-white backdrop-blur-sm transition hover:bg-white/15">
                Jelajahi fasilitas
              </a>
            </div>
          </div>
          <div className="mt-16 grid max-w-2xl grid-cols-3 border-t border-white/20 pt-5 text-white sm:mt-20">
            <div><p className="text-2xl font-extrabold sm:text-3xl">3<span className="text-[#c4f06b]">+</span></p><p className="mt-1 text-[10px] text-white/55 sm:text-xs">Pilihan kelas</p></div>
            <div className="border-l border-white/20 pl-5 sm:pl-8"><p className="text-2xl font-extrabold sm:text-3xl">1:1</p><p className="mt-1 text-[10px] text-white/55 sm:text-xs">Pendampingan coach</p></div>
            <div className="border-l border-white/20 pl-5 sm:pl-8"><p className="text-2xl font-extrabold sm:text-3xl">GX</p><p className="mt-1 text-[10px] text-white/55 sm:text-xs">Latihan dengan tujuan</p></div>
          </div>
        </div>
        <span className="absolute bottom-10 right-8 hidden text-[9px] font-bold uppercase tracking-[0.25em] text-white/50 [writing-mode:vertical-rl] lg:block">Train with purpose · Gym Xtrame</span>
      </section>

      <section id="tentang" className="scroll-mt-24 mx-auto grid max-w-7xl gap-10 px-5 py-20 sm:px-8 sm:py-28 lg:grid-cols-[0.8fr_1.2fr] lg:gap-24">
        <div>
          <p className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-[#63883e]">Tentang Gym Xtrame</p>
          <h2 className="mt-4 max-w-md text-3xl font-extrabold leading-tight tracking-[-0.04em] sm:text-4xl">Lebih dari sekadar tempat latihan.</h2>
        </div>
        <div className="max-w-2xl">
          <p className="text-sm leading-7 text-[#657168] sm:text-base sm:leading-8">
            Gym Xtrame menggabungkan latihan gym reguler dan kelas combat sports dalam satu tempat. Mulai dari latihan mandiri sampai sesi kelas bersama coach, pilih program yang sesuai dengan tujuan dan ritme Anda.
          </p>
          <div className="mt-7 grid gap-4 sm:grid-cols-2">
            <div className="border-l-2 border-[#b6df74] pl-4"><p className="text-xs font-extrabold">Program yang fleksibel</p><p className="mt-1.5 text-xs leading-5 text-[#788179]">Pilih akses gym reguler atau paket kelas sesuai kebutuhan.</p></div>
            <div className="border-l-2 border-[#b6df74] pl-4"><p className="text-xs font-extrabold">Progres lebih terarah</p><p className="mt-1.5 text-xs leading-5 text-[#788179]">Pantau membership, jadwal, dan sesi latihan dari akun member.</p></div>
          </div>
        </div>
      </section>

      <section id="fasilitas" className="scroll-mt-24 bg-[#edf0e9] py-20 sm:py-28">
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
            <div>
              <p className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-[#63883e]">Explore the space</p>
              <h2 className="mt-4 text-3xl font-extrabold tracking-[-0.04em] sm:text-4xl">Ruang untuk setiap target.</h2>
            </div>
            <p className="max-w-md text-xs leading-6 text-[#657168] sm:text-sm">Kenali area latihan dan perlengkapan yang mendukung sesi strength, cardio, hingga combat sports.</p>
          </div>
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {equipment.map((item) => (
              <article key={item.number} className="group overflow-hidden rounded-2xl border border-[#dfe4da] bg-[#f9faf7] transition hover:-translate-y-1 hover:shadow-[0_16px_40px_rgba(27,39,28,0.08)]">
                <div className="relative isolate flex h-48 items-end overflow-hidden p-5">
                  <Image
                    src={item.image}
                    alt=""
                    fill
                    sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
                    className="object-cover transition duration-500 group-hover:scale-105"
                  />
                  <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/10 to-black/20" />
                  <span className="absolute -right-4 -top-12 text-[170px] font-black leading-none text-white/15 transition group-hover:scale-110">{item.icon}</span>
                  <span className="relative rounded-full border border-white/40 bg-black/25 px-3 py-1.5 text-[9px] font-extrabold uppercase tracking-[0.16em] text-white backdrop-blur-sm">{item.category}</span>
                  <span className="absolute right-5 top-5 text-[10px] font-bold text-white/80">{item.number} / 04</span>
                </div>
                <div className="p-5">
                  <h3 className="text-sm font-extrabold">{item.title}</h3>
                  <p className="mt-2 text-xs leading-5 text-[#788179]">{item.detail}</p>
                </div>
              </article>
            ))}
          </div>
          <p className="mt-4 text-[10px] text-[#858d83]">Perlengkapan dapat berbeda sesuai ketersediaan area latihan.</p>
        </div>
      </section>

      <section id="kelas" className="scroll-mt-24 mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-28">
        <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
          <div>
            <p className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-[#63883e]">Find your program</p>
            <h2 className="mt-4 text-3xl font-extrabold tracking-[-0.04em] sm:text-4xl">Pilih kelas dan mulai bergerak.</h2>
          </div>
          <p className="max-w-md text-xs leading-6 text-[#657168] sm:text-sm">Harga dan paket ditampilkan dari program aktif Gym Xtrame. Pilih yang paling sesuai, lalu lanjutkan pendaftaran online.</p>
        </div>

        {packagesResource.error && (
          <p role="alert" className="mt-8 rounded-2xl border border-rose-200 bg-rose-50 px-5 py-4 text-sm text-rose-800">
            Paket belum dapat dimuat: {packagesResource.error}
          </p>
        )}

        {packagesResource.loading ? (
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4" aria-label="Memuat paket">
            {[1, 2, 3, 4].map((item) => <div key={item} className="h-64 animate-pulse rounded-2xl bg-[#edf0e9]" />)}
          </div>
        ) : packages.length > 0 ? (
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {packages.map((item, index) => (
              <article key={item.id} className={`flex min-h-64 flex-col rounded-2xl border p-5 ${index === 0 ? "border-[#26352a] bg-[#26352a] text-white" : "border-[#e5e9e1] bg-white text-[#17211b]"}`}>
                <div className="flex items-center justify-between">
                  <span className={`grid size-10 place-items-center rounded-xl text-[10px] font-black ${index === 0 ? "bg-[#c4f06b] text-[#17211b]" : "bg-[#edf4e5] text-[#63883e]"}`}>
                    {(item.class_category ?? "GY").slice(0, 2).toUpperCase()}
                  </span>
                  <span className={`rounded-full px-2.5 py-1 text-[9px] font-bold uppercase tracking-wider ${index === 0 ? "bg-white/10 text-[#d3f49a]" : "bg-[#f1f3ef] text-[#788179]"}`}>
                    {item.package_type === "class" ? "Kelas" : "Gym"}
                  </span>
                </div>
                <h3 className="mt-5 text-base font-extrabold">{item.class_category ?? item.name}</h3>
                <p className={`mt-1 text-[11px] ${index === 0 ? "text-white/60" : "text-[#788179]"}`}>
                  {item.package_type === "class"
                    ? "Akses unlimited · per bulan"
                    : `${item.duration_days} hari · akses unlimited`}
                </p>
                <div className="mt-auto pt-6">
                  <p className={`text-[9px] font-semibold uppercase tracking-wider ${index === 0 ? "text-white/50" : "text-[#899188]"}`}>
                    {item.package_type === "class" ? "Harga per bulan" : "Biaya masuk gym"}
                  </p>
                  <p className="mt-1 text-xl font-extrabold">
                    {item.package_type === "gym_only"
                      ? money(fees?.gym_member_visit_fee ?? 15000)
                      : Number(item.price) > 0
                        ? money(item.price)
                        : "Harga belum ditentukan"}
                    {item.package_type === "gym_only" && <span className="ml-1 text-[10px] font-semibold">/ kunjungan</span>}
                  </p>
                  {item.package_type === "class" && Number(item.price) === 0 && <p className="mt-1 text-[10px] text-amber-700">Pendaftaran dibuka setelah harga ditetapkan.</p>}
                  <Link href="/register" className={`mt-4 flex items-center justify-between rounded-xl px-4 py-3 text-[10px] font-extrabold transition ${index === 0 ? "bg-[#c4f06b] text-[#17211b] hover:bg-[#d4f798]" : "bg-[#edf0e9] text-[#26352a] hover:bg-[#dfe8d5]"}`}>
                    Pilih paket <span>↗</span>
                  </Link>
                </div>
              </article>
            ))}
          </div>
        ) : !packagesResource.error ? (
          <div className="mt-10 rounded-2xl border border-dashed border-[#cfd7ca] bg-white/70 px-6 py-12 text-center">
            <p className="text-sm font-bold">Paket kelas akan segera tersedia.</p>
            <p className="mt-2 text-xs text-[#788179]">Silakan hubungi tim Gym Xtrame untuk informasi program membership.</p>
          </div>
        ) : null}
        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          <div className="rounded-2xl border border-[#e5e9e1] bg-white px-5 py-4">
            <p className="text-[9px] font-bold uppercase tracking-[0.16em] text-[#899188]">Biaya pendaftaran member baru</p>
            <p className="mt-1 text-sm font-extrabold">{money(fees?.registration_fee ?? 20000)} <span className="text-[10px] font-medium text-[#899188]">sekali saat bergabung</span></p>
          </div>
          <div className="rounded-2xl border border-[#e5e9e1] bg-white px-5 py-4">
            <p className="text-[9px] font-bold uppercase tracking-[0.16em] text-[#899188]">Member Gym Reguler</p>
            <p className="mt-1 text-sm font-extrabold">{money(fees?.gym_member_visit_fee ?? 15000)} <span className="text-[10px] font-medium text-[#899188]">setiap kunjungan</span></p>
          </div>
          <div className="rounded-2xl border border-[#e5e9e1] bg-white px-5 py-4">
            <p className="text-[9px] font-bold uppercase tracking-[0.16em] text-[#899188]">Kunjungan tanpa membership</p>
            <p className="mt-1 text-sm font-extrabold">{money(fees?.walk_in_daily_fee ?? 20000)} <span className="text-[10px] font-medium text-[#899188]">setiap kunjungan</span></p>
          </div>
        </div>
        <p className="mt-4 text-[10px] text-[#899188]">Biaya masuk dibayarkan saat check-in. Jadwal kelas dikonfirmasi saat pendaftaran.</p>
      </section>

      <section className="px-5 pb-20 sm:px-8 sm:pb-28">
        <div className="relative mx-auto max-w-7xl overflow-hidden rounded-[28px] bg-[#26352a] px-6 py-10 text-white sm:px-12 sm:py-14">
          <div className="absolute -right-16 -top-28 size-80 rounded-full border-[50px] border-white/[0.04]" />
          <div className="relative flex flex-col justify-between gap-8 md:flex-row md:items-center">
            <div>
              <p className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-[#c4f06b]">Ready when you are</p>
              <h2 className="mt-4 max-w-xl text-3xl font-extrabold leading-tight tracking-[-0.04em] sm:text-4xl">Target latihanmu dimulai dari sini.</h2>
              <p className="mt-3 max-w-lg text-xs leading-6 text-white/60 sm:text-sm">Daftar online, pilih paket, dan bersiap untuk sesi latihan pertamamu bersama Gym Xtrame.</p>
            </div>
            <Link href="/register" className="inline-flex shrink-0 items-center justify-center gap-3 rounded-full bg-[#c4f06b] px-6 py-4 text-xs font-extrabold text-[#17211b] transition hover:-translate-y-0.5 hover:bg-[#d4f798]">
              Daftar jadi member <span>↗</span>
            </Link>
          </div>
        </div>
      </section>

      <footer className="border-t border-[#e5e9e1] bg-white">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-5 py-6 text-[10px] text-[#899188] sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <Link href="/" className="font-extrabold tracking-wide text-[#26352a]">GYM XTRAME</Link>
          <span>Gym · Coaching · Combat sports</span>
          <span>© {new Date().getFullYear()} Gym Xtrame</span>
        </div>
      </footer>
    </main>
  );
}
