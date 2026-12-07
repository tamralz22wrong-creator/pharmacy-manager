import React, { useEffect, useState } from 'react'
import { api } from '../api.js'
import { useT } from '../i18n.jsx'
import { Badge, Empty, Icon, Pagination, useDebounced } from '../components/ui.jsx'

export default function Audit() {
  const { t, dateTime } = useT()
  const [query, setQuery] = useState('')
  const debounced = useDebounced(query)
  const [rows, setRows] = useState([])
  const [count, setCount] = useState(0)
  const [page, setPage] = useState(1)

  useEffect(() => {
    api('/reports/audit/', { params: { action: debounced, page, page_size: 30 } })
      .then((data) => { setRows(data.results || []); setCount(data.count || 0) })
  }, [debounced, page])

  return (
    <div className="content">
      <div className="page-head">
        <div><h1>{t('audit.title')}</h1><div className="sub">{count}</div></div>
      </div>
      <div className="toolbar">
        <div className="search">
          <span className="search-icon"><Icon name="search" size={16} /></span>
          <input className="input" value={query} placeholder={t('audit.action')}
            onChange={(e) => { setQuery(e.target.value); setPage(1) }} />
        </div>
      </div>
      <div className="card">
        <table className="tbl">
          <thead><tr><th>{t('common.date')}</th><th>{t('common.user')}</th><th>{t('audit.action')}</th>
            <th>{t('audit.entity')}</th><th>تفاصيل</th></tr></thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id}>
                <td className="muted">{dateTime(row.at)}</td>
                <td className="strong">{row.user}</td>
                <td><Badge tone="gray">{t(`audit.a.${row.action}`, row.action)}</Badge></td>
                <td className="muted">{row.entity} {row.entity_id}</td>
                <td className="muted ltr" style={{ fontSize: 11.5 }}>
                  {Object.entries(row.detail || {}).map(([k, v]) => `${k}=${v}`).join(' · ')}
                </td>
              </tr>
            ))}
            {!rows.length && <tr><td colSpan={5}><Empty title={t('common.empty')} /></td></tr>}
          </tbody>
        </table>
        <Pagination page={page} pageSize={30} count={count} onPage={setPage} />
      </div>
    </div>
  )
}
