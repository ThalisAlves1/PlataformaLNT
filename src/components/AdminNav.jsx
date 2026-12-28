import {useId,useRef,useState} from 'react'
import {createPortal} from 'react-dom'

const guide={
  'Execução do plano aprovado':['Mostra quanto do plano que já deveria ter acontecido foi realizado.','Treinamentos realizados entre os aprovados previstos até hoje ÷ aprovados previstos até hoje × 100. Exclui cancelados.','Se 8 de 10 foram realizados, a execução é 80%. Uma realização atrasada também conta.'],
  'Treinamentos realizados':['Volume de entregas da Educação Continuada no período.','Conta os treinamentos marcados como realizados, pela data de realização.','Duas ações para as mesmas pessoas contam como dois treinamentos.'],
  'Cobertura de conclusão':['Mostra quanto do público elegível concluiu os treinamentos.','Soma dos concluintes elegíveis ÷ soma dos elegíveis previstos × 100. Exclui registros sem apuração e sem elegíveis.','Com 36 conclusões entre 40 elegíveis, a cobertura é 90%. Se a meta da LNT era 95%, faltam 5 pontos percentuais.'],
  'Adesão aos obrigatórios':['Mostra a cobertura dos treinamentos marcados como obrigatórios na LNT.','Concluintes elegíveis dos obrigatórios ÷ elegíveis previstos nesses treinamentos × 100. Cada pessoa conta uma vez por treinamento.','18 conclusões em 20 elegíveis correspondem a 90%. Confira também quantas turmas estão sem base.'],
  'Horas por colaborador':['Tempo médio de capacitação por colaborador ativo do setor ou da instituição.','Horas efetivamente frequentadas por todos ÷ colaboradores ativos informados no fechamento. Requer horas de todos os treinamentos realizados.','Se 10 pessoas assistem a 2 horas, são 20 horas-pessoa. Com 40 colaboradores ativos, a média é meia hora.'],
  'Satisfação':['Proporção das respostas válidas classificadas como satisfeitas pela equipe.','Respostas satisfeitas ÷ respostas válidas × 100. Mantenha o mesmo critério de satisfação entre os meses.','Com 18 respostas positivas de 20 válidas, a satisfação é 90%. Quem não respondeu fica fora do cálculo.'],
  'Aprendizagem':['Proporção de avaliados que atingiram o critério de aprovação do treinamento.','Aprovados na avaliação de aprendizagem ÷ participantes avaliados × 100.','Se 15 de 20 foram aprovados, o resultado é 75%. A aplicação do aprendizado no trabalho é verificada na eficácia.'],
  'Avaliações de eficácia':['Mostra quanto dos treinamentos realizados já recebeu avaliação de eficácia.','Treinamentos com avaliação registrada ÷ realizados × 100. O mês é o da realização do treinamento.','6 avaliações em 8 treinamentos equivalem a 75%. Consulte os prazos antes de considerar as demais atrasadas.'],
  'Metas de eficácia atingidas':['Mostra a proporção das avaliações com meta cadastrada que alcançaram o resultado esperado.','Avaliações marcadas como meta atingida ÷ avaliações com meta definida × 100. A equipe valida o resultado em Execução.','Se 4 de 5 avaliações com meta tiveram resultado positivo, o índice é 80%.'],
  'Diferença':['Distância entre a cobertura alcançada e a meta da LNT.','Cobertura menos meta, em pontos percentuais (p.p.).','85% menos 90% resulta em −5 p.p. O sinal negativo indica que a meta não foi alcançada.'],
  'Variação':['Compara o período selecionado ao mês anterior do ciclo, no mesmo setor.','Resultado atual menos anterior. Para taxas, a unidade é ponto percentual. Para horas, a unidade é hora.','De 70% para 80%, o aumento é de 10 pontos percentuais. Um traço indica falta de dados comparáveis.'],
  'Sem base¹':['Ajuda a identificar resultados parciais.','Conta registros sem dados suficientes para calcular a taxa, entre os treinamentos que se aplicam ao indicador.','Confira as respostas, os elegíveis e as horas em Execução antes de fechar o mês.'],
  'Aguardando revisão':['LNTs enviadas que ainda precisam de análise.','Conta os planos com situação Aguardando revisão.','Uma LNT pode ter vários treinamentos. Abra Revisão para analisar cada um.'],
  'Há mais de 3 dias':['Envios na fila há mais de 72 horas.','Conta LNTs aguardando revisão desde o envio ou, se ausente, a criação.','Essas LNTs também estão no total aguardando revisão.'],
  'Aprovadas':['Planos que passaram pela revisão administrativa.','Conta LNTs com situação Aprovado.','A aprovação do plano não confirma a realização dos treinamentos.'],
  'Adesão dos setores':['Parcela dos setores cadastrados que enviou pelo menos uma LNT.','Setores com envio ÷ setores cadastrados × 100. Rascunhos e versões substituídas ficam fora.','Se 6 de 24 setores enviaram, a adesão é 25%. Vários envios do mesmo setor contam uma vez.'],
  'LNTs enviadas':['Planos recebidos para análise.','Conta os planos enviados, sem rascunhos ou versões substituídas.','Uma LNT devolvida ainda conta como envio.'],
  'Treinamentos':['Demandas registradas nas LNTs enviadas.','Soma os itens de treinamento dos planos ativos.','Dois setores podem solicitar o mesmo tema. Confira oportunidades de juntar turmas.'],
  'Obrigatórios':['Treinamentos indicados como obrigatórios pelo setor.','Conta os marcados como obrigatórios nas LNTs enviadas.','A marcação expressa o cadastro do setor. A adesão é calculada após a realização.'],
  'Prioridade alta':['Demandas que merecem atenção no planejamento.','Conta os treinamentos classificados com prioridade alta.','Consulte também o risco e o prazo para decidir a ordem de execução.'],
  'Carga prevista':['Duração planejada dos treinamentos.','Soma a duração informada uma vez por treinamento.','Um curso de duas horas com dez vagas soma duas horas planejadas.'],
  'Participações previstas':['Volume de vagas planejadas.','Soma o público previsto informado em cada treinamento.','Uma pessoa prevista em três treinamentos representa três participações.'],
  'Pendentes':['Ações que aguardam realização.','Conta os treinamentos sem execução registrada ou com situação Pendente.','Inclui itens futuros. Consulte os alertas para priorizar atrasos.'],
  'Cancelados':['Treinamentos retirados da execução.','Conta os itens registrados como Cancelado.','Os cancelamentos ficam fora das taxas de execução e cobertura.'],
  'Alertas':['Itens que precisam de conferência.','Conta treinamentos com data inválida, prazo indefinido, vencido ou nos próximos sete dias.','Selecione Alertas na lista para verificar as pendências.'],
  'Metas atingidas':['Avaliações com resultado positivo em relação ao total avaliado.','Conta os registros marcados como meta atingida e exibe o total avaliado ao lado.','No painel de indicadores, a taxa considera somente as avaliações com meta definida.']
}
const aliases={'Realizados':'Treinamentos realizados','Avaliações registradas':'Avaliações de eficácia','LNTs aprovadas':'Aprovadas','Setores com envio':'Adesão dos setores'}
export function Help({name}){
  const ref=useRef(null),id=useId()
  const info=guide[aliases[name]||name]
  if(!info)return null
  return <><button className="metricHelp" type="button" aria-label={'Entender '+name} aria-haspopup="dialog" onClick={()=>ref.current.showModal()}>?</button>
    {createPortal(<dialog ref={ref} className="metricInfo" aria-labelledby={id} onClick={e=>{if(e.target===ref.current)ref.current.close()}}>
      <div><small>GUIA DE INDICADORES</small><h2 id={id}>{name}</h2><p>{info[0]}</p><h3>Como calculamos</h3><p>{info[1]}</p>
      <aside><b>Como interpretar</b><p>{info[2]}</p></aside>
      <form method="dialog"><button>Entendi</button></form></div>
    </dialog>,document.body)}</>
}

