export type ApiUser = {
  id: number;
  name: string;
  email: string;
  phone?: string | null;
  role: "admin" | "coach" | "member";
  is_active: boolean;
};

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api";

export async function apiRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = typeof window !== "undefined" ? localStorage.getItem("gym_token") : null;
  const headers = new Headers(options.headers);
  const isFormData = typeof FormData !== "undefined" && options.body instanceof FormData;
  headers.set("Accept", "application/json");
  if (!isFormData && options.body !== undefined) headers.set("Content-Type", "application/json");
  if (token) headers.set("Authorization", `Bearer ${token}`);

  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers,
  });

  const contentType = response.headers.get("content-type") ?? "";
  const data = contentType.includes("application/json") ? await response.json() : null;
  if (!response.ok) {
    const validationMessage = data?.errors
      ? Object.values(data.errors as Record<string, string[]>).flat()[0]
      : undefined;
    throw new ApiError(validationMessage ?? data?.message ?? "Permintaan API gagal.", response.status);
  }
  return data as T;
}

export async function apiBlob(path: string): Promise<Blob> {
  const token = typeof window !== "undefined" ? localStorage.getItem("gym_token") : null;
  const response = await fetch(`${API_URL}${path}`, {
    headers: {
      Accept: "*/*",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });

  if (!response.ok) {
    const data = await response.json().catch(() => null);
    throw new ApiError(data?.message ?? "File tidak dapat dimuat.", response.status);
  }

  return response.blob();
}
