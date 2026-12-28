export const fmt = n => n.toLocaleString('pt-BR',{maximumFractionDigits:2})
const count = (items, test) => items.filter(test).length
const sum = (items, key) => items.reduce((s,t)=>s+(Number(t[key])||0),0)
function distribution(items,key){
  const counts = new Map()
  for(const item of items){
    const label = item[key] || 'Não informado'
    counts.set(label,(counts.get(label)||0)+1)
  }
  return [...counts].sort((a,b)=>b[1]-a[1])
}
export function executive(plans,sectors){
  const sent = plans.filter(p=>!['Em elaboração','Substituído'].includes(p.status))
  const rows = sent.flatMap(p=>(p.trainings||[]).map(t=>({...t,area:p.area||'Sem setor',status:p.status})))
  const areas = [...new Set([...sectors,...sent.map(p=>p.area||'Sem setor')])].map(name=>{
    const group = rows.filter(t=>t.area===name)
    return [name,count(sent,p=>(p.area||'Sem setor')===name),group.length,count(group,t=>t.priority==='Alta'),fmt(sum(group,'duration_hours')),fmt(sum(group,'target_count'))]
  }).sort((a,b)=>b[2]-a[2]||a[0].localeCompare(b[0],'pt-BR'))
  const missing = areas.filter(a=>!a[1]).map(a=>a[0])
  const covered = sectors.length-missing.length
  const months = Array.from({length:12},(_,i)=>[
    new Date(2027,i,1).toLocaleDateString('pt-BR',{month:'long'}),
    count(rows,t=>t.scheduled_date?.startsWith('2027-'+String(i+1).padStart(2,'0')+'-'))
  ])
  const peak = Math.max(...months.map(m=>m[1]))
  const high = rows.filter(t=>t.priority==='Alta')
  const topics = new Map()
  for(const t of rows){
    const key=t.topic?.trim().toLocaleLowerCase('pt-BR').replace(/\s+/g,' ')
    if(!key) continue
    if(!topics.has(key)) topics.set(key,new Set())
    topics.get(key).add(t.area)
  }
  const cards = [
    ['LNTs enviadas',sent.length],['Treinamentos',rows.length],['Setores com envio',covered+' / '+sectors.length],
    ['Adesão dos setores',sectors.length?fmt(100*covered/sectors.length)+'%':'—'],
    ['LNTs aprovadas',count(sent,p=>p.status==='Aprovado')],['Obrigatórios',count(rows,t=>t.mandatory===true)],
    ['Prioridade alta',high.length],['Carga prevista',fmt(sum(rows,'duration_hours'))+' h'],
    ['Participações previstas',fmt(sum(rows,'target_count'))]
  ]
  const findings=[
    peak ? 'Maior demanda em '+months.filter(m=>m[1]===peak).map(m=>m[0]).join(', ')+' ('+peak+' por mês). Validar disponibilidade de instrutores e salas.' : 'Nenhum treinamento com data em 2027.',
    'Prioridade alta em LNTs ainda sem aprovação: '+count(high,t=>t.status!=='Aprovado')+'. Priorizar a revisão com os gestores.',
    'Datas ausentes: '+count(rows,t=>!t.scheduled_date)+'. Fora de 2027: '+count(rows,t=>t.scheduled_date&&!t.scheduled_date.startsWith('2027-'))+'. Solicitar confirmação aos setores.',
    'Sem responsável: '+count(rows,t=>!t.responsible?.trim())+'. Sem duração: '+count(rows,t=>!Number(t.duration_hours))+'. Sem público estimado: '+count(rows,t=>!Number(t.target_count))+'. Completar os cadastros antes de dimensionar recursos.',
    'Temas com título igual em mais de um setor: '+count([...topics.values()],s=>s.size>1)+'. Avaliar turmas conjuntas conforme público e objetivos.',
  ]
  return {cards,findings,areas,missing,charts:[
    ['Datas sugeridas em 2027',months],['Situação das LNTs',distribution(sent,'status')],
    ['Prioridade',distribution(rows,'priority')],['Risco',distribution(rows,'risk_level')],
    ['Modalidade',distribution(rows,'modality')],['Competência',distribution(rows,'competency_type')]
  ]}
}
export const scope = 'Base da Central de LNTs, sem rascunhos e versões substituídas. Adesão = setores cadastrados com envio / setores cadastrados. Horas e participações somam valores informados por treinamento, sem multiplicar pela frequência. Uma pessoa pode participar de várias ações.'
