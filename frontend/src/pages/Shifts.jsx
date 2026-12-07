import React, { useEffect, useState } from 'react'
import { api } from '../api.js'
import { useMoney, useT } from '../i18n.jsx'
import { Badge, Button, Empty, Field, Icon, Modal, useToast } from '../components/ui.jsx'

export default function Shifts() {
  const { t, dateTime } = useT()
  const money = useMoney()
  const toast = useToast()
  const [current, setCurrent] = useState(null)
  const [rows, setRows] = useState([])
  const [opening, setOpening] = useState(false)
  const [closing, setClosing] = useState(false)
  const [amount, setAmount] = useState('')

  const load = () => {
    api('/shifts/current/').then(setCurrent)
    api('/shifts/').then((data) => setRows(data.results || []))
  }
  useEffect(load, [])

  return (
    <div className="content">
      <div className="page-head">
        <div><h1>{t('shift.title')}</h1></div>
        <div className="actions">
          {current?.open ? (
            <Button variant="danger" icon="clock" onClick={() => setClosing(true)}>{t('shift.close')}</Button>
          ) : (
            <Button variant="primary" icon="shift" onClick={() => setOpening(true)}>{t('shift.open')}</Button>
          )}
        </div>
      </div>

      <div className="grid-2 equal">
        <div className="card">
          <div className="card-head"><h3>{t('shift.current')}</h3>
            {current?.open && <div className="actions"><Badge tone="green">مفتوحة</Badge></div>}</div>
          <div className="card-body">
            {current?.open ? (
              <div className="stat-row">
                <div className="stat"><div className="l">{current.shift.number}</div>
                  <div className="v money">{money(current.shift.sales_total)}</div></div>
                <div className="stat"><div className="l">{t('shift.float')}</div>
                  <div className="v money">{money(current.shift.opening_float)}</div></div>
                <div className="stat"><div className="l">{t('rep.orders')}</div>
                  <div className="v">{current.shift.sales_count}</div></div>
                <div className="stat"><div className="l">{t('shift.opened')}</div>
                  <div className="v" style={{ fontSize: 13 }}>{dateTime(current.shift.opened_at)}</div></div>
              </div>
            ) : <Empty icon="clock" title={t('shift.none')} />}
          </div>
        </div>

        <div className="card">
          <div className="card-head"><h3>{t('shift.history')}</h3></div>
          <table className="tbl">
            <thead><tr><th>{t('common.date')}</th><th className="end">{t('common.total')}</th>
              <th className="end">{t('shift.expected')}</th><th className="end">{t('shift.diff')}</th></tr></thead>
            <tbody>
              {rows.filter((row) => row.status === 'closed').slice(0, 8).map((row) => (
                <tr key={row.id}><td className="muted">{dateTime(row.opened_at)}</td>
                  <td className="end money">{money(row.sales_total)}</td>
                  <td className="end money">{money(row.expected_cash)}</td>
                  <td className="end">{Number(row.difference) === 0 ? <Badge tone="green">0</Badge>
                    : <Badge tone={Number(row.difference) > 0 ? 'blue' : 'red'}>{money(row.difference)}</Badge>}</td></tr>
              ))}
              {!rows.length && <tr><td colSpan={4}><Empty title={t('common.empty')} /></td></tr>}
            </tbody>
          </table>
        </div>
      </div>

      {opening && (
        <Modal title={t('shift.open')} onClose={() => setOpening(false)} width="narrow"
          footer={<>
            <Button variant="ghost" onClick={() => setOpening(false)}>{t('common.cancel')}</Button>
            <Button variant="primary" onClick={async () => {
              try { await api('/shifts/open/', { method: 'POST', body: { opening_float: amount || 0 } })
                setOpening(false); setAmount(''); load() } catch (e) { toast(e.message, 'error') }
            }}>{t('shift.open')}</Button>
          </>}>
          <Field label={t('shift.float')}>
            <input className="input ltr" type="number" value={amount} onChange={(e) => setAmount(e.target.value)} />
          </Field>
        </Modal>
      )}

      {closing && (
        <Modal title={t('shift.close')} onClose={() => setClosing(false)} width="narrow"
          footer={<>
            <Button variant="ghost" onClick={() => setClosing(false)}>{t('common.cancel')}</Button>
            <Button variant="primary" onClick={async () => {
              try {
                const result = await api(`/shifts/${current.shift.id}/close/`, {
                  method: 'POST', body: { counted_cash: amount || 0 } })
                toast(`${t('shift.diff')}: ${money(result.difference)}`)
                setClosing(false); setAmount(''); load()
              } catch (e) { toast(e.message, 'error') }
            }}>{t('shift.close')}</Button>
          </>}>
          <Field label={t('shift.counted')}>
            <input className="input ltr" type="number" value={amount} onChange={(e) => setAmount(e.target.value)} />
          </Field>
        </Modal>
      )}
    </div>
  )
}
