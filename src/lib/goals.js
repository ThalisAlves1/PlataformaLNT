export const pct = n => n==null?'—':n.toLocaleString('pt-BR',{maximumFractionDigits:2})+'%'
export const points = n => n==null?'—':n.toLocaleString('pt-BR',{maximumFractionDigits:2,signDisplay:'exceptZero'})+' p.p.'
export const ratio = (n,d) => d>0 ? 100*n/d : null
export function coverage({t,r}){
  const target=Number(t.coverage_target)>0&&Number(t.coverage_target)<=100?Number(t.coverage_target):null
  const valid=r.status==='Realizado'&&Number.isInteger(r.eligible)&&r.eligible>0&&
    Number.isInteger(r.graduates)&&r.graduates>=0&&r.graduates<=r.eligible&&
    (r.participants==null||r.graduates<=r.participants)
  const rate=valid?ratio(r.graduates,r.eligible):null
  const gap=rate==null||target==null?null:rate-target
  const status=r.status!=='Realizado'?r.status:!valid?r.eligible===0?'Sem elegíveis':'Sem apuração':
    target==null?'Meta em aberto':gap>=0?'Atingida':'Abaixo da meta'
  return {target,rate,gap,status}
}
export function summarize(rows){
  const done=rows.filter(a=>a.r.status==='Realizado')
  const measured=done.filter(a=>a.r.measured&&typeof a.r.achieved==='boolean'&&a.t.target_value?.trim())
  const valid=done.filter(a=>coverage(a).rate!==null)
  const sum=k=>valid.reduce((n,a)=>n+a.r[k],0)
  const eligible=sum('eligible'),graduates=sum('graduates')
  return {eligible,graduates,rate:ratio(graduates,eligible),missing:done.length-valid.length,
    done:done.length,evaluated:measured.length,success:measured.filter(a=>a.r.achieved).length,
    below:done.filter(a=>coverage(a).status==='Abaixo da meta').length}
}
