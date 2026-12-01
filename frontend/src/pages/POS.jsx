import React, { useEffect, useRef, useState } from "react";
import { api, list, money } from "../api";
import Receipt from "./Receipt.jsx";
import { useT } from "../i18n.jsx";

export default function POS() {
  const { t: T } = useT();
  const [q, setQ] = useState(""); const [meds, setMeds] = useState([]); const [cart, setCart] = useState([]);
  const [customers, setCustomers] = useState([]); const [cust, setCust] = useState(""); const [disc, setDisc] = useState(0);
  const [pay, setPay] = useState("cash"); const [err, setErr] = useState(""); const [receipt, setReceipt] = useState(null);
  const ref = useRef();
  const load = () => list("/medicines/?q=" + encodeURIComponent(q)).then(setMeds);
  useEffect(() => { const t = setTimeout(load, 200); return () => clearTimeout(t); }, [q]);
  useEffect(() => { list("/customers/").then(setCustomers); }, []);

  const add = (m) => {
    setErr("");
    const today = new Date().toISOString().slice(0, 10);
    if (m.expiry_date && m.expiry_date < today) return setErr(T("{0} is expired and cannot be sold.", m.name));
    setCart((c) => { const i = c.findIndex((x) => x.id === m.id);
      if (i >= 0) { if (c[i].qty >= m.quantity) { setErr(T("Not enough stock.")); return c; } const n = [...c]; n[i] = { ...n[i], qty: n[i].qty + 1 }; return n; }
      if (m.quantity < 1) { setErr(T("{0} is out of stock.", m.name)); return c; }
      return [...c, { ...m, qty: 1 }]; });
  };
  const onEnter = (e) => { if (e.key !== "Enter") return; const hit = meds.find((m) => m.barcode === q.trim()) || (meds.length === 1 ? meds[0] : null);
    if (hit) { add(hit); setQ(""); } };
  const setQty = (id, v) => setCart((c) => c.map((x) => (x.id === id ? { ...x, qty: Math.max(1, Math.min(x.quantity, Number(v) || 1)) } : x)));
  const subtotal = cart.reduce((s, x) => s + x.qty * Number(x.sell_price), 0);
  const total = Math.max(0, subtotal - Number(disc || 0));
  const checkout = async () => {
    setErr("");
    try { const s = await api("/sales/", { method: "POST", body: { customer: cust || null, discount: Number(disc || 0), payment_method: pay,
        items: cart.map((x) => ({ medicine: x.id, quantity: x.qty })) } });
      setReceipt(s); setCart([]); setDisc(0); setCust(""); load(); ref.current?.focus(); }
    catch (e) { setErr(e.message); }
  };
  return (<div><h1>{T("Point of sale")}</h1>
    {receipt && <Receipt sale={receipt} onClose={() => setReceipt(null)} />}
    <div className="grid2 pos">
      <div className="card"><input ref={ref} autoFocus className="search" placeholder={T("Scan barcode or search name, then Enter")} value={q}
          onChange={(e) => setQ(e.target.value)} onKeyDown={onEnter} />
        <div className="scroll"><table><thead><tr><th>{T("Name")}</th><th className="num">{T("Price")}</th><th className="num">{T("Stock")}</th><th /></tr></thead>
          <tbody>{meds.map((m) => <tr key={m.id}><td>{m.name}{m.requires_prescription && <span className="tag">Rx</span>}<div className="muted">{m.generic_name}</div></td>
            <td className="num">{money(m.sell_price)}</td><td className={"num" + (m.quantity <= m.min_quantity ? " red" : "")}>{m.quantity}</td>
            <td><button onClick={() => add(m)}>{T("Add")}</button></td></tr>)}</tbody></table></div></div>
      <div className="card"><h3>{T("Current sale")}</h3>
        <table><thead><tr><th>{T("Item")}</th><th>{T("Qty")}</th><th className="num">{T("Line")}</th><th /></tr></thead><tbody>
          {cart.map((x) => <tr key={x.id}><td>{x.name}</td><td><input className="qty" type="number" value={x.qty} onChange={(e) => setQty(x.id, e.target.value)} /></td>
            <td className="num">{money(x.qty * x.sell_price)}</td><td><button className="ghost" onClick={() => setCart(cart.filter((c) => c.id !== x.id))}>✕</button></td></tr>)}</tbody></table>
        {cart.length === 0 && <p className="muted">{T("Cart is empty.")}</p>}
        <div className="row"><label>{T("Customer")}<select value={cust} onChange={(e) => setCust(e.target.value)}><option value="">{T("Walk-in")}</option>
          {customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
          <label>{T("Payment")}<select value={pay} onChange={(e) => setPay(e.target.value)}><option value="cash">{T("Cash")}</option><option value="card">{T("Card")}</option></select></label>
          <label>{T("Discount")}<input type="number" min="0" value={disc} onChange={(e) => setDisc(e.target.value)} /></label></div>
        <div className="total">{T("Total")} <b>{money(total)}</b></div>
        {err && <div className="error">{err}</div>}
        <button className="primary wide" disabled={!cart.length} onClick={checkout}>{T("Complete sale")}</button></div>
    </div></div>);
}
