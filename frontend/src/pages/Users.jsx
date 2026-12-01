import React, { useEffect, useState } from "react";
import { api, list } from "../api";
import { useT } from "../i18n.jsx";

export default function UsersPage() {
  const { t: T } = useT();
  const [rows, setRows] = useState([]); const [edit, setEdit] = useState(null); const [err, setErr] = useState("");
  const load = () => list("/users/").then(setRows);
  useEffect(() => { load(); }, []);
  const me = localStorage.getItem("user");
  const save = async (e) => { e.preventDefault(); setErr("");
    try { await api(edit.id ? `/users/${edit.id}/` : "/users/", { method: edit.id ? "PUT" : "POST", body: edit }); setEdit(null); load(); }
    catch (x) { setErr(x.message); } };
  const del = async (u) => { if (confirm(T("Delete {0}?", u.username))) { try { await api(`/users/${u.id}/`, { method: "DELETE" }); load(); } catch (x) { alert(x.message); } } };
  return (<div><h1>{T("Users")}</h1>
    <div className="toolbar"><button className="primary" onClick={() => setEdit({ username: "", password: "", role: "cashier" })}>{T("+ Add user")}</button></div>
    <p className="muted">{T("Cashier: sell, view medicines and customers. Pharmacist: everything.")}</p>
    <div className="card"><table><thead><tr><th>{T("Username")}</th><th>{T("Role")}</th><th /></tr></thead>
      <tbody>{rows.map((u) => <tr key={u.id}><td dir="ltr" style={{ textAlign: "start" }}>{u.username}{u.username === me && <span className="tag">{T("You")}</span>}</td><td>{T(u.role === "pharmacist" ? "Pharmacist" : "Cashier")}</td>
        <td className="nowrap"><button onClick={() => setEdit({ ...u, password: "" })}>{T("Edit")}</button> {u.username !== me && <button className="ghost" onClick={() => del(u)}>{T("Delete")}</button>}</td></tr>)}</tbody></table></div>
    {edit && <div className="modal"><form className="card form" onSubmit={save}><h3>{T(edit.id ? "Edit" : "+ Add user")}</h3>
      <label>{T("Username")}<input dir="ltr" required disabled={!!edit.id} value={edit.username} onChange={(e) => setEdit({ ...edit, username: e.target.value })} /></label>
      <label>{edit.id ? T("New password") : T("Password")}<input dir="ltr" type="password" required={!edit.id} placeholder={edit.id ? T("Leave empty to keep") : ""} value={edit.password} onChange={(e) => setEdit({ ...edit, password: e.target.value })} /></label>
      <label>{T("Role")}<select disabled={edit.username === me} value={edit.role} onChange={(e) => setEdit({ ...edit, role: e.target.value })}>
        <option value="cashier">{T("Cashier")}</option><option value="pharmacist">{T("Pharmacist")}</option></select></label>
      {err && <div className="error">{err}</div>}
      <div className="actions"><button type="button" onClick={() => setEdit(null)}>{T("Cancel")}</button><button className="primary">{T("Save")}</button></div></form></div>}
  </div>);
}
