import { memo, useId } from 'react'
import { StyleSheet, View } from 'react-native'
import Svg, { Defs, Pattern, Path, RadialGradient, Rect, Stop } from 'react-native-svg'

// One static layer below every screen. It never moves when the content scrolls.
export const Wallpaper = memo(function Wallpaper({ dark }: { dark: boolean }) {
  const id = 'paper' + useId().replace(/[^a-z0-9]/gi, '')
  const ink = dark ? '#ffe0c9' : '#82422f'
  const wash = dark ? '#d65a70' : '#af324e'
  const amber = dark ? '#dd9249' : '#eeb059'
  return (
    <View
      pointerEvents="none"
      aria-hidden
      style={StyleSheet.absoluteFill}
      renderToHardwareTextureAndroid
    >
      <Svg width="100%" height="100%">
        <Defs>
          <Pattern id={id + 'grid'} width={36} height={36} patternUnits="userSpaceOnUse">
            <Path
              d="M0 0.5 H36 M0.5 0 V36"
              fill="none"
              stroke={ink}
              strokeOpacity={dark ? 0.075 : 0.085}
            />
          </Pattern>
          <RadialGradient id={id + 'fade'} cx="50%" cy="49%" rx="66%" ry="70%">
            <Stop offset="0" stopColor={dark ? '#211D1A' : '#FCF8F1'} stopOpacity={0.97} />
            <Stop offset="0.42" stopColor={dark ? '#211D1A' : '#FCF8F1'} stopOpacity={0.76} />
            <Stop offset="1" stopColor={dark ? '#211D1A' : '#FCF8F1'} stopOpacity={0} />
          </RadialGradient>
          {[wash, amber].map((color, i) => (
            <RadialGradient
              key={color}
              id={id + i}
              cx={i ? '100%' : '0%'}
              cy={i ? '100%' : '0%'}
              rx="72%"
              ry="68%"
            >
              <Stop offset="0" stopColor={color} stopOpacity={dark ? 0.15 : i ? 0.17 : 0.105} />
              <Stop offset="1" stopColor={color} stopOpacity={0} />
            </RadialGradient>
          ))}
        </Defs>
        {['grid', 'fade', '0', '1'].map((layer) => (
          <Rect key={layer} width="100%" height="100%" fill={'url(#' + id + layer + ')'} />
        ))}
      </Svg>
    </View>
  )
})
