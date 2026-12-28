import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'

export function calendarPdf(entries, sent) {
  const doc = new jsPDF('landscape', 'mm', 'a4')
  const ink = [16,54,73], teal = [0,113,110]
  const title = sent ? 'Calendário de envios das LNTs' : 'Calendário de treinamentos'
  doc.setProperties({title, author:'HUSF · Educação Continuada'})
  const groups = new Map()
  for (const item of entries) {
    const key = item.date.slice(0,7)
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key).push(item)
  }
  let first = true
  for (const key of [...groups.keys()].sort((a,b) => (a || 'z').localeCompare(b || 'z'))) {
    if (!first) doc.addPage()
    first = false
    const group = groups.get(key)
    const month = key ? new Date(key+'-01T12:00').toLocaleDateString('pt-BR',{month:'long',year:'numeric'}) : 'Sem data informada'
    const label = month[0].toUpperCase()+month.slice(1)
    autoTable(doc, {
      margin:{top:46,bottom:17,left:12,right:12},
      head:[[sent ? 'Envio' : 'Data sugerida','Treinamento','Setor / seção','Gestor(a)','Responsável','Status da LNT']],
      body:group.map(({date,plan,training})=>[
        date ? date.split('-').reverse().join('/')+'\n'+new Date(date+'T12:00').toLocaleDateString('pt-BR',{weekday:'long'}) : '—',
        training?.topic || 'Tema não informado',[plan.area,plan.section].filter(Boolean).join(' / ') || '—',
        plan.manager || plan.profiles?.full_name || '—',training?.responsible || '—',plan.status
      ]),
      rowPageBreak:'avoid',styles:{fontSize:10,cellPadding:2.7,textColor:ink,valign:'middle'},
      headStyles:{fillColor:teal,textColor:255}, alternateRowStyles:{fillColor:[239,247,247]},
      columnStyles:{0:{cellWidth:32},1:{cellWidth:65,fontStyle:'bold'},2:{cellWidth:53},3:{cellWidth:43},4:{cellWidth:45},5:{cellWidth:35}},
      willDrawPage(){
        doc.setFillColor(...ink).rect(0,0,297,29,'F')
        doc.setTextColor(255).setFont('helvetica','bold').setFontSize(10).text('HUSF   /   EDUCAÇÃO CONTINUADA',12,10)
        doc.setFontSize(21).text(title,12,22)
        doc.setFontSize(16).text(label,285,21,{align:'right'})
        doc.setTextColor(...ink).setFont('helvetica','normal').setFontSize(10)
        doc.text(sent ? 'A data indica o envio da LNT pelo setor.' : 'As datas são sugestões dos setores. Confirme a programação com a Educação Continuada.',12,39)
        doc.text(group.length+' '+(group.length===1?'registro':'registros'),285,39,{align:'right'})
      }
    })
  }
  const total = doc.getNumberOfPages()
  for(let page=1;page<=total;page++){
    doc.setPage(page).setDrawColor(195,218,220).line(12,196,285,196)
    doc.setFont('helvetica','normal').setFontSize(9).setTextColor(...ink)
    doc.text('LNT   /   Emitido em '+new Date().toLocaleDateString('pt-BR'),12,203)
    doc.text(page+' / '+total,285,203,{align:'right'})
  }
  return doc
}
