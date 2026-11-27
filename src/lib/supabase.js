import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

export const isSupabaseConfigured = Boolean(url && anonKey)
export const supabase = isSupabaseConfigured
  ? createClient(url, anonKey, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } })
  : null

export async function getCurrentProfile(userId) {
  const { data, error } = await supabase.from('profiles').select('id, full_name, role').eq('id', userId).single()
  if (error) throw error
  return data
}

export async function listTrainings() {
  const { data, error } = await supabase.from('trainings').select('*, plans!inner(manager, area, section, status, protocol, submitted_at, user_id)').order('created_at', { ascending: false })
  if (error) throw error
  return data.map(row => ({ ...row, manager: row.plans.manager, area: row.plans.area, section: row.plans.section, status: row.plans.status, planId: row.plans.protocol, submittedAt: row.plans.submitted_at, userId: row.plans.user_id }))
}

const trainingToRow = training => ({
  topic: training.topic,
  need: training.need,
  need_source: training.need_source,
  process_name: training.process_name,
  risk_description: training.risk_description,
  risk_level: training.risk_level,
  objective: training.objective,
  competency_type: training.competency_type,
  indicator_name: training.indicator_name,
  baseline_value: training.baseline_value || null,
  target_value: training.target_value,
  audience: training.audience,
  target_count: training.target_count ? Number(training.target_count) : null,
  coverage_target: Number(training.coverage_target),
  mandatory: training.mandatory === 'Sim',
  scheduled_date: training.scheduled_date || null,
  duration_hours: Number(training.duration_hours),
  responsible: training.responsible,
  quarter: training.quarter,
  priority: training.priority,
  frequency: training.frequency,
  modality: training.modality || 'Presencial',
  evidence_method: training.evidence_method,
  assessment_method: training.assessment_method,
  effectiveness_method: training.effectiveness_method,
  effectiveness_days: Number(training.effectiveness_days),
})

export async function createPlan(draft) {
  const { data: { user } } = await supabase.auth.getUser()
  const { data: plan, error: planError } = await supabase.from('plans').insert({ user_id: user.id, manager: draft.manager, manager_role: draft.role, area: draft.area, section: draft.section, headcount: Number(draft.headcount), status: 'Em elaboração' }).select('id').single()
  if (planError) throw planError
  const rows = draft.trainings.map(training => ({ plan_id: plan.id, ...trainingToRow(training) }))
  const { data, error } = await supabase.from('trainings').insert(rows).select()
  if (error) throw error
  return data
}

export async function submitPlansForReview() {
  const { data, error } = await supabase.rpc('submit_own_draft_plans')
  if (error) throw error
  return data
}

export async function listPlansForReview() {
  const { data, error } = await supabase.from('plans').select('*, profiles!plans_user_id_fkey(full_name), trainings(*), review_messages(*, profiles!review_messages_author_id_fkey(full_name, role))').order('created_at', { ascending: false })
  if (error) throw error
  return data
}

export async function approvePlan(planId) {
  const { data: { user } } = await supabase.auth.getUser()
  const { error } = await supabase.from('plans').update({ status: 'Aprovado', reviewed_by: user.id, reviewed_at: new Date().toISOString() }).eq('id', planId).eq('status', 'Aguardando revisão')
  if (error) throw error
}

export async function returnPlanForRevision(planId, message) {
  const reason = message.trim()
  if (reason.length < 10) throw new Error('Informe uma justificativa com pelo menos 10 caracteres.')
  const { error } = await supabase.rpc('return_plan_for_revision', { target_plan_id: planId, return_message: reason })
  if (error) throw error
}

export async function returnReviewedPlan(planId, submittedAt, reasons) {
  const { error } = await supabase.rpc('return_reviewed_plan', {
    target_plan_id: planId,
    expected_submitted_at: submittedAt ?? null,
    training_returns: Object.entries(reasons).map(([trainingId, reason]) => ({
      training_id: trainingId,
      reason,
    })),
  })
  if (error) throw error
}

export async function resubmitCorrectedTrainings(planId, reviewedAt, trainings) {
  const { error } = await supabase.rpc('resubmit_corrected_trainings', {
    target_plan_id: planId,
    expected_reviewed_at: reviewedAt,
    corrected_trainings: trainings.map(training => ({
      training_id: training.id,
      training_values: trainingToRow(training),
    })),
  })
  if (error) throw error
}

export async function listOwnPlansWithMessages() {
  const { data, error } = await supabase.from('plans').select('*, trainings(*), review_messages(*, profiles!review_messages_author_id_fkey(full_name, role))').order('created_at', { ascending: false })
  if (error) throw error
  return data
}

export async function sendReviewMessage(planId, message) {
  const body = message.trim()
  if (!body) throw new Error('Digite uma mensagem.')
  const { data: { user } } = await supabase.auth.getUser()
  const { error } = await supabase.from('review_messages').insert({ plan_id: planId, author_id: user.id, message: body })
  if (error) throw error
}
