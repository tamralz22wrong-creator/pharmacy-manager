import React, { useState } from "react";
import { NavLink, Navigate, Route, Routes } from "react-router-dom";
import { api, isPharmacist } from "./api";
import { useT } from "./i18n.jsx";
import Dashboard from "./pages/Dashboard.jsx";
import POS from "./pages/POS.jsx";
import Medicines from "./pages/Medicines.jsx";
import People from "./pages/People.jsx";
import Sales from "./pages/Sales.jsx";
import Purchases from "./pages/Purchases.jsx";
import Reports from "./pages/Reports.jsx";
import UsersPage from "./pages/Users.jsx";
import BackupPage from "./pages/Backup.jsx";

function LangToggle() {
  const { lang, setLang } = useT();
  return <button className="lang" onClick={() => setLang(lang === "ar" ? "en" : "ar")}>{lang === "ar" ? "English" : "العربية"}</button>;
}

function Login({ onDone }) {
  const { t } = useT();
  const [u, setU] = useState(""); const [p, setP] = useState(""); const [err, setErr] = useState("");
  const submit = async (e) => {
    e.preventDefault(); setErr("");
    try { const r = await api("/auth/login/", { method: "POST", body: { username: u, password: p } });
      localStorage.setItem("token", r.token); localStorage.setItem("user", r.username); localStorage.setItem("role", r.role); onDone(); }
    catch (x) { setErr(x.message); }
  };
  return (<div className="login"><form className="card" onSubmit={submit}>
    <div className="logo big">℞ {t("Pharmacy Manager")}</div>
    <label>{t("Username")}<input value={u} onChange={(e) => setU(e.target.value)} autoFocus dir="ltr" /></label>
    <label>{t("Password")}<input type="password" value={p} onChange={(e) => setP(e.target.value)} dir="ltr" /></label>
    {err && <div className="error">{err}</div>}
    <button className="primary">{t("Sign in")}</button><LangToggle /></form></div>);
}

export default function App() {
  const { t } = useT();
  const [authed, setAuthed] = useState(!!localStorage.getItem("token"));
  if (!authed) return <Login onDone={() => setAuthed(true)} />;
  const ph = isPharmacist();
  const links = [["/", "Dashboard", ph], ["/pos", "Point of sale", true], ["/medicines", "Medicines", true], ["/purchases", "Purchases", ph],
    ["/sales", "Sales history", true], ["/suppliers", "Suppliers", ph], ["/customers", "Customers", true], ["/reports", "Reports", ph],
    ["/users", "Users", ph], ["/backup", "Backup", ph]].filter((l) => l[2]);
  const home = ph ? "/" : "/pos";
  const logout = () => { localStorage.clear(); setAuthed(false); };
  return (<div className="layout">
    <aside><div className="logo">℞ {t("Pharmacy")}</div>
      <nav>{links.map(([to, n]) => <NavLink key={to} to={to} end={to === "/"}>{t(n)}</NavLink>)}</nav>
      <LangToggle />
      <div className="user"><span>{localStorage.getItem("user")}<div className="muted">{t(ph ? "Pharmacist" : "Cashier")}</div></span><button onClick={logout}>{t("Sign out")}</button></div></aside>
    <main><Routes>
      {ph && <Route path="/" element={<Dashboard />} />}<Route path="/pos" element={<POS />} />
      <Route path="/medicines" element={<Medicines />} />
      <Route path="/sales" element={<Sales />} />
      <Route path="/customers" element={<People kind="customers" title="Customers" />} />
      {ph && <>
        <Route path="/purchases" element={<Purchases />} />
        <Route path="/suppliers" element={<People kind="suppliers" title="Suppliers" />} />
        <Route path="/reports" element={<Reports />} /><Route path="/users" element={<UsersPage />} /><Route path="/backup" element={<BackupPage />} /></>}
      <Route path="*" element={<Navigate to={home} />} />
    </Routes></main></div>);
}
