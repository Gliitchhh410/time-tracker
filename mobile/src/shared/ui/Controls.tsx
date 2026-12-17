import { useState, type ReactNode } from 'react'
import { Image, Pressable, Text, View } from 'react-native'
import { logo, type, type Colors } from '../theme'

export function Header({ c, title }: { c: Colors; title?: string }) {
  return (
    <View style={{ marginHorizontal: 21 }}>
      <View
        style={{
          height: 62,
          borderBottomWidth: 1,
          borderColor: c.ink,
          justifyContent: 'center',
          alignItems: 'center',
        }}
      >
        <Image
          source={logo}
          accessibilityLabel="Time Tracker"
          style={{ width: 28, height: 28, tintColor: c.ink }}
        />
      </View>
      {title && (
        <View style={{ borderBottomWidth: 1, borderColor: c.ink, paddingBottom: 2 }}>
          <Text
            style={[
              type(c.ink, 32, 6),
              {
                textAlign: 'center',
                paddingVertical: 14,
                borderBottomWidth: 1,
                borderColor: c.ink,
              },
            ]}
          >
            {title}
          </Text>
        </View>
      )}
    </View>
  )
}
export function Action({
  c,
  label,
  press,
  primary = false,
  disabled = false,
  outline = false,
  success = false,
  icon,
}: {
  c: Colors
  label: string
  press: () => void
  primary?: boolean
  disabled?: boolean
  outline?: boolean
  success?: boolean
  icon?: ReactNode
}) {
  const [hovered, hover] = useState(false)
  const [focused, focus] = useState(false)
  const accent = success ? c.success : c.accent
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onHoverIn={() => hover(true)}
      onHoverOut={() => hover(false)}
      onFocus={() =>
        focus(
          typeof document === 'undefined' || !!document.activeElement?.matches(':focus-visible'),
        )
      }
      onPointerDown={() => focus(false)}
      onBlur={() => focus(false)}
      onPress={press}
      style={({ pressed }) => ({
        opacity: disabled ? 0.5 : 1,
        minHeight: primary || outline ? 49 : 44,
        flexDirection: 'row',
        gap: 9,
        justifyContent: 'center',
        alignItems: 'center',
        paddingHorizontal: 4,
        borderRadius: 4,
        borderWidth: outline ? 1 : 0,
        borderColor: c.mute,
        outlineWidth: focused && !hovered && !success ? 2 : 0,
        outlineStyle: 'solid',
        outlineColor: c.accent,
        outlineOffset: 2,
        backgroundColor: success
          ? 'transparent'
          : primary
            ? pressed
              ? '#500E19'
              : hovered && !disabled
                ? '#69101F'
                : '#801829'
            : pressed
              ? accent + '21'
              : hovered && !disabled
                ? accent + '12'
                : 'transparent',
      })}
    >
      {icon}
      <Text
        style={type(
          primary ? '#FFF9F1' : outline ? c.ink : accent,
          primary || outline ? 16 : 14,
          primary || (success && focused && !hovered) ? 6 : 5,
        )}
      >
        {label}
      </Text>
    </Pressable>
  )
}
