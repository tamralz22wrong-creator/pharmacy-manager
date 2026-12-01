import React, { useEffect, useState } from "react";
import { api, list, isPharmacist } from "../api";
import { useT } from "../i18n.jsx";

export default function People({ kind, title }) {
  const { t: T } = useT();
  const ph = isPharmacist();
  const [rows, setRows] = useState([]); const [edit, setEdit] = useState(null); const [err, setErr] = useState("");
  const extra = kind === "suppliers" ? "address" : "notes";
  const load = () => list(`/${kind}/`).then(setRows);
  useEffect(() => { load(); setEdit(null); }, [kind]);
  const save = async (e) => { e.preventDefault(); setErr("");
    try { await api(edit.id ? `/${kind}/${edit.id}/` : `/${kind}/`, { method: edit.id ? "PUT" : "POST", body: edit }); setEdit(null); load(); }
    catch (x) { setErr(x.message); } };
  const del = async (r) => { if (confirm(T("Delete {0}?", r.name))) { await api(`/${kind}/${r.id}/`, { method: "DELETE" }); load(); } };
  return (<div><h1>{T(title)}</h1>
    <div className="toolbar"><button className="primary" onClick={() => setEdit({ name: "", phone: "", [extra]: "" })}>+ {T("Add")}</button></div>
    <div className="card"><table><thead><tr><th>{T("Name")}</th><th>{T("Phone")}</th><th>{T(extra === "address" ? "Address" : "Notes")}</th><th /></tr></thead>
      <tbody>{rows.map((r) => <tr key={r.id}><td>{r.name}</td><td>{r.phone}</td><td>{r[extra]}</td>
        <td className="nowrap"><button onClick={() => setEdit(r)}>{T("Edit")}</button> {ph && <button className="ghost" onClick={() => del(r)}>{T("Delete")}</button>}</td></tr>)}</tbody></table></div>
    {edit && <div className="modal"><form className="card form" onSubmit={save}><h3>{T(edit.id ? "Edit" : "Add")}</h3>
      {["name", "phone", extra].map((k) => <label key={k}>{T(k)}<input required={k === "name"} value={edit[k] || ""} onChange={(e) => setEdit({ ...edit, [k]: e.target.value })} /></label>)}
      {err && <div className="error">{err}</div>}
      <div className="actions"><button type="button" onClick={() => setEdit(null)}>{T("Cancel")}</button><button className="primary">{T("Save")}</button></div></form></div>}
  </div>);
}
