import {Help} from './AdminNav'
import {executive,scope} from '../lib/executive'
import {report} from '../lib/executivePdf'
import './executive.css'
import {useState} from 'react'
import {trainingGroups,trainingReport} from '../lib/trainingReports'
import Tracking,{useTracking} from './Tracking'
import Home from './Home'
import Goals from './Goals'
import Monthly from './Monthly'
import {trackingRows,totals} from '../lib/tracking'

export default function Executive({plans,sectors,page,selectPage}){
  const tracking=useTracking()
  const [editing,edit]=useState(null)
  const [detail,setDetail]=useState(false)
  const data=executive(plans,sectors)
  const available=!tracking.error&&!tracking.loading&&!tracking.temporary
  if(available){
    const s=totals(trackingRows(plans,tracking.records))
    data.findings.push('Realizados: '+s.completed+' · Pendentes: '+s.pending+' · Cancelados: '+s.cancelled+' · Avaliados: '+s.measured+' · Metas atingidas: '+s.achieved+'.')
  }else data.findings.push('Dados de execução e eficácia indisponíveis nesta consulta.')
  const [sector,setSector]=useState('')
  const groups=trainingGroups(plans,available?tracking.records:null)
  const selected=groups.filter(([name])=>!sector||sector===name)
  function download(evaluation){
    const label=sector.replace(/[^a-zA-Z0-9À-ÿ-]/g,'-')||'Geral'
    trainingReport(selected,evaluation).save('HUSF-'+(evaluation?'Indicadores':'PAT')+'-2027-'+label+'.pdf')
  }
  return <>
    {['home','alerts'].includes(page)&&<Home page={page} select={selectPage} plans={plans} editing={editing}
      open={row=>{edit(row);selectPage('tracking')}} tracking={tracking} rows={available?trackingRows(plans,tracking.records):null}/>}
    {page==='goals'&&<div className="dailyTools portfolioNav">
      <button aria-pressed={!detail} onClick={()=>setDetail(false)}>20 indicadores e plano</button>
      <button aria-pressed={detail} onClick={()=>setDetail(true)}>Por LNT</button>
    </div>}
    <div hidden={page!=='goals'||!detail}>
      {available?<Goals rows={trackingRows(plans,tracking.records)}/>:<p role="status">{tracking.loading?'Carregando indicadores…':'Indicadores indisponíveis. Confira a conexão em Execução.'}</p>}
    </div>
    <div hidden={page!=='monthly'&&(page!=='goals'||detail)}><Monthly plans={plans} sectors={sectors} catalog={page==='goals'} rows={trackingRows(plans,tracking.records)} active={available}/></div>
    <div hidden={page!=='tracking'}><Tracking editing={editing} edit={edit} plans={plans} tracking={tracking}/></div>
    <section hidden={page!=='reports'} className="director reports">
    <h2>Relatórios e visão executiva</h2>
    <p>Baixe o resumo anual ou escolha um setor para gerar o plano e os indicadores.</p>
    <button type="button" onClick={()=>selectPage('monthly')}>Abrir PDF mensal e fechamento</button>{' '}
    <button type="button" onClick={()=>report(data).save('HUSF-Relatorio-Executivo-LNT-2027.pdf')}>Baixar relatório executivo em PDF</button>
    <p>Planejamento 2027 · Todos os setores, independentemente dos filtros do calendário.</p>
    <fieldset className="trainingExports">
      <legend>Relatórios de planejamento</legend>
      <label>Setor dos dois relatórios <select value={sector} onChange={e=>setSector(e.target.value)}>
        <option value="">Todos os setores</option>
        {groups.map(([name])=><option key={name}>{name}</option>)}
      </select></label>
      <button type="button" disabled={!selected.length} onClick={()=>download(false)}>Plano Anual de Treinamento (PDF)</button>
      <button type="button" disabled={!selected.length} onClick={()=>download(true)}>Indicadores e efetividade (PDF)</button>
      <p>{available?'O PDF inclui os resultados registrados na Gestão 2027.':'Acompanhamento indisponível. Os PDFs incluem apenas o planejamento.'}</p>
    </fieldset>
    <div className="directorStats">{data.cards.map(([label,value])=><div key={label}>{label}<Help name={label}/><strong>{value}</strong></div>)}</div>
    <h3>Pontos para decisão</h3>
    <ul>{data.findings.map(s=><li key={s}>{s}</li>)}</ul>
    <p><b>Setores sem envio</b> · {data.missing.join(', ')||'Nenhum'}</p>
    <div className="directorCharts">{[...data.charts,['Treinamentos por setor',data.areas.map(a=>[a[0],a[2]])]].map(([title,values])=>{
      const max=Math.max(1,...values.map(v=>v[1]))
      return <div key={title}><h3>{title}</h3>{values.map(([label,n])=><div key={label}><b>{n}</b>{label}<progress aria-label={label} value={n} max={max}/></div>)}</div>
    })}</div>
    <p>{scope}</p>
  </section></>
}
