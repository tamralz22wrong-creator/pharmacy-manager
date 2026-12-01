import React, { useEffect, useState } from "react";
import { api, download } from "../api";
import { useT } from "../i18n.jsx";

export default function BackupPage() {
  const { t: T } = useT();
  const [info, setInfo] = useState(null); const [err, setErr] = useState("");
  useEffect(() => { api("/backup/info/").then(setInfo).catch((e) => setErr(e.message)); }, []);
  const stamp = new Date().toISOString().slice(0, 10);
  const go = (path, name) => download(path, name).catch((e) => setErr(e.message));
  return (<div><h1>{T("Backup")}</h1>
    <div className="card"><p>{T("Backup includes all medicines, sales, purchases and users. Keep the file on a USB drive or another PC.")}</p>
      <div className="actions" style={{ justifyContent: "flex-start" }}>
        <button className="primary" onClick={() => go("/backup/", `pharmacy-backup-${stamp}.sqlite3`)}>{T("Download backup")}</button>
        <button onClick={() => go("/export/medicines/", `medicines-${stamp}.csv`)}>{T("Export medicines (CSV)")}</button>
        <button onClick={() => go("/export/sales/", `sales-${stamp}.csv`)}>{T("Export sales (CSV)")}</button></div>
      {err && <div className="error">{err}</div>}</div>
    <div className="card"><h3>{T("Saved automatically")}</h3><p className="muted">{T("Backups are also saved automatically each time the app starts.")}</p>
      {info && <ul dir="ltr" style={{ textAlign: "start" }}>{info.files.map((f) => <li key={f.name}>{f.name} ({Math.round(f.size / 1024)} KB)</li>)}</ul>}</div>
    <div className="card"><h3>{T("Restore")}</h3><p className="muted">{T("To restore: close the app, replace backend/db.sqlite3 with the backup file, and start again.")}</p></div>
  </div>);
}
