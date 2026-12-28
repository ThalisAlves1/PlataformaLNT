import {Help} from './AdminNav'
import {useEffect,useState} from 'react'
import {supabase} from '../lib/supabase'
import {todayBR,trackingRows,totals,br,plus} from '../lib/tracking'
import './tracking.css'
import {fields,validateCounts} from '../lib/monthly'

export function useTracking(){
  const [state,set]=useState({records:{},loading:true})
  async function refresh(){
    try{
      const records={}
      for(let offset=0;;offset+=200){
        const page=await supabase.from('lnt_tracking').select('training_id,status,scheduled,completed,participants,eligible,graduates,measured,result,achieved,note,revision,person_hours,responses,satisfied,assessed,passed').order('training_id').range(offset,offset+199)
        if(page.error) throw page.error
        for(const row of page.data) records[row.training_id]=row
        if(page.data.length<200)break
      }
      set({records})
    }catch(e){
      set(prev=>({...prev,loading:false,error:['PGRST205','42P01'].includes(e.code)?
        'Para ativar os lançamentos, aplique 20261227_lnt_tracking.sql no Supabase.':'Falha ao carregar acompanhamento. '+e.message}))
    }
  }
  useEffect(()=>{refresh();const id=setInterval(refresh,60000);return ()=>clearInterval(id)},[])
  const [preview,setPreview]=useState(null)
  if(preview)return {...preview,refresh,temporary:true,update:setPreview}
  return {...state,refresh,preview:()=>setPreview({records:{}})}
}

function Editor({row,save,busy,close}){
  const {r,t,sector,protocol,approval,section}=row
  const [status,change]=useState(r.status)
  const [completed,finish]=useState(r.completed||'')
  const [measured,measure]=useState(r.measured||'')
  const today=todayBR()
  const done=status==='Realizado'
  function submit(e){
    e.preventDefault()
    const f=new FormData(e.currentTarget)
    const num=k=>f.get(k)?Number(f.get(k)):null
    const evaluated=done&&!!measured
    const eligible=done?num('eligible'):null
    const graduates=done?num('graduates'):null
    if((eligible==null)!==(graduates==null)||graduates>eligible||
       (num('participants')!=null&&graduates>num('participants'))){
      window.alert('Preencha elegíveis e concluintes juntos. Os concluintes não podem superar o público elegível nem os participantes.')
      return
    }
    const counts=Object.fromEntries(Object.keys(fields).map(k=>[k,done?num(k):null]))
    const issue=validateCounts(counts,num('participants'))
    if(issue){window.alert(issue);return}
    const data={training_id:t.id,status,eligible,graduates,...counts,
      scheduled:f.get('scheduled')||null,completed:done?completed:null,participants:done?num('participants'):null,
      measured:evaluated?measured:null,result:evaluated?f.get('result').trim():null,
      achieved:evaluated?f.get('achieved')==='yes':null,note:f.get('note').trim()||null,revision:(r.revision||0)+1}
    if((r.measured&&!evaluated||r.completed&&!done)&&!window.confirm('Esta alteração remove dados da execução ou avaliação anterior. Continuar?')) return
    save(data,r.revision)
  }
  return <form onSubmit={submit} className="trackEditor">
    <h3>{t.topic}</h3>
    <p>{[sector,section,protocol,approval].filter(Boolean).join(' · ')} · Data sugerida {br(t.scheduled_date)}</p>
    <fieldset disabled={busy}>
      <label>Data programada<input type="date" name="scheduled" min="2027-01-01" max="2027-12-31" defaultValue={r.scheduled}/></label>
      <label>Situação<select value={status} onChange={e=>change(e.target.value)}><option>Pendente</option><option>Realizado</option><option>Cancelado</option></select></label>
      {done&&<>
        <label>Realizado em<input type="date" required max={today} value={completed} onChange={e=>finish(e.target.value)}/></label>
        <label>Participantes<input type="number" min="0" step="1" name="participants" defaultValue={r.participants}/></label>
        <label>Elegíveis previstos (LNT: {t.target_count??'—'})<input type="number" min="0" step="1" name="eligible" defaultValue={r.eligible}/></label>
        <label>Concluintes elegíveis<input type="number" min="0" step="1" name="graduates" defaultValue={r.graduates}/></label>
        <div>Conte cada pessoa uma vez neste treinamento. Meta de cobertura da LNT: {t.coverage_target!=null?t.coverage_target+'%':'em aberto'}.</div>
        {Object.entries(fields).map(([key,title])=><label key={key}>{title}
          <input type="number" min="0" step={key==='person_hours'?'0.01':'1'} name={key} defaultValue={r[key]}/>
        </label>)}
        <div>Some as horas efetivamente frequentadas. Dez pessoas por duas horas equivalem a 20 horas-pessoa. Conte uma resposta e uma avaliação por pessoa. Deixe em branco o que não foi medido.</div>
        <div>Indicador <b>{t.indicator_name||'Não definido'}</b><br/>Base {t.baseline_value||'—'} · Meta {t.target_value||'—'}<br/>{t.effectiveness_method} · Prazo {completed&&t.effectiveness_days?br(plus(completed,t.effectiveness_days)):'—'}</div>
        <label>Avaliado em<input type="date" min={completed} max={today} value={measured} onChange={e=>measure(e.target.value)}/></label>
        {measured&&<>
          <label>Resultado medido<input name="result" required pattern=".*\S.*" maxLength={300} defaultValue={r.result}/></label>
          <label>Meta atingida?<select name="achieved" required defaultValue={r.achieved==null?'':r.achieved?'yes':'no'}><option value="">Selecione</option><option value="yes">Sim</option><option value="no">Não</option></select></label>
        </>}
      </>}
      <label>Observações e ações<input name="note" maxLength={500} defaultValue={r.note}/></label>
    </fieldset>
    <button disabled={busy}>Salvar acompanhamento</button> <button type="button" disabled={busy} onClick={close}>Voltar</button>
  </form>
}

