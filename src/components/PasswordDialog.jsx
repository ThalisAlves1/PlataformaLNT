import { useEffect, useId, useRef, useState } from 'react'
import { changeOwnPassword, manageUserPassword } from '../lib/supabase'
import './password-dialog.css'

export function PasswordModal({ title, onClose, children, className = '' }) {
  const dialog = useRef(null)
  const titleId = useId()

  useEffect(() => {
    const element = dialog.current
    const opener = document.activeElement
    element.showModal()
    return () => {
      element.close()
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus({ preventScroll: true })
    }
  }, [])

  return (
    <dialog ref={dialog} className={`passwordDialog ${className}`} aria-labelledby={titleId} onCancel={event => {
      event.preventDefault()
      onClose()
    }}>
      <h2 id={titleId}>{title}</h2>
      {children}
    </dialog>
  )
}

export function NewPasswordFields({ busy, autoFocus }) {
  const hintId = useId()
  return (
    <>
      <div className="passwordField">
        <label>
          <span>Nova senha</span>
          <input type="password" name="newPassword" autoComplete="new-password" minLength={8} maxLength={72}
            required autoFocus={autoFocus} readOnly={busy} aria-describedby={hintId} />
        </label>
        <small id={hintId}>Use pelo menos 8 caracteres.</small>
      </div>
      <label>
        <span>Confirmar nova senha</span>
        <input type="password" name="confirmPassword" autoComplete="new-password" minLength={8} maxLength={72} required readOnly={busy} />
      </label>
    </>
  )
}

export function readNewPassword(fields) {
  const password = fields.get('newPassword')
  if (password.trim().length < 8 || new TextEncoder().encode(password).length > 72) {
    throw new Error('Use pelo menos 8 caracteres e até 72 bytes na nova senha.')
  }
  if (password !== fields.get('confirmPassword')) {
    throw new Error('A confirmação deve ser igual à nova senha.')
  }
  if (password === fields.get('currentPassword')) {
    throw new Error('Escolha uma senha diferente da atual.')
  }
  return password
}

export default function PasswordDialog({ mode, onClose }) {
  const [email, setEmail] = useState('')
  const [account, setAccount] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const adminReset = mode === 'admin'
  const lookup = adminReset && !account
  const title = adminReset ? 'Redefinir senha de usuário' : 'Alterar minha senha'

  function requestClose() {
    if (!busy) onClose()
  }

  async function submit(event) {
    event.preventDefault()
    if (busy) return
    setError('')

    if (lookup) {
      setBusy(true)
      try {
        setAccount(await manageUserPassword({ action: 'lookup', email: email.trim() }))
      } catch (failure) {
        setError(failure.message)
      } finally {
        setBusy(false)
      }
      return
    }

    const form = event.currentTarget
    setBusy(true)
    try {
      const fields = new FormData(form)
      const password = readNewPassword(fields)
      if (adminReset) {
        await manageUserPassword({ action: 'reset', email: account.email, accountId: account.id, password })
        setSuccess(`Senha redefinida para ${account.email}.`)
      } else {
        await changeOwnPassword(fields.get('currentPassword'), password)
        setSuccess('Sua senha foi alterada com sucesso.')
      }
      form.reset()
    } catch (failure) {
      setError(failure.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <PasswordModal title={title} onClose={requestClose}>
      {success ? (
        <>
          <p className="authNotice" role="status">{success}</p>
          <div className="passwordActions">
            <button type="button" className="primary" autoFocus onClick={requestClose}>Concluir</button>
          </div>
        </>
      ) : (
        <form key={lookup ? 'lookup' : 'password'} onSubmit={submit} aria-busy={busy}>
          {lookup ? (
            <label>
              <span>E-mail cadastrado</span>
              <input type="email" name="email" autoComplete="off" maxLength={254} required autoFocus
                value={email} onChange={event => setEmail(event.target.value)} readOnly={busy}
                placeholder="nome@instituicao.com.br" />
            </label>
          ) : (
            <>
              {account && <p className="passwordAccount"><strong>{account.full_name || 'Conta de usuário'}</strong><span>{account.email}</span></p>}
              {!adminReset && (
                <label>
                  <span>Senha atual</span>
                  <input type="password" name="currentPassword" autoComplete="current-password" required autoFocus readOnly={busy} />
                </label>
              )}
              <NewPasswordFields busy={busy} autoFocus={adminReset} />
            </>
          )}
          {error && <p className="error" role="alert">{error}</p>}
          <div className="passwordActions">
            {account && (
              <button type="button" className="back" disabled={busy} onClick={() => {
                setAccount(null)
                setError('')
              }}>Voltar à busca</button>
            )}
            <button type="button" className="back" disabled={busy} onClick={requestClose}>Cancelar</button>
            <button type="submit" className="primary" disabled={busy}>
              {busy ? 'Aguarde…' : lookup ? 'Buscar usuário' : adminReset ? 'Redefinir senha' : 'Salvar nova senha'}
            </button>
          </div>
        </form>
      )}
    </PasswordModal>
  )
}
