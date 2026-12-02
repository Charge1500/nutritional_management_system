import {
  gruposNutricionales,
  coberturaDietaGrupo,
  alimentos,
  restriccionesDietaAlimento,
  menus
} from "../data/mockData";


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




export const obtenerRestriccionesDeDieta = (idDieta) => {
  return restriccionesDietaAlimento
    .filter(
      (restriccion) =>
        restriccion.id_dieta === Number(idDieta)
    )
    .map((restriccion) => {
      const alimento = alimentos.find(
        (alimento) =>
          alimento.id_alimento === restriccion.id_alimento
      );

      return {
        ...restriccion,
        alimento,
      };
    })
    .filter((restriccion) => restriccion.alimento);
};

export const obtenerMenusDeDieta = (idDieta) => {
  return menus.filter(
    (menu) => menu.id_dieta === Number(idDieta)
  );
};