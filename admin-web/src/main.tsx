import { StrictMode, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Provider } from 'react-redux'
import './index.css'
import App from './App.tsx'
import { getLanguage, startLanguage } from './i18n'
import { store } from './store'
import { config } from 'zod'

// For rules without their own text, instead of zod's English ("Invalid input: expected number, received NaN").
config({
  customError: (issue) => (issue.code === 'invalid_type' && issue.expected === 'number' ? 'กรุณากรอกเป็นตัวเลข' : 'กรุณากรอกข้อมูลให้ถูกต้อง'),
})

// A new key redraws every page in the chosen language; the address and the signed-in admin stay.
function Root() {
  const [language, setLanguage] = useState(getLanguage)
  useEffect(() => {
    const update = () => setLanguage(getLanguage())
    window.addEventListener('bvm:language', update)
    return () => window.removeEventListener('bvm:language', update)
  }, [])
  return <App key={language} />
}

void startLanguage().then(() =>
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <Provider store={store}>
        <Root />
      </Provider>
    </StrictMode>,
  ),
)
