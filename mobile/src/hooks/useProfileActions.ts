import { useState, useEffect, useRef } from 'react'
import { Platform } from 'react-native'
import Constants from 'expo-constants'
import * as Picker from 'expo-image-picker'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { request, type Session } from '../services/api'
import { isObjectResponse, isProfile } from '../services/responses'
import type { Demo } from '../services/demo'
import { requestBrowserAlerts } from '../services/browserReminders'

interface Options {
  session: Session | null
  demo: Demo | null
  login: (session: Session) => Promise<void>
  updateDemo: (next: Demo) => Promise<void>
  wait: (busy: boolean) => void
  fail: (message: string) => void
  handleError: (error: unknown) => void
}
export function useProfileActions({
  session,
  demo,
  login,
  updateDemo,
  wait,
  fail,
  handleError,
}: Options) {
  const profile = demo?.profile ?? session?.profile
  const token = session?.access_token ?? ''
  const [reminders, switches] = useState([false, false])
  const [remindersLoadedFor, setRemindersLoadedFor] = useState<string | null>(null)
  const [remotePushEnabled, setRemotePushEnabled] = useState(false)
  const syncing = useRef('')
  const remoteToken = useRef('')
  useEffect(() => {
    let active = true
    setRemindersLoadedFor(null)
    setRemotePushEnabled(false)
    if (!profile) return
    void AsyncStorage.getItem('tt.reminders.' + profile.id)
      .then((value) => {
        if (!active) return
        const saved: unknown = value ? JSON.parse(value) : null
        switches(
          Array.isArray(saved) && saved.length === 2 && saved.every((v) => typeof v === 'boolean')
            ? saved
            : [false, false],
        )
        setRemindersLoadedFor(profile.id)
      })
      .catch(() => {
        if (active) switches([false, false])
        if (active) setRemindersLoadedFor(profile.id)
      })
    return () => {
      active = false
    }
  }, [profile?.id])

  async function syncRemotePush(flags: boolean[]) {
    if (
      !profile ||
      !session ||
      demo ||
      Platform.OS === 'web' ||
      !['ios', 'android'].includes(Platform.OS) ||
      process.env.EXPO_PUBLIC_REMOTE_PUSH !== 'true'
    ) {
      setRemotePushEnabled(false)
      return
    }
    if (!flags.some(Boolean)) {
      await unregisterPush()
      setRemotePushEnabled(false)
      return
    }
    const projectId =
      process.env.EXPO_PUBLIC_EAS_PROJECT_ID ||
      Constants.expoConfig?.extra?.eas?.projectId ||
      Constants.easConfig?.projectId
    if (!projectId) {
      setRemotePushEnabled(false)
      return
    }
    const key = JSON.stringify([profile.id, flags, projectId])
    if (syncing.current === key) return
    syncing.current = key
    try {
      const notifications = await import('expo-notifications')
      if (Platform.OS === 'android') {
        await notifications.setNotificationChannelAsync('default', {
          name: 'Time Tracker reminders',
          importance: notifications.AndroidImportance.DEFAULT,
        })
      }
      const permission = await notifications.getPermissionsAsync()
      if (!permission.granted) {
        await unregisterPush()
        setRemotePushEnabled(false)
        return
      }
      const tokenResult = await notifications.getExpoPushTokenAsync({ projectId })
      if (!tokenResult.data) return
      remoteToken.current = tokenResult.data
      await AsyncStorage.setItem('tt.push.token.' + profile.id, tokenResult.data)
      await request(isObjectResponse, '/push/devices', session.access_token, 'POST', {
        expo_push_token: tokenResult.data,
        platform: Platform.OS,
        shift_enabled: flags[0],
        break_enabled: flags[1],
      })
      setRemotePushEnabled(true)
    } catch {
      // Local scheduled notifications continue to cover this device.
      await unregisterPush()
      setRemotePushEnabled(false)
    } finally {
      if (syncing.current === key) syncing.current = ''
    }
  }

  useEffect(() => {
    if (remindersLoadedFor === profile?.id) void syncRemotePush(reminders)
  }, [remindersLoadedFor, reminders, session?.access_token, profile?.id])
  async function photo() {
    wait(true)
    fail('')
    try {
      const pick = await Picker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.7,
        base64: true,
      })
      if (pick.canceled) return
      if (demo) {
        await updateDemo({ ...demo, profile: { ...demo.profile, avatar_path: pick.assets[0].uri } })
        return
      }
      const image = pick.assets[0].base64
      if (!image) throw Error('Could not read this photo.')
      const updated = await request(isProfile, '/auth/avatar', token, 'POST', {
        image,
        mime_type: image.startsWith('iVBOR') ? 'image/png' : 'image/jpeg',
      })
      if (session) await login({ ...session, profile: updated })
    } catch (e) {
      handleError(e)
    } finally {
      wait(false)
    }
  }
  async function toggle(index: number) {
    if (!profile) return
    const next = reminders.map((v, i) => (i === index ? !v : v))
    try {
      if (Platform.OS === 'web' && next[index]) requestBrowserAlerts()
      if (!demo && next[index] && Platform.OS !== 'web') {
        const notifications = await import('expo-notifications')
        if (Platform.OS === 'android') {
          await notifications.setNotificationChannelAsync('default', {
            name: 'Time Tracker reminders',
            importance: notifications.AndroidImportance.DEFAULT,
          })
        }
        if (!(await notifications.requestPermissionsAsync()).granted)
          throw Error('Allow notifications to receive reminders.')
      }
      await AsyncStorage.setItem('tt.reminders.' + profile.id, JSON.stringify(next))
      switches(next)
    } catch (e) {
      handleError(e)
    }
  }
  async function unregisterPush() {
    if (!profile || !session || demo) return
    try {
      const saved =
        remoteToken.current || (await AsyncStorage.getItem('tt.push.token.' + profile.id))
      if (saved)
        await request(isObjectResponse, '/push/devices/unregister', session.access_token, 'POST', {
          expo_push_token: saved,
        })
      await AsyncStorage.removeItem('tt.push.token.' + profile.id)
    } catch {
      // Backend cleanup can be retried when the employee signs in next time.
    } finally {
      remoteToken.current = ''
      setRemotePushEnabled(false)
    }
  }
  return { reminders, photo, toggle, unregisterPush, remotePushEnabled }
}
