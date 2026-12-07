import React from 'react'
import { useMoney, useT } from '../i18n.jsx'

export default function Receipt({ sale, settings }) {
  const { t, dateTime } = useT()
  const money = useMoney()
  if (!sale) return null
  const rows = sale.items || []
  return (
    <div className="receipt" id="receipt-print">
      <h4>{settings?.name_ar || 'صيدلية النور'}</h4>
      <div className="r-sub">{settings?.address || ''}</div>
      <div className="r-sub">{settings?.phone ? `ت: ${settings.phone}` : ''}</div>
      {settings?.tax_number && <div className="r-sub">رقم ضريبي: {settings.tax_number}</div>}
      <div className="r-line" />
      <div className="r-meta"><span>{sale.number}</span><span>{dateTime(sale.created_at)}</span></div>
      <div className="r-meta"><span>{t('receipt.cashier')}: {sale.cashier_name}</span>
        <span>{sale.customer_name || t('pos.walk_in')}</span></div>
      <div className="r-line" />
      <table>
        <thead><tr><th>الصنف</th><th style={{ textAlign: 'center' }}>كمية</th><th style={{ textAlign: 'end' }}>السعر</th></tr></thead>
        <tbody>
          {rows.map((item) => (
            <tr key={item.id}>
              <td>{item.name}</td>
              <td style={{ textAlign: 'center' }}>{item.quantity}</td>
              <td style={{ textAlign: 'end' }}>{money(item.line_total)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="r-line" />
      <div className="r-meta"><span>{t('pos.subtotal')}</span><span>{money(sale.subtotal)}</span></div>
      {Number(sale.discount) > 0 && (
        <div className="r-meta"><span>{t('receipt.discount')}</span><span>− {money(sale.discount)}</span></div>
      )}
      {Number(sale.tax) > 0 && (
        <div className="r-meta"><span>{t('receipt.tax')} {sale.tax_rate}%</span><span>{money(sale.tax)}</span></div>
      )}
      <div className="r-line" />
      <div className="r-total"><span>{t('receipt.total')}</span><span>{money(sale.total)}</span></div>
      <div className="r-meta"><span>{t('common.paid')}</span><span>{money(sale.paid)}</span></div>
      <div className="r-meta"><span>{t('pos.change')}</span><span>{money(sale.change)}</span></div>
      <div className="r-line" />
      <div className="r-foot">{settings?.receipt_footer_ar || t('receipt.thanks')}</div>
      <div className="r-foot">{sale.number} · {settings?.name_en || ''}</div>
    </div>
  )
}
