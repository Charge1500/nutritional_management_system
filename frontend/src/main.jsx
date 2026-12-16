import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'

/// <summary>
/// Punto de entrada de la aplicación React.
/// Monta <App /> dentro de #root con StrictMode activado (doble render en
/// desarrollo para detectar efectos impuros). No hay lógica de negocio aquí;
/// si necesitas providers globales (AuthProvider, Router, tema) deben ir en
/// App.jsx o en un wrapper dedicado.
/// </summary>
createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
