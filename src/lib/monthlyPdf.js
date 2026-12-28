import {jsPDF} from 'jspdf'
import autoTable from 'jspdf-autotable'
import {headers,analysisFields,actionFields,methods,label} from './monthly.js'
import {br,todayBR} from './tracking.js'
import {roadmap} from './roadmap.js'
export function monthlyPdf({period,sector,analysis,actions,revision},rows,summary,items=[]){
  const doc=new jsPDF('landscape','mm','a4')
  const dark=[16,52,73],teal=[0,111,107]
  const title='Educação Continuada · '+label(period.slice(0,7))
  doc.setProperties({title,author:'HUSF'})
  function header(section){
    doc.setFillColor(...dark).rect(0,0,297,28,'F')
    doc.setTextColor(255).setFont('helvetica','bold').setFontSize(10)
    doc.text('HUSF    /    DIRETORIA     •     '+section,12,10)
    doc.setFontSize(18).text(title,12,22)
    doc.setFontSize(12).text(sector||'Todos os setores',285,21,{align:'right'})
  }
  const opts={margin:{left:12,right:12,top:36,bottom:18},styles:{fontSize:10,cellPadding:2.4,textColor:dark},
    headStyles:{fillColor:teal,textColor:255},alternateRowStyles:{fillColor:[237,246,246]},rowPageBreak:'avoid'}
  header('DESEMPENHO MENSAL')
  doc.setFontSize(11).setTextColor(...dark).text(summary,12,39)
  autoTable(doc,{...opts,startY:47,head:[headers],body:rows,columnStyles:{0:{fontStyle:'bold'},2:{fontStyle:'bold',textColor:teal}}})
  doc.setFont('helvetica','normal').setFontSize(9).setTextColor(...dark)
  doc.text(methods,12,doc.lastAutoTable.finalY+10,{lineHeightFactor:1.38})
  doc.addPage()
  const lines=Object.entries(analysisFields).map(([k,name])=>[name,analysis[k]?.trim()||'Não informado'])
  if(!actions.length)lines.push(['Plano de ação','Nenhuma ação cadastrada para o período.'])
  for(const [i,a] of actions.entries()){
    lines.push([{content:'Ação '+(i+1)+'   /   '+a.phase,colSpan:2,styles:{fillColor:teal,textColor:255,fontStyle:'bold'}}])
    for(const [key,name] of Object.entries(actionFields))lines.push([name,key==='when'?br(a[key]):a[key]?.trim()||'A definir'])
  }
  autoTable(doc,{...opts,willDrawPage:()=>header('ANÁLISE CRÍTICA    /    5W2H E PDCA'),body:lines,columnStyles:{0:{cellWidth:68,fontStyle:'bold'}}})
  if(items.length){
    doc.addPage()
    autoTable(doc,{...opts,willDrawPage:()=>header('PAINEL DE INDICADORES   /   TRAÇO = SEM BASE'),
      head:[['Indicador','Base','Resultado','Direção','Fonte ou evidência']],
      body:items.map(m=>[m.id+'. '+m.name+(m.context?' · '+m.context:''),m.base.replace('→',' para '),m.result+(m.missing?' (parcial)':''),m.direction,analysis.indicators?.[m.id]?.source||m.source]),
      styles:{...opts.styles,fontSize:9,cellPadding:1.6}})
    doc.addPage()
    autoTable(doc,{...opts,willDrawPage:()=>header('PLANO INSTITUCIONAL 2027   /   PROPOSTA PARA VALIDAÇÃO'),
      head:[['Etapa','Responsáveis propostos','Ações','Entrega']],body:roadmap,columnStyles:{0:{cellWidth:40},1:{cellWidth:45},3:{cellWidth:60}}})
  }
  const pages=doc.getNumberOfPages()
  for(let i=1;i<=pages;i++){
    doc.setPage(i).setFont('helvetica','normal').setTextColor(...dark).setFontSize(9)
    doc.setDrawColor(190,211,215).line(12,196,285,196)
    doc.text('Central de LNTs e Gestão 2027    /    Emitido em '+br(todayBR())+'    /    Indicadores atualizados na emissão    /    Análise '+(revision?'v'+revision:'pendente'),12,203)
    doc.text(i+' / '+pages,285,203,{align:'right'})
  }
  return doc
}
