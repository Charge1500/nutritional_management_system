import { api } from "./api";

// Obtener todos los grupos nutricionales guardados desde el backend.

export const obtenerGruposNutricionales = async () => {
  const [respuestaBorradores, respuestaGuardados] =
    await Promise.all([
      api.get("/grupos", {
        params: {
          estado: "borrador",
        },
      }),

      api.get("/grupos", {
        params: {
          estado: "guardado",
        },
      }),
    ]);

  const borradores = respuestaBorradores.data;
  const guardados = respuestaGuardados.data;

  // Combinar los grupos de ambos estados.
  const todosLosGrupos = [
    ...borradores,
    ...guardados,
  ];

  // Evitar duplicados por ID, por seguridad.
  const gruposUnicos = Array.from(
    new Map(
      todosLosGrupos.map((grupo) => [
        grupo.id_grupo_nutricional,
        grupo,
      ])
    ).values()
  );

  return gruposUnicos;
};


 // Obtener un grupo nutricional por su identificador.
export const obtenerGrupoPorId = async (idGrupo) => {
  const response = await api.get(`/grupos/${idGrupo}`);

  return response.data;
};

/**
 * Crea un grupo nutricional.
 *
 * @param {Object} grupo
 * @param {string} grupo.nombre_grupo
 * @param {string} grupo.descripcion
 * @param {string} grupo.estado
 * @returns {Promise<Object>}
 */
export const crearGrupoNutricional = async (grupo) => {
  const { data } = await api.post("/grupos", grupo);

  return data;
};

/**
 * Actualiza un grupo nutricional existente.
 *
 * @param {number|string} id
 * @param {Object} grupo
 * @returns {Promise<Object>}
 */
export const actualizarGrupoNutricional = async (id, grupo) => {
  const { data } = await api.put(`/grupos/${id}`, grupo);

  return data;
};

/**
 * Elimina un grupo nutricional.
 *
 * @param {number|string} idGrupo
 * @returns {Promise<Object>}
 */
export const eliminarGrupoNutricional = async (idGrupo) => {
  const { data } = await api.delete(`/grupos/${idGrupo}`);

  return data;
};