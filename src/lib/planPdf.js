import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'

const formatDate = value => value ? new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(value)) : 'Não informado'
const safeName = value => (value || 'LNT').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9_-]+/g, '-').replace(/^-|-$/g, '')

export function downloadPlanPdf(plan) {
  const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' })
  const width = pdf.internal.pageSize.getWidth()
  const cyan = [0, 157, 171]
  const dark = [23, 59, 67]
  const muted = [97, 118, 123]

  const drawHeader = () => {
    pdf.setFillColor(...cyan)
    pdf.rect(0, 0, width, 8, 'F')
    pdf.setFillColor(242, 183, 9)
    pdf.rect(width - 68, 0, 68, 8, 'F')
    pdf.setTextColor(...dark)
    pdf.setFont('helvetica', 'bold')
    pdf.setFontSize(19)
    pdf.text('Plano Anual de Treinamento 2027', 14, 22)
    pdf.setTextColor(...muted)
    pdf.setFont('helvetica', 'normal')
    pdf.setFontSize(9)
    pdf.text('Relatório da LNT aprovada pela Educação Continuada', 14, 29)
  }

  drawHeader()
  pdf.setFillColor(239, 248, 249)
  pdf.roundedRect(14, 36, width - 28, 29, 3, 3, 'F')
  const fields = [
    ['Protocolo', plan.protocol || 'Não informado'],
    ['Status', plan.status || 'Aprovado'],
    ['Área ou unidade', plan.area],
    ['Seção', plan.section || 'Não informada'],
    ['Gestor responsável', plan.manager],
    ['Cargo ou função', plan.manager_role],
    ['Colaboradores', String(plan.headcount ?? 'Não informado')],
    ['Enviado em', formatDate(plan.submitted_at)],
    ['Aprovado em', formatDate(plan.reviewed_at || new Date())],
  ]
  const columnWidth = (width - 36) / 4
  fields.forEach(([label, value], index) => {
    const x = 18 + (index % 4) * columnWidth
    const y = 44 + Math.floor(index / 4) * 12
    pdf.setFont('helvetica', 'bold'); pdf.setFontSize(7); pdf.setTextColor(...muted); pdf.text(label.toUpperCase(), x, y)
    pdf.setFont('helvetica', 'normal'); pdf.setFontSize(9); pdf.setTextColor(...dark); pdf.text(String(value || 'Não informado').slice(0, 42), x, y + 5)
  })

  pdf.setFont('helvetica', 'bold'); pdf.setFontSize(13); pdf.setTextColor(...dark); pdf.text('Treinamentos aprovados', 14, 76)
  autoTable(pdf, {
    startY: 81,
    margin: { left: 14, right: 14, top: 18, bottom: 15 },
    head: [['#', 'Tema e origem', 'Risco', 'Objetivo e indicador', 'Público e cobertura', 'Agenda', 'Evidência', 'Efetividade']],
    body: (plan.trainings || []).map((item, index) => [index + 1, `${item.topic}\n${item.need_source || 'Origem não informada'}`, `${item.risk_level || 'Não informado'}\n${item.risk_description || item.need}`, `${item.objective || 'Não informado'}\n${item.indicator_name || ''}: ${item.baseline_value || '—'} → ${item.target_value || '—'}`, `${item.audience}\n${item.target_count || '—'} pessoas · meta ${item.coverage_target || '—'}%`, `${item.scheduled_date || item.quarter}\n${item.duration_hours || '—'}h · ${item.modality}`, `${item.evidence_method || 'Não informada'}\n${item.assessment_method || ''}`, `${item.effectiveness_method || 'Não informado'}\nApós ${item.effectiveness_days || '—'} dias`]),
    theme: 'grid',
    styles: { font: 'helvetica', fontSize: 7.5, cellPadding: 2.5, lineColor: [207, 226, 229], lineWidth: .25, textColor: dark, valign: 'middle', overflow: 'linebreak' },
    headStyles: { fillColor: cyan, textColor: [255, 255, 255], fontStyle: 'bold', halign: 'center' },
    alternateRowStyles: { fillColor: [244, 251, 251] },
    columnStyles: { 0: { cellWidth: 8, halign: 'center' }, 1: { cellWidth: 34 }, 2: { cellWidth: 38 }, 3: { cellWidth: 48 }, 4: { cellWidth: 37 }, 5: { cellWidth: 31 }, 6: { cellWidth: 34 }, 7: { cellWidth: 34 } },
    didDrawPage: data => {
      if (data.pageNumber > 1) drawHeader()
      const page = pdf.internal.getNumberOfPages()
      pdf.setFontSize(7); pdf.setTextColor(...muted); pdf.text(`${plan.protocol || 'LNT'}  •  Página ${page}`, width - 14, pdf.internal.pageSize.getHeight() - 7, { align: 'right' })
    },
  })
  const total = pdf.internal.getNumberOfPages()
  for (let page = 1; page <= total; page += 1) {
    pdf.setPage(page)
    pdf.setFontSize(7); pdf.setTextColor(...muted); pdf.text(`Documento gerado em ${formatDate(new Date())}`, 14, pdf.internal.pageSize.getHeight() - 7)
  }
  pdf.save(`LNT-${safeName(plan.protocol || plan.area)}.pdf`)
}
