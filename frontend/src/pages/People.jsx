import React, { useEffect, useState } from 'react'
import { api } from '../api.js'
import { useMoney, useT } from '../i18n.jsx'
import { Button, Empty, Field, Icon, Modal, Pagination, useDebounced, useToast } from '../components/ui.jsx'

export default function People({ kind }) {
  const isSupplier = kind === 'suppliers'
  const { t, date } = useT()
  const money = useMoney()
  const toast = useToast()
  const [query, setQuery] = useState('')
  const debounced = useDebounced(query)
  const [rows, setRows] = useState([])
  const [count, setCount] = useState(0)
  const [page, setPage] = useState(1)
  const [editing, setEditing] = useState(null)

  const load = () => {
    api(`/${kind}/`, { params: { q: debounced, page, page_size: 25 } })
      .then((data) => { setRows(data.results || []); setCount(data.count || 0) })
  }
  useEffect(load, [debounced, page])

  const fields = isSupplier
    ? [['name', t('common.name')], ['phone', t('common.phone')], ['contact_person', t('sup.contact')],
       ['address', t('common.address')], ['notes', t('common.notes')]]
    : [['name', t('common.name')], ['phone', t('common.phone')], ['address', t('common.address')],
       ['notes', t('common.notes')]]

  const save = async (form) => {
    try {
      if (form.id) await api(`/${kind}/${form.id}/`, { method: 'PATCH', body: form })
      else await api(`/${kind}/`, { method: 'POST', body: form })
      setEditing(null); load(); toast(t('common.saved'))
    } catch (error) { toast(error.message, 'error') }
  }

  return (
    <div className="content">
      <div className="page-head">
        <div><h1>{t(isSupplier ? 'sup.title' : 'cus.title')}</h1>
          <div className="sub">{count}</div></div>
        <div className="actions">
          <Button variant="primary" icon="plus" onClick={() => setEditing({})}>
            {t(isSupplier ? 'sup.add' : 'cus.add')}
          </Button>
        </div>
      </div>
      <div className="toolbar">
        <div className="search">
          <span className="search-icon"><Icon name="search" size={16} /></span>
          <input className="input" value={query} placeholder={t('common.search')}
            onChange={(e) => { setQuery(e.target.value); setPage(1) }} />
        </div>
      </div>
      <div className="card">
        <div className="table-wrap">
          <table className="tbl">
            <thead>
              <tr><th>{t('common.name')}</th><th>{t('common.phone')}</th>
                {isSupplier ? <th>{t('sup.contact')}</th> : <th className="end">{t('cus.visits')}</th>}
                {isSupplier ? <th className="end">{t('sup.purchases')}</th> : <th className="end">{t('cus.spent')}</th>}
                {isSupplier ? <th className="end">{t('common.balance')}</th> : <th>{t('cus.last_visit')}</th>}
                <th /></tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id}>
                  <td className="strong">{row.name}</td>
                  <td className="num muted">{row.phone || '—'}</td>
                  {isSupplier ? <td className="muted">{row.contact_person || '—'}</td>
                    : <td className="end num">{row.visits}</td>}
                  {isSupplier ? <td className="end money">{money(row.purchases_total)}</td>
                    : <td className="end money">{money(row.spent)}</td>}
                  {isSupplier ? <td className="end money">{money(row.balance)}</td>
                    : <td className="muted">{row.last_visit ? date(row.last_visit) : '—'}</td>}
                  <td className="end">
                    <Button size="sm" variant="ghost" icon="edit" onClick={() => setEditing({ ...row })} />
                  </td>
                </tr>
              ))}
              {!rows.length && <tr><td colSpan={6}><Empty title={t('common.empty')} /></td></tr>}
            </tbody>
          </table>
        </div>
        <Pagination page={page} pageSize={25} count={count} onPage={setPage} />
      </div>

      {editing && (
        <Modal title={editing.id ? t('common.edit') : t(isSupplier ? 'sup.add' : 'cus.add')}
          onClose={() => setEditing(null)} width="narrow"
          footer={<>
            <Button variant="ghost" onClick={() => setEditing(null)}>{t('common.cancel')}</Button>
            <Button variant="primary" onClick={() => save(editing)}>{t('common.save')}</Button>
          </>}>
          <div className="form-grid">
            {fields.map(([key, label]) => (
              <Field key={key} label={label} className={key === 'name' || key === 'address' ? 'span-2' : ''}>
                <input className="input" value={editing[key] || ''}
                  onChange={(e) => setEditing({ ...editing, [key]: e.target.value })} />
              </Field>
            ))}
          </div>
        </Modal>
      )}
    </div>
  )
}
