import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import { fmt } from './executive.js'
import {br} from './tracking.js'

const present = value => String(value ?? '').trim() !== ''
const field = value => present(value) ? String(value).trim() : '—'
const lines = (...parts) => parts.filter(present).join('\n')
const validDate = t => t.scheduled_date?.startsWith('2027-')
const dateLabel = t => validDate(t) ? t.scheduled_date.split('-').reverse().join('/') :
  t.scheduled_date ? 'Revisar ano' : 'A definir'
const ready = t => [t.indicator_name,t.target_value,t.effectiveness_method,t.effectiveness_days].every(present)

export function trainingGroups(plans,records=null){
  const groups = new Map()
  for(const p of plans){
    if(['Em elaboração','Substituído'].includes(p.status)) continue
    const sector=p.area || 'Sem setor'
    for(const t of p.trainings || []){
      if(!groups.has(sector)) groups.set(sector,[])
      const tracking=records ? records[t.id]||{status:'Pendente'} : null
      groups.get(sector).push({...t,tracking,scheduled_date:tracking?.scheduled||t.scheduled_date,section:p.section,status:p.status,protocol:p.protocol})
    }
  }
  for(const rows of groups.values()) rows.sort((a,b)=>
    (validDate(a)?a.scheduled_date:'z').localeCompare(validDate(b)?b.scheduled_date:'z') ||
    field(a.topic).localeCompare(field(b.topic),'pt-BR'))
  return [...groups].sort(([a],[b])=>a.localeCompare(b,'pt-BR'))
}