export default function Tracking({plans,tracking,editing,edit}){
  const {records,error,loading,refresh}=tracking
  const [sector,filter]=useState('')
  const [query,search]=useState('')
  const [mode,show]=useState('')

  const [busy,lock]=useState(false)
  const [msg,tell]=useState('')
  useEffect(()=>{if(editing)tell('')},[editing])
  const rows=trackingRows(plans,records)
  const scoped=rows.filter(a=>!sector||a.sector===sector)
  const s=totals(scoped),all=totals(rows)
  const filtered=scoped.filter(a=>(!mode||(mode==='Alertas'?a.alert:mode==='Avaliação pendente'?a.r.status==='Realizado'&&!a.r.measured:a.r.status===mode))&&
    [a.t.topic,a.section,a.protocol].join(' ').toLowerCase().includes(query.trim().toLowerCase()))
  async function persist(request){
    lock(true);tell('')
    try{
      const {error,data}=await request.select('training_id')
      if(error||!data?.length)throw new Error(error?.message||'Registro alterado por outro administrador. Reabra o treinamento.')
      await refresh()
      edit(null);tell('Salvo com sucesso.')
    }catch(e){tell('Não foi possível salvar. '+e.message)}
    finally{lock(false)}
  }
  function save(data,revision){
    if(tracking.temporary){
      tracking.update(prev=>({...prev,records:{...prev.records,[data.training_id]:data}}))
      edit(null);tell('Simulação atualizada somente nesta tela.')
      return
    }
    const table=supabase.from('lnt_tracking')
    persist(revision?table.update(data).eq('training_id',data.training_id).eq('revision',revision):table.insert(data))
  }
  return <section className="director tracking">
    <h2>Execução e eficácia</h2><p>Selecione um treinamento para registrar a realização, a presença e a avaliação. <b>{loading?'Carregando…':error?'Conexão pendente':all.alerts+' alertas no ciclo'}</b></p>
    {error&&<p role="alert">{error} <button onClick={refresh}>Tentar novamente</button> <button onClick={tracking.preview}>Simular sem gravar</button></p>}
    {tracking.temporary&&<p role="alert"><b>Simulação temporária.</b> Os valores não entram nos relatórios e serão descartados ao sair ou atualizar a página. <button onClick={()=>{edit(null);tell('');tracking.update(null)}}>Descartar simulação</button></p>}
    {!loading&&!error&&<>
      <label>Resumo por setor <select disabled={!!editing} value={sector} onChange={e=>filter(e.target.value)}><option value="">Todos os setores</option>{[...new Set(rows.map(a=>a.sector))].sort().map(a=><option key={a}>{a}</option>)}</select></label>
      <div className="directorStats">{[
        ['Pendentes',s.pending],['Realizados',s.completed],['Cancelados',s.cancelled],
        ['Avaliações registradas',s.measured+' / '+s.completed],['Metas atingidas',s.measured?s.achieved+' / '+s.measured:'—'],['Alertas',s.alerts]
      ].map(([k,v])=><div key={k}>{k}<Help name={k}/><strong>{v}</strong></div>)}</div>
      {editing?<Editor row={editing} save={save} close={()=>{edit(null);tell('')}} busy={busy}/>:<>
        <input type="search" placeholder="Tema, seção ou protocolo" aria-label="Buscar treinamento" value={query} onChange={e=>search(e.target.value)}/>
        <select aria-label="Filtrar acompanhamento" value={mode} onChange={e=>show(e.target.value)}><option value="">Todas as situações</option>{['Alertas','Pendente','Realizado','Cancelado','Avaliação pendente'].map(m=><option key={m}>{m}</option>)}</select>
        <p>{filtered.length} registros · Alertas de atraso e dos próximos 7 dias. Sem programação, vale a data sugerida.</p>
        <div className="trackList">{filtered.map(a=><button key={a.t.id} disabled={busy} onClick={()=>{edit(a);tell('')}}>
          <b>{a.t.topic}</b><span>{a.sector} · {a.protocol} · {a.r.status} · {br(a.r.completed||a.date)}</span>
          {a.due&&!a.r.measured&&<span>Avaliar até {br(a.due)}</span>}
          {a.alert&&<em>{a.alert}</em>}
        </button>)}</div>
      </>}
    </>}
    <p role="status">{msg}</p>
  </section>
}
