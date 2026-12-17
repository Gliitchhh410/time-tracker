import { useState } from 'react'
import { View } from 'react-native'
import { api } from '../../services/api'
import type { Colors } from '../../shared/theme'
import { Action } from '../../shared/ui/Controls'

export default function Health({ c }: { c: Colors }) {
  const [label, setLabel] = useState('API status')
  async function check() {
    setLabel('Checking…')
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 8000)
    try {
      const response = await fetch(api + '/health', { signal: controller.signal })
      const body: unknown = await response.json()
      const ok =
        response.ok &&
        typeof body === 'object' &&
        body !== null &&
        'status' in body &&
        body.status === 'ok'
      setLabel(ok ? 'API connected' : 'API unavailable')
    } catch {
      setLabel('API unavailable')
    } finally {
      clearTimeout(timeout)
    }
  }
  return (
    <View accessibilityLiveRegion="polite" style={{ alignSelf: 'center' }}>
      <Action
        c={c}
        label={label}
        success={label === 'API connected'}
        disabled={label === 'Checking…'}
        press={check}
      />
    </View>
  )
}
