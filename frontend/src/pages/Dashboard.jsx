import React from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api.js'
import { useAuth } from '../App.jsx'
import { useMoney, useT } from '../i18n.jsx'
import { Badge, Button, Empty, Icon, useAsync } from '../components/ui.jsx'
import { BarChart } from '../components/charts.jsx'

function Delta({ value }) {
  const { t } = useT()
  if (value === null || value === undefined) return <span className="delta flat">—</span>
  const tone = value > 0 ? 'up' : value < 0 ? 'down' : 'flat'
  return (
    <span className={`delta ${tone}`}>
      <Icon name={value >= 0 ? 'arrowUp' : 'arrowDown'} size={12} />
      {Math.abs(value)}% <span style={{ color: 'var(--muted)' }}>{t('dash.vs_yesterday')}</span>
    </span>
  )
}

export default function Dashboard() {
  const { t, date, num } = useT()
  const money = useMoney()
  const { user } = useAuth()
  const { data, loading, reload } = useAsync(() => api('/reports/dashboard/'), [])

  if (loading && !data) {
    return <div className="content"><div className="kpi-grid">
      {[1, 2, 3, 4].map((i) => <div key={i} className="card kpi">
        <div className="skeleton" style={{ width: 90 }} />
        <div className="skeleton" style={{ width: 130, height: 26 }} /></div>)}
    </div></div>
  }
  if (!data) return null
  const today = data.today
  const wide = data.scope === 'pharmacy'
  const top = wide ? data.top_products : (data.my_products || [])

  return (
    <div className="content">
      <div className="page-head">
        <div>
          <h1>{wide ? t('dash.title') : t('dash.my_day')}</h1>
          <div className="sub">{t('dash.greeting')}، {user.display_name} · {date(new Date().toISOString())}</div>
        </div>
        <div className="actions">
          <Button variant="secondary" icon="refresh" onClick={reload}>{t('common.refresh')}</Button>
          <Link to="/pos"><Button variant="primary" icon="plus">{t('dash.new_sale')}</Button></Link>
        </div>
      </div>

      <div className="kpi-grid">
        <div className="card kpi">
          <span className="label">{t('dash.today_sales')}</span>
          <span className="value money">{money(today.revenue)}</span>
          <Delta value={today.revenue_change} />
          <span className="kpi-icon"><Icon name="wallet" size={17} /></span>
        </div>
        <div className="card kpi">
          <span className="label">{t('dash.today_profit')}</span>
          <span className="value money">{money(today.profit)}</span>
          <Delta value={today.profit_change} />
          <span className="kpi-icon"><Icon name="chart" size={17} /></span>
        </div>
        <div className="card kpi blue">
          <span className="label">{t('dash.today_orders')}</span>
          <span className="value">{num(today.orders)}</span>
          <span className="delta flat">{num(today.items_sold)} {t('dash.items_sold')}</span>
          <span className="kpi-icon"><Icon name="receipt" size={17} /></span>
        </div>
        <div className="card kpi violet">
          <span className="label">{t('dash.avg_basket')}</span>
          <span className="value money">{money(today.avg_basket)}</span>
          <span className="delta flat">{t('common.discount')}: {money(today.discounts)}</span>
          <span className="kpi-icon"><Icon name="cart" size={17} /></span>
        </div>
      </div>

      <div className="grid-2" style={{ marginTop: 14 }}>
        <div className="card">
          <div className="card-head">
            <h3>{t('dash.revenue_14')}</h3>
            <div className="actions legend">
              <span><i style={{ background: 'var(--brand-600)' }} />{t('rep.revenue')}</span>
            </div>
          </div>
          <div className="card-body">
            <BarChart data={data.series} valueKey="revenue" format={(v) => money(v)} />
          </div>
        </div>

        {wide ? (
          <div className="card">
            <div className="card-head">
              <h3>{t('dash.alerts')}</h3>
              <div className="actions">
                <Link to="/medicines?status=low"><Button size="sm" variant="ghost">{t('common.more')}</Button></Link>
              </div>
            </div>
            <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div className="alert-strip">
                <div className="alert-tile warn"><span className="n">{num(data.alerts.counts.low_stock)}</span>
                  <span className="l">{t('dash.low_stock')}</span></div>
                <div className="alert-tile bad"><span className="n">{num(data.alerts.counts.out_of_stock)}</span>
                  <span className="l">{t('dash.out_stock')}</span></div>
                <div className="alert-tile warn"><span className="n">{num(data.alerts.counts.expiring)}</span>
                  <span className="l">{t('dash.expiring')}</span></div>
                <div className="alert-tile bad"><span className="n">{num(data.alerts.counts.expired)}</span>
                  <span className="l">{t('dash.expired')}</span></div>
              </div>
              <div className="list" style={{ margin: '4px -18px -16px' }}>
                {data.alerts.expiring.slice(0, 3).map((row) => (
                  <div className="list-row" key={`e${row.id}`}>
                    <Icon name="clock" size={16} />
                    <div className="grow"><div className="name">{row.name}</div>
                      <div className="meta">{t('dash.expiring')}</div></div>
                    <Badge tone="amber">{date(row.expiry)}</Badge>
                  </div>
                ))}
                {data.alerts.low_stock.slice(0, 3).map((row) => (
                  <div className="list-row" key={`l${row.id}`}>
                    <Icon name="box" size={16} />
                    <div className="grow"><div className="name">{row.name}</div>
                      <div className="meta">{t('common.stock')}: {row.stock} / {row.reorder_level}</div></div>
                    <Badge tone="amber">{t('status.low')}</Badge>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <div className="card">
            <div className="card-head"><h3>{t('dash.shift_open')}</h3></div>
            <div className="card-body">
              {data.shift ? (
                <div className="stat-row">
                  <div className="stat"><div className="l">{data.shift.number}</div>
                    <div className="v money">{money(data.shift.sales_total)}</div></div>
                  <div className="stat"><div className="l">{t('shift.opened')}</div>
                    <div className="v" style={{ fontSize: 14 }}>{date(data.shift.opened_at)}</div></div>
                </div>
              ) : (
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span style={{ color: 'var(--muted)', fontSize: 13 }}>{t('shift.none')}</span>
                  <Link to="/shifts"><Button size="sm" variant="soft" icon="shift">{t('dash.open_shift')}</Button></Link>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      <div className="grid-2 equal" style={{ marginTop: 14 }}>
        <div className="card">
          <div className="card-head"><h3>{wide ? t('dash.top_products') : t('dash.my_products')}</h3></div>
          <div className="table-wrap">
            <table className="tbl">
              <thead><tr><th>{t('common.name')}</th><th className="end">{t('common.quantity')}</th>
                <th className="end">{t('rep.revenue')}</th></tr></thead>
              <tbody>
                {top.map((row) => (
                  <tr key={row.name}>
                    <td className="strong">{row.name}</td>
                    <td className="end num">{row.quantity}</td>
                    <td className="end money">{money(row.revenue)}</td>
                  </tr>
                ))}
                {!top.length && <tr><td colSpan={3}><Empty title={t('common.empty')} /></td></tr>}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card">
          <div className="card-head"><h3>{t('dash.recent_sales')}</h3>
            <div className="actions"><Link to="/sales"><Button size="sm" variant="ghost">{t('common.show')}</Button></Link></div>
          </div>
          <div className="list">
            {(data.recent_sales || []).map((sale) => (
              <div className="list-row" key={sale.id}>
                <span className="badge badge-gray">{sale.number}</span>
                <div className="grow"><div className="meta">{sale.cashier} · {date(sale.created_at)}</div></div>
                <span className="value money">{money(sale.total)}</span>
              </div>
            ))}
            {!wide && <div className="list-row"><div className="grow meta">{t('common.empty')}</div></div>}
          </div>
          {wide && (
            <div className="card-body" style={{ borderTop: '1px solid var(--line-2)', display: 'flex', gap: 26 }}>
              <div className="stat"><div className="l">{t('dash.stock_value')} · {t('dash.stock_cost')}</div>
                <div className="v money">{money(data.stock_value.cost)}</div></div>
              <div className="stat"><div className="l">{t('dash.stock_value')} · {t('dash.stock_retail')}</div>
                <div className="v money">{money(data.stock_value.retail)}</div></div>
              <div className="stat"><div className="l">{t('dash.supplier_balance')}</div>
                <div className="v money">{money(data.supplier_balance)}</div></div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
