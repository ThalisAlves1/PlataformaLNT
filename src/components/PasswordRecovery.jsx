import { useEffect, useState } from 'react'
import { recoveryAuth, requestPasswordRecovery } from '../lib/supabase'
import { NewPasswordFields, PasswordModal, readNewPassword } from './PasswordDialog'

export function RecoveryRequest({ email, onClose }) {
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState('')
  const requestClose = () => {
    if (!busy) onClose()
  }

  async function submit(event) {
    event.preventDefault()
    if (busy) return
    setError('')
    setBusy(true)
    try {
      await requestPasswordRecovery(new FormData(event.currentTarget).get('email'))
      setSent(true)
    } catch (failure) {
      setError(failure.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <PasswordModal title="Recuperar minha senha" onClose={requestClose}>
      {sent ? (
        <>
          <p className="authNotice" role="status">Se o e-mail estiver cadastrado, você receberá um link para definir uma nova senha. Confira também a caixa de spam.</p>
          <div className="passwordActions">
            <button type="button" className="primary" autoFocus onClick={requestClose}>Voltar ao login</button>
          </div>
        </>
      ) : (
        <form onSubmit={submit} aria-busy={busy}>
          <label>
            <span>E-mail cadastrado</span>
            <input type="email" name="email" autoComplete="email" maxLength={254} defaultValue={email.trim()}
              required autoFocus readOnly={busy} placeholder="nome@instituicao.com.br" />
          </label>
          {error && <p className="error" role="alert">{error}</p>}
          <div className="passwordActions">
            <button type="button" className="back" disabled={busy} onClick={requestClose}>Cancelar</button>
            <button type="submit" className="primary" disabled={busy}>{busy ? 'Enviando…' : 'Enviar link de recuperação'}</button>
          </div>
        </form>
      )}
    </PasswordModal>
  )
}

export function PasswordRecovery() {
  const [phase, setPhase] = useState('checking')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true

    async function checkRecoveryLink() {
      try {
        if (!recoveryAuth) return 'invalid'
        const { error: callbackError } = await recoveryAuth.initialize()
        window.history.replaceState(window.history.state, '', '/login?recuperar=1')
        if (callbackError) return 'invalid'
        const { data: { user }, error: sessionError } = await recoveryAuth.getUser()
        return user && !sessionError ? 'ready' : 'invalid'
      } catch {
        return 'invalid'
      }
    }

    checkRecoveryLink().then(result => {
      if (active) setPhase(result)
    })
    return () => { active = false }
  }, [])

  async function submit(event) {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    setError('')

    try {
      const password = readNewPassword(new FormData(event.currentTarget))
      const { error: updateError } = await recoveryAuth.updateUser({ password })
      if (updateError?.status === 401 || updateError?.code === 'session_not_found') {
        setPhase('invalid')
        return
      }
      if (updateError?.code === 'same_password') throw new Error('Escolha uma senha diferente da anterior.')
      if (updateError?.code === 'weak_password') throw new Error('A nova senha não atende às regras de segurança. Escolha outra.')
      if (updateError) throw new Error('Não foi possível salvar a nova senha. Tente novamente.')
      await recoveryAuth.signOut({ scope: 'local' })
      setPhase('done')
    } catch (failure) {
      setError(failure.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="passwordDialog recoveryCard" aria-labelledby="recovery-title">
      <h1 id="recovery-title">Definir nova senha</h1>
      {phase === 'checking' && <p role="status">Verificando o link de recuperação…</p>}
      {phase === 'invalid' && <p className="error" role="alert">O link é inválido ou expirou. Solicite outro em “Esqueci minha senha”.</p>}
      {phase === 'done' && <p className="authNotice" role="status">Senha atualizada. Use a nova senha para entrar.</p>}
      {phase === 'ready' && (
        <form onSubmit={submit} aria-busy={busy}>
          <NewPasswordFields busy={busy} autoFocus />
          {error && <p className="error" role="alert">{error}</p>}
          <div className="passwordActions">
            <button type="submit" className="primary" disabled={busy}>{busy ? 'Salvando…' : 'Salvar nova senha'}</button>
          </div>
        </form>
      )}
      {(phase === 'invalid' || phase === 'done') && <a className="passwordLoginLink" href="/login">Voltar ao login</a>}
    </section>
  )
}
