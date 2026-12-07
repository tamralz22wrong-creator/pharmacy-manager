import React, { useEffect, useRef, useState } from 'react'
import { api, downloadFile } from '../api.js'
import { useT } from '../i18n.jsx'
import { Badge, Button, Empty, Icon, useToast } from '../components/ui.jsx'

export default function Backup() {
  const { t, dateTime } = useT()
  const toast = useToast()
  const [info, setInfo] = useState(null)
  const [busy, setBusy] = useState(false)
  const fileRef = useRef(null)

  const load = () => api('/backup/info/').then(setInfo).catch((e) => toast(e.message, 'error'))
  useEffect(load, [])

  const runBackup = async () => {
    setBusy(true)
    try { await api('/backup/run/', { method: 'POST' }); toast(t('common.saved')); load() }
    catch (error) { toast(error.message, 'error') } finally { setBusy(false) }
  }

  const restore = async (file) => {
    if (!file) return
    const form = new FormData()
    form.append('file', file)
    setBusy(true)
    try {
      const result = await api('/backup/restore/', { method: 'POST', form })
      toast(result.detail || t('common.saved'))
      load()
    } catch (error) { toast(error.message, 'error') } finally { setBusy(false) }
  }

  return (
    <div className="content">
      <div className="page-head">
        <div><h1>{t('backup.title')}</h1>
          <div className="sub">v{info?.app_version || '2.0'} · {t('backup.auto')}</div></div>
        <div className="actions">
          <Button variant="secondary" icon="download" onClick={() => downloadFile('/backup/download/')}>
            {t('backup.download')}
          </Button>
          <Button variant="primary" icon="database" disabled={busy} onClick={runBackup}>
            {t('backup.run')}
          </Button>
        </div>
      </div>

      <div className="grid-2 equal">
        <div className="card">
          <div className="card-head"><h3>{t('backup.restore')}</h3></div>
          <div className="card-body">
            <div className="notice warn" style={{ marginBottom: 12 }}>
              <Icon name="alert" size={16} />
              <span>{t('backup.restore_hint')}</span>
            </div>
            <input ref={fileRef} type="file" accept=".zip,.sqlite3,.db" style={{ display: 'none' }}
              onChange={(e) => restore(e.target.files?.[0])} />
            <Button variant="secondary" icon="upload" onClick={() => fileRef.current?.click()} disabled={busy}>
              {t('backup.restore')}
            </Button>
            {info && (
              <div className="stat-row" style={{ marginTop: 18 }}>
                {Object.entries(info.counts || {}).map(([key, value]) => (
                  <div className="stat" key={key}><div className="l">{t(`count.${key}`, key)}</div><div className="v">{value}</div></div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="card">
          <div className="card-head"><h3>{t('backup.exports')}</h3></div>
          <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {[['/export/medicines/', 'backup.export_medicines'], ['/export/sales/', 'backup.export_sales'],
              ['/export/customers/', 'backup.export_customers'], ['/export/expiry/', 'backup.export_expiry']]
              .map(([path, key]) => (
              <Button key={path} variant="secondary" icon="download" onClick={() => downloadFile(path)}>
                {t(key)}
              </Button>
            ))}
            <p style={{ fontSize: 11.5, color: 'var(--muted)', marginTop: 6 }}>
              ملفات CSV بترميز UTF-8 تفتح مباشرة في Excel بالعربي.
            </p>
          </div>
        </div>
      </div>

      <div className="card" style={{ marginTop: 14 }}>
        <div className="card-head"><h3>{t('backup.list')}</h3>
          <div className="actions"><Badge tone="gray">{info?.backups?.length || 0}</Badge></div></div>
        <table className="tbl">
          <thead><tr><th>{t('common.name')}</th><th>{t('common.date')}</th><th className="end">{t('backup.size')}</th>
            <th className="end">البيانات</th></tr></thead>
          <tbody>
            {(info?.backups || []).map((row) => (
              <tr key={row.name}>
                <td className="strong ltr">{row.name}</td>
                <td className="muted">{dateTime(row.created_at)}</td>
                <td className="end num">{(row.size / 1024).toFixed(0)} KB</td>
                <td className="end muted">{row.counts ? `${row.counts.sales} فاتورة · ${row.counts.medicines} دواء` : '—'}</td>
              </tr>
            ))}
            {!info?.backups?.length && <tr><td colSpan={4}><Empty title={t('common.empty')} /></td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  )
}
