import { useMemo } from 'react'
import Calendar from './Calendar'
import './submitted-plans-overview.css'

export const normalizeSearch = value => value.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('pt-BR')

export function matchesPlanSearch(plan, term) {
  return [plan.area, plan.section, plan.manager, plan.protocol, plan.profiles?.full_name]
    .some(value => value && normalizeSearch(value).includes(term))
}

function csvCell(value) {
  const text = String(value ?? '')
  const safeText = /^[\s\uFEFF]*[=+\-@]|^[\t\r\n]/u.test(text) ? "'" + text : text
  return '"' + safeText.replaceAll('"', '""') + '"'
}

function downloadCsv(rows) {
  const header = ['Tema', 'Necessidade', 'Setor', 'Seção', 'Gestor', 'Protocolo', 'Status da LNT',
    'Data de envio', 'Trimestre', 'Data sugerida', 'Prioridade', 'Modalidade']
  const records = rows.map(({ plan, training }) => [
    training?.topic, training?.need, plan.area, plan.section, plan.manager, plan.protocol, plan.status,
    plan.submitted_at ? new Date(plan.submitted_at).toLocaleDateString('pt-BR') : '',
    training?.quarter, training?.scheduled_date?.split('-').reverse().join('/'), training?.priority, training?.modality,
  ])
  const csv = [header, ...records].map(record => record.map(csvCell).join(';')).join('\r\n')
  const url = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = 'consolidado-lnts-enviadas.csv'
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export default function SubmittedPlansOverview({ plans, loading, loadError, query, area, status, priority, onReview }) {
  const rows = useMemo(() => {
    const term = normalizeSearch(query.trim())
    return plans
      .filter(plan => !['Em elaboração','Substituído'].includes(plan.status) && (!status || plan.status === status) && (!area || plan.area === area))
      .sort((first, second) => new Date(second.submitted_at || second.created_at) - new Date(first.submitted_at || first.created_at))
      .flatMap(plan => {
        const planMatches = !term || matchesPlanSearch(plan, term)
        const trainings = plan.trainings?.length ? plan.trainings : [null]
        return trainings.filter(training =>
          (planMatches || normalizeSearch(training?.topic || '').includes(term) || normalizeSearch(training?.responsible || '').includes(term)) && (!priority || training?.priority === priority)
        ).map(training => ({ plan, training }))
      })
  }, [plans, query, area, status, priority])

  const rowsByArea = new Map()
  for (const row of rows) {
    const areaName = row.plan.area || 'Setor não informado'
    if (!rowsByArea.has(areaName)) rowsByArea.set(areaName, [])
    rowsByArea.get(areaName).push(row)
  }
  const groups = [...rowsByArea].sort(([first], [second]) => first.localeCompare(second, 'pt-BR'))
  const planCount = new Set(rows.map(({ plan }) => plan.id)).size
  const trainingCount = rows.filter(({ training }) => training).length

  return <section className="reviewQueue adminQueueV2 submittedOverview" aria-labelledby="submitted-overview-title">
    <header className="submittedOverviewHeader">
      <div className="queueTitle">
        <h2 id="submitted-overview-title">Consolidado de LNTs enviadas</h2>
        <p role="status">{loading ? 'Carregando LNTs…' : `${planCount} ${planCount === 1 ? 'LNT' : 'LNTs'} · ${trainingCount} ${trainingCount === 1 ? 'treinamento' : 'treinamentos'}`}</p>
      </div>
      <button className="pdfButton" type="button" disabled={loading || Boolean(loadError) || !rows.length} onClick={() => downloadCsv(groups.flatMap(([, areaRows]) => areaRows))}>Baixar CSV</button>
    </header>
    {!loading && rows.length > 0 && <Calendar rows={rows} />}
    {!loading && (rows.length ? <div className="submittedTableScroll" role="region" aria-label="Treinamentos das LNTs enviadas" tabIndex={0}>
      <table className="submittedTable">
        <thead><tr>
          <th scope="col">Tema do treinamento</th>
          <th scope="col">Seção</th>
          <th scope="col">Trimestre</th>
          <th scope="col">Prioridade</th>
          <th scope="col">LNT</th>
          <th scope="col">Revisão</th>
        </tr></thead>
        {groups.map(([areaName, areaRows]) => {
          const count = new Set(areaRows.map(({ plan }) => plan.id)).size
          return <tbody key={areaName}>
            <tr className="submittedSector"><th scope="rowgroup" colSpan={6}>{areaName}<small>{count} {count === 1 ? 'LNT' : 'LNTs'}</small></th></tr>
            {areaRows.map(({ plan, training }) => <tr key={`${plan.id}:${training?.id ?? ''}`}>
              <th scope="row">{training?.topic || (training ? 'Tema não informado' : 'Sem treinamentos cadastrados')}</th>
              <td>{plan.section || 'Seção não informada'}</td>
              <td>{training?.quarter || '—'}</td>
              <td>{training?.priority || '—'}</td>
              <td><b>{plan.protocol || 'Sem protocolo'}</b><small>{plan.manager} · {plan.status}</small></td>
              <td><button className="reviewButton" type="button" aria-label={`Analisar LNT ${plan.protocol || plan.area}${training?.topic ? ` — ${training.topic}` : ''}`} onClick={() => onReview(plan.id)}>Analisar LNT</button></td>
            </tr>)}
          </tbody>
        })}
      </table>
    </div> : !loadError && <div className="emptyState">
      <b>{status === 'Aguardando revisão' && !query.trim() && !area && !priority ? 'Nenhuma LNT aguardando revisão' : 'Nenhuma LNT encontrada'}</b>
      <span>Use os filtros para consultar outros envios.</span>
    </div>)}
  </section>
}
