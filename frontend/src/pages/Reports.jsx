import React, { useEffect, useState } from "react";
import { api, money } from "../api";

export default function Reports() {
  const today = new Date().toISOString().slice(0, 10);
  const [a, setA] = useState(today.slice(0, 8) + "01"); const [b, setB] = useState(today); const [r, setR] = useState(null);
  useEffect(() => { api(`/report/?from=${a}&to=${b}`).then(setR); }, [a, b]);
  return (<div><h1>Reports</h1>
    <div className="toolbar"><label>From <input type="date" value={a} onChange={(e) => setA(e.target.value)} /></label>
      <label>To <input type="date" value={b} onChange={(e) => setB(e.target.value)} /></label>
      <button onClick={() => window.print()}>Print</button></div>
    {r && <><div className="stats">{[["Sales", r.count], ["Revenue", money(r.revenue)], ["Discounts", money(r.discounts)], ["Profit", money(r.profit)]]
      .map(([t, v]) => <div className="stat" key={t}><span>{t}</span><b>{v}</b></div>)}</div>
      <div className="card"><h3>Top sellers</h3><table><thead><tr><th>Medicine</th><th className="num">Qty</th><th className="num">Revenue</th></tr></thead>
        <tbody>{r.top.map((t) => <tr key={t.name}><td>{t.name}</td><td className="num">{t.qty}</td><td className="num">{money(t.revenue)}</td></tr>)}</tbody></table></div></>}</div>);
}
