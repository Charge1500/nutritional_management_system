
/**
 * Formatea una fecha en español con día, mes, año y hora AM/PM.
 *
 * Ejemplo:
 * 2026-09-17T11:00:00
 * → 17 de septiembre de 2026, 11:00 a. m.
 */
export const formatearFecha = (fecha) => {
  if (!fecha) return "Fecha no disponible";

  const fechaFormateada = new Date(fecha);

  if (Number.isNaN(fechaFormateada.getTime())) {
    return "Fecha no disponible";
  }

  return new Intl.DateTimeFormat("es-ES", {
    day: "2-digit",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(fechaFormateada);
};
