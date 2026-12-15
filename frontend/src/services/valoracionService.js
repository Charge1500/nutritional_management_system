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
// Obtiene las valoraciones disponibles para el usuario autenticado.
// Permite filtrar por paciente, dieta o ambos.
// Si no se envían filtros, devuelve todas las valoraciones autorizadas.
export const obtenerValoraciones = async (filtros = {}) => {
  const params = {};

  if (filtros.id_paciente) {
    params.id_paciente = filtros.id_paciente;
  }

  if (filtros.id_dieta) {
    params.id_dieta = filtros.id_dieta;
  }

  const { data } = await api.get("/valoraciones", {
    params,
  });

  return data;
};

// Crea una valoración ordinaria.
// El backend comprueba que el nutricionista
// esté autorizado para atender la dieta.
export const crearValoracion = async (datosValoracion) => {
  const { data } = await api.post(
    "/valoraciones",
    datosValoracion
  );

  return data;
};
