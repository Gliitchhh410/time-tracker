import { SafeAreaProvider } from 'react-native-safe-area-context'
import EmployeeApp from './src/features/employee/EmployeeApp'

export default function App() {
  return (
    <SafeAreaProvider>
      <EmployeeApp />
    </SafeAreaProvider>
  )
}
