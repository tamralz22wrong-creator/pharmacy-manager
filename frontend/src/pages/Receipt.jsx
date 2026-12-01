import React from "react";
import { money, dt } from "../api";
import { useT } from "../i18n.jsx";
export default function Receipt({ sale, onClose }) {
  const { t: T } = useT();
  return (<div className="modal"><div className="card receipt" id="receipt">
    <h3 style={{ textAlign: "center" }}>℞ {T("Pharmacy receipt")} #{sale.id}</h3>
    <div className="muted" style={{ textAlign: "center" }}>{dt(sale.created_at)}</div>
    {sale.cashier_name && <div className="muted" style={{ textAlign: "center" }}>{T("Cashier name")}: {sale.cashier_name}</div>}
    <table><tbody>{sale.items.map((i) => <tr key={i.id}><td>{i.name} x{i.quantity}</td><td className="num">{money(i.line_total)}</td></tr>)}</tbody></table>
    {Number(sale.discount) > 0 && <div className="row between"><span>{T("Discount")}</span><span dir="ltr">-{money(sale.discount)}</span></div>}
    <div className="row between"><b>{T("Total")}</b><b>{money(sale.total)}</b></div>
    <div className="muted" style={{ textAlign: "center" }}>{T("Thank you")}</div>
    <div className="actions no-print"><button onClick={() => window.print()}>{T("Print")}</button><button className="primary" onClick={onClose}>{T("Close")}</button></div>
  </div></div>);
}
