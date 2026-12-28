import {jsPDF} from 'jspdf'
import autoTable from 'jspdf-autotable'
import {roadmap} from './roadmap.js'
import {definitions,groups} from './portfolio.js'
import {todayBR,br} from './tracking.js'

export function planPdf(){
  const doc=new jsPDF('landscape','mm','a4')
  const dark=[16,52,73],teal=[0,111,107]
  function page(title,description,head,body,widths){
    if(doc.getNumberOfPages()>0&&title!=='Plano de implantação 2027')doc.addPage()
    doc.setFillColor(...dark).rect(0,0,297,35,'F')
    doc.setTextColor(255).setFont('helvetica','bold').setFontSize(10).text('HUSF    /    EDUCAÇÃO CONTINUADA     •     PROPOSTA PARA A DIRETORIA',14,12)
    doc.setFontSize(21).text(title,14,26)
    doc.setFont('helvetica','normal').setTextColor(...dark).setFontSize(11).text(doc.splitTextToSize(description,265),14,45)
    autoTable(doc,{startY:60,margin:14,head:[head],body,styles:{fontSize:10,cellPadding:2.8,textColor:dark},
      headStyles:{fillColor:teal},alternateRowStyles:{fillColor:[237,246,246]},
      columnStyles:widths.map(cellWidth=>({cellWidth}))})
  }
  page('Plano de implantação 2027','Decisão proposta: validar responsáveis e calendário de coleta. Manter as metas de cada LNT e pactuar as demais após análise da linha de base. Este plano não é uma lista de exigências da ONA.',
    ['Prazo sugerido','Responsáveis propostos','Como executar','Evidência de conclusão'],roadmap,[38,47,120,64])
  groups.forEach((g,i)=>page(g,[
    'Apuração mensal, exceto adesão dos setores, anual. Para taxas, dividir a contagem pela base e multiplicar por 100. Para horas, usar a divisão simples. Base zero ou ausente não gera resultado.',
    'Apuração mensal. Dividir a contagem pela base e multiplicar por 100. Usar dados agregados e eliminar duplicidades. Distinguir pessoas com obrigações em dia de participações em turmas.',
    'Apuração mensal. Para taxas, dividir a contagem pela base e multiplicar por 100. Para impacto, subtrair a taxa anterior da posterior em pontos percentuais. A variação isolada não comprova causalidade.'
  ][i],['Indicador','Numerador','Denominador','Responsável e fonte','Coleta'],
    definitions.filter(m=>m.group===g).map(m=>[m.id+'. '+m.name,m.n,m.d,m.source,m.auto==null?'Manual':'Portal']),[55,54,68,67,25]))
  for(let i=1;i<=doc.getNumberOfPages();i++){
    doc.setPage(i).setTextColor(...dark).setFontSize(9).text('Versão 1.0    /    '+br(todayBR())+'    /    Validar com a Qualidade e os gestores antes da implantação',14,201)
    doc.text(i+' / '+doc.getNumberOfPages(),283,201,{align:'right'})
  }
  return doc
}
