import {AdminNav,Help} from './components/AdminNav'
import { useEffect, useRef, useState } from 'react'
import Executive from './components/Executive'
import { approvePlan, createPlan, getCurrentProfile, isPasswordRecovery, isSupabaseConfigured, listOwnPlansWithMessages, listPlansForReview, listTrainings, resubmitCorrectedTrainings, returnPlanForRevision, returnReviewedPlan, sendReviewMessage, submitPlansForReview, supabase } from './lib/supabase'
import ClonePlan from './components/ClonePlan'
import TrainingReviewList from './components/TrainingReviewList'
import SubmittedPlansOverview, { matchesPlanSearch, normalizeSearch } from './components/SubmittedPlansOverview'
import PasswordDialog from './components/PasswordDialog'
import { PasswordRecovery, RecoveryRequest } from './components/PasswordRecovery'
import PlanTrainings from './components/PlanTrainings'
import { correctionErrors, isTrainingIncomplete, managerErrors, managerFieldId, trainingErrors, trainingFieldId } from './lib/lntForm'

const quarters = ['1º trimestre', '2º trimestre', '3º trimestre', '4º trimestre']
const priorities = ['Alta', 'Média', 'Programada']
const frequencies = ['Uma vez', 'Mensal', 'Trimestral', 'Semestral', 'Anual', 'Na admissão']
const modalities = ['Presencial', 'EAD (Academia HUSF)', 'Híbrido (EAD e presencial)', 'In loco (no setor)']
const needSources = ['Evento adverso ou incidente', 'Não conformidade', 'Auditoria interna ou externa', 'Indicador abaixo da meta', 'Atualização de protocolo', 'Mudança de processo ou equipamento', 'Requisito legal', 'Avaliação de competência', 'Reclamação de paciente', 'Integração de novos colaboradores', 'Reciclagem periódica', 'Planejamento estratégico']
const riskLevels = ['Baixo', 'Moderado', 'Alto', 'Crítico']
const competencyTypes = ['Conhecimento', 'Habilidade técnica', 'Comportamento', 'Liderança', 'Segurança assistencial', 'Gestão de processos', 'Comunicação entre equipes']
const evidenceMethods = ['Lista de presença', 'Avaliação e lista de presença', 'Certificado', 'Checklist de competência', 'Registro em plataforma EAD', 'Material e registro fotográfico']
const assessmentMethods = ['Prova teórica', 'Avaliação prática', 'Simulação', 'Observação direta', 'Checklist de competência', 'Estudo de caso', 'Sem avaliação formal']
const effectivenessMethods = ['Auditoria de processo', 'Indicador assistencial', 'Observação direta', 'Reavaliação de competência', 'Análise de incidentes', 'Pesquisa com a equipe']
const steps = ['Sua área', 'Treinamentos', 'Conferência']
const minimumTrainings = 12
const countDraftTrainings = items => items.filter(item => item.status === 'Em elaboração').length

const newTraining = () => ({
  id: crypto.randomUUID(), topic: '', need: '', need_source: '', process_name: '', risk_description: '', risk_level: riskLevels[1], objective: '', competency_type: competencyTypes[0], indicator_name: '', baseline_value: '', target_value: '', audience: '', target_count: '', coverage_target: '90', mandatory: 'Sim', scheduled_date: '', duration_hours: '', responsible: '', quarter: quarters[0], priority: priorities[1], frequency: frequencies[4], modality: modalities[0], evidence_method: evidenceMethods[0], assessment_method: assessmentMethods[0], effectiveness_method: effectivenessMethods[0], effectiveness_days: '60',
})
const initialDraft = { manager: '', role: '', area: '', section: '', headcount: '', trainings: [newTraining()], confirmed: false }
const sectors = [
  'Administrativo', 'Almoxarifado', 'CAF', 'Comercial', 'Compras', 'Controladoria',
  'Diretoria de Ensino e Pesquisa', 'Diretoria Técnica', 'Enfermagem', 'Engenharia',
  'Farmácia', 'Faturamento', 'Fisioterapia', 'Hotelaria', 'NIR', 'Odontologia', 'Radiologia',
  'Recursos Humanos', 'SADT-Laboratório', 'Serviço de Nutrição e Dietética',
  'Serviço Social', 'SESMT', 'Tecnologia da Informação', 'Transporte',
]
const sections = [
  'ALA DE INTERNAÇÃO I', 'ALA DE INTERNAÇÃO II', 'ALA DE INTERNAÇÃO III', 'ALA DE INTERNAÇÃO IV',
  'ALMOXARIFADO', 'ALOJAMENTO CONJUNTO', 'AMBULATORIO HUSF', 'CAF', 'CCIRAS', 'CENTRAL DE GUIAS',
  'CENTRO CIRURGICO', 'CME', 'COMERCIAL', 'COMPRAS', 'COMUNICAÇÃO ORGANIZACIONAL', 'CONTABILIDADE',
  'CONTROLADORIA', 'COWORKING', 'DIRETORIA ADMINISTRATIVA', 'DIRETORIA DE ENFERMAGEM',
  'DIRETORIA DE ENSINO E PESQUISA', 'DIRETORIA TECNICA', 'ENGENHARIA CLINICA', 'ENGENHARIA HOSPITALAR',
  'FARMACIA HOSPITALAR', 'FATURAMENTO', 'FINANCEIRO', 'FISIOTERAPIA', 'HEMODINAMICA', 'HOSPITAL DIA',
  'IMAGINOLOGIA', 'LACTARIO', 'LIMPEZA E HIGIENIZAÇÃO', 'NIR', 'NSP - QUALIDADE', 'ODONTOLOGIA',
  'OPME', 'OUVIDORIA', 'PATRIMONIO', 'PEDIATRIA', 'PORTA REGULADA', 'PRONTO ATENDIMENTO', 'QUARTO PPP',
  'RADIOLOGIA', 'RECEPÇÃO', 'RECRUTAMENTO E SELEÇÃO', 'RH', 'ROUPARIA', 'SADT - ENFERMAGEM',
  'SADT - LABORATORIO', 'SAME', 'SEGURANÇA DO TRABALHO', 'SERVIÇO SOCIAL', 'TI', 'TRANSPORTE',
  'UNIDADE DE ALIMENTAÇÃO E NUTRIÇÃO', 'UNIDADE DE NUTRIÇÃO CLÍNICA', 'UTI ADULTO',
  'UTI ADULTO - ALA 09', 'UTI NEONATOLOGICA', 'UTI PEDIATRICA', 'UTI PEDIATRICA - UTI NEONATOLOGICA',
]
const demoEmail = 'teste@husf.org.br'
const demoTopics = [
  'Identificação segura do paciente', 'Higienização das mãos', 'Segurança na administração de medicamentos',
  'Prevenção de quedas', 'Prevenção de lesão por pressão', 'Comunicação segura entre equipes',
  'Protocolo de sepse', 'Parada cardiorrespiratória', 'Uso seguro de equipamentos',
  'Notificação de incidentes', 'Segurança do paciente e ONA', 'Atendimento humanizado',
]
const createDemoDraft = manager => ({
  manager, role: 'Gestor de demonstração', area: 'Enfermagem', section: 'UTI ADULTO', headcount: '35', confirmed: false,
  trainings: demoTopics.map((topic,index) => ({
    ...newTraining(), topic, need: `Demonstração: oportunidade de reforçar ${topic.toLocaleLowerCase('pt-BR')} na equipe.`,
    need_source: 'Indicador abaixo da meta', process_name: 'Assistência de enfermagem',
    risk_description: `Demonstração: reduzir riscos relacionados a ${topic.toLocaleLowerCase('pt-BR')}.`,
    risk_level: index % 3 === 0 ? 'Alto' : 'Moderado', objective: `Demonstração: alcançar 95% de adesão em ${topic.toLocaleLowerCase('pt-BR')} após o treinamento.`,
    competency_type: 'Segurança assistencial', target_value: `Alcançar 95% de adesão em ${topic.toLocaleLowerCase('pt-BR')}.`,
    audience: 'Enfermeiros e técnicos de enfermagem', target_count: '35', coverage_target: '90', mandatory: 'Sim',
    scheduled_date: `2027-${String(index + 1).padStart(2,'0')}-15`, quarter: quarters[Math.floor(index / 3)],
    duration_hours: '2', frequency: 'Anual', modality: index % 2 ? 'In loco (no setor)' : 'Presencial', priority: index % 3 === 0 ? 'Alta' : 'Média',
  })),
})
const read = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) ?? fallback } catch { return fallback } }

const managerHelp = {
  'Nome completo do gestor': ['Informe o nome da pessoa responsável por este planejamento anual.', 'Ex.: Maria da Silva'],
  'Cargo ou função': ['Informe o cargo ou a função exercida pelo gestor responsável.', 'Ex.: Coordenadora de Enfermagem'],
  'Setor / unidade': ['Selecione a área principal à qual o planejamento pertence.', 'Ex.: Enfermagem'],
  'Seção': ['Selecione a subdivisão específica do setor que realizará os treinamentos.', 'Ex.: UTI ADULTO'],
  'Quantidade de colaboradores': ['Informe o total aproximado de colaboradores lotados na área.', 'Ex.: 35'],
}

function QuestionHelp({ title, children, example }) {
  return <span className="questionTitle">
    <span>{title}</span>
    <span className="questionHelp" tabIndex="0" aria-label={`Ajuda para preencher ${title.replace(' *','')}`}>
      <span className="questionHelpIcon" aria-hidden="true">?</span>
      <span className="questionHelpPopup" role="tooltip"><strong>Como preencher</strong>{children}{example&&<small><b>Exemplo:</b> {example}</small>}</span>
    </span>
  </span>
}

function PlatformBrand({ className = 'brand', context = 'Educação Continuada · Ciclo 2027' }) {
  return <div className={className}>
    <img className="brandLogo" src="/logo-plataforma-lnt.png" width="1054" height="225" alt="Plataforma LNT — Levantamento Anual de Treinamentos" />
    <small>{context}</small>
  </div>
}

function AccountMenu({ onChangePassword, onResetUserPassword, onLogout }) {
  const menu = useRef(null)
  const trigger = useRef(null)

  function closeMenu() {
    menu.current.open = false
    trigger.current.focus({ preventScroll: true })
  }

  return <details className="accountMenu" ref={menu} onBlur={event => {
    if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false
  }} onKeyDown={event => {
    if (event.key === 'Escape' && menu.current.open) closeMenu()
  }}>
    <summary ref={trigger}>Conta</summary>
    <div className="accountMenuOptions">
      {onChangePassword && <button type="button" aria-haspopup="dialog"
        onClick={() => { closeMenu(); onChangePassword() }}>Alterar senha</button>}
      {onResetUserPassword && <button type="button" aria-haspopup="dialog"
        onClick={() => { closeMenu(); onResetUserPassword() }}>Redefinir senha de usuário</button>}
      <button type="button" onClick={() => { closeMenu(); onLogout() }}>Sair</button>
    </div>
  </details>
}

function Header({ view, setView, onLogout, onChangePassword }) {
  return <header className="topbar portalHeader">
    <PlatformBrand />
    <nav aria-label="Navegação principal" className="portalSections">
      {[['home', 'Início'], ['form', 'Cadastrar'], ['plan', 'Plano anual']].map(([id, label]) =>
        <button key={id} type="button" aria-current={view === id ? 'page' : undefined}
          onClick={() => setView(id)}>{label}</button>
      )}
    </nav>
    <AccountMenu onChangePassword={onChangePassword} onLogout={onLogout} />
  </header>
}

