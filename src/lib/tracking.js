export const todayBR = () => new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Sao_Paulo'}).format(new Date())
export const br = date => date?.split('-').reverse().join('/') || '—'
export function plus(date,days){
  const d=new Date(date+'T12:00:00Z')
  d.setUTCDate(d.getUTCDate()+Number(days))
  return d.toISOString().slice(0,10)
}
export function trackingRows(plans,records,today=todayBR()){
  const limit=plus(today,7)
  return plans.filter(p=>!['Em elaboração','Substituído'].includes(p.status)).flatMap(p=>(p.trainings||[]).map(t=>{
    const r=records[t.id]||{status:'Pendente'}
    const done=r.status==='Realizado'
    const date=r.scheduled||t.scheduled_date
    const due=done&&t.effectiveness_days?plus(r.completed,t.effectiveness_days):null
    const deadline=done?due:date
    let alert=''
    if(r.status!=='Cancelado'&&!r.measured){
      const type=done?'Avaliação':'Treinamento'
      if(!deadline||(!done&&!deadline.startsWith('2027-'))) alert=done?'Definir prazo':'Revisar data'
      else if(deadline<today) alert=type+' em atraso'
      else if(deadline<=limit) alert=type+' em até 7 dias'
    }
    return {t,r,date,due,alert,sector:p.area,section:p.section,protocol:p.protocol,approval:p.status}
  })).sort((a,b)=>Number(!!b.alert)-Number(!!a.alert)||(a.due||a.date||'').localeCompare(b.due||b.date||''))
}
export function totals(rows){
  const count=test=>rows.filter(({r})=>test(r)).length
  const measured=count(r=>r.measured)
  const completed=count(r=>r.status==='Realizado')
  return {
    completed,measured,achieved:count(r=>r.achieved===true),
    pending:count(r=>r.status==='Pendente'),cancelled:count(r=>r.status==='Cancelado'),
    alerts:rows.filter(a=>a.alert).length
  }
}
