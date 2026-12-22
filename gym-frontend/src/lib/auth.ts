import type { ApiUser } from "./api";

export function saveSession(token: string, user: ApiUser) {
  localStorage.setItem("gym_token", token);
  localStorage.setItem("gym_user", JSON.stringify(user));
  document.cookie = `gym_role=${user.role}; Path=/; Max-Age=604800; SameSite=Lax`;
}

export function clearSession() {
  localStorage.removeItem("gym_token");
  localStorage.removeItem("gym_user");
  document.cookie = "gym_role=; Path=/; Max-Age=0";
}
