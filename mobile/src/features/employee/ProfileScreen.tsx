import { AppearanceToggle } from './AppearanceToggle'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Image, Platform, Switch, Text, View, useWindowDimensions } from 'react-native'
import { UserRound } from 'lucide-react-native'
import { Action } from '../../shared/ui/Controls'
import { type, type Colors } from '../../shared/theme'
import type { Profile, Shift } from '../../../../shared/api'
import Health from './Health'

export function ProfileScreen({
  c,
  profile,
  shift,
  email,
  demo,
  dark,
  reminders,
  remotePushEnabled,
  busy,
  onPhoto,
  onAppearance,
  onReminder,
  onTest,
  onResetDemo,
  onSignOut,
}: {
  c: Colors
  profile: Profile
  shift: Shift | null
  email?: string
  demo: boolean
  dark: boolean
  reminders: boolean[]
  remotePushEnabled: boolean
  busy: boolean
  onPhoto: () => void
  onAppearance: () => void
  onReminder: (index: number) => void
  onTest: () => void
  onResetDemo: () => void
  onSignOut: () => void
}) {
  const insets = useSafeAreaInsets()
  const height = useWindowDimensions().height - insets.top - insets.bottom
  const compact = height < 775
  const horizontal = height < 665
  const portraitSize = compact ? 52 : 72
  return (
    <View
      style={{
        paddingHorizontal: 21,
        flexGrow: 1,
        justifyContent: compact ? 'center' : 'flex-start',
      }}
    >
      <View
        style={
          horizontal
            ? {
                flexDirection: 'row',
                alignItems: 'center',
                gap: 12,
                paddingTop: 12,
                paddingBottom: 12,
                borderBottomWidth: 1,
                borderColor: c.line,
              }
            : {
                alignItems: 'center',
                paddingTop: compact ? 8 : 30,
                paddingBottom: compact ? 4 : 22,
              }
        }
      >
        {profile.avatar_path ? (
          <Image
            source={{ uri: profile.avatar_path }}
            style={{ height: portraitSize, width: portraitSize, borderRadius: portraitSize / 2 }}
          />
        ) : (
          <View
            style={{
              width: portraitSize,
              height: portraitSize,
              borderRadius: portraitSize / 2,
              backgroundColor: c.soft,
              alignItems: 'center',
              justifyContent: 'flex-end',
              overflow: 'hidden',
            }}
          >
            <UserRound size={compact ? 48 : 68} strokeWidth={1.5} color={c.mute} fill={c.mute} />
          </View>
        )}
        <View
          style={
            horizontal
              ? { flex: 1, minWidth: 0, alignItems: 'flex-start' }
              : { alignItems: 'center' }
          }
        >
          <Text
            numberOfLines={1}
            style={[
              type(c.ink, compact ? 18 : 22, 6),
              !horizontal && { marginTop: compact ? 6 : 12 },
            ]}
          >
            {profile.name}
          </Text>
          <Text numberOfLines={1} style={[type(c.ink, 14), !compact && { marginTop: 5 }]}>
            Employee{shift ? ' · ' + shift.location : ''}
          </Text>
          <Text numberOfLines={1} style={type(c.mute, 14)}>
            {demo ? 'Demo · Saved on this device' : email}
          </Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 12 }}>
            <Action c={c} label="Change photo" disabled={busy} press={onPhoto} />
            {Platform.OS === 'web' && <Action c={c} label="Test reminder" press={onTest} />}
          </View>
        </View>
      </View>
      {['Appearance', 'Shift reminders', 'Break reminders'].map((label, i) => (
        <View
          key={label}
          style={{
            minHeight: compact ? 51 : 55,
            borderBottomWidth: 1,
            borderColor: c.line,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <Text style={type(c.ink, 16, 5)}>{label}</Text>
          {i === 0 ? (
            <AppearanceToggle c={c} dark={dark} onChange={onAppearance} />
          ) : (
            <Switch
              accessibilityLabel={label}
              trackColor={{ true: dark ? '#908B85' : '#625E59', false: c.line }}
              thumbColor="#FAF9F7"
              {...(Platform.OS === 'web' ? { activeThumbColor: '#FAF9F7' } : {})}
              value={reminders[i - 1]}
              onValueChange={() => onReminder(i - 1)}
            />
          )}
        </View>
      ))}
      {demo && <Action c={c} label="Reset demo shift" press={onResetDemo} />}
      {Platform.OS === 'web' && reminders.some(Boolean) && (
        <Text style={type(c.mute, 14)}>Keep this tab open for reminders.</Text>
      )}
      {Platform.OS !== 'web' && !demo && reminders.some(Boolean) && (
        <Text accessibilityLiveRegion="polite" style={type(c.mute, 14)}>
          {remotePushEnabled ? 'Remote reminders active' : 'Local reminders active'}
        </Text>
      )}
      <View
        style={{
          flexDirection: compact ? 'row' : 'column',
          gap: compact ? 8 : 0,
          marginTop: compact ? 8 : 20,
        }}
      >
        <View style={compact ? { flex: 1 } : undefined}>
          <Action c={c} outline label={demo ? 'Exit demo' : 'Sign out'} press={onSignOut} />
        </View>
        <View style={compact ? { flex: 1 } : undefined}>
          <Health c={c} />
        </View>
      </View>
    </View>
  )
}
