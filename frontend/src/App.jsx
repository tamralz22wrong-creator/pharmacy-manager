import React, { useState } from "react";
import { NavLink, Navigate, Route, Routes } from "react-router-dom";
import { api } from "./api";
import Dashboard from "./pages/Dashboard.jsx";
import POS from "./pages/POS.jsx";
import Medicines from "./pages/Medicines.jsx";
import People from "./pages/People.jsx";
import Sales from "./pages/Sales.jsx";
import Purchases from "./pages/Purchases.jsx";
import Reports from "./pages/Reports.jsx";

function Login({ onDone }) {
  const [u, setU] = useState(""); const [p, setP] = useState(""); const [err, setErr] = useState("");
  const submit = async (e) => {
    e.preventDefault(); setErr("");
    try { const r = await api("/auth/login/", { method: "POST", body: { username: u, password: p } });
      localStorage.setItem("token", r.token); localStorage.setItem("user", r.username); onDone(); }
    catch (x) { setErr(x.message); }
  };
  return (<div className="login"><form className="card" onSubmit={submit}>
    <div className="logo big">℞ Pharmacy Manager</div>
    <label>Username<input value={u} onChange={(e) => setU(e.target.value)} autoFocus /></label>
    <label>Password<input type="password" value={p} onChange={(e) => setP(e.target.value)} /></label>
    {err && <div className="error">{err}</div>}
    <button className="primary">Sign in</button></form></div>);
}

const links = [["/", "Dashboard"], ["/pos", "Point of sale"], ["/medicines", "Medicines"], ["/purchases", "Purchases"],
  ["/sales", "Sales history"], ["/suppliers", "Suppliers"], ["/customers", "Customers"], ["/reports", "Reports"]];

export default function App() {
  const [authed, setAuthed] = useState(!!localStorage.getItem("token"));
  if (!authed) return <Login onDone={() => setAuthed(true)} />;
  const logout = () => { localStorage.clear(); setAuthed(false); };
  return (<div className="layout">
    <aside><div className="logo">℞ Pharmacy</div>
      <nav>{links.map(([to, t]) => <NavLink key={to} to={to} end={to === "/"}>{t}</NavLink>)}</nav>
      <div className="user">{localStorage.getItem("user")}<button onClick={logout}>Sign out</button></div></aside>
    <main><Routes>
      <Route path="/" element={<Dashboard />} /><Route path="/pos" element={<POS />} />
      <Route path="/medicines" element={<Medicines />} /><Route path="/purchases" element={<Purchases />} />
      <Route path="/sales" element={<Sales />} />
      <Route path="/suppliers" element={<People kind="suppliers" title="Suppliers" />} />
      <Route path="/customers" element={<People kind="customers" title="Customers" />} />
      <Route path="/reports" element={<Reports />} /><Route path="*" element={<Navigate to="/" />} />
    </Routes></main></div>);
}
