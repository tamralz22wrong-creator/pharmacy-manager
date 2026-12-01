const get = () => localStorage.getItem("token");
export async function api(path, { method = "GET", body } = {}) {
  const res = await fetch("/api" + path, {
    method, headers: { "Content-Type": "application/json", ...(get() ? { Authorization: "Token " + get() } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (res.status === 401) { localStorage.removeItem("token"); location.reload(); }
  if (res.status === 204) return null;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(errText(data));
  return data;
}
function errText(d) {
  if (typeof d === "string") return d;
  if (Array.isArray(d)) return d.map(errText).join(" ");
  if (d && typeof d === "object") return Object.entries(d).map(([k, v]) => (k === "detail" || k === "non_field_errors" ? "" : k + ": ") + errText(v)).join(" ");
  return "Request failed";
}
export const list = async (p) => { const d = await api(p); return d.results ?? d; };
export const money = (n) => Number(n || 0).toLocaleString("en-EG", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
