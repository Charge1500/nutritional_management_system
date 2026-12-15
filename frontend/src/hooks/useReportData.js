// este archivo gestiona los estados de carga, errores  y concurrencia asíncrona

import { useCallback, useRef, useState } from 'react';

/// <summary>
/// Hook para gestionar carga, error y concurrencia de un reporte que depende
/// de un parámetro (id de dieta o revisor).
/// Reglas:
/// - Al cambiar de selección se lanzan peticiones que pueden llegar fuera de
///   orden; requestIdRef descarta respuestas obsoletas para que no pisen la
///   última selección del usuario.
/// - Con param null/undefined se limpia el estado sin llamar al servicio.
/// - El detalle técnico del error no se muestra al usuario; se registra un
///   mensaje genérico en su lugar.
/// </summary>
/// <param name="fetchReport">
/// Función estable (importada de un módulo, NO creada en cada render) que
/// recibe el parámetro y devuelve una promesa con las filas.
/// </param>
/// <returns>{ rows, loading, error, load }.</returns>
export function useReportData(fetchReport) {
  const [rows, setRows] = useState([]); // filas del reporte
  const [loading, setLoading] = useState(false); // true mientras se espera la respuesta
  const [error, setError] = useState(''); // mensaje de error para el usuario
  const requestIdRef = useRef(0); // número de la última petición lanzada

/// <summary>
/// Solicita datos al servicio. Invalida peticiones anteriores incrementando
/// requestIdRef. Limpia filas y error antes de empezar. Si param es nulo,
/// termina sin llamar al servicio (evita peticiones con id vacío).
/// </summary>
/// <param name="param">Parámetro de la petición (id numérico o null).</param>
  const load = useCallback(async (param) => {
    requestIdRef.current += 1; 
    // con requestIdRef cada petición nueva invalida las anteriores: si el usuario cambia rápidamente de selección,
    // una respuesta lenta para la selección anterior podría sobreescribir la nueva.
    const requestId = requestIdRef.current;
    setRows([]); // limpia la tabla anterior
    setError(''); // limpia el error anterior

   const requiresParam = fetchReport.length > 0;
if (requiresParam && !param) {
  setLoading(false);
  return;
}

    setLoading(true);
    try {
      const data = await fetchReport(param); // llamada al servicio
      if (requestId === requestIdRef.current) setRows(data); // solo se acepta si sigue siendo la última
    } catch {
      // No se muestra el detalle técnico del error al usuario.
      if (requestId === requestIdRef.current) setError('No se pudo cargar el reporte. Intenta de nuevo.');
    } finally {
      if (requestId === requestIdRef.current) setLoading(false);
    }
  }, [fetchReport]);

  return { rows, loading, error, load };
}