import {jsPDF} from 'jspdf'
import autoTable from 'jspdf-autotable'
import {scope} from './executive.js'

export function report({cards,charts,findings,areas}){
  const d=new jsPDF(), ink=[16,52,73], teal=[0,111,107], pale=[235,246,245]
  const text=(s,x,y,size=10,bold=false,color=ink)=>d.setTextColor(...color).setFontSize(size).setFont('helvetica',bold?'bold':'normal').text(String(s),x,y)
  function header(title){
    d.setFillColor(...ink).rect(0,0,210,32,'F')
    text('HUSF     /     EDUCAÇÃO CONTINUADA                                      DIRETORIA     /     2027',14,11,10,true,[255,255,255])
    text(title,14,24,20,true,[255,255,255])
  }
  header('Planejamento de treinamentos')
  cards.forEach(([label,value],i)=>{
    const x=14+i%3*62,y=40+Math.floor(i/3)*25
    d.setFillColor(...pale).roundedRect(x,y,58,22,2,2,'F')
    text(label,x+4,y+7,9)
    text(value,x+4,y+17,16,true,teal)
  })
  text('Pontos para decisão',14,126,15,true)
  let y=137
  findings.forEach((s,i)=>{
    text(i+1,14,y,11,true,teal)
    const lines=d.setFontSize(11).setFont('helvetica','normal').splitTextToSize(s,171)
    d.setTextColor(...ink).text(lines,23,y)
    y+=lines.length*4.6+7
  })
  text('Critérios de leitura',14,252,11,true,teal)
  d.setFont('helvetica','normal').setFontSize(9).text(d.splitTextToSize(scope,181),14,259)
  d.addPage()
  header('Distribuição da demanda')
  const heights=[43,43]
  charts.forEach(([title,values],i)=>{
    const col=[0,1,1,1,0,1][i],x=14+col*94
    let top=heights[col]
    text(title,x,top,12,true)
    top+=9
    const max=Math.max(1,...values.map(a=>a[1]))
    for(const [label,n] of values){
      text(label,x,top,9)
      text(n,x+76,top,9,true,teal)
      d.setFillColor(...pale).rect(x,top+2,84,2,'F')
      if(n)d.setFillColor(...teal).rect(x,top+2,84*n/max,2,'F')
      top+=7.8
    }
    heights[col]=top+10
  })
  text('Cada gráfico usa como escala o maior valor do grupo. A situação conta LNTs. Os demais contam treinamentos.',14,276,8)
  d.addPage()
  autoTable(d,{margin:{top:51,bottom:19},head:[['Setor','LNTs','Treinos','Alta','Horas','Participações']],body:areas,
    styles:{fontSize:9,cellPadding:2.1,textColor:ink},headStyles:{fillColor:teal,textColor:255},
    alternateRowStyles:{fillColor:pale},willDrawPage(){
      header('Demanda por setor')
      text('Alta indica prioridade alta. Setores com zero LNTs ainda não enviaram o levantamento.',14,42)
    }})
  const pages=d.getNumberOfPages()
  for(let i=1;i<=pages;i++){
    d.setPage(i)
    d.setDrawColor(187,212,216).line(14,282,196,282)
    text('Central de LNTs    /    Planejamento 2027    /    Emitido em '+new Date().toLocaleDateString('pt-BR'),14,289,9)
    text(i+' / '+pages,185,289,9,true)
  }
  return d
}