export function trainingReport(groups, evaluation=false){
  const doc = new jsPDF('landscape','mm','a4')
  const rows=groups.flatMap(([,items])=>items)
  const ink=[16,52,73], teal=[0,110,106]
  const title=evaluation?'Indicadores e efetividade':'Plano Anual de Treinamento'
  const count=(items,test)=>items.filter(test).length
  const total=(items,key)=>fmt(items.reduce((s,t)=>s+Number(t[key]||0),0))
  doc.setProperties({title:title+' 2027',author:'HUSF · Educação Continuada'})
  function header(section){
    doc.setFillColor(...ink).rect(0,0,297,30,'F')
    doc.setTextColor(255).setFont('helvetica','bold').setFontSize(10).text('HUSF   /   EDUCAÇÃO CONTINUADA     •     CICLO 2027',12,10)
    doc.setFontSize(19).text(title,12,23)
    doc.setFontSize(13).text(section,285,22,{align:'right'})
  }
  const table = {
    margin:{left:12,right:12,top:45,bottom:18},rowPageBreak:'avoid',
    styles:{fontSize:9,cellPadding:2.3,textColor:ink,valign:'middle'},
    headStyles:{fillColor:teal,textColor:255},alternateRowStyles:{fillColor:[239,247,247]}
  }
  const summary = groups.map(([name,items])=>[
    name,items.length,...(evaluation ? [
      count(items,t=>present(t.indicator_name)),count(items,t=>present(t.baseline_value)),
      count(items,t=>present(t.target_value)),count(items,ready)
    ] : [count(items,t=>t.status==='Aprovado'),count(items,t=>!validDate(t)),total(items,'duration_hours'),total(items,'target_count')])
  ])
  autoTable(doc,{...table,margin:{...table.margin,top:69},
    willDrawPage(){
      header('Síntese por setor')
      doc.setFontSize(14).setTextColor(...ink).text(rows.length+' treinamentos em '+groups.length+' setores',12,42)
      doc.setFont('helvetica','normal').setFontSize(10).text(evaluation ?
        [rows[0]?.tracking ? 'Avaliações registradas: '+count(rows,t=>t.tracking.measured)+'. Metas atingidas: '+count(rows,t=>t.tracking.achieved)+'.' : 'Acompanhamento indisponível. Este documento contém apenas o planejamento.',
         'Plano de avaliação definido = indicador, meta, método de efetividade e prazo informados. Verifique também se há linha de base.',
         'Após a execução, compare o valor medido com a meta e a linha de base. Registre a data, a evidência e a ação necessária.'] :
        ['Proposta para revisão. A data sugerida depende de confirmação do setor. A coluna de aprovações conta treinamentos em LNTs aprovadas.',
         'Datas a revisar incluem registros sem data ou fora de 2027. Horas e participações somam os valores informados, sem multiplicar pela frequência.',
         'Uma pessoa pode participar de várias ações. Antes da execução, confirme os responsáveis e a disponibilidade das equipes.'],12,50,{lineHeightFactor:1.4})
    },
    head:[evaluation?['Setor','Treinamentos','Com indicador','Com linha de base','Com meta','Plano de avaliação definido']:
      ['Setor','Treinamentos','Em LNTs aprovadas','Datas a revisar','Horas previstas','Participações previstas']],
    body:summary,columnStyles:{0:{fontStyle:'bold'}},
    foot:[['Total',rows.length,...[2,3,4,5].map((i)=>!evaluation&&i>=4?total(rows,i===4?'duration_hours':'target_count'):summary.reduce((s,r)=>s+r[i],0))]],
    showFoot:'lastPage',footStyles:{fillColor:ink,textColor:255}
  })
  for(const [sector,items] of groups){
    doc.addPage()
    const widths=evaluation?[57,50,37,45,46,38]:[34,55,58,45,41,40]
    autoTable(doc,{...table,
      willDrawPage(){
        header(sector)
        doc.setFontSize(10).setTextColor(...ink).setFont('helvetica','normal').text(evaluation ?
          'Preencher a última coluna após a avaliação. O prazo é contado a partir da realização do treinamento.' :
          'Datas sugeridas para 2027. A situação corresponde à LNT enviada pelo setor.',12,39)
      },
      columnStyles:Object.fromEntries(widths.map((cellWidth,i)=>[i,{cellWidth,fontStyle:i===(evaluation?0:1)?'bold':'normal'}])),
      head:[evaluation?['Treinamento / seção','Indicador','Linha de base e meta','Avaliação e evidência','Efetividade e prazo','Resultado e data']:
        ['Data / situação','Treinamento / seção','Objetivo','Público e vagas','Formato e duração','Prioridade e risco']],
      body:items.map(t=> {
        const name=lines(field(t.topic),t.section,t.protocol)
        return evaluation ? [
          name,field(t.indicator_name),lines('Base: '+field(t.baseline_value),'Meta: '+field(t.target_value)),
          lines(field(t.assessment_method),field(t.evidence_method)),
          lines(field(t.effectiveness_method),t.effectiveness_days?t.effectiveness_days+' dias':'Prazo a definir'),
          t.tracking?.measured ? lines(t.tracking.result,br(t.tracking.measured),t.tracking.achieved?'Meta atingida':'Meta não atingida') : t.tracking?.status==='Cancelado'?'Cancelado':'_____________\n\n___ / ___ / ____'
        ] : [
          lines(dateLabel(t),t.status,t.tracking?.status,t.tracking?.completed&&br(t.tracking.completed)),name,field(t.objective),
          lines(field(t.audience),'Previstos: '+field(t.target_count),present(t.coverage_target)?'Cobertura: '+t.coverage_target+'%':''),
          lines(field(t.modality),t.duration_hours?fmt(Number(t.duration_hours))+' h':'Duração a definir',t.frequency),
          lines('Prioridade: '+field(t.priority),'Risco: '+field(t.risk_level),t.mandatory?'Obrigatório':'',t.responsible||'Responsável a definir')
        ]
      })
    })
  }
  const pages=doc.getNumberOfPages()
  for(let i=1;i<=pages;i++){
    doc.setPage(i).setDrawColor(184,209,211).line(12,196,285,196)
    doc.setTextColor(...ink).setFontSize(9).setFont('helvetica','normal')
    doc.text('Central de LNTs   /   '+new Date().toLocaleDateString('pt-BR')+'     •     Exclui rascunhos e versões substituídas. Traço indica dado não informado.',12,203)
    doc.text(i+' / '+pages,285,203,{align:'right'})
  }
  return doc
}
