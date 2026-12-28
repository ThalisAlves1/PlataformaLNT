import { useRef, useState } from 'react'
import { normalizeSearch } from './SubmittedPlansOverview'
import './plan-trainings.css'

const knownStatuses = ['Em elaboração', 'Devolvido', 'Aguardando revisão', 'Aprovado', 'Substituído']
const statusOf = item => item.status || 'Sem situação'
const countLabel = count => `${count} ${count === 1 ? 'treinamento' : 'treinamentos'}`

export default function PlanTrainings({ items, defaultModality }) {
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const searchField = useRef(null)
  if (!items.length) return <p className="planEmpty">Os treinamentos cadastrados aparecerão aqui.</p>

  const available = new Set(items.map(statusOf))
  const statuses = [...knownStatuses.filter(value => available.has(value)),
    ...Array.from(available).filter(value => !knownStatuses.includes(value))]
  const currentStatus = available.has(status) ? status : ''
  const query = normalizeSearch(search.trim())
  const groups = new Map()
  let total = 0

  for (const item of items) {
    const state = statusOf(item)
    if (currentStatus && state !== currentStatus) continue
    if (query && ![item.topic, item.area, item.audience, item.quarter, item.planId].some(value =>
      value && normalizeSearch(String(value)).includes(query))) continue
    if (!groups.has(state)) groups.set(state, [])
    groups.get(state).push(item)
    total += 1
  }

  return <section className="planTrainings" aria-labelledby="plan-list-title">
    <h2 id="plan-list-title">Treinamentos do plano</h2>
    <div className="planTrainingFilters">
      <div className="planTrainingField">
        <label htmlFor="plan-training-search">Buscar treinamentos</label>
        <input id="plan-training-search" ref={searchField} type="search" placeholder="Tema, setor, público ou protocolo" value={search}
          onChange={event => setSearch(event.target.value)} />
      </div>
      <div className="planTrainingField">
        <label htmlFor="plan-training-status">Situação</label>
        <select id="plan-training-status" value={currentStatus} onChange={event => setStatus(event.target.value)}>
          <option value="">Todas as situações</option>
          {statuses.map(value => <option key={value}>{value}</option>)}
        </select>
      </div>
      <button type="button" disabled={!search && !currentStatus} onClick={() => {
        setSearch('')
        setStatus('')
        searchField.current?.focus()
      }}>Limpar filtros</button>
    </div>
    <p className="planTrainingCount" role="status">{countLabel(total)} {total === 1 ? 'encontrado' : 'encontrados'}</p>
    {total === 0 && <p className="planEmpty">Nenhum treinamento corresponde aos filtros selecionados.</p>}
    {statuses.filter(value => groups.has(value)).map(value => <section className="planTrainingGroup" key={value}>
      <h3>{value}<span>{countLabel(groups.get(value).length)}</span></h3>
      <ul>
        {groups.get(value).map(item => <li key={item.id}>
          <div className="planTrainingTopic">
            <strong>{item.topic || 'Treinamento sem tema'}</strong>
            <span>{[item.area, item.audience].filter(Boolean).join(' · ')}</span>
          </div>
          <div className="planTrainingTiming">
            <span>{item.quarter || 'Período a definir'}</span>
            <span>{item.modality || defaultModality}</span>
          </div>
          {item.priority && <span className="planTrainingPriority" data-priority={item.priority}>Prioridade {item.priority.toLocaleLowerCase('pt-BR')}</span>}
        </li>)}
      </ul>
    </section>)}
  </section>
}
