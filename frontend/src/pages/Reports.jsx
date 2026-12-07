import React, { useEffect, useState } from 'react'
import { api, downloadFile } from '../api.js'
import { useMoney, useT } from '../i18n.jsx'
import { Badge, Button, Empty, Icon, useToast } from '../components/ui.jsx'

const TABS = ['summary', 'products', 'expiry', 'stock', 'suppliers', 'cashiers']

export default function Reports() {
  const { t, date, num } = useT()
  const money = useMoney()
  const toast = useToast()
  const [tab, setTab] = useState('summary')
  const [range, setRange] = useState(() => {
    const today = new Date()
    const start = new Date(Date.now() - 6 * 86400000)
    return { from: start.toISOString().slice(0, 10), to: today.toISOString().slice(0, 10) }
  })
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    setLoading(true)
    const path = { summary: '/reports/sales/', products: '/reports/products/', expiry: '/reports/expiry/',
      stock: '/reports/stock/', suppliers: '/reports/suppliers/', cashiers: '/reports/cashiers/' }[tab]
    api(path, { params: { from: range.from, to: range.to } })
      .then(setData).catch((error) => toast(error.message, 'error'))
      .finally(() => setLoading(false))
  }, [tab, range])

  const exportMap = { summary: '/export/sales/', products: '/export/medicines/',
    expiry: '/export/expiry/', stock: '/export/medicines/', suppliers: '/export/medicines/',
    cashiers: '/export/sales/' }

  return (
    <div className="content">
      <div className="page-head">
        <div><h1>{t('rep.title')}</h1><div className="sub">{date(range.from)} — {date(range.to)}</div></div>
        <div className="actions">
          <input className="input ltr" type="date" style={{ width: 150 }} value={range.from}
            onChange={(e) => setRange({ ...range, from: e.target.value })} />
          <input className="input ltr" type="date" style={{ width: 150 }} value={range.to}
            onChange={(e) => setRange({ ...range, to: e.target.value })} />
          <Button variant="secondary" icon="download"
            onClick={() => downloadFile(exportMap[tab], { from: range.from, to: range.to })}>
            {t('common.export')}
          </Button>
        </div>
      </div>

      <div className="tabs">
        {TABS.map((key) => (
          <button key={key} className={`tab ${tab === key ? 'active' : ''}`} onClick={() => setTab(key)}>
            {t(`rep.${key}`)}
          </button>
        ))}
      </div>

      {loading && <div className="card"><div className="card-body">
        <div className="skeleton" style={{ height: 24 }} /></div></div>}

      {!loading && tab === 'summary' && data && (
        <>
          <div className="kpi-grid">
            <div className="card kpi"><span className="label">{t('rep.revenue')}</span>
              <span className="value money">{money(data.totals.revenue)}</span>
              <span className="delta flat">{data.totals.orders} {t('rep.orders')}</span></div>
            <div className="card kpi"><span className="label">{t('rep.profit')}</span>
              <span className="value money">{money(data.totals.profit)}</span>
              <span className="delta up">{data.totals.margin}% {t('rep.margin')}</span></div>
            <div className="card kpi blue"><span className="label">{t('rep.avg_basket')}</span>
              <span className="value money">{money(data.totals.avg_basket)}</span>
              <span className="delta flat">{data.totals.items_sold} {t('rep.items_sold')}</span></div>
            <div className="card kpi amber"><span className="label">{t('rep.discounts')} / {t('rep.returns')}</span>
              <span className="value money">{money(data.totals.discounts)}</span>
              <span className="delta down">{money(data.totals.returns)}</span></div>
          </div>
          <div className="grid-2" style={{ marginTop: 14 }}>
            <div className="card">
              <div className="card-head"><h3>{t('rep.day')}</h3></div>
              <div className="table-wrap">
                <table className="tbl">
                  <thead><tr><th>{t('common.date')}</th><th className="end">{t('rep.orders')}</th>
                    <th className="end">{t('rep.revenue')}</th><th className="end">{t('rep.profit')}</th>
                    <th className="end">{t('rep.discounts')}</th></tr></thead>
                  <tbody>
                    {data.rows.map((row) => (
                      <tr key={row.date}><td>{date(row.date)}</td><td className="end num">{row.orders}</td>
                        <td className="end money">{money(row.revenue)}</td>
                        <td className="end money strong">{money(row.profit)}</td>
                        <td className="end money muted">{money(row.discounts)}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
            <div className="card">
              <div className="card-head"><h3>{t('rep.payment_methods')}</h3></div>
              <div className="card-body">
                {Object.entries(data.payments).map(([method, row]) => (
                  <div key={method} className="list-row" style={{ paddingInline: 0 }}>
                    <span className="badge badge-gray">{method}</span>
                    <div className="grow" />
                    <span className="muted">{row.count} {t('rep.orders')}</span>
                    <span className="value money">{money(row.total)}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </>
      )}

      {!loading && tab === 'products' && data && (
        <div className="card"><div className="table-wrap">
          <table className="tbl">
            <thead><tr><th>{t('common.name')}</th><th className="end">{t('common.quantity')}</th>
              <th className="end">{t('rep.revenue')}</th><th className="end">{t('rep.profit')}</th>
              <th className="end">{t('rep.margin')}</th></tr></thead>
            <tbody>
              {data.rows.map((row) => (
                <tr key={row.medicine || row.name}><td className="strong">{row.name}</td>
                  <td className="end num">{row.quantity}</td>
                  <td className="end money">{money(row.revenue)}</td>
                  <td className="end money">{money(row.profit)}</td>
                  <td className="end"><Badge tone={row.margin > 25 ? 'green' : 'amber'}>{row.margin}%</Badge></td></tr>
              ))}
              {!data.rows.length && <tr><td colSpan={5}><Empty title={t('common.empty')} /></td></tr>}
            </tbody>
          </table>
        </div></div>
      )}

      {!loading && tab === 'expiry' && data && (
        <>
          <div className="kpi-grid" style={{ gridTemplateColumns: 'repeat(3,1fr)', marginBottom: 14 }}>
            <div className="card kpi"><span className="label">{t('rep.expired_value')}</span>
              <span className="value money">{money(data.expired_value)}</span></div>
            <div className="card kpi amber"><span className="label">{t('rep.at_risk')}</span>
              <span className="value money">{money(data.at_risk_value)}</span></div>
            <div className="card kpi"><span className="label">{t('rep.days_left')}</span>
              <span className="value">{data.days}</span></div>
          </div>
          <div className="card"><div className="table-wrap">
            <table className="tbl">
              <thead><tr><th>{t('common.name')}</th><th>{t('pur.batch_no')}</th><th>{t('common.expiry')}</th>
                <th className="end">{t('common.quantity')}</th><th className="end">{t('rep.days_left')}</th>
                <th className="end">{t('common.cost')}</th><th>{t('common.supplier')}</th></tr></thead>
              <tbody>
                {data.rows.map((row) => (
                  <tr key={row.id}><td className="strong">{row.name}</td><td className="muted">{row.batch_no || '—'}</td>
                    <td>{date(row.expiry_date)}</td><td className="end num">{row.quantity}</td>
                    <td className="end"><Badge tone={row.state === 'expired' ? 'red' : row.state === 'critical' ? 'amber' : 'gray'}>
                      {row.days_left}</Badge></td>
                    <td className="end money">{money(row.cost_value)}</td>
                    <td className="muted">{row.supplier || '—'}</td></tr>
                ))}
                {!data.rows.length && <tr><td colSpan={7}><Empty title={t('common.empty')} /></td></tr>}
              </tbody>
            </table>
          </div></div>
        </>
      )}

      {!loading && tab === 'stock' && data && (
        <>
          <div className="kpi-grid">
            <div className="card kpi"><span className="label">{t('rep.stock_value')} · {t('dash.stock_cost')}</span>
              <span className="value money">{money(data.totals.cost_value)}</span></div>
            <div className="card kpi"><span className="label">{t('rep.stock_value')} · {t('dash.stock_retail')}</span>
              <span className="value money">{money(data.totals.retail_value)}</span></div>
            <div className="card kpi blue"><span className="label">{t('rep.units')}</span>
              <span className="value">{num(data.totals.units)}</span></div>
            <div className="card kpi amber"><span className="label">{t('rep.low_count')} / {t('rep.out_count')}</span>
              <span className="value">{data.totals.low} / {data.totals.out}</span></div>
          </div>
          <div className="card" style={{ marginTop: 14 }}><div className="table-wrap">
            <table className="tbl">
              <thead><tr><th>{t('common.name')}</th><th>{t('common.category')}</th>
                <th className="end">{t('common.stock')}</th><th className="end">{t('common.cost')}</th>
                <th className="end">{t('common.price')}</th><th>{t('common.status')}</th></tr></thead>
              <tbody>
                {data.rows.slice(0, 60).map((row) => (
                  <tr key={row.id}><td className="strong">{row.name}</td><td className="muted">{row.category || '—'}</td>
                    <td className="end num">{row.stock}</td><td className="end money">{money(row.cost_value)}</td>
                    <td className="end money">{money(row.retail_value)}</td>
                    <td><Badge tone={{ ok: 'green', low: 'amber', out: 'red', expired: 'red' }[row.state]}>
                      {t(`status.${row.state}`)}</Badge></td></tr>
                ))}
              </tbody>
            </table>
          </div></div>
        </>
      )}

      {!loading && tab === 'suppliers' && data && (
        <div className="card"><div className="table-wrap">
          <table className="tbl">
            <thead><tr><th>{t('common.name')}</th><th className="end">{t('rep.invoices')}</th>
              <th className="end">{t('sup.purchases')}</th><th className="end">{t('common.paid')}</th>
              <th className="end">{t('common.balance')}</th></tr></thead>
            <tbody>
              {data.rows.map((row) => (
                <tr key={row.id}><td className="strong">{row.name}</td><td className="end num">{row.invoices}</td>
                  <td className="end money">{money(row.purchases)}</td><td className="end money">{money(row.paid)}</td>
                  <td className="end">{Number(row.balance) > 0
                    ? <Badge tone="amber">{money(row.balance)}</Badge> : <Badge tone="green">0</Badge>}</td></tr>
              ))}
            </tbody>
          </table>
        </div></div>
      )}

      {!loading && tab === 'cashiers' && data && (
        <div className="card"><div className="table-wrap">
          <table className="tbl">
            <thead><tr><th>{t('common.cashier')}</th><th className="end">{t('rep.orders')}</th>
              <th className="end">{t('rep.revenue')}</th><th className="end">{t('rep.avg_basket')}</th>
              <th className="end">{t('rep.discounts')}</th><th className="end">{t('rep.returns')}</th></tr></thead>
            <tbody>
              {data.rows.map((row) => (
                <tr key={row.id}><td className="strong">{row.name}</td><td className="end num">{row.orders}</td>
                  <td className="end money">{money(row.revenue)}</td><td className="end money">{money(row.avg_basket)}</td>
                  <td className="end money muted">{money(row.discounts)}</td>
                  <td className="end money muted">{money(row.returns)}</td></tr>
              ))}
            </tbody>
          </table>
        </div></div>
      )}
    </div>
  )
}
