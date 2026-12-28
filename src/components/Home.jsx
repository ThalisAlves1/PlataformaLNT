import {useState} from 'react'
import {overview} from '../lib/overview'
import {todayBR,br} from '../lib/tracking'
import {pct,summarize} from '../lib/goals'
import {Help} from './AdminNav'

export default function Home({page,select,plans,tracking,rows,editing,open}){
  const [area,setArea]=useState('')
  const [mode,setMode]=useState('Pendências')
  const [query,search]=useState('')
  const [limit,setLimit]=useState(()=>localStorage.getItem('lnt-2027-margin')||'')
  const [count,more]=useState(10)
  const today=todayBR()
  const home=page==='home'
  const scoped=(rows||[]).filter(a=>!area||a.sector===area)
  const items=overview(scoped,today,limit)
  const queues=new Map()
  if(!home)for(const x of overview(rows||[],today,limit)){
    if(x.reasons.length)queues.set(x.a.sector,(queues.get(x.a.sector)||0)+1)
  }
  const stats=summarize(scoped)
  const filters={
    'Pendências':x=>x.reasons.length,
    'Hoje':x=>x.today,
    'Próximos 7 dias':x=>x.soon&&!x.today,
    'Em atraso':x=>x.late,
    'Abaixo da meta':x=>x.below,
    'Avaliações a realizar':x=>x.a.r.status==='Realizado'&&!x.a.r.measured,
    'Todos os ativos':()=>true
  }
  const selected=items.filter(filters[mode]).filter(({a})=>[a.t.topic,a.sector,a.protocol].join(' ').toLowerCase().includes(query.trim().toLowerCase()))
  const reviews=plans.filter(p=>p.status==='Aguardando revisão').length
  const months=Array.from({length:12},(_,i)=>{
    const key='2027-'+String(i+1).padStart(2,'0')
    return items.filter(x=>x.a.date?.startsWith(key))
  })
  const hasMonthlyData = months.some(month => month.length > 0)
  const max=Math.max(1,...months.map(m=>m.length))
  function choose(k){setMode(k);more(10);search('')}
  return <section className="daily">
    <div className="dailyHead"><div><small>{br(today)} · Educação Continuada</small>
      <h2>{home?'Visão geral':'Central de pendências'}</h2></div>
      <button onClick={()=>select('review')}>Revisão · {reviews} {reviews === 1 ? 'LNT' : 'LNTs'} na fila <span aria-hidden="true">→</span></button></div>
    {!rows?<p role="status">{tracking.loading?'Carregando execução…':'Dados de execução indisponíveis. Verifique a conexão ou a simulação na aba Execução.'}</p>:<>
    <div className="dailyTools"><label>Setor <select value={area} onChange={e=>{setArea(e.target.value);more(10)}}><option value="">Todos os setores</option>
      {[...new Set(rows.map(a=>a.sector))].sort().map(s=><option key={s}>{s}</option>)}</select></label>
      <button onClick={()=>select('goals')}>Ver indicadores →</button></div>
    <div className="dailyCards">{Object.keys(filters).slice(1,5).map(k=><button key={k} aria-pressed={mode===k} onClick={()=>choose(k)}>
      {k}<strong>{items.filter(filters[k]).length}</strong></button>)}</div>
    <p>Os prazos incluem treinamentos e avaliações. Sem reagendamento, vale a data sugerida. Uma ação pode ter mais de um alerta.</p>
    {home&&<div className="dailyCharts">
      <article><h3>Execução por mês previsto</h3><small>Realizados / previstos · exclui cancelados</small>
      {hasMonthlyData ? <div className="monthBars">{months.map((m,i)=>{
        const done=m.filter(x=>x.a.r.status==='Realizado').length
        return <div key={i}><small>{done}/{m.length}</small><div style={{height:96*m.length/max}}><i style={{height:96*done/max}}/></div>{'Jan Fev Mar Abr Mai Jun Jul Ago Set Out Nov Dez'.split(' ')[i]}</div>
      })}</div> : <p>Nenhum treinamento previsto para este recorte.</p>}</article>
      <article><h3>Cobertura de conclusão <Help name="Cobertura de conclusão"/></h3>
        <strong>{pct(stats.rate)}</strong>
        {stats.rate!=null&&<progress aria-label="Cobertura" max="100" value={stats.rate}/>}
        <p>{stats.graduates} conclusões entre {stats.eligible} elegíveis · {stats.missing} realizados sem taxa calculável</p>
        <small>Eficácia · {stats.evaluated?stats.success+' de '+stats.evaluated+' metas atingidas':'sem apuração'}</small>
      </article></div>}
    {!home&&queues.size>0&&<article><h3>Pendências por setor · ciclo completo</h3>
      <div className="sectorQueue">{[...queues].sort((a,b)=>b[1]-a[1]).map(([name,n])=>
        <button key={name} aria-pressed={area===name} onClick={()=>{setArea(area===name?'':name);choose('Pendências')}}>{name} · {n}</button>)}</div></article>}
    <article>
      <h3>{mode} · {selected.length}</h3>
      <div className="dailyTools"><select aria-label="Situação" value={mode} onChange={e=>choose(e.target.value)}>{Object.keys(filters).map(k=><option key={k}>{k}</option>)}</select>
      <input type="search" aria-label="Buscar na fila" placeholder="Tema, setor ou protocolo" value={query} onChange={e=>{search(e.target.value);more(10)}}/></div>
      <details><summary>Como interpretar as cores e configurar a atenção</summary>
      <p>Vermelho indica atraso ou meta não atingida fora da faixa de atenção. Amarelo indica prazo de hoje até 7 dias ou cobertura dentro da faixa abaixo da meta. Verde indica cobertura atingida sem alerta de maior gravidade. Cinza indica cobertura sem comparação. A cor prioriza o alerta mais grave.</p>
      <label>Margem abaixo da meta de cobertura (p.p.) <input type="number" min="0" max="100" step="any" placeholder="Em aberto" value={limit} onChange={e=>{if(e.target.validity.valid){setLimit(e.target.value);localStorage.setItem('lnt-2027-margin',e.target.value)}}}/></label>
      <p>Preferência deste navegador. Com margem de 2 pontos e meta de 90%, de 88% até menos de 90% fica em atenção. A meta da LNT permanece igual.</p></details>
      {editing&&<button onClick={()=>select('tracking')}>Concluir a edição aberta em Execução antes de abrir outro registro →</button>}
      {!selected.length&&<p>Nenhum registro para os filtros selecionados.</p>}
      {selected.slice(0,count).map(({a,date,color,rate,target,reasons})=><button className="dailyRow" key={a.t.id} disabled={!!editing} onClick={()=>open(a)}>
        <i className={color}/><span><b>{a.t.topic}</b><small>{a.sector} · {a.protocol} · {a.approval}</small></span>
        <span>{reasons.join(' · ')||a.r.status}<small>Cobertura {pct(rate)} · Meta {pct(target)}</small></span>
        <span>{a.due?'Avaliação':'Programação'}<small>{br(date)} →</small></span></button>)}
      {selected.length>count&&<button onClick={()=>more(count+20)}>Mostrar mais</button>}
    </article></>}
  </section>
}