function Home({ start, openPlan, draftCount, draft, draftSaveError }) {
  const remaining = Math.max(0, minimumTrainings - draftCount)
  const hasDraft = draft && Boolean(draft.savedAt || draft.role || draft.area || draft.section || draft.headcount ||
    draft.trainings?.length > 1 || draft.trainings?.some(item => item.topic?.trim() || item.need?.trim()))
  const savedAt = draft?.savedAt && new Date(draft.savedAt)
  return <section className="managerHome" aria-labelledby="manager-home-title">
    <header className="managerWelcome">
      <div className="managerWelcomeCopy">
        <p className="kicker">Planejamento anual · 2027</p>
        <h1 id="manager-home-title">Planeje os treinamentos da sua equipe</h1>
        <p>Cadastre as necessidades do setor, revise o plano anual e envie a LNT para a Educação Continuada.</p>
        <div className="managerHomeActions">
          <button className="primary" type="button" onClick={start}>
            {hasDraft ? 'Continuar cadastro' : 'Cadastrar treinamentos'} <span aria-hidden="true">→</span>
          </button>
          <button className="managerSecondary" type="button" onClick={openPlan}>Ver plano anual</button>
        </div>
        {draftSaveError ? <p className="draftSaveNotice" role="alert">O navegador não conseguiu salvar o rascunho.</p>
          : hasDraft && <p className="draftSaveNotice">
            {savedAt && !Number.isNaN(savedAt.getTime()) ? <>Rascunho salvo neste navegador em <time dateTime={savedAt.toISOString()}>
              {savedAt.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}
            </time></> : 'Rascunho disponível neste navegador.'}
          </p>}
      </div>
      <div className="managerWelcomeArt" aria-hidden="true">
        <img src="/mascote-usuario.png" width="1199" height="1312" alt="" decoding="async" />
      </div>
    </header>
    <div className="managerProgress">
      <div>
        <h2>Treinamentos em elaboração</h2>
        <p>{remaining > 0
          ? `Cadastre mais ${remaining} ${remaining === 1 ? 'treinamento' : 'treinamentos'} para liberar o envio.`
          : 'O mínimo foi atingido. Revise o plano anual antes de enviar.'}</p>
      </div>
      <div className="managerProgressMeter">
        <span><strong>{draftCount}</strong> / {minimumTrainings} para envio</span>
        <progress aria-label="Progresso para o mínimo de treinamentos" value={Math.min(draftCount, minimumTrainings)} max={minimumTrainings} />
      </div>
    </div>
  </section>
}

function errorAttributes(id, error) {
  return { id, 'aria-invalid': error ? true : undefined, 'aria-describedby': error ? `${id}-error` : undefined }
}

function FieldError({ id, message }) {
  return message ? <span className="inlineFieldError" id={`${id}-error`}>{message}</span> : null
}

function Field({ id, error, label, value, onChange, type='text', hint, options, placeholder='Selecione uma opção' }) {
  const help = managerHelp[label]
  const attributes = { ...errorAttributes(id, error), value, onChange: event => onChange(event.target.value), required: true }
  return <label htmlFor={id} className="fieldLabel">
    <QuestionHelp title={`${label} *`} example={help?.[1]}>{help?.[0] || hint}</QuestionHelp>
    {hint && <small>{hint}</small>}
    {options ? <select {...attributes}>
      <option value="" disabled>{placeholder}</option>
      {options.map(option => <option key={option} value={option}>{option}</option>)}
    </select> : <input {...attributes} type={type} min={type === 'number' ? 1 : undefined} />}
    <FieldError id={id} message={error} />
  </label>
}

function ManagerStep({ draft, update, errors }) {
  const field = name => ({ id: managerFieldId(name), error: errors[name], value: draft[name] ?? '', onChange: value => update(name, value) })
  return <><div className="managerGrid">
    <Field {...field('manager')} label="Nome completo do gestor" hint="Responsável pelo envio" />
    <Field {...field('role')} label="Cargo ou função" hint="Função do gestor" />
    <Field {...field('area')} label="Setor / unidade" hint="Área responsável pelo planejamento" options={sectors} placeholder="Selecione um setor" />
    <Field {...field('section')} label="Seção" hint="Subdivisão dentro do setor" options={sections} placeholder="Selecione uma seção" />
    <Field {...field('headcount')} label="Quantidade de colaboradores" hint="Número aproximado" type="number" />
  </div><p className="formTip">Esses dados serão vinculados a todos os treinamentos deste cadastro.</p></>
}

function TrainingCard({ training, index, update, duplicate, remove, removable, single = false, titleRef, showErrors = false }) {
  const errors = showErrors ? (single ? correctionErrors(training) : trainingErrors(training)) : {}
  const field = name => ({
    ...errorAttributes(trainingFieldId(training.id, name), errors[name]),
    value: training[name] ?? '',
    onChange: event => set(name, event.target.value),
  })
  const fieldError = name => <FieldError id={trainingFieldId(training.id, name)} message={errors[name]} />
  const set = (key, value) => update(training.id, key, value)
  const setScheduledDate = value => {
    set('scheduled_date', value)
    if (!value) return
    const month = Number(value.split('-')[1])
    if (month >= 1 && month <= 12) set('quarter', quarters[Math.floor((month - 1) / 3)])
  }
  return <article className="trainingCard" id={`training-${training.id}`}>
    <header>
      <div className="trainingIdentity">
        <div>
          <small>Treinamento {index + 1}</small>
          <h2 ref={titleRef} tabIndex={titleRef ? -1 : undefined}>{training.topic?.trim() || 'Novo treinamento'}</h2>
        </div>
      </div>
      {!single && <div className="trainingCardActions">
        <button type="button" className="smallButton" onClick={duplicate}>Duplicar</button>
        <button type="button" className="smallButton danger" onClick={remove} disabled={!removable}>Remover</button>
      </div>}
    </header>
    <fieldset className="onaBlock"><legend>1. Por que treinar?</legend><div className="trainingGrid">
      <label className="span2"><QuestionHelp title="Tema do treinamento *" example="Identificação segura do paciente">Dê um nome claro e direto ao treinamento que será realizado.</QuestionHelp><input {...field('topic')} placeholder="Ex.: Identificação segura do paciente" required/>{fieldError('topic')}</label>
      <label className="span2"><QuestionHelp title="Necessidade observada *" example="Falhas recorrentes na conferência dos dois identificadores.">Descreva a situação real, problema ou oportunidade que motivou o treinamento.</QuestionHelp><textarea {...field('need')} placeholder="Descreva o problema ou oportunidade identificada" required/>{fieldError('need')}</label>
      <label><QuestionHelp title="Origem da necessidade *" example="Indicador abaixo da meta">Selecione de onde veio a evidência de que este treinamento é necessário.</QuestionHelp><select {...field('need_source')} required><option value="" disabled>Selecione</option>{needSources.map(x=><option key={x}>{x}</option>)}</select>{fieldError('need_source')}</label>
      <label><QuestionHelp title="Processo relacionado *" example="Administração de medicamentos">Informe o processo institucional diretamente afetado pelo treinamento.</QuestionHelp><input {...field('process_name')} placeholder="Ex.: Administração de medicamentos" required/>{fieldError('process_name')}</label>
      <label className="span2"><QuestionHelp title="Risco que será reduzido *" example="Administração de medicamento ao paciente errado.">Explique qual risco ao paciente, colaborador ou processo será prevenido ou reduzido.</QuestionHelp><textarea {...field('risk_description')} placeholder="Qual risco para paciente, equipe ou processo será tratado?" required/>{fieldError('risk_description')}</label>
      <label><QuestionHelp title="Nível do risco *" example="Alto">Classifique a gravidade e a probabilidade do risco caso o treinamento não aconteça.</QuestionHelp><select value={training.risk_level||riskLevels[1]} onChange={e=>set('risk_level',e.target.value)}>{riskLevels.map(x=><option key={x}>{x}</option>)}</select></label>
      <label><QuestionHelp title="Prioridade *" example="Alta">Defina a urgência do treinamento considerando riscos, prazos e requisitos institucionais.</QuestionHelp><select value={training.priority} onChange={e=>set('priority',e.target.value)}>{priorities.map(x=><option key={x}>{x}</option>)}</select></label>
    </div></fieldset>
    <fieldset className="onaBlock"><legend>2. O que desenvolver?</legend><div className="trainingGrid">
      <label className="span2"><QuestionHelp title="Objetivo mensurável *" example="Elevar a adesão de 82% para 95% em 60 dias.">Descreva o resultado concreto que deve ser alcançado, incluindo medida e prazo sempre que possível.</QuestionHelp><textarea {...field('objective')} placeholder="Ex.: elevar a adesão de 82% para 95% em 60 dias" required/>{fieldError('objective')}</label>
      <label className="span2"><QuestionHelp title="Competência desenvolvida *" example="Segurança assistencial">Selecione o principal tipo de conhecimento, habilidade ou comportamento que será desenvolvido.</QuestionHelp><select value={training.competency_type||competencyTypes[0]} onChange={e=>set('competency_type',e.target.value)}>{competencyTypes.map(x=><option key={x}>{x}</option>)}</select></label>
      <label className="span2"><QuestionHelp title="Melhoria esperada ou meta *" example="Alcançar 95% de adesão ao protocolo em até 60 dias.">Descreva a melhoria esperada ou a meta que deverá ser alcançada após o treinamento.</QuestionHelp><textarea {...field('target_value')} placeholder="Descreva a melhoria esperada ou a meta a ser atingida" required/>{fieldError('target_value')}</label>
    </div></fieldset>
    <fieldset className="onaBlock"><legend>3. Quem participará?</legend><div className="trainingGrid">
      <label className="span2"><QuestionHelp title="Público / cargos *" example="Enfermeiros e técnicos de enfermagem">Informe quais cargos, funções ou equipes precisam participar.</QuestionHelp><input {...field('audience')} placeholder="Ex.: enfermeiros e técnicos de enfermagem" required/>{fieldError('audience')}</label>
      <label><QuestionHelp title="Quantidade planejada" example="30">Informe quantas pessoas deverão ser treinadas.</QuestionHelp><input {...field('target_count')} type="number" min="1"/>{fieldError('target_count')}</label>
      <label><QuestionHelp title="Meta de cobertura (%) *" example="90%">Defina qual percentual do público planejado deve concluir o treinamento.</QuestionHelp><input {...field('coverage_target')} type="number" min="1" max="100" step="0.01" required/>{fieldError('coverage_target')}</label>
      <label><QuestionHelp title="Treinamento obrigatório?" example="Sim">Marque “Sim” quando houver exigência legal, normativa, institucional ou risco que torne a participação obrigatória.</QuestionHelp><select value={training.mandatory||'Sim'} onChange={e=>set('mandatory',e.target.value)}><option>Sim</option><option>Não</option></select></label>
    </div></fieldset>
    <fieldset className="onaBlock"><legend>4. Quando e como?</legend><div className="trainingGrid">
      <label><QuestionHelp title="Sugestão de datas" example="15/03/2027">Informe uma data sugerida para o treinamento. Ao escolher a data, o trimestre será preenchido automaticamente.</QuestionHelp><input type="date" value={training.scheduled_date||''} onChange={e=>setScheduledDate(e.target.value)}/></label>
      <label><QuestionHelp title="Período *" example="1º trimestre">O período é calculado automaticamente pela data prevista, mas pode ser alterado manualmente.</QuestionHelp><select value={training.quarter} onChange={e=>set('quarter',e.target.value)}>{quarters.map(x=><option key={x}>{x}</option>)}</select></label>
      <label><QuestionHelp title="Carga horária (horas) *" example="2">Informe a duração total prevista. Use 0,5 para trinta minutos.</QuestionHelp><input {...field('duration_hours')} type="number" min={single ? '0.5' : '0.01'} step="0.01" required/>{fieldError('duration_hours')}</label>
      <label><QuestionHelp title="Frequência *" example="Anual">Selecione quantas vezes o treinamento deverá ocorrer ou ser renovado.</QuestionHelp><select value={training.frequency} onChange={e=>set('frequency',e.target.value)}>{frequencies.map(x=><option key={x}>{x}</option>)}</select></label>
      <label><QuestionHelp title="Modalidade *" example="In loco (no setor)">Selecione o formato mais adequado para realização do treinamento.</QuestionHelp><select value={training.modality||modalities[0]} onChange={e=>set('modality',e.target.value)}>{modalities.map(x=><option key={x}>{x}</option>)}</select></label>
    </div></fieldset>
  </article>
}

