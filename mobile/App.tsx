import { useEffect, useState } from 'react'
import { ActivityIndicator, Pressable, SafeAreaView, StyleSheet, Text, View } from 'react-native'

type Health = { status: 'ok' }
const apiUrl = (process.env.EXPO_PUBLIC_API_URL || 'http://localhost:3000').replace(/\/$/, '')

export default function App() {
  const [health, setHealth] = useState<Health | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function checkHealth() {
    setLoading(true)
    setError('')
    setHealth(null)
    try {
      const response = await fetch(`${apiUrl}/health`)
      if (!response.ok) throw new Error(`API returned HTTP ${response.status}`)
      const body: unknown = await response.json()
      if (!body || typeof body !== 'object' || !('status' in body) || body.status !== 'ok')
        throw new Error('Unexpected health response')
      setHealth(body as Health)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not reach the API')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void checkHealth()
  }, [])

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.card}>
        <Text style={styles.eyebrow}>TIME TRACKER · CONNECTIVITY CHECK</Text>
        <Text style={styles.title}>Mobile setup</Text>
        <Text style={styles.copy}>
          This temporary screen checks that the app can reach the API.
        </Text>
        <View style={styles.status}>
          {loading ? (
            <ActivityIndicator color="#205e43" />
          ) : (
            <View
              style={[
                styles.dot,
                { backgroundColor: health ? '#168554' : error ? '#c64040' : '#d69e32' },
              ]}
            />
          )}
          <Text style={styles.statusText}>
            {loading
              ? 'Checking API…'
              : health
                ? 'API connected'
                : error
                  ? 'API unavailable'
                  : 'Waiting'}
          </Text>
        </View>
        {health && <Text style={styles.detail}>GET /health returned {health.status}.</Text>}
        {!!error && <Text style={[styles.detail, styles.error]}>{error}</Text>}
        <Text style={styles.endpoint}>{apiUrl}/health</Text>
        <Pressable
          accessibilityRole="button"
          onPress={() => void checkHealth()}
          disabled={loading}
          style={({ pressed }) => [styles.button, (pressed || loading) && styles.buttonPressed]}
        >
          <Text style={styles.buttonText}>{loading ? 'Checking…' : 'Retry connection'}</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, justifyContent: 'center', padding: 24, backgroundColor: '#f4f6f2' },
  card: {
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
    padding: 28,
    borderRadius: 20,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#e1e7e0',
  },
  eyebrow: { color: '#637468', fontSize: 11, fontWeight: '700', letterSpacing: 1.2 },
  title: { color: '#17211d', marginTop: 14, fontSize: 32, fontWeight: '700', letterSpacing: -1 },
  copy: { color: '#627067', marginTop: 8, lineHeight: 22 },
  status: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 28 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  statusText: { color: '#17211d', fontWeight: '600' },
  detail: { color: '#627067', fontSize: 14, marginTop: 12 },
  error: { color: '#b32828' },
  endpoint: { color: '#627067', fontSize: 13, marginTop: 20, marginBottom: 18 },
  button: {
    alignSelf: 'flex-start',
    paddingVertical: 11,
    paddingHorizontal: 16,
    borderRadius: 9,
    backgroundColor: '#205e43',
  },
  buttonPressed: { opacity: 0.7 },
  buttonText: { color: '#fff', fontWeight: '600' },
})
