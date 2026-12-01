import React, { useEffect, useState } from "react";
import { api, list, money, isPharmacist } from "../api";
import { useT } from "../i18n.jsx";

const empty = { name: "", generic_name: "", barcode: "", category: "", supplier: "", cost_price: 0, sell_price: 0, quantity: 0, min_quantity: 5, expiry_date: "", requires_prescription: false };

export default function Medicines() {
  const { t: T } = useT();
  const ph = isPharmacist();
  const [rows, setRows] = useState([]); const [q, setQ] = useState(""); const [f, setF] = useState("");
  const [sup, setSup] = useState([]); const [edit, setEdit] = useState(null); const [err, setErr] = useState("");
  const load = () => list(`/medicines/?q=${encodeURIComponent(q)}&filter=${f}`).then(setRows);
  useEffect(() => { const t = setTimeout(load, 200); return () => clearTimeout(t); }, [q, f]);
  useEffect(() => { if (ph) list("/suppliers/").then(setSup); }, []);
  const today = new Date().toISOString().slice(0, 10);
  const save = async (e) => {
    e.preventDefault(); setErr("");
    const b = { ...edit, supplier: edit.supplier || null, expiry_date: edit.expiry_date || null };
    delete b.supplier_name;
    try { await api(edit.id ? `/medicines/${edit.id}/` : "/medicines/", { method: edit.id ? "PUT" : "POST", body: b }); setEdit(null); load(); }
    catch (x) { setErr(x.message); }
  };
  const del = async (m) => { if (confirm(T("Delete {0}?", m.name))) { await api(`/medicines/${m.id}/`, { method: "DELETE" }); load(); } };
  const set = (k) => (e) => setEdit({ ...edit, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value });
  return (<div><h1>{T("Medicines")}</h1>
    <div className="toolbar"><input className="search" placeholder={T("Search name, generic, barcode, category")} value={q} onChange={(e) => setQ(e.target.value)} />
      <select value={f} onChange={(e) => setF(e.target.value)}><option value="">{T("All")}</option><option value="low">{T("Low stock")}</option><option value="expiring">{T("Expiring / expired")}</option></select>
      {ph && <button className="primary" onClick={() => setEdit({ ...empty })}>{T("+ Add medicine")}</button>}</div>
    <div className="card"><table><thead><tr><th>{T("Name")}</th><th>{T("Category")}</th><th>{T("Barcode")}</th><th>{T("Supplier")}</th>{ph && <th className="num">{T("Cost")}</th>}<th className="num">{T("Price")}</th><th className="num">{T("Qty")}</th><th>{T("Expiry")}</th><th /></tr></thead>
      <tbody>{rows.map((m) => <tr key={m.id}><td>{m.name}{m.requires_prescription && <span className="tag">Rx</span>}<div className="muted">{m.generic_name}</div></td>
        <td>{m.category}</td><td>{m.barcode}</td><td>{m.supplier_name}</td>{ph && <td className="num">{money(m.cost_price)}</td>}<td className="num">{money(m.sell_price)}</td>
        <td className={"num" + (m.quantity <= m.min_quantity ? " red" : "")}>{m.quantity}</td>
        <td className={m.expiry_date && m.expiry_date < today ? "red" : ""}>{m.expiry_date || ""}</td>
        <td className="nowrap">{ph && <><button onClick={() => setEdit({ ...m, supplier: m.supplier || "" })}>{T("Edit")}</button> <button className="ghost" onClick={() => del(m)}>{T("Delete")}</button></>}</td></tr>)}</tbody></table>
      {rows.length === 0 && <p className="muted">{T("No medicines found.")}</p>}</div>
    {edit && <div className="modal"><form className="card form" onSubmit={save}><h3>{T(edit.id ? "Edit medicine" : "Add medicine")}</h3>
      <label>{T("Name")}<input required value={edit.name} onChange={set("name")} /></label>
      <label>{T("Generic name")}<input value={edit.generic_name} onChange={set("generic_name")} /></label>
      <label>{T("Barcode")}<input dir="ltr" value={edit.barcode} onChange={set("barcode")} /></label>
      <label>{T("Category")}<input value={edit.category} onChange={set("category")} /></label>
      <label>{T("Supplier")}<select value={edit.supplier} onChange={set("supplier")}><option value="">{T("None")}</option>{sup.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
      <label>{T("Cost price")}<input type="number" step="0.01" value={edit.cost_price} onChange={set("cost_price")} /></label>
      <label>{T("Sell price")}<input type="number" step="0.01" value={edit.sell_price} onChange={set("sell_price")} /></label>
      <label>{T("Quantity")}<input type="number" value={edit.quantity} onChange={set("quantity")} /></label>
      <label>{T("Low-stock alert at")}<input type="number" value={edit.min_quantity} onChange={set("min_quantity")} /></label>
      <label>{T("Expiry date")}<input type="date" value={edit.expiry_date || ""} onChange={set("expiry_date")} /></label>
      <label className="check"><input type="checkbox" checked={edit.requires_prescription} onChange={set("requires_prescription")} /> {T("Requires prescription")}</label>
      {err && <div className="error">{err}</div>}
      <div className="actions"><button type="button" onClick={() => setEdit(null)}>{T("Cancel")}</button><button className="primary">{T("Save")}</button></div></form></div>}
  </div>);
}
