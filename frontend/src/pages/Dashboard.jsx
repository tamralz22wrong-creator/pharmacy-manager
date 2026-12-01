import React, { useEffect, useState } from "react";
import { api, money } from "../api";
import { useT } from "../i18n.jsx";


export default function Dashboard() {
  const { t: T } = useT(); const [d, setD] = useState(null);
  useEffect(() => { api("/dashboard/").then(setD); }, []);
  if (!d) return <p>{T("Loading...")}</p>;
  const max = Math.max(1, ...d.chart.map((c) => c.total));
  const stats = [["Today's sales", d.today_sales], ["Today's revenue", money(d.today_revenue)], ["Today's profit", money(d.today_profit)],
    ["Medicines", d.medicines], ["Low stock", d.low_stock, d.low_stock > 0], ["Expiring (90 d)", d.expiring_soon, d.expiring_soon > 0],
    ["Expired", d.expired, d.expired > 0], ["Stock value (retail)", money(d.stock_retail)]];
  return (<div><h1>{T("Dashboard")}</h1>
    <div className="stats">{stats.map(([t, v, warn]) => <div key={t} className={"stat" + (warn ? " warn" : "")}><span>{T(t)}</span><b>{v}</b></div>)}</div>
    <div className="grid2">
      <div className="card"><h3>{T("Revenue, last 7 days")}</h3>
        <svg viewBox="0 0 350 160" className="chart">{d.chart.map((c, i) => { const h = (c.total / max) * 120;
          return <g key={c.date}><rect x={i * 50 + 8} y={130 - h} width="34" height={h} rx="4" fill="#0f9d8a" />
            <text x={i * 50 + 25} y="148" textAnchor="middle" fontSize="10" fill="#64748b">{c.date.slice(5)}</text>
            <text x={i * 50 + 25} y={125 - h} textAnchor="middle" fontSize="9" fill="#334155">{c.total ? Math.round(c.total) : ""}</text></g>; })}</svg></div>
      <div className="card"><h3>{T("Top sellers (30 days)")}</h3>
        {d.top.length === 0 ? <p className="muted">{T("No sales yet.")}</p> : <table><tbody>{d.top.map((t) => <tr key={t.name}><td>{t.name}</td><td className="num">{t.qty}</td></tr>)}</tbody></table>}</div>
    </div></div>);
}
