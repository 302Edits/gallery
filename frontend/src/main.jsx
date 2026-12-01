import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import { loadKit } from './utils/kit.js'

const studio = /[?&](studio|album)(=|&|$)/.test(window.location.search);
const render = () => createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
if (studio) render(); else loadKit().then(render);
