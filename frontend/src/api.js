import { errMap, getLang } from "./i18n.jsx";
const get = () => localStorage.getItem("token");
export const role = () => localStorage.getItem("role") || "cashier";
export const isPharmacist = () => role() === "pharmacist";
export async function api(path, { method = "GET", body } = {}) {
  const res = await fetch("/api" + path, {
    method, headers: { "Content-Type": "application/json", ...(get() ? { Authorization: "Token " + get() } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (res.status === 401 && get()) { localStorage.removeItem("token"); location.reload(); }
  if (res.status === 204) return null;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(res.status === 403 ? errMap("Not allowed") : errMap(errText(data)));
  return data;
}
function errText(d) {
  if (typeof d === "string") return d;
  if (Array.isArray(d)) return d.map(errText).join(" ");
  if (d && typeof d === "object") return Object.entries(d).map(([k, v]) => (k === "detail" || k === "non_field_errors" ? "" : k + ": ") + errText(v)).join(" ");
  return "Request failed";
}
export async function download(path, filename) {
  const res = await fetch("/api" + path, { headers: { Authorization: "Token " + get() } });
  if (!res.ok) throw new Error(errMap("Not allowed"));
  const url = URL.createObjectURL(await res.blob());
  const a = document.createElement("a"); a.href = url; a.download = filename; a.click(); URL.revokeObjectURL(url);
}
export const list = async (p) => { const d = await api(p); return d.results ?? d; };
export const money = (n) => Number(n || 0).toLocaleString("en-EG", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const dt = (s) => new Date(s).toLocaleString(getLang() === "ar" ? "ar-EG-u-nu-latn" : undefined);