function TrainingsStep({ trainings, setTrainings, selectedId, select, errorTrainingId, onBack, onFinish }) {
  const title = useRef(null)
  const focusEditor = useRef(false)
  const index = Math.max(0, trainings.findIndex(item => item.id === selectedId))
  const training = trainings[index]
  const completed = trainings.filter(item => !isTrainingIncomplete(item)).length

  useEffect(() => {
    if (!focusEditor.current) return
    focusEditor.current = false
    title.current?.focus()
  }, [training?.id])

  const update = (id, key, value) => {
    setTrainings(list => list.map(item => item.id === id ? { ...item, [key]: value } : item))
  }

  function open(id) {
    focusEditor.current = true
    select(id)
  }

  function add() {
    const next = newTraining()
    setTrainings(list => [...list, next])
    open(next.id)
  }

  function duplicate() {
    const copy = { ...training, id: crypto.randomUUID() }
    setTrainings(list => [...list.slice(0, index + 1), copy, ...list.slice(index + 1)])
    open(copy.id)
  }

  function remove() {
    const neighbor = trainings[index + 1] ?? trainings[index - 1]
    if (!neighbor) return
    setTrainings(list => list.filter(item => item.id !== training.id))
    open(neighbor.id)
  }

  return <>
    <div className="trainingPicker">
      <div className="trainingPickerField">
        <label htmlFor="training-picker-select">Treinamento em edição</label>
        <select id="training-picker-select" value={training?.id ?? ''} onChange={event => select(event.target.value)} disabled={!training}>
          {!training && <option value="">Nenhum treinamento cadastrado</option>}
          {trainings.map((item, position) => <option key={item.id} value={item.id}>
            {position + 1}. {item.topic?.trim() || 'Novo treinamento'} · {isTrainingIncomplete(item) ? 'Pendente' : 'Preenchido'}
          </option>)}
        </select>
      </div>
      <p role="status">{completed} de {trainings.length} preenchidos</p>
    </div>
    {training && <TrainingCard key={training.id} training={training} index={index} update={update}
      duplicate={duplicate} remove={remove} removable={trainings.length > 1} titleRef={title} showErrors={errorTrainingId === training.id} />}
    {trainings.length > 1 && <div className="trainingEditorNavigation">
      <button type="button" className="smallButton" disabled={index === 0}
        onClick={() => open(trainings[index - 1].id)}>Treinamento anterior</button>
      <button type="button" className="smallButton" disabled={index === trainings.length - 1}
        onClick={() => open(trainings[index + 1].id)}>Próximo treinamento</button>
    </div>}
    <div className="actions trainingStepActions">
      <button type="button" className="back" onClick={onBack}>← Voltar</button>
      <div className="trainingStepPrimaryActions">
        <button type="button" className="addButton" onClick={add}>Adicionar treinamento</button>
        <button type="button" className="primary" onClick={onFinish}>Finalizar preenchimento</button>
      </div>
    </div>
  </>
}

function ReviewStep({ draft, update, edit, editArea, confirmationError }) {
  return <>
    <div className="reviewAreaSummary">
      <div><small>Área responsável</small><b>{draft.area} · {draft.section}</b><span>{draft.manager} · {draft.role} · {draft.headcount} colaboradores</span></div>
      <button type="button" className="smallButton reviewEditButton" onClick={editArea}>Editar área</button>
    </div>
    <div className="reviewList">{draft.trainings.map((training, index) => <article key={training.id}>
      <div><small>Treinamento {index + 1}</small><b>{training.topic}</b><small>{training.objective || training.need}</small></div>
      <span><small>Risco</small>{training.risk_level || 'Não informado'}</span>
      <span><small>Público</small>{training.audience}</span>
      <span><small>Meta</small>{training.target_value || 'Não informada'}</span>
      <button type="button" className="smallButton reviewEditButton" aria-label={`Editar ${training.topic || `treinamento ${index + 1}`}`}
        onClick={() => edit(training.id)}>Editar</button>
    </article>)}</div>
    <label className="confirm"><input type="checkbox" {...errorAttributes('confirm-plan', confirmationError)} checked={draft.confirmed}
      onChange={event => update('confirmed', event.target.checked)} />
      <span><b>Confirmo o planejamento anual</b><small>Os treinamentos representam as necessidades da minha área para 2027.</small>
        <FieldError id="confirm-plan" message={confirmationError} /></span>
    </label>
  </>
}

function Wizard({ draft, setDraft, onComplete, draftSaveError }) {
  const [failure, setFailure] = useState(null)
  const step = Number.isInteger(draft.step) && steps[draft.step] ? draft.step : 0
  const selectedId = draft.activeTrainingId
  const titleRef = useRef(null)
  const errorRef = useRef(null)
  useEffect(() => {
    if (!failure) titleRef.current?.focus()
  }, [step])
  useEffect(() => {
    if (failure) (document.getElementById(failure.fieldId) || errorRef.current)?.focus()
  }, [failure])

  const areaErrors = failure?.scope === 'area' ? managerErrors(draft) : {}
  const invalidTraining = draft.trainings.find(item => item.id === failure?.trainingId)
  const hasTrainingErrors = invalidTraining && isTrainingIncomplete(invalidTraining)
  const confirmationError = failure?.scope === 'confirm' && !draft.confirmed ? failure.message : ''
  const showFailure = Object.keys(areaErrors).length > 0 || hasTrainingErrors || failure?.scope === 'empty'
  const update = (key, value) => setDraft(current => ({
    ...current, [key]: value, confirmed: key === 'confirmed' ? value : false,
  }))

  function goTo(nextStep, trainingId = selectedId) {
    setFailure(null)
    setDraft(current => ({ ...current, step: nextStep, activeTrainingId: trainingId }))
  }

  function next() {
    if (step !== 1) {
      const field = Object.keys(managerErrors(draft))[0]
      if (field) {
        if (step !== 0) goTo(0)
        setFailure({ scope: 'area', fieldId: managerFieldId(field), message: 'Preencha todos os dados da área.' })
        return
      }
    }
    if (step > 0) {
      if (!draft.trainings.length) {
        goTo(1)
        setFailure({ scope: 'empty', message: 'Adicione um treinamento antes de finalizar.' })
        return
      }
      const index = draft.trainings.findIndex(isTrainingIncomplete)
      if (index !== -1) {
        const training = draft.trainings[index]
        const field = Object.keys(trainingErrors(training))[0]
        const topic = training.topic?.trim()
        goTo(1, training.id)
        setFailure({
          scope: 'training', trainingId: training.id, fieldId: trainingFieldId(training.id, field),
          message: `Confira os campos do treinamento ${index + 1}${topic ? ` (${topic})` : ''}.`,
        })
        return
      }
    }
    if (step === 2 && !draft.confirmed) {
      setFailure({ scope: 'confirm', fieldId: 'confirm-plan', message: 'Confirme o planejamento antes de enviar.' })
      return
    }
    if (step < steps.length - 1) goTo(step + 1)
    else onComplete()
  }
  return <section className="wizard"><aside><p>Cadastro de treinamentos</p>
    <ol className="wizardSteps" aria-label="Etapas do formulário">
      {steps.map((label, index) => <li className={`step ${index === step ? 'current' : ''} ${index < step ? 'completed' : ''}`}
        aria-current={index === step ? 'step' : undefined} key={label}>
        <i aria-hidden="true">{index < step ? '✓' : index + 1}</i><span>{label}</span>
      </li>)}
    </ol>
  </aside><div className="formPanel">
    <div className="wizardHeading"><p className="eyebrow">Etapa {step + 1} de {steps.length}</p>{step < 2 && <span className="requiredNote">* Campos obrigatórios</span>}</div>
    <h1 ref={titleRef} tabIndex="-1">{['Identificação da área','Treinamentos do ano','Confira seu planejamento'][step]}</h1>
    <p className="hint">{['Informe o responsável e a equipe deste planejamento.','Selecione um treinamento para preencher ou revisar seus dados.','Revise os dados antes de adicionar os treinamentos ao plano anual.'][step]}</p>
    {draft.returnReason && <div className="returnComposer trainingCorrectionReason"><strong>Pedido de correção da LNT</strong><p>{draft.returnReason}</p></div>}
    {draftSaveError && <p className="error" role="alert">O navegador não conseguiu salvar o rascunho.</p>}
    {showFailure && <p className="error" role="alert" ref={errorRef} tabIndex={-1}>{failure.message}</p>}
    {step === 0 && <ManagerStep draft={draft} update={update} errors={areaErrors} />}
    {step === 1 && <TrainingsStep trainings={draft.trainings} selectedId={selectedId}
      errorTrainingId={failure?.trainingId} select={id => goTo(1, id)}
      setTrainings={updateTrainings => setDraft(current => ({ ...current, trainings: updateTrainings(current.trainings), confirmed: false }))}
      onBack={() => goTo(0)} onFinish={next} />}
    {step === 2 && <ReviewStep draft={draft} update={update} confirmationError={confirmationError} edit={id => goTo(1, id)} editArea={() => goTo(0)} />}
    {step !== 1 && <div className="actions">
      <button type="button" className="back" onClick={() => goTo(step - 1)} disabled={!step}>← Voltar</button>
      <span className="formFooterHint">{step === 2 && 'O envio para aprovação acontece no plano anual.'}</span>
      <button type="button" className="primary" onClick={next}>{step === 2 ? 'Adicionar ao plano anual ✓' : 'Continuar →'}</button>
    </div>}
  </div></section>
}

