import type { TextStyle } from 'react-native'

export const palette = (dark: boolean) =>
  dark
    ? {
        bg: '#211D1A',
        ink: '#FAF1E6',
        mute: '#C0AFA2',
        line: '#50453F',
        accent: '#EEA69E',
        success: '#8EDBB1',
        soft: '#3E2A28',
      }
    : {
        bg: '#FCF8F1',
        ink: '#281B17',
        mute: '#75675F',
        line: '#D7CBC0',
        accent: '#831B2A',
        success: '#176443',
        soft: '#F4E7E2',
      }
export type Colors = ReturnType<typeof palette>
export const type = (color: string, fontSize = 15, weight: 4 | 5 | 6 = 4): TextStyle => ({
  color,
  fontSize,
  fontFamily:
    weight === 6 ? 'Geist_600SemiBold' : weight === 5 ? 'Geist_500Medium' : 'Geist_400Regular',
  letterSpacing: fontSize > 25 ? -1.2 : fontSize > 16 ? -0.45 : -0.15,
  fontVariant: ['tabular-nums'],
})
export const logo = require('../../assets/Time-Tracker.png')
