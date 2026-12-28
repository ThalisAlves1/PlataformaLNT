import {ratio,pct,summarize,points} from './goals.js'
import {num} from './monthly.js'
export const groups=['Plano e participação','Segurança e competências','Melhoria contínua']
export const definitions=[
 ['Cumprimento do plano anual','Realizados do plano vencido','Aprovados previstos até hoje no mês, sem cancelados','Educação Continuada · cronograma',0],
 ['Cobertura de treinamento','Conclusões elegíveis','Elegíveis previstos com dados válidos, por pessoa-treinamento','Educação Continuada · execução',1],
 ['Horas por colaborador','Horas-pessoa realizadas','Colaboradores ativos únicos do mês','RH e Educação Continuada · quadro ativo e execução',3],
 ['Eficácia dos treinamentos','Treinamentos eficazes','Treinamentos avaliados com parecer de eficácia','Educação Continuada · avaliações', 'effective'],
 ['Aprendizagem','Aprovados','Avaliados com resultado válido','Instrutores · avaliações',5],
 ['Satisfação','Respostas favoráveis','Respostas válidas','Educação Continuada · pesquisa',4],
 ['Absenteísmo','Ausências','Inscrições confirmadas, excluídos cancelamentos','Educação Continuada · lista de presença'],
 ['Adesão dos setores ao LNT','Setores com envio válido','Setores previstos no ciclo','Educação Continuada · LNT anual','annual'],
 ['Cobertura de obrigatórios em dia','Profissionais com todos os obrigatórios vigentes','Profissionais sujeitos a obrigatórios','RH · matriz de capacitações'],
 ['Integração no prazo','Integrações concluídas no prazo','Admitidos com prazo vencendo no mês','RH · integração'],
 ['Competências validadas','Profissionais aprovados em todas as competências exigidas','Profissionais com validação prevista','Gestores · matriz de competências'],
 ['Capacitações vencidas','Vínculos pessoa-capacitação vencidos','Vínculos exigíveis no fim do mês','RH · controle de validade'],
 ['Segurança do paciente','Elegíveis com capacitação vigente nos temas aplicáveis','Profissionais elegíveis','Núcleo de Segurança do Paciente · matriz de temas'],
 ['Educação após eventos adversos','Ações educativas cumpridas','Ações educativas previstas nas investigações com prazo no mês','Qualidade · planos de investigação agregados'],
 ['Aplicação na prática','Observações conformes após capacitação','Observações válidas da prática treinada','Gestores · auditoria de prática'],
 ['Cumprimento das metas das LNTs','Metas de eficácia atingidas','Metas de eficácia definidas e avaliadas nas LNTs','Educação Continuada · parecer por treinamento',7],
 ['Avaliações de eficácia no prazo','Avaliações registradas até o prazo','Avaliações com vencimento no mês','Educação Continuada · controle de datas'],
 ['Planos de ação no prazo','Ações concluídas até a data prevista','Ações com prazo no mês, exceto canceladas','Qualidade · registro de conclusão PDCA'],
 ['Impacto assistencial','Eventos ou conformidades','Oportunidades observadas na mesma população','Qualidade · mesmo indicador percentual antes e depois'],
 ['Reincidência de não conformidades','Não conformidades que voltaram a ocorrer','Não conformidades reavaliadas após intervenção','Qualidade · auditoria de retorno']
].map(([name,n,d,source,auto],i)=>({id:i+1,name,n,d,source,auto,group:groups[i<8?0:i<15?1:2]}))

export function portfolio(stats,rows,month,plans,sectors,sector,inputs={}){
  const done=rows.filter(a=>a.r.status==='Realizado'&&a.r.completed?.startsWith(month))
  const evaluated=done.filter(a=>a.r.measured&&typeof a.r.achieved==='boolean')
  const areas=[...new Set(sector?[sector]:sectors)]
  const sent=new Set(plans.filter(p=>!['Em elaboração','Substituído'].includes(p.status)).map(p=>p.area))
  return definitions.map(m=>{
    const {id,auto}=m,v=inputs[id]||{}
    const metric=stats.metrics[auto]
    let n=v.n,d=v.d
    if(auto==='annual'){n=areas.filter(a=>sent.has(a)).length;d=areas.length}
    if(auto==='effective'){n=evaluated.filter(a=>a.r.achieved).length;d=evaluated.length}
    const impact=id===19
    const pairs=impact?[[v.before,v.total],[n,d]]:[[n,d]]
    const invalid=!auto&&auto!==0&&pairs.some(([a,b])=>a!=null&&b!=null&&a>b)
    const complete=pairs.every(([a,b])=>[a,b].every(x=>Number.isSafeInteger(x)&&x>=0))
    const error=invalid?'O numerador supera a base.':!metric&&pairs.flat().some(x=>x!=null)&&(!complete||impact&&!v.context?.trim())?'Complete as contagens e identifique o indicador quando aplicável.':''
    const rate=complete&&!error?ratio(n,d):null
    const before=impact&&complete?ratio(v.before,v.total):null
    const value=metric?metric.value:impact?rate!=null&&before!=null?rate-before:null:rate
    const base=metric?metric.base:pairs.map(([a,b])=>(a??'—')+' / '+(b??'—')).join(' → ')
    const result=id===3?value==null?'—':num(value)+' h':impact?points(value):pct(value)
    const direction=impact?v.direction||'A definir':[7,12,20].includes(id)?'Reduzir':'Aumentar'
    return {...m,base,result,error,direction,missing:metric?.missing,context:v.context,available:value!=null}
  })
}
