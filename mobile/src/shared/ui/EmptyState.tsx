import { Text, type TextStyle } from 'react-native'
import { type, type Colors } from '../theme'

export function EmptyState({
  c,
  message,
  style,
}: {
  c: Colors
  message: string
  style?: TextStyle
}) {
  return (
    <Text
      accessibilityRole="text"
      accessibilityLabel={message}
      accessibilityLiveRegion="polite"
      style={[type(c.mute), style]}
    >
      {message}
    </Text>
  )
}