function Plan({ items, finalize, addMore, cloneAction }) {
  const minimumDialog = useRef(null)
  const high=items.filter(x=>x.priority==='Alta').length
  const quarterCount = new Set(items.map(item => item.quarter)).size
  const draftCount = countDraftTrainings(items)
  const missing = Math.max(0, minimumTrainings - draftCount)
  const canSubmit = missing === 0
  return <section className="plan">
    <dialog ref={minimumDialog} className="minimumModal" aria-labelledby="minimum-modal-title" aria-describedby="minimum-modal-description">
      <h2 id="minimum-modal-title">Complete seu planejamento</h2>
      <p id="minimum-modal-description">Você cadastrou {draftCount} de {minimumTrainings} treinamentos. Cadastre mais {missing} para liberar o envio.</p>
      <div>
        <button type="button" onClick={() => minimumDialog.current.close()} autoFocus>Voltar ao plano</button>
        <button type="button" className="primary" onClick={() => { minimumDialog.current.close(); addMore() }}>Cadastrar treinamentos</button>
      </div>
    </dialog>
    <header>
      <div>
        <p className="kicker">Plano anual da unidade · 2027</p>
        <h1>Treinamentos planejados</h1>
        <p>Revise o conjunto e envie a LNT para a Educação Continuada.</p>
        {!canSubmit && <p className="minimumNotice" role="status"><b>{draftCount} de {minimumTrainings} para envio.</b> Cadastre mais {missing} para liberar o envio.</p>}
      </div>
      <div className="planActions">
        <button type="button" className={!canSubmit ? 'primary' : undefined} onClick={addMore}>Adicionar treinamentos</button>
        <button type="button" className={canSubmit ? 'primary' : undefined} aria-haspopup={!canSubmit ? 'dialog' : undefined}
          onClick={() => canSubmit ? finalize() : minimumDialog.current.showModal()}>Enviar para aprovação</button>
        {cloneAction}
      </div>
    </header>
    <div className="stats" aria-label="Resumo do plano">
      <span><b>{items.length}</b> {items.length === 1 ? 'tema' : 'temas'}</span>
      <span><b>{high}</b> {high === 1 ? 'prioridade alta' : 'prioridades altas'}</span>
      <span><b>{quarterCount}</b> {quarterCount === 1 ? 'trimestre' : 'trimestres'}</span>
    </div>
    <PlanTrainings items={items} defaultModality={modalities[0]} />
  </section>
}

function UserPortal({ onLogout }) {
  const [view,setView]=useState('home'), [draft,setDraft]=useState(()=>read('lnt-react-draft',initialDraft)), [items,setItems]=useState([]), [status,setStatus]=useState(''), [loading,setLoading]=useState(true)
  useEffect(()=>localStorage.setItem('lnt-react-draft',JSON.stringify(draft)),[draft])
  useEffect(()=>{listTrainings().then(setItems).catch(error=>setStatus(`Erro ao carregar dados: ${error.message}`)).finally(()=>setLoading(false))},[])
  const complete=async()=>{try{setStatus('Organizando seu planejamento...');await createPlan(draft);setItems(await listTrainings());setDraft(d=>({...d,trainings:[newTraining()],confirmed:false}));setStatus(`${draft.trainings.length} treinamento(s) salvo(s).`);setView('plan')}catch(error){setStatus(`Não foi possível salvar: ${error.message}`)}}
  const finalize=async()=>{try{const count=await submitPlansForReview();setItems(await listTrainings());setStatus(`${count} LNT${count===1?'':'s'} enviada${count===1?'':'s'} para revisão.`)}catch(error){setStatus(`Não foi possível enviar: ${error.message}`)}}
  return <><div className="hospitalBar" aria-hidden="true"/><a className="skip" href="#main">Ir para o conteúdo</a><div className="shell"><Header view={view} setView={setView} onLogout={onLogout}/><main id="main" tabIndex={-1}>{loading?<p className="loadingState">Carregando dados...</p>:<>{view==='home'&&<Home start={()=>setView('form')} openPlan={()=>setView('plan')} draftCount={countDraftTrainings(items)}/>} {view==='form'&&<Wizard draft={draft} setDraft={setDraft} onComplete={complete}/>} {view==='plan'&&<Plan items={items} finalize={finalize} addMore={()=>setView('form')}/>}</>}</main></div><div className="status" role="status" aria-live="polite">{status}</div></>
}

const getReturnedTrainingIds = plan => plan.returned_training_ids ??
  (plan.returned_training_id == null ? [] : [plan.returned_training_id])

function FeedbackPanel({ plans, onReply, onRevise }) {
  const [messages,setMessages]=useState({})
  if(!plans.length)return null
  return <section className="feedbackCenter" aria-labelledby="feedback-title"><header><div><p className="kicker">Devolutivas da Educação Continuada</p><h2 id="feedback-title">LNTs que precisam de ajustes</h2></div><span>{plans.length} pendente{plans.length===1?'':'s'}</span></header>{plans.map(plan=>{
    const returnedIds = getReturnedTrainingIds(plan)
    const topics = (plan.trainings || []).filter(training => returnedIds.includes(training.id)).map(training => training.topic)
    const editLabel = returnedIds.length > 1 ? 'Corrigir treinamentos' : returnedIds.length ? 'Corrigir treinamento' : 'Corrigir esta LNT'
    return <article key={plan.id}><div className="feedbackPlanTitle"><div><b>{plan.area}</b><small>{plan.section||'Seção não informada'} · {plan.protocol}</small>{returnedIds.length > 0 && <small>{returnedIds.length === 1 ? 'Treinamento para corrigir: ' : 'Treinamentos para corrigir: '}{topics.join(' · ') || 'Consulte a devolutiva abaixo'}</small>}</div><button type="button" onClick={()=>onRevise(plan)}>{editLabel}</button></div><div className="feedbackChat">{[...(plan.review_messages||[])].sort((a,b)=>new Date(a.created_at)-new Date(b.created_at)).map(item=><div className={`chatMessage ${item.profiles?.role==='admin'?'admin':'user'}`} key={item.id}><b>{item.profiles?.full_name||'Usuário'}</b>{item.returned_training_topic && <small>Treinamento: {item.returned_training_topic}</small>}<p>{item.message}</p><time>{new Date(item.created_at).toLocaleString('pt-BR')}</time></div>)}</div><form onSubmit={async event=>{event.preventDefault();const text=(messages[plan.id]||'').trim();if(!text)return;await onReply(plan.id,text);setMessages(current=>({...current,[plan.id]:''}))}}><label><span>Responder à devolutiva</span><textarea value={messages[plan.id]||''} onChange={event=>setMessages(current=>({...current,[plan.id]:event.target.value}))} maxLength="2000" placeholder="Escreva sua dúvida ou informe o que será corrigido"/></label><button className="primary">Enviar mensagem</button></form></article>})}</section>
}

function SavingTrainingPage() {
  return <div className="savingPage" role="status" aria-live="assertive" aria-label="Salvando treinamentos"><div className="savingCard"><div className="saveHand" aria-hidden="true"><span className="saveFinger"/><span className="saveFinger"/><span className="saveFinger"/><span className="saveFinger"/><span className="savePalm"/><span className="saveThumb"/></div><h2>Organizando seu planejamento</h2><p>Estamos registrando os treinamentos da sua equipe. Só um instante.</p><div className="savingDots" aria-hidden="true"><i/><i/><i/></div></div></div>
}

function TrainingCorrectionEditor({ revision, onChange, onSubmit, onCancel }) {
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const [failure, setFailure] = useState(null)
  const [confirmedIds, setConfirmedIds] = useState([])
  const title = useRef(null)
  const remaining = revision.corrections.length - confirmedIds.length

  useEffect(() => { title.current?.focus() }, [])
  useEffect(() => { if (failure) document.getElementById(failure.fieldId)?.focus() }, [failure])

  function checkTraining(training) {
    const field = Object.keys(correctionErrors(training))[0]
    if (!field) return true
    setFailure({ trainingId: training.id, fieldId: trainingFieldId(training.id, field) })
    return false
  }

  function confirmTraining(training, confirmed) {
    setError('')
    if (confirmed && !checkTraining(training)) return
    setFailure(null)
    setConfirmedIds(current => confirmed ? [...new Set([...current, training.id])] : current.filter(id => id !== training.id))
  }

  function updateTraining(id, field, value) {
    onChange(id, field, value)
    setConfirmedIds(current => current.filter(confirmedId => confirmedId !== id))
  }

  async function submit(event) {
    event.preventDefault()
    if (sending) return
    const incomplete = revision.corrections.find(({ training }) => Object.keys(correctionErrors(training)).length > 0)
    if (incomplete) {
      setError('')
      checkTraining(incomplete.training)
      return
    }
    const unconfirmed = revision.corrections.find(({ training }) => !confirmedIds.includes(training.id))
    if (unconfirmed) {
      setError('')
      setFailure({ confirmationId: unconfirmed.training.id, fieldId: `correction-confirm-${unconfirmed.training.id}` })
      return
    }
    setSending(true)
    setError('')
    setFailure(null)
    try {
      await onSubmit(revision)
    } catch (failure) {
      setError(failure.message)
    } finally {
      setSending(false)
    }
  }

  return <section className="trainingCorrection">
    <p className="kicker">Correção solicitada · {revision.protocol}</p>
    <h1 ref={title} tabIndex="-1">{revision.corrections.length > 1 ? 'Corrigir treinamentos' : 'Corrigir treinamento'}</h1>
    <p className="correctionProgress" role="status">
      {remaining === 0 ? 'Todas as correções foram conferidas. Você já pode reenviar a LNT.'
        : `${confirmedIds.length} de ${revision.corrections.length} conferidos. ${remaining === 1 ? 'Falta 1 confirmação.' : `Faltam ${remaining} confirmações.`}`}
    </p>
    <form onSubmit={submit} noValidate>
      <fieldset className="correctionFields" disabled={sending}>
      {revision.corrections.map(({ training, index, reason }) => {
        const confirmationId = `correction-confirm-${training.id}`
        const confirmationError = failure?.confirmationId === training.id ? 'Confirme a correção deste treinamento antes de reenviar.' : ''
        return <section className="trainingCorrectionItem" key={training.id}>
          <div className="returnComposer trainingCorrectionReason">
            <strong>Devolutiva da Educação Continuada · {training.topic || `Treinamento ${index + 1}`}</strong>
            <p>{reason}</p>
          </div>
          <TrainingCard training={training} index={index} update={updateTraining} single showErrors={failure?.trainingId === training.id} />
          <label className="confirm correctionConfirm">
            <input type="checkbox" {...errorAttributes(confirmationId, confirmationError)} checked={confirmedIds.includes(training.id)}
              disabled={sending} onChange={event => confirmTraining(training, event.target.checked)} />
            <span><b>Conferi a correção deste treinamento</b><FieldError id={confirmationId} message={confirmationError} /></span>
          </label>
        </section>
      })}
      </fieldset>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="actions">
        <button type="button" className="back" onClick={onCancel} disabled={sending}>Cancelar correção</button>
        <button type="submit" className="primary" disabled={sending}>{sending ? 'Reenviando…' : 'Reenviar LNT para revisão'}</button>
      </div>
    </form>
  </section>
}

