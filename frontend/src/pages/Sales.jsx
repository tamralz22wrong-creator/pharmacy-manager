import React, { useEffect, useState } from "react";
import { list, money } from "../api";
import Receipt from "./Receipt.jsx";

export default function Sales() {
  const today = new Date().toISOString().slice(0, 10);
  const [a, setA] = useState(today); const [b, setB] = useState(today); const [rows, setRows] = useState([]); const [sel, setSel] = useState(null);
  useEffect(() => { list(`/sales/?from=${a}&to=${b}`).then(setRows); }, [a, b]);
  return (<div><h1>Sales history</h1>
    <div className="toolbar"><label>From <input type="date" value={a} onChange={(e) => setA(e.target.value)} /></label>
      <label>To <input type="date" value={b} onChange={(e) => setB(e.target.value)} /></label></div>
    <div className="card"><table><thead><tr><th>#</th><th>Time</th><th>Customer</th><th>Cashier</th><th>Payment</th><th className="num">Total</th><th /></tr></thead>
      <tbody>{rows.map((s) => <tr key={s.id}><td>{s.id}</td><td>{new Date(s.created_at).toLocaleString()}</td><td>{s.customer_name || "Walk-in"}</td>
        <td>{s.cashier_name}</td><td>{s.payment_method}</td><td className="num">{money(s.total)}</td><td><button onClick={() => setSel(s)}>Receipt</button></td></tr>)}</tbody></table>
      {rows.length === 0 && <p className="muted">No sales in this period.</p>}</div>
    {sel && <Receipt sale={sel} onClose={() => setSel(null)} />}</div>);
}
