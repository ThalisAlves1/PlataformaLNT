const reviewNumber = new Intl.NumberFormat('pt-BR')

function formatNumber(value, suffix = '') {
  return value == null || value === '' ? null : reviewNumber.format(value) + suffix
}

function formatDate(value) {
  return value ? value.split('-').reverse().join('/') : null
}

function TrainingReviewCard({ training }) {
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
  </details>
}

export default function TrainingReviewList({ trainings }) {
  return <section className="trainingReviewList" aria-label="Treinamentos da LNT">
    <h4>Treinamentos da LNT</h4>
    {trainings?.length
      ? trainings.map(training => <TrainingReviewCard key={training.id} training={training} />)
      : <p>Nenhum treinamento cadastrado nesta LNT.</p>}
  </section>
}