function UserPortalV2({ onLogout, onChangePassword }) {
  const [trainingRevision, setTrainingRevision] = useState(null)
  const [ownPlans, setOwnPlans] = useState([])
  const viewFromUrl=()=>({formulario:'form',plano:'plan'}[new URLSearchParams(window.location.search).get('tela')]||'home')
  const [view,setView]=useState(viewFromUrl), [draft,setDraft]=useState(()=>read('lnt-react-draft',initialDraft)), [items,setItems]=useState([]), [returnedPlans,setReturnedPlans]=useState([]), [status,setStatus]=useState(''), [loading,setLoading]=useState(true), [saving,setSaving]=useState(false), [profileName,setProfileName]=useState('')
  const [draftSaveError, setDraftSaveError] = useState(false)
  const mainRef = useRef(null)
  const previousView = useRef(view)
  const navigate = next => {
    if (next === view) return
    const url = new URL(window.location.href)
    const route = { form: 'formulario', plan: 'plano' }[next]
    if (route) url.searchParams.set('tela', route)
    else url.searchParams.delete('tela')
    url.hash = ''
    window.history.pushState({ portalView: next }, '', url)
    setView(next)
  }
  useEffect(()=>{const syncView=()=>setView(viewFromUrl());window.addEventListener('popstate',syncView);return()=>window.removeEventListener('popstate',syncView)},[])
  useEffect(() => {
    if (previousView.current === view) return
    previousView.current = view
    if (view !== 'form') {
      mainRef.current?.focus({ preventScroll: true })
      window.scrollTo(0, 0)
    }
  }, [view])
  useEffect(() => {
    try {
      localStorage.setItem('lnt-react-draft', JSON.stringify(draft))
      setDraftSaveError(false)
    } catch {
      setDraftSaveError(true)
    }
  }, [draft])

  function editDraft(update) {
    const savedAt = new Date().toISOString()
    setDraft(current => ({ ...update(current), savedAt }))
  }
  const loadUserData=()=>Promise.all([listTrainings(),listOwnPlansWithMessages()]).then(([trainings,plans])=>{setItems(trainings);setOwnPlans(plans);setReturnedPlans(plans.filter(plan=>plan.status==='Devolvido'))}).catch(error=>setStatus(`Erro ao carregar dados: ${error.message}`)).finally(()=>setLoading(false))
  useEffect(()=>{loadUserData();supabase?.auth.getUser().then(async({data})=>{if(!data.user)return;const profile=await getCurrentProfile(data.user.id);const name=profile.full_name||data.user.user_metadata?.full_name||'';const isDemoAccount=data.user.email?.trim().toLowerCase()===demoEmail;const managerName=name||(isDemoAccount?'Gestor de Demonstração':'');setProfileName(managerName);if(isDemoAccount){setDraft(current=>current.manager===managerName&&current.area==='Enfermagem'&&current.section==='UTI ADULTO'&&current.trainings?.length>=12?current:createDemoDraft(managerName));setStatus('Modo demonstração: 12 treinamentos fictícios foram carregados.')}else if(managerName)setDraft(current=>current.manager?.trim()?current:{...current,manager:managerName})}).catch(error=>setStatus(`Não foi possível carregar o perfil: ${error.message}`))},[])
  const complete=async()=>{setSaving(true);setStatus('');try{await createPlan(draft);await loadUserData();setDraft({...initialDraft,manager:profileName||draft.manager,trainings:[newTraining()]});setStatus(`${draft.trainings.length} treinamento(s) salvo(s).`);navigate('plan')}catch(error){setStatus(`Não foi possível salvar: ${error.message}`)}finally{setSaving(false)}}
  const finalize=async()=>{try{const count=await submitPlansForReview();await loadUserData();setStatus(`${count} LNT${count===1?'':'s'} enviada${count===1?'':'s'} para revisão.`)}catch(error){setStatus(`Não foi possível enviar: ${error.message}`)}}
  const reply=async(planId,message)=>{try{await sendReviewMessage(planId,message);await loadUserData();setStatus('Mensagem enviada para o administrador.')}catch(error){setStatus(`Não foi possível enviar: ${error.message}`)}}
  const revise = plan => {
    const returnedIds = getReturnedTrainingIds(plan)
    if (!returnedIds.length) {
      setTrainingRevision(null)
      const returnMessage = plan.review_messages?.find(message => message.author_id === plan.reviewed_by &&
        !message.returned_training_id && Date.parse(message.created_at) === Date.parse(plan.reviewed_at))
      setDraft({
        manager: plan.manager, role: plan.manager_role, area: plan.area, section: plan.section || '',
        headcount: String(plan.headcount), confirmed: false,
        trainings: (plan.trainings || []).map(training => ({ ...training, id: crypto.randomUUID() })),
        savedAt: new Date().toISOString(),
        returnReason: returnMessage?.message || 'Consulte o histórico de devolutivas da LNT.',
      })
      navigate('form')
      setStatus('Dados carregados para correção. Ao concluir, será criada uma nova versão da LNT.')
      return
    }

    const corrections = (plan.trainings || []).flatMap((training, index) => {
      if (!returnedIds.includes(training.id)) return []
      const request = (plan.review_messages || []).reduce((last, message) =>
        message.returned_training_id === training.id && (!last || message.id > last.id) ? message : last, null)

      return [{
        index,
        reason: request?.message || 'Consulte o histórico de devolutivas da LNT.',
        training: {
          ...training,
          risk_level: training.risk_level || riskLevels[1],
          competency_type: training.competency_type || competencyTypes[0],
          mandatory: training.mandatory ? 'Sim' : 'Não',
        },
      }]
    })
    if (corrections.length !== returnedIds.length) {
      setStatus('Há treinamentos devolvidos indisponíveis. Atualize a página.')
      return
    }

    setTrainingRevision({ planId: plan.id, protocol: plan.protocol, reviewedAt: plan.reviewed_at, corrections })
    setStatus('')
    navigate('form')
  }

  const updateRevisionTraining = (id, field, value) => {
    setTrainingRevision(current => current && {
      ...current,
      corrections: current.corrections.map(item => item.training.id === id
        ? { ...item, training: { ...item.training, [field]: value } }
        : item),
    })
  }

  const sendCorrection = async ({ planId, reviewedAt, corrections }) => {
    await resubmitCorrectedTrainings(planId, reviewedAt, corrections.map(item => item.training))
    setTrainingRevision(null)
    navigate('plan')
    await loadUserData()
    setStatus('Correções enviadas. A LNT voltou para revisão.')
  }
  return <>
    {saving && <SavingTrainingPage />}
    <div className="hospitalBar" aria-hidden="true" />
    <a className="skip" href="#main">Ir para o conteúdo</a>
    <div className="shell managerShell">
      <Header view={view} setView={navigate} onLogout={onLogout} onChangePassword={onChangePassword} />
      <main id="main" ref={mainRef} tabIndex={-1}>
        {loading ? <p className="loadingState" role="status">Carregando dados…</p> : <>
          {!(view === 'form' && trainingRevision) && <FeedbackPanel plans={returnedPlans} onReply={reply} onRevise={revise} />}
          {view === 'home' && <Home start={() => navigate('form')} openPlan={() => navigate('plan')} draftCount={countDraftTrainings(items)}
            draft={draft} draftSaveError={draftSaveError} />}
          {view === 'form' && (trainingRevision
            ? <TrainingCorrectionEditor key={trainingRevision.reviewedAt} revision={trainingRevision}
                onChange={updateRevisionTraining} onSubmit={sendCorrection}
                onCancel={() => { setTrainingRevision(null); navigate('home') }} />
            : <Wizard draft={draft} setDraft={editDraft} onComplete={complete} draftSaveError={draftSaveError} />)}
          {view === 'plan' && <Plan items={items} finalize={finalize} addMore={() => navigate('form')}
            cloneAction={<ClonePlan plans={ownPlans} sectors={sectors} sections={sections} onCloned={loadUserData} />} />}
        </>}
      </main>
    </div>
    {status && <div className="status" role="status" aria-live="polite">{status}</div>}
  </>
}

function Login({ onLogin, onSignUp, configError }) {
  const [creating, setCreating] = useState(false)
  const [role, setRole] = useState('usuario')
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [loading, setLoading] = useState(false)
  const [recovering, setRecovering] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const titleRef = useRef(null)
  const previousPanel = useRef(creating)
  useEffect(() => {
    if (previousPanel.current !== creating) titleRef.current?.focus()
    previousPanel.current = creating
  }, [creating])

  function changePanel() {
    setCreating(!creating)
    setShowPassword(false)
    setError('')
    setNotice('')
  }

  async function submit(event) {
    event.preventDefault()
    if (loading || configError) return
    const fields = new FormData(event.currentTarget)
    const name = fields.get('name')?.trim()
    const password = fields.get('password')
    setError('')
    setNotice('')
    if (!password.trim() || (creating && !name)) {
      setError(creating ? 'Preencha nome, e-mail e senha.' : 'Preencha e-mail e senha para continuar.')
      return
    }
    setLoading(true)
    try {
      if (creating) {
        setNotice(await onSignUp(name, email.trim(), password))
        setCreating(false)
        setShowPassword(false)
        setRole('usuario')
      } else {
        await onLogin(role, email.trim(), password)
      }
    } catch (failure) {
      setError(failure.message)
    } finally {
      setLoading(false)
    }
  }

  return <main className="accessPage">
    <section className="accessCard" aria-labelledby="access-title">
        <div className="accessArt" aria-hidden="true">
          <img className="accessArtBackdrop" src="/login-formas-lnt.webp" alt="" width="1124" height="1399" decoding="async" />
          <img className="accessMascot" src={creating ? '/mascote-criar-conta.png' : '/mascote-trilha-lnt.png'}
            alt="" width="1122" height="1402" decoding="async" />
        </div>
        <div className="accessContent">
          <header className="accessHeading">
            <PlatformBrand />
            <h1 id="access-title" ref={titleRef} tabIndex={-1}>{creating ? 'Crie sua conta' : 'Acesse a plataforma'}</h1>
            <p className="accessIntro">{creating ? 'Use seu e-mail institucional para criar um acesso de usuário.' : 'Entre com seu e-mail institucional.'}</p>
          </header>

          <form key={creating ? 'signup' : 'login'} className="accessForm" onSubmit={submit} aria-busy={loading}>
            {configError && <p className="error" role="alert">{configError}</p>}
            {notice && <p className="authNotice" role="status">{notice}</p>}
            {creating
              ? <label className="accessField">Nome completo<input type="text" name="name" autoComplete="name" required /></label>
              : <fieldset className="accessRoles" disabled={loading}>
                <legend>Tipo de acesso</legend>
                <div>
                  {[['usuario', 'Usuário'], ['admin', 'Administrador']].map(([value, label]) =>
                    <label key={value}>
                      <input type="radio" name="role" value={value} checked={role === value} onChange={() => { setRole(value); setError('') }} />
                      <span>{label}</span>
                    </label>)}
                </div>
              </fieldset>}
            <label className="accessField">E-mail
              <input type="email" name="email" autoComplete={creating ? 'email' : 'username'} required
                value={email} onChange={event => setEmail(event.target.value)} placeholder="nome@instituicao.com.br" />
            </label>
            <div className="accessField">
              <label htmlFor="access-password">Senha</label>
              <div className="accessPassword">
                <input id="access-password" name="password" type={showPassword ? 'text' : 'password'}
                  autoComplete={creating ? 'new-password' : 'current-password'} required
                  minLength={creating ? 6 : undefined} aria-describedby={creating ? 'access-password-hint' : undefined} />
                <button type="button" className="accessPasswordToggle" aria-controls="access-password"
                  aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'} title={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                  onClick={() => setShowPassword(value => !value)}>
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M2 12s3.6-6 10-6 10 6 10 6-3.6 6-10 6-10-6-10-6Z" />
                    <circle cx="12" cy="12" r="2.5" />
                    {showPassword && <path d="M4 4l16 16" />}
                  </svg>
                </button>
              </div>
              {creating && <small id="access-password-hint">Use pelo menos 6 caracteres.</small>}
            </div>
            {!creating && role === 'usuario' && <button type="button" className="accessTextButton accessRecovery"
              aria-haspopup="dialog" disabled={loading || !!configError} onClick={() => setRecovering(true)}>Esqueci minha senha</button>}
            {error && <p className="error" role="alert">{error}</p>}
            <button type="submit" className="primary accessSubmit" disabled={loading || !!configError}>
              {creating ? (loading ? 'Criando conta…' : 'Criar conta') : (loading ? 'Entrando…' : 'Entrar')}
            </button>
          </form>

          <div className="accessSwitch">
            <span>{creating ? 'Já tem acesso?' : 'Primeiro acesso?'}</span>
            <button type="button" className="accessTextButton" disabled={loading} onClick={changePanel}>
              {creating ? 'Voltar para entrar' : 'Criar uma conta'}
            </button>
          </div>
        </div>
    </section>
    {recovering && <RecoveryRequest email={email} onClose={() => setRecovering(false)} />}
  </main>
}

