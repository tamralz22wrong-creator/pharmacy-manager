import React from "react";
import { money } from "../api";
export default function Receipt({ sale, onClose }) {
  return (<div className="modal"><div className="card receipt" id="receipt">
    <h3 style={{ textAlign: "center" }}>℞ Pharmacy receipt #{sale.id}</h3>
    <div className="muted" style={{ textAlign: "center" }}>{new Date(sale.created_at).toLocaleString()}</div>
    <table><tbody>{sale.items.map((i) => <tr key={i.id}><td>{i.name} x{i.quantity}</td><td className="num">{money(i.line_total)}</td></tr>)}</tbody></table>
    {Number(sale.discount) > 0 && <div className="row between"><span>Discount</span><span>-{money(sale.discount)}</span></div>}
    <div className="row between"><b>Total</b><b>{money(sale.total)}</b></div>
    <div className="actions no-print"><button onClick={() => window.print()}>Print</button><button className="primary" onClick={onClose}>Close</button></div>
  </div></div>);
}
