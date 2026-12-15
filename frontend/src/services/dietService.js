
import {api} from "./api";

// Obtiene todas las dietas para la gestión del jefe.
// Puede filtrarse por estado: "guardado" o "borrador".
export const obtenerTodasLasDietas = async (estado = null) => {
  const params = {};

  if (estado) {
    params.estado = estado;
  }

  const respuesta = await api.get("/dietas", { params });

  return respuesta.data;
};

// Obtiene las dietas guardadas y autorizadas
// para el nutricionista autenticado.
export const obtenerDietasAutorizadas = async () => {
  const respuesta = await api.get("/dietas", {
    params: {
      estado: "guardado",
      autorizadas: true,
    },
  });

  return respuesta.data;
};

// Obtiene el detalle completo de una dieta.
// Incluye los grupos nutricionales y las restricciones.
export const obtenerDietaPorId = async (idDieta) => {
  const respuesta = await api.get(`/dietas/${idDieta}`);

  return respuesta.data;
};


// Crear una dieta nueva.
export const crearDieta = async (datosDieta) => {
  const respuesta = await api.post("/dietas", datosDieta);

  return respuesta.data;
};

// Editar una dieta existente.
export const actualizarDieta = async (id, datosDieta) => {
  const respuesta = await api.put(`/dietas/${id}`, datosDieta);

  return respuesta.data;
};

// Eliminar una dieta existente.
// La API impide eliminar dietas que tengan menús asociados.
export const eliminarDieta = async (idDieta) => {
  const respuesta = await api.delete(`/dietas/${idDieta}`);

  return respuesta.data;
};

// Asigna los nutricionistas que trabajarán con una dieta.
export const asignarNutricionistasADieta = async (
  idDieta,
  idsNutricionista
) => {
  const { data } = await api.put(
    `/dietas/${idDieta}/nutricionistas`,
    {
      ids_nutricionista: idsNutricionista,
    }
  );

  return data;
};

// Obtiene los pacientes asociados a una dieta.
// Solo pueden consultarlos el jefe o los nutricionistas
// autorizados para trabajar con esa dieta.
export const obtenerPacientesDeDieta = async (idDieta) => {
  const respuesta = await api.get(`/dietas/${idDieta}/pacientes`);

  return respuesta.data;
};

// Obtiene el resumen de disponibilidad calórica de una dieta.
// Incluye las calorías de los menús aprobados y la distribución
// de alimentos según su nivel calórico.
export const obtenerDisponibilidadCalorica = async (idDieta) => {
  const respuesta = await api.get(
    `/dietas/${idDieta}/disponibilidad-calorica`
  );

  return respuesta.data;
};