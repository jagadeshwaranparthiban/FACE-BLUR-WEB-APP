import { useState } from 'react'
import reactLogo from './assets/react.svg'
import viteLogo from './assets/vite.svg'
import './App.css'
import FaceBlur from './components/FaceBlur'

function App() {
  const [count, setCount] = useState(0)

  return (
    <>
      <FaceBlur />
    </>
  )
}

export default App
