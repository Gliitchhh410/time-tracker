export function requestBrowserAlerts() {
  if (typeof Notification !== 'undefined' && Notification.permission === 'default') {
    void Notification.requestPermission().catch(() => undefined)
  }
}

export function showBrowserAlert(title: string) {
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return
  try {
    new Notification('Time Tracker', { body: title, tag: title })
  } catch {
    // Some mobile browsers only support notifications through service workers.
    // The in-app alert is always shown.
  }
}

export function scheduleBrowserAlert(at: number, deliver: () => void) {
  let timer: ReturnType<typeof setTimeout>
  function check() {
    const remaining = at - Date.now()
    if (remaining <= 0) {
      if (remaining > -60000) deliver()
      return
    }
    timer = setTimeout(check, Math.min(remaining, 2147483647))
  }
  if (at > Date.now()) check()
  return () => clearTimeout(timer)
}
