import {
  obtenerMenusAsignados,
  obtenerAsignacionPorId,
} from "../asignacionService";

// Obtiene las asignaciones de un paciente, aplicando filtros opcionales.
export const obtenerAsignacionesPaciente = (idPaciente, filtros = {}) => {
  return obtenerMenusAsignados(idPaciente, filtros);
};

// Obtiene los detalles de una asignación.
export const obtenerDetallesAsignacion = (idAsignacion) => {
  return obtenerAsignacionPorId(idAsignacion);
};