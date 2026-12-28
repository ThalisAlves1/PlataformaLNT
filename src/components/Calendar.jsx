import { useState } from 'react'
import './calendar.css'
import { calendarPdf } from '../lib/calendarPdf'

const localDate = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo' })
const monthLabel = key => new Date(key + '-01T12:00').toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })

export default function Calendar({ rows }) {
  const [bySubmission, setBySubmission] = useState(false)
  const [selection, select] = useState('')
  const [day, setDay] = useState('')
  const entries = rows.map(({plan, training}) => ({
    plan, training,
    date: bySubmission ? (plan.submitted_at ? localDate.format(new Date(plan.submitted_at)) : '') : training?.scheduled_date || ''
  })).sort((a,b) => a.date.localeCompare(b.date) ||
    (a.plan.area || '').localeCompare(b.plan.area || '', 'pt-BR') ||
    (a.training?.topic || '').localeCompare(b.training?.topic || '', 'pt-BR'))

  const months = [...new Set(entries.map(e => e.date.slice(0,7)).filter(Boolean))]
  if (entries.some(e => !e.date)) months.push('undated')
  const now = localDate.format(new Date()).slice(0,7)
  const month = months.includes(selection) ? selection : months.find(m => m !== 'undated' && m >= now) || months[0]
  const dated = month !== 'undated'
  const first = dated && new Date(month + '-01T12:00')
  const days = dated ? new Date(first.getFullYear(), first.getMonth()+1, 0).getDate() : 0
  const list = entries.filter(e => dated ? e.date.startsWith(month) : !e.date)
  const counts = new Map()
  for (const e of list) counts.set(e.date, (counts.get(e.date) || 0) + 1)
  const active = day && counts.has(day) ? day : ''
  const visible = list.filter(e => !active || active===e.date)
  const save = (items, period) => calendarPdf(items, bySubmission).save(
    `Calendario-HUSF-${bySubmission ? 'envios' : 'treinamentos'}-${period}.pdf`)
  return <div className="lntCalendar">
    <div className="lntControls">
      <h3>Calendário de LNTs</h3>
      <select aria-label="Organizar por data" value={bySubmission ? 'sent' : 'planned'} onChange={e => {
        setBySubmission(e.target.value === 'sent')
        select('')
        setDay('')
      }}>
        <option value="planned">Data sugerida do treinamento</option>
        <option value="sent">Data de envio da LNT</option>
      </select>
      <select aria-label="Mês com registros" value={month} onChange={e => {select(e.target.value); setDay('')}}>
        {months.map(m => <option key={m} value={m}>{m === 'undated' ? 'Sem data' : monthLabel(m)}</option>)}
      </select>
      <button type="button" onClick={() => save(entries, 'geral')}>PDF de todos os meses</button>
      <button type="button" onClick={() => save(visible, active || (dated ? month : 'sem-data'))}>
        {active ? 'PDF do dia' : dated ? 'PDF do mês' : 'PDF sem data'}
      </button>
    </div>
    <div className="lntBody">
      {dated && <div className="lntDays">
        {['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'].map(d => <b key={d}>{d}</b>)}
        {Array.from({length:days}, (_,i) => {
          const key = month + '-' + String(i+1).padStart(2,'0')
          const count = counts.get(key)
          return <button type="button" key={key} style={{gridColumnStart:i===0 ? first.getDay()+1 : undefined}}
            disabled={!count} aria-pressed={active===key} aria-label={`Dia ${i+1}, registros: ${count || 0}`}
            onClick={() => setDay(active===key ? '' : key)}>{i+1}{count && <small>{count}</small>}</button>
        })}
      </div>}
      <div className="lntAgenda">
        <div aria-live="polite">{active ? <button type="button" onClick={() => setDay('')}>Ver mês inteiro</button> :
          dated ? 'Selecione um dia para filtrar a agenda' : 'Sem data informada'} · {active ? counts.get(active) : list.length} registro(s)</div>
        {visible.map(({plan,training,date}) =>
          <div className="lntEntry" key={plan.id + '/' + training?.id}>
            <b>{date && date.split('-').reverse().join('/') + ' · '}{plan.area}{plan.section && ' / ' + plan.section}</b>
            <strong>{training?.topic || 'Tema não informado'}</strong>
            <span>Gestor(a) {plan.manager || plan.profiles?.full_name || '—'}{training?.responsible && ' · Responsável ' + training.responsible}</span>
            <small>{plan.protocol} · {plan.status}</small>
          </div>)}
      </div>
    </div>
  </div>
}
