import {useState} from 'react'
import {groups} from '../lib/portfolio'
import {roadmap} from '../lib/roadmap'

export default function Portfolio({items,inputs,update,busy}){
  const [group,choose]=useState('')
  return <div className="portfolio">
    <button type="button" onClick={async()=>{const {planPdf}=await import("../lib/educationPlanPdf.js");planPdf().save("Plano-Educacao-Continuada-2027.pdf")}}>Baixar plano e fichas em PDF</button>
    <details><summary>Plano de implantação 2027 · 4 etapas</summary>
      {roadmap.map(([date,who,action,evidence])=><article key={date}><b>{date} · {who}</b><p>{action}</p><small>Entrega · {evidence}</small></article>)}
      <p>Proposta sujeita à validação da Qualidade e da diretoria. Acompanhe os desvios no PDCA do fechamento.</p>
    </details>
    <p><b>{items.filter(m=>m.available).length} de 20 com resultado</b> · Metas individuais na aba Por LNT. Metas institucionais em aberto. Abra uma ficha para consultar a fórmula ou registrar dados agregados, sem nomes.</p>
    <div className="goalFilters"><label>Grupo<select value={group} onChange={e=>choose(e.target.value)}><option value="">Todos os indicadores</option>{groups.map(g=><option key={g}>{g}</option>)}</select></label></div>
    {groups.filter(g=>!group||group===g).map(g=><div key={g}><h3>{g}</h3>
    {items.filter(m=>m.group===g).map(m=>{
      const v=inputs[m.id]||{}
      const set=(key,value)=>update({...inputs,[m.id]:{...v,[key]:value}})
      const field=(key,title)=><label>{title}<input type="number" min="0" step="1" value={v[key]??''} onChange={e=>set(key,e.target.value===''?null:Number(e.target.value))}/></label>
      return <details key={m.id}><summary>{m.id}. {m.name} <b>{m.result}</b><small>{m.error||((m.auto!=null?'Automático':'Manual')+' · '+m.base)} {m.missing>0?' · Sem base em '+m.missing:''}</small></summary>
        <p>{m.n} ÷ {m.d}{m.id===3?'':' × 100'} · {m.direction}</p>
        <p>{m.source} · {m.id===8?'Anual, posição atual do ciclo':'Mensal'} · Responsabilidade proposta</p>
        {m.id===3&&<p>Informe o quadro ativo na análise mensal abaixo.</p>}
        {m.auto==null&&<fieldset disabled={busy}><legend>Dados agregados</legend>
          {m.id===19&&<><label>Indicador e períodos comparados<input maxLength={120} value={v.context||''} onChange={e=>set('context',e.target.value)}/></label>
          <label>Direção desejada<select value={v.direction||''} onChange={e=>set('direction',e.target.value)}><option value="">A definir</option><option>Aumentar</option><option>Reduzir</option></select></label>
          {field('before','Antes · '+m.n)}{field('total','Antes · '+m.d)}
          <p>Taxa depois menos taxa antes, em pontos percentuais. A variação isolada não comprova causalidade.</p></>}
          {field('n',(m.id===19?'Depois · ':'')+m.n)}{field('d',(m.id===19?'Depois · ':'')+m.d)}
          <label>Referência da evidência<input maxLength={160} value={v.source||''} onChange={e=>set('source',e.target.value)}/></label>
        </fieldset>}
      </details>
    })}</div>)}
    <p>O traço indica ausência de base válida. Conte cada unidade uma vez. Preencha o consolidado geral separadamente dos setores.</p>
  </div>
}
