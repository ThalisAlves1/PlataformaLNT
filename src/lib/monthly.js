import {coverage,pct,points,ratio,summarize} from './goals.js'
import {todayBR} from './tracking.js'

export const fields={person_hours:'Horas-pessoa realizadas',responses:'Respostas válidas',satisfied:'Respostas satisfeitas',assessed:'Avaliados em aprendizagem',passed:'Aprovados na avaliação'}
export const analysisFields={owner:'Função responsável pela análise',facts:'Resultados e evidências',causes:'Hipóteses de causa',risks:'Riscos e prioridades',decision:'Decisão e acompanhamento'}
export const actionFields={what:'O que fazer',why:'Por quê',where:'Onde',who:'Função responsável',when:'Prazo',how:'Como executar',resources:'Recursos necessários',check:'Verificação e evidências',act:'Ajuste ou padronização'}
export const phases=['Planejar','Executar','Verificar','Agir','Concluída']
export const months=Array.from({length:12},(_,i)=>'2027-'+String(i+1).padStart(2,'0'))
export const label=m=>new Date(m+'-01T12:00').toLocaleDateString('pt-BR',{month:'long',year:'numeric'})
export const num=n=>n==null?'—':n.toLocaleString('pt-BR',{maximumFractionDigits:2})
export function validateCounts(values,participants){
  for(const [a,b] of [['satisfied','responses'],['passed','assessed']]){
    if((values[a]==null)!==(values[b]==null))return 'Informe juntos os campos de '+fields[b].toLowerCase()+' e '+fields[a].toLowerCase()+'.'
    if(values[a]>values[b]||(participants!=null&&values[b]>participants))return 'Confira '+fields[b].toLowerCase()+'. O total deve comportar os resultados positivos e não superar os participantes.'
  }
  if(participants===0&&values.person_hours>0)return 'Confira as horas informadas para um treinamento sem participantes.'
}
export function monthly(rows,month,staff,today=todayBR()){
  const done=rows.filter(a=>a.r.status==='Realizado'&&a.r.completed?.startsWith(month))
  const planned=rows.filter(a=>a.approval==='Aprovado'&&a.date?.startsWith(month)&&a.date<=today&&a.r.status!=='Cancelado')
  const mandatory=done.filter(a=>a.t.mandatory===true)
  const required=summarize(mandatory), all=summarize(done)
  const sum=k=>done.reduce((n,a)=>n+(a.r[k]??0),0)
  const miss=k=>done.filter(a=>a.r[k]==null).length
  const hours=done.length&&!miss('person_hours')?sum('person_hours'):null
  const rate=(name,n,d,missing=0)=>({name,value:ratio(n,d),base:n+' / '+d,missing})
  const metrics=[
    rate('Execução do plano aprovado',planned.filter(a=>a.r.status==='Realizado').length,planned.length),
    rate('Cobertura de conclusão',all.graduates,all.eligible,all.missing),
    rate('Adesão aos obrigatórios',required.graduates,required.eligible,required.missing),
    {name:'Horas por colaborador',value:hours!=null&&staff>0?hours/staff:null,base:num(hours)+' h / '+num(staff),missing:miss('person_hours'),hours:true},
    rate('Satisfação',sum('satisfied'),sum('responses'),miss('responses')),
    rate('Aprendizagem',sum('passed'),sum('assessed'),miss('assessed')),
    rate('Avaliações de eficácia',done.filter(a=>a.r.measured).length,done.length),
    rate('Metas de eficácia atingidas',all.success,all.evaluated)
  ]
  const below=done.filter(a=>coverage(a).status==='Abaixo da meta')
  const late=done.filter(a=>!a.r.measured&&a.due&&a.due<today)
  const failures=done.filter(a=>a.r.measured&&a.t.target_value?.trim()&&a.r.achieved===false)
  return {metrics,done:done.length,issues:[...new Set([...below,...late,...failures])],
    summary:done.length?done.length+' realizados. Cobertura abaixo da meta em '+below.length+'. Avaliações vencidas: '+late.length+'. Metas de eficácia não atingidas: '+failures.length+'.':'Nenhum treinamento registrado como realizado no período.'}
}
export function compare(current,previous){
  return current.metrics.map((m,i)=>{
    const prev=previous?.metrics[i].value
    const format=n=>m.hours&&n!=null?num(n)+' h':pct(n)
    const diff=prev!=null&&m.value!=null?m.value-prev:null
    return [m.name,m.base,format(m.value),format(prev),m.hours?format(diff):points(diff),String(m.missing)]
  })
}
export const headers=['Indicador','Base de cálculo','Resultado','Mês anterior','Variação','Sem base¹']
export const methods=[
  '¹ Treinamentos sem base de cálculo para horas, satisfação, aprendizagem ou cobertura. Traço indica resultado indisponível.',
  'Execução considera ações aprovadas previstas até hoje, sem cancelamentos. Demais indicadores usam o mês de realização.',
  'Cobertura e adesão usam concluintes elegíveis / elegíveis previstos por treinamento. Adesão considera só os obrigatórios.',
  'Horas por colaborador = horas-pessoa efetivas / quadro ativo informado. Exige horas de todos os treinamentos realizados.',
  'Satisfação = respostas satisfeitas / válidas. Aprendizagem = aprovados / avaliados. Uma resposta por pessoa e treinamento.',
  'Eficácia = avaliações / realizados. Alcance = metas atingidas / avaliações com meta. Os percentuais usam totais acumulados no mês.',
  'Metas institucionais em aberto. As comparações com metas individuais usam as LNTs. Variações de taxas em pontos percentuais.'
]