function AdminPortal({ onLogout }) {
  const [plans,setPlans]=useState([]), [openPlan,setOpenPlan]=useState(null), [selectedArea,setSelectedArea]=useState(''), [error,setError]=useState(''), [notice,setNotice]=useState(''), [loading,setLoading]=useState(true)
  const seenPending=useRef(new Set())
  const load=()=>listPlansForReview().then(data=>{setPlans(data);return data}).catch(value=>{setError(value.message);return null}).finally(()=>setLoading(false))
  useEffect(()=>{let active=true;const refresh=async(showNotice=false)=>{const data=await load();if(!active||!data)return;const pendingPlans=data.filter(plan=>plan.status==='Aguardando revisão');const fresh=pendingPlans.filter(plan=>!seenPending.current.has(plan.id));seenPending.current=new Set(pendingPlans.map(plan=>plan.id));if(showNotice&&fresh.length){const latest=fresh[0];setNotice(`🔔 Nova LNT recebida: ${latest.area}${latest.section?` · ${latest.section}`:''}${fresh.length>1?` (+${fresh.length-1})`:''}.`)}};refresh(false);const channel=supabase?.channel('admin-lnt-notifications').on('postgres_changes',{event:'UPDATE',schema:'public',table:'plans'},payload=>{if(payload.new?.status==='Aguardando revisão'){setNotice(`🔔 Nova LNT enviada${payload.new.area?`: ${payload.new.area}`:''}.`);refresh(false)}}).subscribe();const timer=window.setInterval(()=>refresh(true),30000);return()=>{active=false;window.clearInterval(timer);if(channel)supabase.removeChannel(channel)}},[])
  useEffect(()=>{if(!notice)return;const timer=window.setTimeout(()=>setNotice(''),8000);return()=>window.clearTimeout(timer)},[notice])
  const downloadPdf=async plan=>{const {downloadPlanPdf}=await import('./lib/planPdf');downloadPlanPdf(plan)}
  const approve=async plan=>{try{setError('');const reviewedAt=new Date().toISOString();await approvePlan(plan.id);await downloadPdf({...plan,status:'Aprovado',reviewed_at:reviewedAt});setNotice(`LNT de ${plan.area} aprovada. O PDF foi gerado.`);setOpenPlan(null);await load()}catch(value){setError(`Não foi possível aprovar: ${value.message}`)}}
  const areas=[...new Set(plans.map(plan=>plan.area).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'pt-BR'))
  const visiblePlans=selectedArea?plans.filter(plan=>plan.area===selectedArea):plans
  const pending=visiblePlans.filter(plan=>plan.status==='Aguardando revisão'), approved=visiblePlans.filter(plan=>plan.status==='Aprovado'), trainings=visiblePlans.reduce((total,plan)=>total+(plan.trainings?.length||0),0)
  return <><div className="hospitalBar"/><div className="shell"><header className="topbar"><PlatformBrand context="Painel administrativo" /><button className="logoutButton" onClick={onLogout}>Sair</button></header><main className="adminPage">{error&&<p className="error" role="alert">{error}</p>}{notice&&<p className="authNotice" role="status">{notice}</p>}<header><div><p className="kicker">Central de revisão · Ciclo 2027</p><h1>{selectedArea||'LNTs por setor'}</h1><p>{selectedArea?'Arquivos, revisões e documentos deste setor.':'Selecione um setor para visualizar suas LNTs separadamente.'}</p></div><span className="adminBadge">Acesso administrativo</span></header><section className="sectorBrowser" aria-label="Setores"><div className="sectorBrowserHeader"><div><h2>Setores</h2><p>Escolha uma área para abrir seus arquivos.</p></div>{selectedArea&&<button onClick={()=>{setSelectedArea('');setOpenPlan(null)}}>Ver todos os setores</button>}</div><div className="sectorGrid"><button className={!selectedArea?'active':''} onClick={()=>{setSelectedArea('');setOpenPlan(null)}}><span className="sectorIcon">⌂</span><b>Todos os setores</b><small>{plans.length} LNT{plans.length===1?'':'s'}</small></button>{areas.map(area=>{const areaPlans=plans.filter(plan=>plan.area===area),areaPending=areaPlans.filter(plan=>plan.status==='Aguardando revisão').length;return <button key={area} className={selectedArea===area?'active':''} onClick={()=>{setSelectedArea(area);setOpenPlan(null)}}><span className="sectorIcon">+</span><b>{area}</b><small>{areaPlans.length} LNT{areaPlans.length===1?'':'s'}{areaPending?` · ${areaPending} pendente${areaPending===1?'':'s'}`:''}</small></button>})}</div></section><div className="adminStats"><article><small>Aguardando revisão</small><b>{pending.length}</b><span>planos pendentes</span></article><article><small>Planos aprovados</small><b>{approved.length}</b><span>revisões concluídas</span></article><article><small>Treinamentos</small><b>{trainings}</b><span>temas cadastrados</span></article></div><section className="reviewQueue"><div className="queueTitle"><h2>{selectedArea?`Fila de ${selectedArea}`:'Fila de aprovação'}</h2><p>Planos mais recentes aparecem primeiro.</p></div>{loading?<p className="loadingState">Carregando LNTs...</p>:pending.length?pending.map(plan=><article className="reviewPlan" key={plan.id}><div className="reviewPlanSummary"><div><span className="pendingBadge">Aguardando revisão</span><h3>{plan.area}</h3><p>{plan.profiles?.full_name||plan.manager} · {plan.headcount} colaboradores · {plan.trainings?.length||0} treinamentos</p><small>Protocolo {plan.protocol}</small></div><button className="reviewButton" onClick={()=>setOpenPlan(openPlan===plan.id?null:plan.id)}>{openPlan===plan.id?'Fechar revisão':'Revisar LNT'}</button></div>{openPlan===plan.id&&<div className="reviewDetails"><div className="managerDetails"><span><small>Gestor</small><b>{plan.manager}</b></span><span><small>Cargo</small><b>{plan.manager_role}</b></span><span><small>Área</small><b>{plan.area}</b></span></div>{plan.trainings.map(training=><div className="reviewTraining" key={training.id}><div><small>Tema</small><b>{training.topic}</b><p>{training.need}</p></div><span><small>Público</small>{training.audience}</span><span><small>Período</small>{training.quarter}</span><span><small>Modalidade</small>{training.modality}</span><span><small>Prioridade</small>{training.priority}</span></div>)}<div className="approvalActions"><p>Ao aprovar, esta decisão ficará registrada e o PDF será baixado.</p><button className="approveButton" onClick={()=>approve(plan)}>Aprovar e gerar PDF ✓</button></div></div>}</article>):<div className="emptyState"><b>Nenhuma LNT aguardando revisão</b><span>{selectedArea?'Este setor não possui planos pendentes.':'Os novos envios dos usuários aparecerão aqui.'}</span></div>}</section>{approved.length>0&&<section className="approvedList"><h2>{selectedArea?`Arquivos aprovados de ${selectedArea}`:'Aprovadas recentemente'}</h2>{approved.map(plan=><article key={plan.id}><span><b>{plan.area}</b><small>{plan.manager} · {plan.protocol}</small></span><div className="approvedActions"><em>Aprovado</em><button onClick={()=>downloadPdf(plan)}>Baixar PDF</button></div></article>)}</section>}</main></div></>
}

function AdminConversations({ plans, onSend }) {
  const [drafts,setDrafts]=useState({})
  if(!plans.length)return null
  return <section className="adminConversations"><header><div><p className="kicker">Acompanhamento</p><h2>Conversas de LNTs devolvidas</h2></div><span>{plans.length}</span></header>{plans.map(plan=><article key={plan.id}><div className="conversationTitle"><b>{plan.area} · {plan.section||'Sem seção'}</b><small>{plan.profiles?.full_name||plan.manager}</small></div><div className="feedbackChat">{(plan.review_messages||[]).sort((a,b)=>new Date(a.created_at)-new Date(b.created_at)).map(item=><div className={`chatMessage ${item.profiles?.role==='admin'?'admin':'user'}`} key={item.id}><b>{item.profiles?.full_name||'Usuário'}</b><p>{item.message}</p><time>{new Date(item.created_at).toLocaleString('pt-BR')}</time></div>)}</div><form onSubmit={async event=>{event.preventDefault();const text=(drafts[plan.id]||'').trim();if(!text)return;await onSend(plan.id,text);setDrafts(current=>({...current,[plan.id]:''}))}}><textarea value={drafts[plan.id]||''} onChange={event=>setDrafts(current=>({...current,[plan.id]:event.target.value}))} placeholder="Responder ao gestor" maxLength="2000"/><button className="primary">Enviar resposta</button></form></article>)}</section>
}

const dayInMs = 86_400_000
const planQueueDate = plan => Date.parse(plan.submitted_at) || Date.parse(plan.created_at)

