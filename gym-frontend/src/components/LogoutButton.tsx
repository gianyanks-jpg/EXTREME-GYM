"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { clearSession } from "@/lib/auth";
import { ApiError, apiRequest } from "@/lib/api";

export default function LogoutButton() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function logout() {
    setError("");
    setLoading(true);
    try {
      await apiRequest("/auth/logout", { method: "POST" });
    } catch (cause) {
      if (!(cause instanceof ApiError && cause.status === 401)) {
        setError(cause instanceof Error ? cause.message : "Logout gagal. Silakan coba lagi.");
        setLoading(false);
        return;
      }
    }

    clearSession();
    router.replace("/login");
  }

  return (
    <>
      {error && <p role="alert" className="mb-2 text-xs text-rose-300">{error}</p>}
      <button disabled={loading} onClick={() => void logout()} className="rounded-lg border border-slate-700 px-3 py-2 text-sm text-slate-300 hover:bg-slate-800 disabled:opacity-50">
        {loading ? "Keluar..." : "Keluar"}
      </button>
    </>
  );
}
