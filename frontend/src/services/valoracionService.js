import { api } from "./api";

// Obtiene las valoraciones recibidas por un paciente.
// Permite filtrar por dieta y consultar las más recientes.
export const obtenerValoracionesDePaciente = async (
  idPaciente,
  filtros = {}
) => {
  const { data } = await api.get(
    `/pacientes/${idPaciente}/valoraciones`,
    { params: filtros }
  );

  return data;
};