const tabGroups = [
  { tabs: [['home', 'Início', 'M3 10L12 3L21 10V21H15V14H9V21H3Z']] },
  { name: 'Planejamento', tabs: [
    ['review', 'Revisão', 'M5 4h14v17H5z M9 3h6v3H9z M8 13l3 3 5-6'],
    ['calendar', 'Calendário', 'M4 5h16v16H4z M8 3v4m8-4v4M4 10h16M8 14h2m4 0h2m-8 3h2'],
  ] },
  { name: 'Acompanhamento', tabs: [
    ['alerts', 'Pendências', 'M5 16H19L18 13V9A6 6 0 0 0 6 9V13ZM10 20H14'],
    ['tracking', 'Execução', 'M5 4v16l14-8z'],
    ['goals', 'Indicadores', 'M4 4v16h16M8 16v-5m5 5V6m5 10v-8'],
    ['monthly', 'Fechamento', 'M6 3h9l4 4v14H6z M14 3v5h5M9 14l2 2 5-5'],
    ['reports', 'Relatórios', 'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5'],
  ] },
]
export function AdminNav({page,select}){
  const [collapsed, setCollapsed] = useState(false)
  return <nav className={collapsed ? 'taskNav mini' : 'taskNav'} aria-label="Áreas da Central">
    <div className="taskNavHeading">
      <span>Menu</span>
      <button className="collapseNav" type="button" aria-expanded={!collapsed}
        aria-label={collapsed ? 'Expandir menu' : 'Recolher menu'} onClick={() => setCollapsed(value => !value)}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M9 5v14" /></svg>
      </button>
    </div>
    {tabGroups.map(({ name, tabs }) => <div className="taskNavGroup" key={name || 'home'}>
      {name && <p>{name}</p>}
      {tabs.map(([key, title, path]) =>
        <button className="taskNavItem" key={key} title={collapsed ? title : undefined} aria-label={title}
          type="button" aria-current={key === page ? 'page' : undefined} onClick={() => select(key)}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d={path} /></svg><span>{title}</span>
        </button>)}
    </div>
    )}
  </nav>
}
