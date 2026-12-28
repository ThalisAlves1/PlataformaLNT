const requiredText = message => value => String(value ?? '').trim() ? '' : message

const managerRules = {
  manager: requiredText('Informe o nome completo do gestor.'),
  role: requiredText('Informe o cargo ou a função.'),
  area: requiredText('Selecione o setor responsável.'),
  section: requiredText('Selecione a seção do setor.'),
  headcount: value => Number.isInteger(Number(value)) && Number(value) > 0
    ? '' : 'Informe um número inteiro maior que zero.',
}

const trainingRules = {
  topic: requiredText('Informe o tema do treinamento.'),
  need: requiredText('Descreva a necessidade que motivou o treinamento.'),
  need_source: requiredText('Selecione a origem da necessidade.'),
  process_name: requiredText('Informe o processo relacionado.'),
  risk_description: requiredText('Descreva o risco que deve ser reduzido.'),
  objective: requiredText('Informe o objetivo mensurável.'),
  target_value: requiredText('Descreva a melhoria esperada ou a meta.'),
  audience: requiredText('Informe o público do treinamento.'),
  target_count: value => value == null || value === '' || (Number.isInteger(Number(value)) && Number(value) > 0)
    ? '' : 'Informe uma quantidade inteira maior que zero.',
  coverage_target: value => Number(value) >= 1 && Number(value) <= 100
    ? '' : 'Informe uma meta de cobertura entre 1% e 100%.',
  duration_hours: value => Number.isFinite(Number(value)) && Number(value) > 0
    ? '' : 'Informe uma carga horária maior que zero.',
}

function fieldErrors(record, rules) {
  const errors = {}
  for (const [field, validate] of Object.entries(rules)) {
    const message = validate(record[field])
    if (message) errors[field] = message
  }
  return errors
}

export const managerErrors = draft => fieldErrors(draft, managerRules)
export const trainingErrors = training => fieldErrors(training, trainingRules)
export function correctionErrors(training) {
  const errors = trainingErrors(training)
  if (!errors.duration_hours && Number(training.duration_hours) < 0.5) {
    errors.duration_hours = 'Informe uma carga horária de pelo menos 0,5 hora.'
  }
  return errors
}
export const isTrainingIncomplete = training => Object.keys(trainingErrors(training)).length > 0
export const managerFieldId = field => `manager-${field}`
export const trainingFieldId = (trainingId, field) => `training-${trainingId}-${field}`