function AdminPortalV2({ onLogout, onChangePassword, onResetUserPassword }) {
  const [plans,setPlans]=useState([])
  const [loading,setLoading]=useState(true)
  const [loadError,setLoadError]=useState('')
  const [error,setError]=useState('')
  const [notice,setNotice]=useState('')
  const [notifications,setNotifications]=useState([])
  const [notificationsOpen,setNotificationsOpen]=useState(false)
  const notificationButton = useRef(null)
  const [refreshing, setRefreshing] = useState(false)
  const [page,setPage]=useState('home')
  const showOverview=page==='calendar'
  function selectPage(next){
    if(next==='calendar'){
      if (overdueOnly) setOverdueOnly(false)
      if (statusFilter === 'Em elaboração' || overdueOnly) setStatusFilter('')
      if(areaFilter&&!plans.some(p=>p.area===areaFilter&&p.status!=='Em elaboração'&&p.status!=='Substituído'))setAreaFilter('')
    }
    setPage(next);window.scrollTo(0,0)
  }
  const [openPlan,setOpenPlan]=useState(null)
  const [query,setQuery]=useState('')
  const [areaFilter,setAreaFilter]=useState('')
  const [statusFilter,setStatusFilter]=useState('')
  const [priorityFilter,setPriorityFilter]=useState('')
  const [oldestFirst, setOldestFirst] = useState(false)
  const [overdueOnly, setOverdueOnly] = useState(false)
  const [returnReasons,setReturnReasons]=useState({})
  const [stagedReturns,setStagedReturns]=useState({})
  const [reviewedReturn,setReviewedReturn]=useState(null)
  const seenPending=useRef(new Set())
  const reviewTarget=useRef(null)
  const queueTitle = useRef(null)

  function clearFilters() {
    setQuery('')
    setAreaFilter('')
    setStatusFilter('')
    setPriorityFilter('')
    setOverdueOnly(false)
  }

  function showOverdueQueue() {
    clearFilters()
    setStatusFilter('Aguardando revisão')
    setOverdueOnly(true)
    setOldestFirst(true)
    if (page === 'review') queueTitle.current?.focus()
    else setPage('review')
  }

  useEffect(() => {
    if (page === 'review' && overdueOnly) queueTitle.current?.focus()
  }, [page, overdueOnly])

  const openPlanReview = planId => {
    reviewTarget.current = planId
    setOverdueOnly(false)
    setPage('review')
    setOpenPlan(planId)
  }

  useEffect(() => {
    if (showOverview || !openPlan || reviewTarget.current !== openPlan) return
    const target = document.getElementById(`review-plan-${openPlan}`)
    if (target) {
      reviewTarget.current = null
      target.focus()
    }
  }, [openPlan, showOverview, plans])

  const stageTrainingReturn = (key, trainingId, reason) => {
    setStagedReturns(current => {
      const next = { ...current[key] }
      if (reason) next[trainingId] = reason
      else delete next[trainingId]
      return { ...current, [key]: next }
    })
    setReviewedReturn(current => current?.key === key && !current.sending ? null : current)
  }

  const sendReviewedReturn = async (plan, key, reasons) => {
    if (reviewedReturn?.sending || !Object.keys(reasons).length) return
    setReviewedReturn({ key, sending: true })
    try {
      await returnReviewedPlan(plan.id, plan.submitted_at, reasons)
      setStagedReturns(current => {
        const next = { ...current }
        delete next[key]
        return next
      })
      setOpenPlan(null)
      setReviewedReturn(null)
      setNotice('LNT revisada devolvida ao gestor com os treinamentos marcados.')
      await load()
    } catch (failure) {
      const message = failure.code === 'PGRST202'
        ? 'A devolução em lote depende da atualização do banco no Supabase.'
        : failure.message
      setReviewedReturn({ key, sending: false, message })
    }
  }

  const load=()=>listPlansForReview().then(data=>{setPlans(data);setLoadError('');return data}).catch(value=>{setLoadError(`Não foi possível carregar as LNTs. ${value.message}`);return null}).finally(()=>setLoading(false))
  const refreshPlans = async () => {
    setRefreshing(true)
    try {
      if (await load()) setNotice('LNTs atualizadas.')
    } finally {
      setRefreshing(false)
    }
  }

  useEffect(()=>{let active=true;const register=(plan,message)=>{const item={id:`${plan.id}-${Date.now()}`,planId:plan.id,area:plan.area,section:plan.section,message,createdAt:new Date().toISOString()};setNotifications(current=>[item,...current].slice(0,20));setNotice(message)};const refresh=async(show=false)=>{const data=await load();if(!active||!data)return;const pending=data.filter(plan=>plan.status==='Aguardando revisão');const fresh=pending.filter(plan=>!seenPending.current.has(plan.id));seenPending.current=new Set(pending.map(plan=>plan.id));if(show&&fresh.length)fresh.forEach(plan=>register(plan,`Nova LNT: ${plan.area}${plan.section?` · ${plan.section}`:''}`))};refresh(false);const channel=supabase?.channel('admin-dashboard-v2').on('postgres_changes',{event:'UPDATE',schema:'public',table:'plans'},payload=>{if(payload.new?.status==='Aguardando revisão'){register(payload.new,`Nova LNT enviada: ${payload.new.area||'setor não informado'}`);refresh(false)}}).subscribe();const timer=window.setInterval(()=>refresh(true),30000);return()=>{active=false;window.clearInterval(timer);if(channel)supabase.removeChannel(channel)}},[])
  useEffect(()=>{if(!notice)return;const timer=window.setTimeout(()=>setNotice(''),8000);return()=>window.clearTimeout(timer)},[notice])

  const downloadPdf=async plan=>{const {downloadPlanPdf}=await import('./lib/planPdf');downloadPlanPdf(plan)}
  const approve=async plan=>{try{setError('');await approvePlan(plan.id);await downloadPdf({...plan,status:'Aprovado',reviewed_at:new Date().toISOString()});setNotice(`LNT de ${plan.area} aprovada e PDF gerado.`);setOpenPlan(null);await load()}catch(value){setError(`Não foi possível aprovar: ${value.message}`)}}
  const returnForRevision=async plan=>{try{const reason=(returnReasons[plan.id]||'').trim();await returnPlanForRevision(plan.id,reason);setReturnReasons(current=>({...current,[plan.id]:''}));setNotice(`LNT de ${plan.area} devolvida ao gestor.`);setOpenPlan(null);await load()}catch(value){setError(`Não foi possível devolver: ${value.message}`)}}
  const replyToManager=async(planId,message)=>{try{await sendReviewMessage(planId,message);setNotice('Resposta enviada ao gestor.');await load()}catch(value){setError(`Não foi possível responder: ${value.message}`)}}
  const areas=[...new Set(plans.map(plan=>plan.area).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'pt-BR'))
  const pending=plans.filter(plan=>plan.status==='Aguardando revisão')
  const approved=plans.filter(plan=>plan.status==='Aprovado')
  const submitted=plans.filter(p=>!['Em elaboração','Substituído'].includes(p.status))
  const submittedAreas=sectors.filter(area=>submitted.some(p=>p.area===area))
  const trainings=submitted.reduce((total,plan)=>total+(plan.trainings?.length||0),0)
  const now = Date.now()
  const isOverdue = plan => plan.status === 'Aguardando revisão' && now - planQueueDate(plan) > 3 * dayInMs
  const overdue = pending.filter(isOverdue).length
  const coverage=Math.round((submittedAreas.length/sectors.length)*100)||0
  const filterAreas = showOverview
    ? areas.filter(area => submitted.some(plan => plan.area === area))
    : areas
  const normalizedQuery=normalizeSearch(query.trim())
  const filtered=plans.filter(plan=>{
    const matchesQuery = !normalizedQuery || matchesPlanSearch(plan, normalizedQuery)
      || plan.trainings?.some(item => normalizeSearch(item.topic || '').includes(normalizedQuery))
    return matchesQuery && (!overdueOnly || isOverdue(plan)) &&
      (!areaFilter || plan.area === areaFilter) && (!statusFilter || plan.status === statusFilter) &&
      (!priorityFilter || (plan.trainings || []).some(item => item.priority === priorityFilter))
  }).sort((a, b) => {
    const first = planQueueDate(a)
    const second = planQueueDate(b)
    if (!Number.isFinite(first)) return Number.isFinite(second) ? 1 : 0
    if (!Number.isFinite(second)) return -1
    return oldestFirst ? first - second : second - first
  })

  return <><div className="hospitalBar" aria-hidden="true"/><a className="skip" href="#admin-main">Ir para o conteúdo</a><div className="shell adminShellV2">
    <header className="topbar adminTopbarV2">
      <PlatformBrand context="Central administrativa · Ciclo 2027" />
      <div className="adminHeaderActions">
        <div className="notificationHub" onKeyDown={event => {
          if (event.key === 'Escape' && notificationsOpen) {
            setNotificationsOpen(false)
            notificationButton.current?.focus()
          }
        }}>
          <button ref={notificationButton} className="notificationBell" type="button"
            aria-label={`Notificações (${notifications.length})`} aria-expanded={notificationsOpen}
            aria-controls={notificationsOpen ? 'admin-notifications' : undefined} onClick={() => setNotificationsOpen(value => !value)}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" /></svg>
            {notifications.length > 0 && <b aria-hidden="true">{notifications.length}</b>}
          </button>
          {notificationsOpen && <div className="notificationPanel" id="admin-notifications">
            <header><strong>Notificações</strong><button type="button" disabled={!notifications.length} onClick={() => {
              setNotifications([])
              notificationButton.current?.focus()
            }}>Limpar</button></header>
            {notifications.length ? notifications.map(item => <button type="button" key={item.id} onClick={() => {
              setStatusFilter('')
              setAreaFilter('')
              setPriorityFilter('')
              setQuery(item.area || '')
              openPlanReview(item.planId)
              setNotificationsOpen(false)
            }}><b>{item.message}</b><small>{new Date(item.createdAt).toLocaleString('pt-BR')}</small></button>)
              : <p>Nenhuma notificação nova.</p>}
          </div>}
        </div>
        <AccountMenu onChangePassword={onChangePassword} onResetUserPassword={onResetUserPassword} onLogout={onLogout} />
      </div>
    </header>
    <main className="adminPage adminDashboardV2" id="admin-main" tabIndex={-1}>
      <header className="centralTitle"><h1>Central de LNTs</h1>
        <button className="refreshButton" type="button" disabled={loading || refreshing} onClick={refreshPlans}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 10a8 8 0 1 0-1.8 7.1M20 4v6h-6" /></svg>
          {refreshing ? 'Atualizando…' : 'Atualizar LNTs'}
        </button>
      </header>
      {error&&<p className="error" role="alert">{error}</p>}{loadError&&<p className="error" role="alert">{loadError}</p>}{notice&&<p className="authNotice" role="status">{notice}</p>}
      <div className="centralLayout"><AdminNav page={page} select={selectPage}/><div className="centralContent">
      {!loading && !loadError && <Executive plans={plans} sectors={sectors} page={page} selectPage={selectPage}/>}
      {loading&&<p role="status">Carregando LNTs…</p>}
      <div hidden={!['calendar','review'].includes(page)} className="workArea">
      {!loading&&!loadError&&<section className="centralNumbers" aria-label="Resumo dos envios">{[
        ['Aguardando revisão',pending.length,'LNTs na fila'],
        ['Há mais de 3 dias',overdue,'Dentro da fila de revisão'],
        ['Aprovadas',approved.length,'LNTs com parecer favorável'],
        ['Adesão dos setores',coverage+'%',submittedAreas.length+' de '+sectors.length+' setores com envio']
      ].map(([name, value, hint]) => <article key={name}>
        <div>{name}<Help name={name} /></div><b>{value}</b><small>{hint}</small>
        {name === 'Há mais de 3 dias' && <button type="button" className="overdueQueueButton"
          onClick={showOverdueQueue} aria-label="Ver LNTs aguardando revisão há mais de 3 dias">Ver na fila</button>}
      </article>)}</section>}
      <div className="workTitle"><div><h2>{showOverview?'Calendário e envios':'Revisão de LNTs'}</h2>
        <p>{showOverview?'Selecione um dia para ver a agenda. Os filtros também se aplicam aos arquivos exportados.':'Busque uma LNT e abra a análise para aprovar ou solicitar ajustes.'}</p></div>
      <ClonePlan plans={plans} sectors={sectors} sections={sections} admin
        onCloned={async () => { clearFilters(); setStatusFilter('Aguardando revisão'); await load() }}/>
      </div>
      <section className="adminFiltersV2" aria-label="Filtros das LNTs">
        <label className="adminSearch"><span>Buscar</span><input value={query} onChange={event=>setQuery(event.target.value)} placeholder="Gestor, protocolo, setor ou tema"/></label>
        <label><span>Setor</span><select value={areaFilter} onChange={event=>setAreaFilter(event.target.value)}><option value="">Todos os setores</option>{filterAreas.map(area=><option key={area}>{area}</option>)}</select></label>
        <label><span>Status</span><select value={statusFilter} onChange={event => {
          setStatusFilter(event.target.value)
          if (event.target.value !== 'Aguardando revisão') setOverdueOnly(false)
        }}>
          <option value="">{showOverview ? 'Todos os envios' : 'Todos'}</option>
          <option>Aguardando revisão</option><option>Devolvido</option><option>Aprovado</option>
          {!showOverview && <option>Em elaboração</option>}
        </select></label>
        <label><span>Prioridade</span><select value={priorityFilter} onChange={event=>setPriorityFilter(event.target.value)}><option value="">Todas</option>{priorities.map(priority=><option key={priority}>{priority}</option>)}</select></label>
        <button type="button" onClick={clearFilters}>Limpar filtros</button>
      </section>
      {showOverview ? <SubmittedPlansOverview plans={plans} loading={loading} loadError={loadError} query={query}
        area={areaFilter} status={statusFilter} priority={priorityFilter} onReview={openPlanReview} /> :
        <section className="reviewQueue adminQueueV2">
        <div className="queueTitle reviewQueueToolbar">
          <div>
            <h2 ref={queueTitle} tabIndex={-1}>Fila de trabalho</h2>
            <p role="status">{filtered.length} resultado{filtered.length === 1 ? '' : 's'}{overdueOnly ? ' · aguardando há mais de 3 dias' : ''}</p>
          </div>
          <div className="reviewQueueOptions">
            {overdueOnly && <button type="button" className="smallButton" onClick={() => {
              setOverdueOnly(false)
              queueTitle.current?.focus()
            }}>Remover filtro de espera</button>}
            <div>
              <label htmlFor="review-queue-order">Ordenar envios</label>
              <select id="review-queue-order" value={oldestFirst ? 'oldest' : 'recent'}
                onChange={event => setOldestFirst(event.target.value === 'oldest')}>
                <option value="recent">Mais recentes</option>
                <option value="oldest">Mais antigos</option>
              </select>
            </div>
          </div>
        </div>
        {loading ? <p className="loadingState">Carregando LNTs...</p> : filtered.length ? filtered.map(plan => {
          const age = Math.max(0, Math.floor((now - planQueueDate(plan)) / dayInMs))
          const isOpen = openPlan === plan.id
          const revisionKey = plan.id + ':' + (plan.submitted_at || '')
          const reasons = stagedReturns[revisionKey] || {}
          const markedCount = Object.keys(reasons).length
          const sendingReturn = Boolean(reviewedReturn?.sending)
          const statusClass = plan.status === 'Aprovado' ? 'approved' : plan.status === 'Devolvido' ? 'returned' : 'pending'
          return <article className="reviewPlan" key={plan.id}>
            <div className="reviewPlanSummary">
              <div>
                <span className={'workStatus ' + statusClass}>{plan.status}</span>
                <h3>{plan.area}</h3>
                <p>{plan.section || 'Seção não informada'} · {plan.profiles?.full_name || plan.manager}</p>
                <small>Protocolo {plan.protocol || 'em geração'} · {plan.trainings?.length || 0} treinamentos {plan.status === 'Aguardando revisão' && Number.isFinite(age) && <>· há {age} dia{age === 1 ? '' : 's'}</>}</small>
              </div>
              <button type="button" id={`review-plan-${plan.id}`} className="reviewButton" aria-expanded={isOpen} onClick={() => setOpenPlan(isOpen ? null : plan.id)}>
                {isOpen ? 'Fechar' : 'Analisar LNT'}
              </button>
            </div>
            {isOpen && <div className="reviewDetails">
              <div className="managerDetails reviewManagerFields">
                <span><small>Gestor</small><b>{plan.manager}</b></span>
                <span><small>Cargo</small><b>{plan.manager_role}</b></span>
                <span><small>Setor</small><b>{plan.area}</b></span>
                <span><small>Seção</small><b>{plan.section || 'Não informada'}</b></span>
                <span><small>Quantidade de colaboradores</small><b>{plan.headcount ?? 'Não informado'}</b></span>
              </div>
              <TrainingReviewList trainings={plan.trainings} returnedTrainingIds={getReturnedTrainingIds(plan)}
                reviewMessages={plan.review_messages || []} pendingReasons={reasons} disabled={sendingReturn}
                onStageReturn={plan.status === 'Aguardando revisão'
                  ? (trainingId, reason) => stageTrainingReturn(revisionKey, trainingId, reason)
                  : undefined} />
              <div className="approvalActions">
                <button type="button" className="pdfButton" onClick={() => downloadPdf(plan)}>Baixar PDF</button>
                {plan.status === 'Aguardando revisão' &&
                  <button type="button" className="approveButton" disabled={sendingReturn || markedCount > 0}
                    onClick={() => approve(plan)}>Aprovar LNT ✓</button>}
              </div>
              {plan.status === 'Aguardando revisão' && <div className="reviewedReturnActions">
                <p role="status">{markedCount === 1 ? '1 treinamento marcado para devolução' : markedCount + ' treinamentos marcados para devolução'}</p>
                {reviewedReturn?.key === revisionKey && reviewedReturn.message &&
                  <p className="error" role="alert">{reviewedReturn.message}</p>}
                <button type="button" className="returnButton" disabled={sendingReturn || !markedCount}
                  onClick={() => sendReviewedReturn(plan, revisionKey, reasons)}>
                  {sendingReturn && reviewedReturn?.key === revisionKey ? 'Enviando devolutiva…' : 'Devolver LNT revisada'}
                </button>
                <details className="wholePlanReturn">
                <summary className="returnButton">Devolver LNT inteira</summary>
                <form className="returnComposer" onSubmit={event => {
                  event.preventDefault()
                  returnForRevision(plan)
                }}>
                  <label>
                    <span>Motivo da devolução da LNT inteira</span>
                    <textarea value={returnReasons[plan.id] || ''} onChange={event => setReturnReasons(current => ({ ...current, [plan.id]: event.target.value }))}
                      minLength={10} maxLength={2000} required placeholder="Explique o que o gestor precisa corrigir na LNT" />
                  </label>
                  <button type="submit" className="returnButton" disabled={sendingReturn}>Confirmar devolução da LNT</button>
                </form>
                </details>
              </div>}
            </div>}
          </article>
        }) : !loadError && <div className="emptyState"><b>Nenhuma LNT encontrada</b><span>Ajuste os filtros ou aguarde novos envios.</span></div>}
      </section>}
      <section className="coverageStrip"><div><b>{submittedAreas.length} de {sectors.length} setores</b><span>{trainings} treinamentos enviados</span></div><div className="coverageTrack" role="progressbar" aria-label="Cobertura de setores" aria-valuemin="0" aria-valuemax="100" aria-valuenow={coverage}><i style={{width:`${coverage}%`}}/></div></section>
      <AdminConversations plans={plans.filter(plan=>plan.status==='Devolvido')} onSend={replyToManager}/>
      </div>
    </div></div></main></div></>
}

