import { api } from "./api";

// Obtener todos los alimentos registrados.
// Permite filtrar por estado, grupo, preparación y nivel calórico.
export const obtenerAlimentos = async (filtros = {}) => {
  const params = Object.fromEntries(
    Object.entries(filtros).filter(
      ([, valor]) => valor !== undefined && valor !== null && valor !== ""
    )
  );

  const respuesta = await api.get("/alimentos", { params });
  return respuesta.data;
};

// Obtener un alimento por su identificador.
// Devuelve AlimentoDetalle, incluyendo grupo, creador,
// ingredientes y ficha nutricional.
export const obtenerAlimentoPorId = async (idAlimento) => {
  const respuesta = await api.get(`/alimentos/${idAlimento}`);
  return respuesta.data;
};

// Crear un alimento.
export const crearAlimento = async (datosAlimento) => {
  const respuesta = await api.post("/alimentos", datosAlimento);
  return respuesta.data;
};

// Actualizar un alimento existente.
export const actualizarAlimento = async (idAlimento, datosAlimento) => {
  const respuesta = await api.put(
    `/alimentos/${idAlimento}`,
    datosAlimento
  );
  return respuesta.data;
};

// Obtener alimentos con nombres similares para revisión.
export const obtenerAlimentosDuplicados = async () => {
  const respuesta = await api.get("/alimentos/duplicados");
  return respuesta.data;
};

// Eliminar un alimento duplicado.
export const eliminarAlimento = async (idAlimento) => {
  await api.delete(`/alimentos/${idAlimento}`);
};

// Obtener la ficha nutricional de un alimento.
export const obtenerFichaNutricional = async (idAlimento) => {
  const respuesta = await api.get(
    `/alimentos/${idAlimento}/ficha`
  );
  return respuesta.data;
};

// Crear o reemplazar la ficha nutricional de un alimento.
export const guardarFichaNutricional = async (
  idAlimento,
  datosFicha
) => {
  const respuesta = await api.put(
    `/alimentos/${idAlimento}/ficha`,
    datosFicha
  );
  return respuesta.data;
};







import {
 
  recetasPlatosCompuestos,
} from "../data/mockData";


// Obtener los ingredientes de un plato compuesto.
export const obtenerIngredientesDeAlimento = (idAlimento) => {
  const relaciones = recetasPlatosCompuestos.filter(
    (receta) =>
      receta.id_alimento_compuesto === Number(idAlimento)
  );

  return relaciones
    .map((receta) => {
      const ingrediente = obtenerAlimentoPorId(
        receta.id_alimento_ingrediente
      );

      if (!ingrediente) return null;

      return {
        ...ingrediente,
        cantidad: receta.cantidad,
        unidad_medida: receta.unidad_medida,
      };
    })
    .filter(Boolean);
};
