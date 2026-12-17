import { api } from "./api";

// Obtiene los menús asignados a un paciente.
// Permite filtrar por dieta.
export const obtenerMenusAsignados = async (
  idPaciente,
  filtros = {}
) => {
  const { data } = await api.get(
    `/pacientes/${idPaciente}/asignaciones`,
    { params: filtros }
  );

  return data;
};

// Obtiene el detalle de una asignación,
// incluyendo sus alimentos y consumos.
export const obtenerAsignacionPorId = async (
  idAsignacion
) => {
  const { data } = await api.get(
    `/asignaciones/${idAsignacion}`
  );

  return data;
};

// Obtiene el historial de consumos del paciente.
export const obtenerConsumosDePaciente = async (
  idPaciente
) => {
  const { data } = await api.get(
    `/pacientes/${idPaciente}/consumos`
  );

  return data;
};

// Registra el resultado de consumo de un alimento.
export const registrarConsumo = async (
  idAsignacion,
  idAlimento,
  resultado
) => {
  const { data } = await api.post(
    `/asignaciones/${idAsignacion}/consumos`,
    {
      id_alimento: Number(idAlimento),
      resultado,
    }
  );

  return data;
};

// Asigna un menú aprobado a un paciente.
export const asignarMenuAPaciente = async (
  datosAsignacion
) => {
  const { data } = await api.post(
    "/asignaciones",
    datosAsignacion
  );

  return data;
};
