import { useEffect, useState } from 'react'

const CHECK_INTERVAL = 60_000
const UPDATE_PARAMETER = '_lnt_update'

export default function AppUpdateNotice() {
  const [availableVersion, setAvailableVersion] = useState(null)
  const [dismissedVersion, setDismissedVersion] = useState(null)

  useEffect(() => {
    if (!import.meta.env.PROD) return

    const currentUrl = new URL(window.location.href)
    if (currentUrl.searchParams.has(UPDATE_PARAMETER)) {
      currentUrl.searchParams.delete(UPDATE_PARAMETER)
      window.history.replaceState(window.history.state, '', currentUrl)
    }

    const request = new AbortController()
    let checking = false

    const checkForUpdate = async () => {
      if (checking || document.hidden) return
      checking = true
      try {
        const url = new URL('version.json', window.location.origin + import.meta.env.BASE_URL)
        url.searchParams.set('check', Date.now())
        const response = await fetch(url, { cache: 'no-store', signal: request.signal })
        if (!response.ok) return
        const { version } = await response.json()
        if (typeof version === 'string' && version && !request.signal.aborted) {
          setAvailableVersion(version === __LNT_RELEASE__ ? null : version)
        }
      } catch {
        // Check again when the site is reachable.
      } finally {
        checking = false
      }
    }

    checkForUpdate()
    const timer = window.setInterval(checkForUpdate, CHECK_INTERVAL)
    document.addEventListener('visibilitychange', checkForUpdate)
    return () => {
      request.abort()
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', checkForUpdate)
    }
  }, [])

  if (!availableVersion || availableVersion === dismissedVersion) return null

  const refresh = () => {
    const url = new URL(window.location.href)
    url.searchParams.set(UPDATE_PARAMETER, Date.now())
    window.location.replace(url)
  }

  return <aside className="appUpdateNotice" aria-labelledby="app-update-title">
    <p id="app-update-title" role="status">O site foi atualizado</p>
    <button type="button" className="appUpdateDismiss" aria-label="Dispensar aviso de atualização"
      onClick={() => setDismissedVersion(availableVersion)}>×</button>
    <small>Salve o que estiver preenchendo antes de atualizar.</small>
    <button type="button" className="appUpdateButton" onClick={refresh}>Clique aqui para atualizar</button>
  </aside>
}
