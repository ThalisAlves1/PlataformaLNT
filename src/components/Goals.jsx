import {Help} from './AdminNav'
import {useState} from 'react'
import {coverage,summarize,pct,ratio,points} from '../lib/goals'
import {br,todayBR} from '../lib/tracking'
import './goals.css'

const months=Array.from({length:12},(_,i)=>new Date(2027,i,1).toLocaleDateString('pt-BR',{month:'long'}))
const monthKey=i=>'2027-'+String(i+1).padStart(2,'0')
const period=a=>a.r.completed||a.date
export default function Goals({rows}){
  const [sector,setSector]=useState('')
  const [month,setMonth]=useState('')
  const [focus,setFocus]=useState('')
  const scoped=rows.filter(a=>!sector||a.sector===sector)
  const selected=scoped.filter(a=>!month||period(a)?.startsWith(month))
  const s=summarize(selected)
  const scheduled=scoped.filter(a=>a.approval==='Aprovado'&&a.r.status!=='Cancelado'&&
    a.date?.startsWith(month||'2027-')&&a.date<=todayBR())
  const delivered=scheduled.filter(a=>a.r.status==='Realizado').length
  const overdue=selected.filter(a=>a.r.status==='Realizado'&&!a.r.measured&&a.due&&a.due<todayBR())
  const pending=selected.filter(a=>a.r.status==='Realizado'&&!a.r.measured)
  const evaluated=s.done-pending.length
  const shown=selected.filter(a=>!focus||(focus==='Atrasadas'?overdue.includes(a):focus==='Eficácia pendente'?pending.includes(a):
    focus==='Eficácia abaixo'?a.r.measured&&a.r.achieved===false&&a.t.target_value?.trim():coverage(a).status===focus))
  const history=months.map((label,i)=>({label,...summarize(scoped.filter(a=>a.r.completed?.startsWith(monthKey(i))))}))
  const idx=months.findIndex((_,i)=>monthKey(i)===month)
  const previous=history[idx-1]?.rate
  return <section className="director goals">
    <h2>Metas e indicadores</h2><p className="guideHint">Use o botão <b>?</b> para consultar o cálculo e ver um exemplo.</p>
    <p>Resultados da equipe por setor atendido. As metas de cobertura e eficácia vêm de cada LNT. As metas institucionais estão em aberto.</p>
    <div className="goalFilters">
      <label>Setor atendido<select value={sector} onChange={e=>setSector(e.target.value)}><option value="">Todos os setores</option>
        {[...new Set(rows.map(a=>a.sector))].sort().map(x=><option key={x}>{x}</option>)}</select></label>
      <label>Período<select value={month} onChange={e=>setMonth(e.target.value)}><option value="">Ciclo completo</option>
        {months.map((label,i)=><option key={label} value={monthKey(i)}>{label}</option>)}</select></label>
    </div>
    <div className="directorStats">{[
      ['Execução do plano aprovado',pct(ratio(delivered,scheduled.length)),delivered+' realizados / '+scheduled.length+' previstos até hoje'],
      ['Treinamentos realizados',s.done,selected.filter(a=>a.r.status==='Pendente').length+' pendentes de execução'],
      ['Cobertura de conclusão',pct(s.rate),s.graduates+' conclusões / '+s.eligible+' elegíveis informados'],
      ['Avaliações de eficácia',pct(ratio(evaluated,s.done)),evaluated+' avaliações / '+s.done+' realizados'],
      ['Metas de eficácia atingidas',pct(ratio(s.success,s.evaluated)),s.success+' atingidas / '+s.evaluated+' avaliadas com meta']
    ].map(([k,v,desc])=><div key={k}>{k}<Help name={k}/><strong>{v}</strong>{desc}</div>)}</div>
    <p role="status">{s.missing} realizados sem cobertura calculável · {s.below} abaixo da meta de cobertura · {overdue.length} avaliações vencidas.</p>
    <h3>Cobertura mensal de 2027 · {sector||'Todos os setores'}</h3>
    <div className="goalMonths">{history.map(({label,rate},i)=><button key={label} aria-pressed={idx===i} onClick={()=>setMonth(idx===i?'':monthKey(i))}>
      {label.slice(0,3)}<b>{pct(rate)}</b>{rate!=null&&<progress value={rate} max="100" aria-label={label}/>}
    </button>)}</div>
    {month&&<p>{previous!=null&&s.rate!=null?'Variação em relação ao mês anterior: '+points(s.rate-previous):'Não há dados comparáveis com o mês anterior neste ciclo.'}</p>}
    <details><summary>Como interpretar os indicadores</summary>
      <p>Fonte interna · Gestão 2027 e LNTs enviadas. Apuração mensal pela data de realização ou, nas pendências, pela programação ou sugestão. O ciclo completo inclui itens sem data. Rascunhos e versões substituídas ficam fora.</p>
      <p>Execução do plano = realizados entre os treinamentos aprovados previstos até hoje no período / total desses treinamentos previstos × 100. Usa a data programada ou sugerida, exclui cancelados e não mede pontualidade.</p>
      <p>Cobertura = soma de concluintes elegíveis / soma de elegíveis previstos × 100. Cada pessoa conta uma vez por treinamento. Registros sem apuração ou com zero elegíveis ficam fora da taxa. Quanto maior, melhor. A diferença frente à meta é dada em pontos percentuais.</p>
      <p>A eficácia usa a avaliação registrada pela equipe conforme o indicador e a meta da LNT. Cancelados e pendentes não entram nos resultados. Traço indica ausência de base para cálculo. Responsável pela validação a confirmar.</p>
    </details>
    <div className="goalFilters"><label>Detalhamento por treinamento<select value={focus} onChange={e=>setFocus(e.target.value)}>
      <option value="">Todos</option>{['Abaixo da meta','Atingida','Sem apuração','Sem elegíveis','Meta em aberto','Eficácia pendente','Eficácia abaixo','Atrasadas','Pendente','Cancelado'].map(x=><option key={x}>{x}</option>)}
    </select></label><span>{shown.length} registros · Este filtro altera apenas a tabela.</span></div>
    <div className="goalTable"><table><thead><tr>{['Treinamento','Data','Meta de cobertura','Cobertura','Diferença','Situação da cobertura','Indicador e meta de eficácia','Resultado de eficácia'].map(h=><th key={h}>{h}{['Variação','Sem base¹','Diferença'].includes(h)&&<Help name={h}/>}</th>)}</tr></thead>
    <tbody>{shown.map(a=>{
      const {t,r}=a
      const c=coverage(a)
      return <tr key={t.id}><td><b>{t.topic}</b><br/>{a.sector} · {a.protocol}</td><td>{br(period(a))}</td><td>{pct(c.target)}</td><td>{pct(c.rate)}</td><td>{points(c.gap)}</td>
      <td>{c.status}</td><td>{t.indicator_name||'Indicador em aberto'}<br/>{t.target_value||'Meta em aberto'}</td>
      <td>{r.measured?r.result+(t.target_value?.trim()?r.achieved?' · Atingida':' · Não atingida':''):r.status==='Realizado'?'Avaliar até '+br(a.due):'—'}</td></tr>
    })}</tbody></table></div>
    <p>Para registrar conclusões, avaliações e ações de melhoria, abra o treinamento em Gestão 2027.</p>
  </section>
}
