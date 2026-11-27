import { useRef, useState } from 'react'

const reviewNumber = new Intl.NumberFormat('pt-BR')

function formatNumber(value, suffix = '') {
  return value == null || value === '' ? null : reviewNumber.format(value) + suffix
}

function formatDate(value) {
  return value ? value.split('-').reverse().join('/') : null
}

function TrainingReturnForm({ training, onReturn }) {
  const [editing, setEditing] = useState(false)
  const [reason, setReason] = useState('')
  const [error, setError] = useState('')
  const [sending, setSending] = useState(false)
  const triggerRef = useRef(null)

  const cancel = () => {
    setEditing(false)
    setError('')
    triggerRef.current?.focus()
  }

  const submit = async event => {
    event.preventDefault()
    if (sending) return
    const message = reason.trim()
    if (message.length < 10) {
      setError('Escreva uma justificativa com pelo menos 10 caracteres.')
      return
    }
    setSending(true)
    setError('')
    try {
      await onReturn(training, message)
    } catch (failure) {
      setError(failure.message)
    } finally {
      setSending(false)
    }
  }

  return <div className="trainingReturnArea">
    <button type="button" className="returnButton" aria-expanded={editing} ref={triggerRef}
      onClick={() => editing ? cancel() : setEditing(true)} disabled={sending}>
      Devolver este treinamento
    </button>
    {editing && <form className="returnComposer trainingReturnForm" onSubmit={submit}>
      <label>
        <span>O que o gestor precisa corrigir?</span>
        <textarea value={reason} onChange={event => {
          setReason(event.target.value)
          setError('')
        }} required
          maxLength={2000} autoFocus disabled={sending} />
      </label>
      <small>A LNT fica aguardando a correção deste treinamento.</small>
      {error && <p className="error" role="alert">{error}</p>}
      <div>
        <button type="button" className="back" onClick={cancel} disabled={sending}>Cancelar</button>
        <button type="submit" className="returnButton" disabled={sending}>
          {sending ? 'Enviando…' : 'Enviar devolutiva'}
        </button>
      </div>
    </form>}
  </div>
}

function TrainingReviewCard({ training, onReturn, inCorrection, lastRequest }) {
  const summary = [
    training.quarter,
    training.modality,
    training.priority && 'Prioridade ' + training.priority.toLocaleLowerCase('pt-BR'),
  ].filter(Boolean).join(' · ')

  const groups = [
    {
      title: 'Por que treinar?',
      fields: [
        ['Necessidade observada', training.need, true],
        ['Origem da necessidade', training.need_source],
        ['Processo relacionado', training.process_name],
        ['Risco que será reduzido', training.risk_description, true],
        ['Nível do risco', training.risk_level],
        ['Prioridade', training.priority],
      ],
    },
    {
      title: 'O que desenvolver?',
      fields: [
        ['Objetivo mensurável', training.objective, true],
        ['Competência desenvolvida', training.competency_type],
        ['Indicador relacionado', training.indicator_name],
        ['Resultado atual', training.baseline_value],
        ['Meta esperada', training.target_value],
      ],
    },
    {
      title: 'Quem participará?',
      fields: [
        ['Público / cargos', training.audience, true],
        ['Quantidade planejada', formatNumber(training.target_count)],
        ['Meta de cobertura', formatNumber(training.coverage_target, '%')],
        ['Treinamento obrigatório?', training.mandatory == null ? null : training.mandatory ? 'Sim' : 'Não'],
      ],
    },
    {
      title: 'Quando e como?',
      fields: [
        ['Data sugerida', formatDate(training.scheduled_date)],
        ['Período', training.quarter],
        ['Carga horária (horas)', formatNumber(training.duration_hours)],
        ['Frequência', training.frequency],
        ['Modalidade', training.modality],
      ],
    },
  ]

  return <details className="trainingDisclosure">
    <summary className="trainingDisclosureSummary">
      <span>
        <strong>{training.topic || 'Treinamento sem tema'}</strong>
        {summary && <small>{summary}</small>}
        {inCorrection && <span className="trainingReturnBadge">Devolvido para correção</span>}
      </span>
      <span className="trainingDisclosureChevron" aria-hidden="true" />
    </summary>
    <div className="trainingReviewGroups">
      {groups.map(({ title, fields }) => <section className="trainingReviewGroup" key={title}>
        <h5>{title}</h5>
        <dl>
          {fields.map(([label, value, fullWidth]) => {
            const text = value?.trim()
            return <div className={fullWidth ? 'trainingReviewFieldWide' : undefined} key={label}>
              <dt>{label}</dt>
              <dd className={text ? undefined : 'trainingReviewMissing'}>{text || 'Não informado'}</dd>
            </div>
          })}
        </dl>
      </section>)}
    </div>
    {lastRequest && <div className="trainingReturnArea trainingReturnNote">
      <strong>Última solicitação de correção</strong>
      <p>{lastRequest.message}</p>
    </div>}
    {onReturn && <TrainingReturnForm training={training} onReturn={onReturn} />}
  </details>
}

export default function TrainingReviewList({ trainings, onReturn, returnedTrainingId, reviewMessages = [] }) {
  const lastRequests = new Map()
  for (const message of reviewMessages) {
    if (message.returned_training_id == null) continue
    const previous = lastRequests.get(message.returned_training_id)
    if (!previous || message.id > previous.id) lastRequests.set(message.returned_training_id, message)
  }
  return <section className="trainingReviewList" aria-label="Treinamentos da LNT">
    <h4>Treinamentos da LNT</h4>
    {trainings?.length
      ? trainings.map(training => <TrainingReviewCard key={training.id} training={training}
        onReturn={onReturn} inCorrection={training.id === returnedTrainingId}
        lastRequest={lastRequests.get(training.id)} />)
      : <p>Nenhum treinamento cadastrado nesta LNT.</p>}
  </section>
}
