import React, { useEffect, useState } from "react";
import { list, money, dt } from "../api";
import { useT } from "../i18n.jsx";
import Receipt from "./Receipt.jsx";

export default function Sales() {
  const { t: T } = useT();
  const today = new Date().toISOString().slice(0, 10);
  const [a, setA] = useState(today); const [b, setB] = useState(today); const [rows, setRows] = useState([]); const [sel, setSel] = useState(null);
  useEffect(() => { list(`/sales/?from=${a}&to=${b}`).then(setRows); }, [a, b]);
  return (<div><h1>{T("Sales history")}</h1>
    <div className="toolbar"><label>{T("From")} <input type="date" value={a} onChange={(e) => setA(e.target.value)} /></label>
      <label>{T("To")} <input type="date" value={b} onChange={(e) => setB(e.target.value)} /></label></div>
    <div className="card"><table><thead><tr><th>#</th><th>{T("Time")}</th><th>{T("Customer")}</th><th>{T("Cashier name")}</th><th>{T("Payment")}</th><th className="num">{T("Total")}</th><th /></tr></thead>
      <tbody>{rows.map((s) => <tr key={s.id}><td>{s.id}</td><td>{dt(s.created_at)}</td><td>{s.customer_name || T("Walk-in")}</td>
        <td>{s.cashier_name}</td><td>{T(s.payment_method)}</td><td className="num">{money(s.total)}</td><td><button onClick={() => setSel(s)}>{T("Receipt")}</button></td></tr>)}</tbody></table>
      {rows.length === 0 && <p className="muted">{T("No sales in this period.")}</p>}</div>
    {sel && <Receipt sale={sel} onClose={() => setSel(null)} />}</div>);
}
