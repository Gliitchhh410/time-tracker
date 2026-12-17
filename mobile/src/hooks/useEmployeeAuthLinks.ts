import { isProfile } from '../services/responses'
import { useEffect, useRef } from 'react'
import { Linking, Platform } from 'react-native'
import { request } from '../services/api'

const invalidLinkMessage =
  'This email link has expired or was already used. Try signing in or request a new link.'

export function useEmployeeAuthLinks({
  onRecovery,
  onNotice,
}: {
  onRecovery: (token: string) => void
  onNotice: (notice: string) => void
}) {
  const callbacks = useRef({ onRecovery, onNotice })
  callbacks.current = { onRecovery, onNotice }

  useEffect(() => {
    function handle(url: string) {
      const fragment = new URLSearchParams(url.split('#')[1] || '')
      const token = fragment.get('access_token')
      const query = new URLSearchParams(url.split('#')[0].split('?')[1] || '')
      if (
        !token &&
        !fragment.has('error') &&
        !fragment.has('error_code') &&
        !query.has('email_error') &&
        !query.has('error')
      )
        return
      if (Platform.OS === 'web') window.history.replaceState(null, '', window.location.pathname)
      if (token && fragment.get('type') === 'recovery') {
        callbacks.current.onRecovery(token)
      } else if (token && fragment.get('type') === 'signup') {
        void request(isProfile, '/auth/me', token)
          .then(() => callbacks.current.onNotice('Email confirmed. Sign in to continue.'))
          .catch(() =>
            callbacks.current.onNotice('Email link opened. Please sign in to check your account.'),
          )
      } else if (!token) {
        callbacks.current.onNotice(invalidLinkMessage)
      }
    }

    void (async () => {
      const url = Platform.OS === 'web' ? window.location.href : await Linking.getInitialURL()
      if (url) handle(url)
    })()
    const subscription = Linking.addEventListener('url', (event) => handle(event.url))
    return () => subscription.remove()
  }, [])
}
