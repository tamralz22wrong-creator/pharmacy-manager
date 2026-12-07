import React, { useEffect, useState } from 'react'
import { api } from '../api.js'
import { useT } from '../i18n.jsx'
import { Button, Field, Icon, useToast } from '../components/ui.jsx'

export default function Settings() {
  const { t } = useT()
  const toast = useToast()
  const [form, setForm] = useState(null)

  useEffect(() => { api('/settings/').then(setForm) }, [])
  if (!form) return null
  const set = (key) => (event) => setForm({ ...form, [key]: event.target.value })
  const toggle = (key) => (event) => setForm({ ...form, [key]: event.target.checked })

  const save = async () => {
    try {
      const updated = await api('/settings/', { method: 'PATCH', body: form })
      setForm(updated)
      localStorage.setItem('pharmacyName', updated.name_ar)
      toast(t('settings.saved'))
    } catch (error) { toast(error.message, 'error') }
  }

  return (
    <div className="content">
      <div className="page-head">
        <div><h1>{t('settings.title')}</h1></div>
        <div className="actions">
          <Button variant="primary" icon="save" onClick={save}>{t('common.save')}</Button>
        </div>
      </div>

      <div className="grid-2 equal">
        <div className="card">
          <div className="card-head"><h3>{t('settings.pharmacy')}</h3></div>
          <div className="card-body">
            <div className="form-grid">
              <Field label="اسم الصيدلية (عربي)"><input className="input" value={form.name_ar} onChange={set('name_ar')} /></Field>
              <Field label="Pharmacy name (English)"><input className="input ltr" value={form.name_en} onChange={set('name_en')} /></Field>
              <Field label={t('common.phone')}><input className="input ltr" value={form.phone} onChange={set('phone')} /></Field>
              <Field label="الرقم الضريبي"><input className="input ltr" value={form.tax_number} onChange={set('tax_number')} /></Field>
              <Field label={t('common.address')} className="span-2">
                <input className="input" value={form.address} onChange={set('address')} /></Field>
              <Field label="العملة"><input className="input" value={form.currency} onChange={set('currency')} /></Field>
              <Field label={t('settings.vat')}><input className="input ltr" type="number" value={form.vat_rate} onChange={set('vat_rate')} /></Field>
            </div>
          </div>
        </div>

        <div className="card">
          <div className="card-head"><h3>{t('settings.alerts')}</h3></div>
          <div className="card-body">
            <div className="form-grid">
              <Field label={t('settings.expiry_days')}><input className="input ltr" type="number"
                value={form.expiry_warn_days} onChange={set('expiry_warn_days')} /></Field>
              <Field label={t('settings.low_default')}><input className="input ltr" type="number"
                value={form.low_stock_default} onChange={set('low_stock_default')} /></Field>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 16 }}>
              <label className="checkbox"><input type="checkbox" checked={form.low_stock_alerts}
                onChange={toggle('low_stock_alerts')} />تنبيهات النواقص</label>
              <label className="checkbox"><input type="checkbox" checked={form.expiry_alerts}
                onChange={toggle('expiry_alerts')} />تنبيهات الصلاحية</label>
            </div>
          </div>
        </div>

        <div className="card">
          <div className="card-head"><h3>{t('settings.policy')}</h3></div>
          <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <label className="checkbox"><input type="checkbox" checked={form.enforce_prescription}
              onChange={toggle('enforce_prescription')} />{t('settings.enforce_rx')}</label>
            <label className="checkbox"><input type="checkbox" checked={form.require_shift}
              onChange={toggle('require_shift')} />{t('settings.require_shift')}</label>
          </div>
        </div>

        <div className="card">
          <div className="card-head"><h3>{t('settings.receipt')}</h3></div>
          <div className="card-body">
            <div className="form-grid">
              <Field label={t('settings.width')}><input className="input ltr" type="number"
                value={form.receipt_width_mm} onChange={set('receipt_width_mm')} /></Field>
              <Field label={t('settings.footer')} className="span-2">
                <input className="input" value={form.receipt_footer_ar} onChange={set('receipt_footer_ar')} /></Field>
            </div>
            <div className="notice info" style={{ marginTop: 14 }}>
              <Icon name="printer" size={16} />
              <span>الطباعة تعمل مع أي طابعة حرارية 80mm أو طابعة عادية عبر نافذة الطباعة.</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
