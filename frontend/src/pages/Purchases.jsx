import React, { useEffect, useState } from "react";
import { api, list, money, dt } from "../api";
import { useT } from "../i18n.jsx";

export default function Purchases() {
  const { t: T } = useT();
  const [rows, setRows] = useState([]); const [meds, setMeds] = useState([]); const [sup, setSup] = useState([]);
  const [supplier, setSupplier] = useState(""); const [inv, setInv] = useState(""); const [lines, setLines] = useState([]); const [err, setErr] = useState("");
  const load = () => { list("/purchases/").then(setRows); list("/medicines/").then(setMeds); };
  useEffect(() => { load(); list("/suppliers/").then(setSup); }, []);
  const addLine = () => setLines([...lines, { medicine: "", quantity: 1, unit_cost: 0, expiry_date: "" }]);
  const upd = (i, k, v) => setLines(lines.map((l, j) => (j === i ? { ...l, [k]: v, ...(k === "medicine" ? { unit_cost: meds.find((m) => m.id == v)?.cost_price ?? 0 } : {}) } : l)));
  const save = async () => { setErr("");
    try { await api("/purchases/", { method: "POST", body: { supplier: supplier || null, invoice_no: inv,
        items: lines.map((l) => ({ medicine: Number(l.medicine), quantity: Number(l.quantity), unit_cost: Number(l.unit_cost), expiry_date: l.expiry_date || null })) } });
      setLines([]); setInv(""); load(); } catch (e) { setErr(e.message); } };
  return (<div><h1>{T("Purchases (receive stock)")}</h1>
    <div className="card"><div className="row"><label>{T("Supplier")}<select value={supplier} onChange={(e) => setSupplier(e.target.value)}><option value="">{T("None")}</option>
      {sup.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
      <label>{T("Invoice no.")}<input value={inv} onChange={(e) => setInv(e.target.value)} /></label></div>
      <table><thead><tr><th>{T("Medicine")}</th><th>{T("Qty")}</th><th>{T("Unit cost")}</th><th>{T("New expiry")}</th><th /></tr></thead><tbody>
        {lines.map((l, i) => <tr key={i}><td><select value={l.medicine} onChange={(e) => upd(i, "medicine", e.target.value)}><option value="">{T("Select...")}</option>
          {meds.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</select></td>
          <td><input className="qty" type="number" min="1" value={l.quantity} onChange={(e) => upd(i, "quantity", e.target.value)} /></td>
          <td><input className="qty" type="number" step="0.01" value={l.unit_cost} onChange={(e) => upd(i, "unit_cost", e.target.value)} /></td>
          <td><input type="date" value={l.expiry_date} onChange={(e) => upd(i, "expiry_date", e.target.value)} /></td>
          <td><button className="ghost" onClick={() => setLines(lines.filter((_, j) => j !== i))}>✕</button></td></tr>)}</tbody></table>
      {err && <div className="error">{err}</div>}
      <div className="actions"><button onClick={addLine}>{T("+ Add line")}</button>
        <button className="primary" disabled={!lines.length || lines.some((l) => !l.medicine)} onClick={save}>{T("Receive stock")}</button></div></div>
    <h2>{T("History")}</h2><div className="card"><table><thead><tr><th>#</th><th>{T("Date")}</th><th>{T("Supplier")}</th><th>{T("Invoice")}</th><th>{T("Items")}</th><th className="num">{T("Total")}</th></tr></thead>
      <tbody>{rows.map((p) => <tr key={p.id}><td>{p.id}</td><td>{dt(p.created_at)}</td><td>{p.supplier_name}</td><td>{p.invoice_no}</td>
        <td>{p.items.map((i) => `${i.name} x${i.quantity}`).join(", ")}</td><td className="num">{money(p.total)}</td></tr>)}</tbody></table></div></div>);
}
