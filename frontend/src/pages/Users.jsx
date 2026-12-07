import React, { useEffect, useState } from 'react'
import { api } from '../api.js'
import { useT } from '../i18n.jsx'
import { Badge, Button, Empty, Field, Icon, Modal, Select, useToast } from '../components/ui.jsx'

export default function Users() {
  const { t, date } = useT()
  const toast = useToast()
  const [rows, setRows] = useState([])
  const [editing, setEditing] = useState(null)
  const [resetting, setResetting] = useState(null)
  const [password, setPassword] = useState('')

  const load = () => api('/users/').then((data) => setRows(data.results || []))
  useEffect(load, [])

  const save = async (form) => {
    try {
      if (form.id) await api(`/users/${form.id}/`, { method: 'PATCH', body: form })
      else await api('/users/', { method: 'POST', body: form })
      setEditing(null); load(); toast(t('common.saved'))
    } catch (error) { toast(error.message, 'error') }
  }

  return (
    <div className="content">
      <div className="page-head">
        <div><h1>{t('users.title')}</h1><div className="sub">{rows.length}</div></div>
        <div className="actions">
          <Button variant="primary" icon="plus" onClick={() => setEditing({ role: 'cashier', is_active: true })}>
            {t('users.add')}
          </Button>
        </div>
      </div>
      <div className="card">
        <table className="tbl">
          <thead><tr><th>{t('common.name')}</th><th className="hide-sm">{t('common.username')}</th><th>{t('common.role')}</th>
            <th>{t('common.phone')}</th><th>{t('common.status')}</th><th /></tr></thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id}>
                <td className="strong">{row.display_name}</td>
                <td className="muted ltr hide-sm">{row.username}</td>
                <td><Badge tone={row.role === 'pharmacist' ? 'green' : 'blue'}>{t(`role.${row.role}`)}</Badge></td>
                <td className="num muted">{row.phone || '—'}</td>
                <td>{row.is_active ? <Badge tone="green">نشط</Badge> : <Badge tone="red">موقوف</Badge>}</td>
                <td className="end">
                  <Button size="sm" variant="ghost" icon="edit" onClick={() => setEditing({ ...row })} />
                  <Button size="sm" variant="ghost" icon="shield" onClick={() => setResetting(row)} />
                  <Button size="sm" variant="ghost" icon={row.is_active ? 'x' : 'check'}
                    onClick={async () => {
                      await api(`/users/${row.id}/toggle-active/`, { method: 'POST' })
                      load()
                    }} />
                </td>
              </tr>
            ))}
            {!rows.length && <tr><td colSpan={6}><Empty title={t('common.empty')} /></td></tr>}
          </tbody>
        </table>
      </div>

      {editing && (
        <Modal title={editing.id ? t('common.edit') : t('users.add')} onClose={() => setEditing(null)} width="narrow"
          footer={<>
            <Button variant="ghost" onClick={() => setEditing(null)}>{t('common.cancel')}</Button>
            <Button variant="primary" onClick={() => save(editing)}>{t('common.save')}</Button>
          </>}>
          <div className="form-grid">
            <Field label={t('common.username')}><input className="input ltr" value={editing.username || ''}
              onChange={(e) => setEditing({ ...editing, username: e.target.value })} /></Field>
            <Field label={t('common.phone')}><input className="input ltr" value={editing.phone || ''}
              onChange={(e) => setEditing({ ...editing, phone: e.target.value })} /></Field>
            <Field label="الاسم الأول"><input className="input" value={editing.first_name || ''}
              onChange={(e) => setEditing({ ...editing, first_name: e.target.value })} /></Field>
            <Field label="اسم العائلة"><input className="input" value={editing.last_name || ''}
              onChange={(e) => setEditing({ ...editing, last_name: e.target.value })} /></Field>
            <Field label={t('common.role')}>
              <Select value={editing.role} onChange={(e) => setEditing({ ...editing, role: e.target.value })}>
                <option value="pharmacist">{t('role.pharmacist')}</option>
                <option value="cashier">{t('role.cashier')}</option>
              </Select>
            </Field>
            <Field label={t('common.password')} hint={editing.id ? 'اتركها فارغة للإبقاء عليها' : undefined}>
              <input className="input ltr" type="password" value={editing.password || ''}
                onChange={(e) => setEditing({ ...editing, password: e.target.value })} />
            </Field>
          </div>
        </Modal>
      )}

      {resetting && (
        <Modal title={`${t('users.reset')} · ${resetting.display_name}`} onClose={() => setResetting(null)}
          width="narrow"
          footer={<>
            <Button variant="ghost" onClick={() => setResetting(null)}>{t('common.cancel')}</Button>
            <Button variant="primary" onClick={async () => {
              try {
                await api(`/users/${resetting.id}/set-password/`, { method: 'POST', body: { password } })
                setResetting(null); setPassword(''); toast(t('common.saved'))
              } catch (error) { toast(error.message, 'error') }
            }}>{t('common.save')}</Button>
          </>}>
          <Field label={t('users.new_password')}>
            <input className="input ltr" type="password" value={password}
              onChange={(e) => setPassword(e.target.value)} />
          </Field>
        </Modal>
      )}
    </div>
  )
}
