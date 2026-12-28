import {Help} from './AdminNav'
import {useEffect,useState} from 'react'
import {supabase} from '../lib/supabase'
import {monthly,compare,headers,methods,months,label,analysisFields,actionFields,phases} from '../lib/monthly'
import {todayBR,br} from '../lib/tracking'
import './monthly.css'
import Portfolio from './Portfolio'
import {portfolio} from '../lib/portfolio'

const empty=(month,sector)=>({period:month+'-01',sector,analysis:{},actions:[],staff:null})
export default function Monthly({rows,active,plans,sectors,catalog}){
  const now=todayBR()
  const [month,setMonth]=useState(now.startsWith('2027')?now.slice(0,7):'2027-01')
  const [sector,setSector]=useState('')
  const [records,setRecords]=useState(null)
  const [draft,setDraft]=useState(null)
  const [error,fail]=useState('')
  const [notice,tell]=useState('')
  const [busy,lock]=useState(false)
  const [retry,reload]=useState(0)
  useEffect(()=>{
    let live=true
    setRecords(null);fail('');tell('')
    supabase.from('education_months').select('*').eq('sector',sector).gte('period','2027-01-01').lte('period','2027-12-01').then(({data,error})=>{
      if(!live)return
      if(error)fail(error.message)
      else setRecords(Object.fromEntries(data.map(row=>[row.period.slice(0,7),row])))
    })
    return ()=>{live=false}
  },[sector,retry])
  const saved=records?.[month]||empty(month,sector)
  const form=draft||saved
  const scoped=rows.filter(a=>!sector||a.sector===sector)
  const calc=m=>monthly(scoped,m,records?.[m]?.staff)
  const prev=months[months.indexOf(month)-1]
  const stats=monthly(scoped,month,form.staff)
  const inputs=form.analysis.indicators||{}
  const items=portfolio(stats,scoped,month,plans,sectors,sector,inputs)
  const table=compare(stats,prev&&calc(prev))
  const pending=Object.values(records||{}).flatMap(x=>x.actions.map(a=>({...a,month:x.period.slice(0,7)}))).filter(a=>a.phase!=='Concluída')
  function update(changes){
    setDraft({...form,...changes});tell('');fail('')
  }
  function changeAction(i,changes){
    update({actions:form.actions.map((a,n)=>n===i?{...a,...changes}:a)})
  }
  function jump(m){setMonth(m);tell('');fail('')}
  async function save(e){
    e.preventDefault()
    if(!draft||busy)return
    const problem=items.find(m=>m.error)
    if(problem){fail(problem.name+' · '+problem.error);return}
    if(draft.actions.some(a=>!a.what?.trim()||!a.who?.trim()||!a.when||
      (a.phase==='Concluída'&&(!a.check?.trim()||!a.act?.trim())))){
      fail('Informe ação, função responsável e prazo. Para concluir, registre a verificação e o ajuste.')
      return
    }
    lock(true);fail('')
    try{
      const next={...draft,revision:(saved.revision||0)+1}
      const db=supabase.from('education_months')
      const request=saved.revision?db.update(next).eq('period',saved.period).eq('sector',sector).eq('revision',saved.revision):db.insert(next)
      const {data,error}=await request.select().maybeSingle()
      if(error||!data)throw Error(!data&&(!error||error.code==='23505')?'Outro administrador alterou este mês. Copie seu texto e recarregue os dados.':error.message)
      setRecords({...records,[month]:data});setDraft(null);tell('Análise salva · versão '+data.revision)
    }catch(e){fail(e.message)}finally{lock(false)}
  }
  async function download(){
    lock(true);fail('')
    try{
      const {monthlyPdf}=await import('../lib/monthlyPdf')
      monthlyPdf(saved,table,stats.summary,items).save('HUSF-Educacao-Continuada-'+month+'-'+(sector||'Geral').replace(/[^a-zA-Z0-9À-ÿ-]/g,'-')+'.pdf')
    }catch(e){fail('Falha ao gerar o relatório. '+e.message)}finally{lock(false)}
  }
  const disabled=busy||!!draft
  return <section className="director monthly">
    <h2>{catalog?'Indicadores da Educação Continuada':'Fechamento mensal'}</h2><p>Escolha o mês, confira os indicadores e registre a análise e o plano de ação. Use <b>?</b> para entender cada cálculo.</p>
    <div className="goalFilters">
      <label>Mês de referência<select disabled={disabled} value={month} onChange={e=>jump(e.target.value)}>{months.map(m=><option key={m} value={m}>{label(m)}</option>)}</select></label>
      <label>Setor atendido<select disabled={disabled} value={sector} onChange={e=>{setRecords(null);setSector(e.target.value)}}>
        <option value="">Todos os setores</option>{[...new Set([...sectors,...rows.map(a=>a.sector)])].sort().map(x=><option key={x}>{x}</option>)}
      </select></label>
      <button disabled={disabled||!records||!active} onClick={download}>PDF mensal da Diretoria</button>
      <button disabled={disabled} onClick={()=>reload(retry+1)}>Recarregar dados mensais</button>
    </div>
    {!active&&<p role="alert">Acompanhamento indisponível. A emissão e a edição estão pausadas.</p>}
    {!records&&!error&&<p>Carregando análise…</p>}
    {records&&active&&<>
      <p>A análise geral e o quadro institucional são independentes dos registros por setor. Os indicadores usam os treinamentos do filtro selecionado.</p>
      {catalog&&<><Portfolio key={sector+month} busy={busy} items={items} inputs={inputs} update={indicators=>update({analysis:{...form.analysis,indicators}})}/>
        <button disabled={!draft||busy} onClick={save}>Salvar indicadores e fechamento</button>
        {draft&&<button disabled={busy} onClick={()=>{setDraft(null);fail('')}}>Descartar edição</button>}
        <p role="status">{error||notice||(draft?'Alterações ainda não salvas.':'')}</p></>}
      <p>{stats.summary}</p>
      <div className="goalTable"><table><thead><tr>{headers.map(h=><th key={h}>{h}{['Variação','Sem base¹','Diferença'].includes(h)&&<Help name={h}/>}</th>)}</tr></thead><tbody>
        {table.map(row=><tr key={row[0]}>{row.map((v,i)=><td key={i}>{i===0?<>{v}<Help name={v}/></>:i===2?<b>{v}</b>:v}</td>)}</tr>)}
      </tbody></table></div>
      <details><summary>Fórmulas e critérios de leitura</summary>{methods.map(s=><p key={s}>{s}</p>)}</details>
      {!!stats.issues.length&&<details><summary>Treinamentos para revisão ({stats.issues.length})</summary>{stats.issues.map(a=><p key={a.t.id}>{a.sector} · {a.t.topic} · {a.protocol}</p>)}</details>}
      {!!pending.length&&<details><summary>Ações em aberto no ciclo ({pending.length}) · {pending.filter(a=>a.when<now).length} vencidas</summary>
        {pending.sort((a,b)=>a.when.localeCompare(b.when)).map((a,i)=><p key={i}><button disabled={disabled} onClick={()=>jump(a.month)}>{label(a.month)}</button> {a.what} · {a.phase} · {br(a.when)} {a.when<now?'· Vencida':''}</p>)}
      </details>}
      <form onSubmit={save}>
        <fieldset disabled={busy}>
          <legend>Análise crítica mensal</legend>
          <label>Colaboradores ativos no mês<input type="number" min="0" step="1" max="2147483647" value={form.staff??''} onChange={e=>update({staff:e.target.value===''?null:Number(e.target.value)})}/></label>
          <p>Use o quadro ativo do escopo selecionado, contando cada colaborador uma vez. Registre apenas dados agregados e funções, sem nomes.</p>
          {Object.entries(analysisFields).map(([k,title])=><label key={k}>{title}<textarea maxLength={800} value={form.analysis[k]||''} onChange={e=>update({analysis:{...form.analysis,[k]:e.target.value}})}/></label>)}
        </fieldset>
        <h3>Plano de ação 5W2H · Acompanhamento PDCA</h3>
        {form.actions.map((a,i)=><fieldset key={i} disabled={busy}>
          <legend>Ação {i+1} {a.when&&a.when<now&&a.phase!=='Concluída'?'· Vencida':''}</legend>
          <label>Etapa<select value={a.phase} onChange={e=>changeAction(i,{phase:e.target.value})}>{phases.map(p=><option key={p}>{p}</option>)}</select></label>
          {Object.entries(actionFields).map(([k,title])=><label key={k}>{title}
            {k==='when'?<input type="date" required value={a.when||''} onChange={e=>changeAction(i,{when:e.target.value})}/>:
              <textarea maxLength={400} required={['what','who'].includes(k)||(['check','act'].includes(k)&&a.phase==='Concluída')} value={a[k]||''} onChange={e=>changeAction(i,{[k]:e.target.value})}/>}
          </label>)}
          <button type="button" onClick={()=>{if(window.confirm('Retirar esta ação do fechamento? A mudança só será gravada ao salvar.'))update({actions:form.actions.filter((_,n)=>n!==i)})}}>Retirar ação</button>
        </fieldset>)}
        <button type="button" disabled={busy} onClick={()=>update({actions:[...form.actions,{phase:phases[0],where:sector||'Educação Continuada'}]})}>Adicionar ação</button>
        <button disabled={!draft||busy}>Salvar fechamento</button>
        {draft&&<button type="button" disabled={busy} onClick={()=>{setDraft(null);fail('')}}>Descartar edição</button>}
        {draft&&<p>Salve ou descarte a edição para mudar de período ou emitir o PDF.</p>}
      </form>
    </>}
    {error&&<p role="alert">{error}</p>}<p role="status">{notice}</p>
  </section>
}
