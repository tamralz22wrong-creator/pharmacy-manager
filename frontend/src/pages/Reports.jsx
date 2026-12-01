import React, { useEffect, useState } from "react";
import { api, money } from "../api";
import { useT } from "../i18n.jsx";

export default function Reports() {
  const { t: T } = useT();
  const today = new Date().toISOString().slice(0, 10);
  const [a, setA] = useState(today.slice(0, 8) + "01"); const [b, setB] = useState(today); const [r, setR] = useState(null);
  useEffect(() => { api(`/report/?from=${a}&to=${b}`).then(setR); }, [a, b]);
  return (<div><h1>{T("Reports")}</h1>
    <div className="toolbar"><label>{T("From")} <input type="date" value={a} onChange={(e) => setA(e.target.value)} /></label>
      <label>{T("To")} <input type="date" value={b} onChange={(e) => setB(e.target.value)} /></label>
      <button onClick={() => window.print()}>{T("Print")}</button></div>
    {r && <><div className="stats">{[["Sales", r.count], ["Revenue", money(r.revenue)], ["Discounts", money(r.discounts)], ["Profit", money(r.profit)]]
      .map(([t, v]) => <div className="stat" key={t}><span>{T(t)}</span><b>{v}</b></div>)}</div>
      <div className="card"><h3>{T("Top sellers")}</h3><table><thead><tr><th>{T("Medicine")}</th><th className="num">{T("Qty")}</th><th className="num">{T("Revenue")}</th></tr></thead>
        <tbody>{r.top.map((t) => <tr key={t.name}><td>{t.name}</td><td className="num">{t.qty}</td><td className="num">{money(t.revenue)}</td></tr>)}</tbody></table></div></>}</div>);
}