const routeFor=role=>role==='admin'?'/admin':'/usuario'
function AuthenticatedApp(){
  const [session,setSession]=useState(null), [loading,setLoading]=useState(true), [path,setPath]=useState(window.location.pathname)
  const [passwordDialog, setPasswordDialog] = useState(null)
  useEffect(()=>{if(!supabase){setLoading(false);return}supabase.auth.getSession().then(async({data})=>{if(data.session){const profile=await getCurrentProfile(data.session.user.id);setSession({auth:data.session,role:profile.role})}}).catch(()=>supabase.auth.signOut()).finally(()=>setLoading(false));const {data:{subscription}}=supabase.auth.onAuthStateChange((_event,next)=>{if(!next){setSession(null);setPasswordDialog(null)}});return()=>subscription.unsubscribe()},[])
  useEffect(()=>{const sync=()=>setPath(window.location.pathname);window.addEventListener('popstate',sync);return()=>window.removeEventListener('popstate',sync)},[])
  useEffect(()=>{if(loading)return;const expected=session?routeFor(session.role):'/login';if(path!==expected){window.history.replaceState({},'',expected);setPath(expected)}},[session,path,loading])
  const login=async(role,email,password)=>{if(!supabase)throw new Error('Configure as variáveis do Supabase no arquivo .env.');const {data,error}=await supabase.auth.signInWithPassword({email,password});if(error)throw new Error('E-mail ou senha inválidos.');const profile=await getCurrentProfile(data.user.id);if(profile.role!==role){await supabase.auth.signOut();throw new Error(`Esta conta não possui perfil de ${role==='admin'?'administrador':'usuário'}.`)}setSession({auth:data.session,role:profile.role})}
  const signUp=async(name,email,password)=>{if(!supabase)throw new Error('Configure as variáveis do Supabase no arquivo .env.');const {data,error}=await supabase.auth.signUp({email,password,options:{data:{full_name:name.trim()}}});if(error){const message=error.message||'';if(message==='User already registered')throw new Error('Este e-mail já está cadastrado.');if(/email signups are disabled|signup is disabled/i.test(message))throw new Error('O cadastro por e-mail está desativado no Supabase. Peça ao administrador para ativar Email e permitir novos cadastros.');if(/email rate limit exceeded|over_email_send_rate_limit/i.test(message))throw new Error('Limite temporário de e-mails atingido no Supabase. Aguarde antes de tentar novamente ou desative a confirmação de e-mail; para produção, configure um SMTP próprio.');throw new Error(message)}if(!data.session)throw new Error('A confirmação de e-mail ainda está ativada no Supabase. Desative “Confirm email” para permitir acesso imediato.');const profile=await getCurrentProfile(data.user.id);setSession({auth:data.session,role:profile.role});return 'Conta criada e acesso liberado.'}
  const logout=async()=>{await supabase?.auth.signOut();setSession(null);setPasswordDialog(null)}
  if(loading)return <main className="loadingState">Carregando sessão...</main>
  if(!session)return <Login onLogin={login} onSignUp={signUp} configError={isSupabaseConfigured?'':'Configure VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY no arquivo .env.'}/>
  const openOwnPassword = () => setPasswordDialog('own')
  return <>
    {session.role === 'admin'
      ? <AdminPortalV2 onLogout={logout} onChangePassword={openOwnPassword} onResetUserPassword={() => setPasswordDialog('admin')} />
      : <UserPortalV2 onLogout={logout} onChangePassword={openOwnPassword} />}
    {passwordDialog && <PasswordDialog mode={passwordDialog} onClose={() => setPasswordDialog(null)} />}
  </>
}

export default function App() {
  if (isPasswordRecovery) {
    return <main className="authPage"><PlatformBrand className="authBrand" /><PasswordRecovery /></main>
  }
  return <AuthenticatedApp />
}
