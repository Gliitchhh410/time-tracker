import { Moon, Sun } from 'lucide-react-native'
import { Pressable, Text, View } from 'react-native'
import { type, type Colors } from '../../shared/theme'

export function AppearanceToggle({
  c,
  dark,
  onChange,
}: {
  c: Colors
  dark: boolean
  onChange: () => void
}) {
  const Icon = dark ? Moon : Sun
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel="Dark mode"
      aria-checked={dark}
      onPress={onChange}
      style={{ minHeight: 44, justifyContent: 'center' }}
    >
      {({ pressed }) => (
        <View
          style={{
            flexDirection: dark ? 'row' : 'row-reverse',
            alignItems: 'center',
            justifyContent: 'space-between',
            width: 94,
            padding: 4,
            borderRadius: 20,
            backgroundColor: c.accent + (pressed ? '38' : '1C'),
          }}
        >
          <Text style={[type(c.ink, 14, 5), { flex: 1, textAlign: 'center' }]}>
            {dark ? 'Dark' : 'Light'}
          </Text>
          <View
            style={{
              width: 28,
              height: 28,
              borderRadius: 14,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: c.accent,
            }}
          >
            <Icon size={16} color={c.bg} strokeWidth={2} />
          </View>
        </View>
      )}
    </Pressable>
  )
}
