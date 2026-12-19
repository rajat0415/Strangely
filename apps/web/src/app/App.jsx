import { RouterProvider } from 'react-router-dom'

import { router } from './routes.jsx'
import { SessionGate } from './SessionGate.jsx'

export function App() {
  return (
    <SessionGate>
      <RouterProvider router={router} />
    </SessionGate>
  )
}
