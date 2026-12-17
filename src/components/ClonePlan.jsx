import { useEffect, useRef, useState } from 'react'
import { clonePlan, listCloneOwners } from '../lib/supabase'
import { PasswordModal } from './PasswordDialog'
import './clone-plan.css'

export default function ClonePlan({ plans, sectors, sections, admin = false, onCloned }) {
  const [open, setOpen] = useState(false)
  const [sourceId, setSourceId] = useState('')
  const [ownerId, setOwnerId] = useState('')
  const [owners, setOwners] = useState([])
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const lock = useRef(false)
  const source = plans.find(plan => String(plan.id) === sourceId)
  useEffect(() => {
    if (!open || !admin) return
    let active = true
    listCloneOwners().then(data => { if (active) setOwners(data) }).catch(failure => { if (active) setError(failure.message) })
    return () => { active = false }
  }, [open, admin])
  const submit = async event => {
    event.preventDefault()
    if (lock.current || !source) return
    const values = Object.fromEntries(new FormData(event.currentTarget))
    lock.current = true
    setBusy(true)
    setError('')
    try {
      await clonePlan(source.id, values)
      setOpen(false)
      setNotice(`LNT clonada para ${values.area} · ${values.section} e enviada para aprovação da administração.`)
      await onCloned()
    } catch (failure) { setError(failure.message) }
    finally { lock.current = false; setBusy(false) }
  }
  return <section className="clonePlanPanel">
    <button type="button" disabled={!plans.some(plan => plan.trainings?.length)} onClick={() => { setError(''); setNotice(''); setSourceId(''); setOpen(true) }}>Clonar LNT para outro setor</button>
    {notice && <p className="authNotice" role="status">{notice}</p>}
    {open && <PasswordModal className="clonePlanDialog" title="Clonar LNT para outro setor" onClose={() => { if (!lock.current) setOpen(false) }}>
      <form className="clonePlanForm" onSubmit={submit}>
        <div className="cloneFormBody">
        <p className="cloneIntro">Confira os dados do setor de destino. Ao clonar, a nova LNT será enviada automaticamente para aprovação da administração.</p>
        <fieldset disabled={busy} className="cloneFields">
          <label>LNT de origem<select required value={sourceId} onChange={event => { setSourceId(event.target.value); setOwnerId(plans.find(plan => String(plan.id) === event.target.value)?.user_id || '') }}>
            <option value="">Selecione uma LNT</option>
            {plans.filter(plan => plan.trainings?.length).map(plan => <option key={plan.id} value={plan.id}>{plan.area} · {plan.section} · {plan.protocol || `LNT #${plan.id}`} · {plan.trainings.length} treinamentos</option>)}
          </select></label>
          {source && <><div className="cloneSourceSummary"><b>{source.trainings.length} treinamentos selecionados</b><span>{source.area} · {source.section} · {source.protocol || `LNT #${source.id}`}</span></div><div key={sourceId} className="cloneDestinationGrid">
            <h3>Destino da cópia</h3>
            {admin && <label className="cloneFullWidth">Conta responsável pela cópia<select name="user_id" required value={ownerId} onChange={event => setOwnerId(event.target.value)}>
              <option value="">Selecione o responsável</option>
              {owners.map(owner => <option key={owner.id} value={owner.id}>{owner.full_name || 'Sem nome'} · {owner.id.slice(0, 8)}</option>)}
            </select></label>}
            <label>Nome do gestor de destino<input name="manager" required defaultValue={source.manager} /></label>
            <label>Cargo ou função<input name="manager_role" required defaultValue={source.manager_role} /></label>
            <label>Setor de destino<select name="area" required defaultValue=""><option value="">Selecione um setor</option>{sectors.map(value => <option key={value}>{value}</option>)}</select></label>
            <label>Seção de destino<select name="section" required defaultValue=""><option value="">Selecione uma seção</option>{sections.map(value => <option key={value}>{value}</option>)}</select></label>
            <label>Quantidade de colaboradores<input name="headcount" type="number" min="1" step="1" required defaultValue={source.headcount} /></label>
            <p className="cloneInfo">Datas, público e metas serão copiados. A nova LNT receberá um protocolo e ficará aguardando revisão da administração. A origem precisa ter pelo menos 12 treinamentos.</p>
          </div></>}
        </fieldset>
        {error && <p className="error" role="alert">{error}</p>}
        </div>
        <div className="cloneFormActions"><button type="button" disabled={busy} onClick={() => setOpen(false)}>Cancelar</button><button className="primary" disabled={busy || !source || (admin && !owners.length)}>{busy ? 'Clonando e enviando…' : 'Clonar e enviar'}</button></div>
      </form>
    </PasswordModal>}
  </section>
}
