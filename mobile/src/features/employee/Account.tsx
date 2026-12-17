import { isLogin, isMessage } from '../../services/responses'
import { useEffect, useRef, useState } from 'react'
import { Animated, View, Text, TextInput, useWindowDimensions } from 'react-native'
import { Action, Header } from '../../shared/ui/Controls'
import { type, type Colors } from '../../shared/theme'
import { useReducedMotion as useReduced } from '../../hooks/useReducedMotion'
import { request, type Session } from '../../services/api'
import { ScrollArea } from '../../shared/ui/ScrollArea'
const copy = {
  'Sign in': 'Access your work schedule and hours.',
  'Create account': 'Register as an employee.',
  'Verify email': 'Check your inbox to verify your email address.',
  'Forgot password': 'Enter your email address to receive a reset link.',
  'Reset link': 'Check your inbox for a link to reset your password.',
  'New password': 'Choose a new password for your account.',
  'Password updated': 'Your password has been updated. Sign in with your new password.',
}
type Mode = keyof typeof copy
export function Account({
  c,
  login,
  recovery,
  clearRecovery,
  notice,
}: {
  c: Colors
  login: (s: Session) => Promise<void>
  recovery: string
  clearRecovery: () => void
  notice: string
}) {
  const [mode, set] = useState<Mode>(recovery ? 'New password' : 'Sign in')
  const compact = useWindowDimensions().height < 760
  const reduced = useReduced()
  const modeMotion = useRef(new Animated.Value(1)).current
  const [email, mail] = useState(''),
    [name, rename] = useState(''),
    [password, pass] = useState(''),
    [confirm, repeat] = useState(''),
    [busy, wait] = useState(false),
    [error, fail] = useState('')
  function go(next: Mode) {
    fail('')
    pass('')
    repeat('')
    set(next)
  }
  useEffect(() => {
    modeMotion.stopAnimation()
    if (reduced) {
      modeMotion.setValue(1)
      return
    }
    modeMotion.setValue(0.45)
    Animated.timing(modeMotion, { toValue: 1, duration: 200, useNativeDriver: true }).start()
  }, [mode, reduced, modeMotion])
  async function submit() {
    if (busy) return
    wait(true)
    fail('')
    try {
      const address = email.trim()
      if (mode === 'New password') {
        if (password !== confirm) throw Error('Passwords must match.')
        await request(isMessage, '/auth/reset-password', recovery, 'POST', { password })
        go('Password updated')
      } else if (mode === 'Forgot password') {
        await request(isMessage, '/auth/forgot-password', '', 'POST', { email: address })
        go('Reset link')
      } else if (mode === 'Create account') {
        await request(isMessage, '/auth/register', '', 'POST', { name, email: address, password })
        go('Verify email')
      } else if (mode === 'Sign in') {
        const result = await request(isLogin, '/auth/login', '', 'POST', {
          email: address,
          password,
        })
        if (result.profile.role !== 'employee')
          throw Error('Use the manager dashboard for this account.')
        await login({ ...result, email: address })
      }
    } catch (e) {
      fail(e instanceof Error ? e.message : 'Could not connect. Try again.')
    } finally {
      wait(false)
    }
  }
  function field(
    label: string,
    value: string,
    change: (s: string) => void,
    hint: string,
    secret = false,
  ) {
    return (
      <View style={{ gap: 8, marginTop: 16 }}>
        <Text style={type(c.ink, 14, 5)}>{label}</Text>
        <TextInput
          accessibilityLabel={label}
          placeholder={hint}
          placeholderTextColor={c.mute}
          value={value}
          onChangeText={change}
          secureTextEntry={secret}
          autoCapitalize={label === 'Full name' ? 'words' : 'none'}
          autoCorrect={false}
          keyboardType={label === 'Email address' ? 'email-address' : 'default'}
          style={[
            type(c.ink, 16),
            {
              paddingHorizontal: 14,
              height: 46,
              backgroundColor: c.bg,
              borderWidth: 1,
              borderColor: c.line,
              borderRadius: 4,
            },
          ]}
        />
      </View>
    )
  }
  return (
    <>
      <ScrollArea
        indicatorColor={c.mute}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        contentContainerStyle={{
          flexGrow: 1,
          justifyContent: 'center',
          paddingVertical: 16,
        }}
      >
        <Header c={c} />
        <Animated.View
          style={{
            marginHorizontal: 21,
            marginTop: compact ? 24 : 36,
            paddingBottom: 12,
            opacity: modeMotion,
            transform: [
              { translateY: modeMotion.interpolate({ inputRange: [0, 1], outputRange: [5, 0] }) },
            ],
          }}
        >
          <Text style={type(c.ink, 32, 6)}>{mode}</Text>
          <Text style={[type(c.mute), { marginTop: 16, lineHeight: 22 }]}>
            {mode === 'Sign in' && notice ? notice : copy[mode]}
          </Text>
          {mode === 'Create account' && field('Full name', name, rename, 'Full name')}
          {['Sign in', 'Create account', 'Forgot password'].includes(mode) &&
            field('Email address', email, mail, 'name@example.com')}
          {['Sign in', 'Create account', 'New password'].includes(mode) &&
            field(
              mode === 'New password' ? 'New password' : 'Password',
              password,
              pass,
              'At least 8 characters',
              true,
            )}
          {mode === 'New password' &&
            field('Confirm password', confirm, repeat, 'At least 8 characters', true)}
          {!!error && (
            <Text accessibilityRole="alert" style={[type(c.accent), { marginTop: 18 }]}>
              {error}
            </Text>
          )}
          <View style={{ marginTop: compact ? 22 : 32, gap: compact ? 10 : 16 }}>
            {['Sign in', 'Create account', 'Forgot password', 'New password'].includes(mode) && (
              <Action
                c={c}
                primary
                disabled={busy}
                press={submit}
                label={
                  busy
                    ? 'Please wait…'
                    : mode === 'Forgot password'
                      ? 'Send reset link'
                      : mode === 'New password'
                        ? 'Update password'
                        : mode
                }
              />
            )}
            {mode === 'Sign in' ? (
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Action
                  c={c}
                  disabled={busy}
                  label="Forgot password"
                  press={() => go('Forgot password')}
                />
                <Action
                  c={c}
                  disabled={busy}
                  label="Create account"
                  press={() => go('Create account')}
                />
              </View>
            ) : (
              <Action
                c={c}
                disabled={busy}
                primary={['Verify email', 'Reset link', 'Password updated'].includes(mode)}
                label="Back to sign in"
                press={() => {
                  clearRecovery()
                  go('Sign in')
                }}
              />
            )}
          </View>
        </Animated.View>
      </ScrollArea>
    </>
  )
}
