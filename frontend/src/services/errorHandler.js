
/**
 * Normaliza los errores de Axios para que todas las pantallas
 * puedan manejarlos utilizando la misma estructura.
 *
 * Los códigos y mensajes del backend se conservan.
 *
 * Estructura devuelta:
 * {
 *   status: number | null,
 *   codigo: string,
 *   mensaje: string,
 *   campos: object | null,
 *   tipo: "http" | "red" | "cancelacion" | "inesperado"
 * }
 */
export const normalizarError = (error) => {

  // 1. Peticiones canceladas: no son errores que debamos mostrar.
  if (error?.code === "ERR_CANCELED") {
    return {
      status: null,
      codigo: "PETICION_CANCELADA",
      mensaje: "",
      campos: null,
      tipo: "cancelacion",
    };
  }

  // 2. Error con respuesta del backend.
  const respuesta = error?.response;

  if (respuesta) {
    const datos = respuesta.data;

    return {
      status: respuesta.status,
      codigo: datos?.codigo ?? "ERROR_DESCONOCIDO",
      mensaje:
        datos?.mensaje ??
        datos?.detail ??
        "Ha ocurrido un error inesperado.",
      campos: datos?.campos ?? null,
      tipo: "http",
    };
  }

  // 3. No hubo respuesta: problema de conexión.
  if (error?.request) {
    return {
      status: null,
      codigo: "ERROR_CONEXION",
      mensaje:
        "No se pudo establecer comunicación con el servidor. Comprueba tu conexión e inténtalo nuevamente.",
      campos: null,
      tipo: "red",
    };
  }

  // 4. Error producido antes de realizar la petición.
  return {
    status: null,
    codigo: "ERROR_CLIENTE",
    mensaje:
      error?.message ?? "Ha ocurrido un error inesperado.",
    campos: null,
    tipo: "inesperado",
  };
};
