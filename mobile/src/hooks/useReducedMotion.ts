import { useEffect, useState } from 'react'
import { AccessibilityInfo } from 'react-native'

export function useReducedMotion() {
  const [reduce, setReduce] = useState(true)
  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled().then(setReduce)
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduce)
    return () => subscription.remove()
  }, [])
  return reduce
}
