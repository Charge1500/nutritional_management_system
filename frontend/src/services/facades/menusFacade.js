
import {
  obtenerMenuPorId,
} from "../menuService";

import {
  obtenerDietaPorId,
  obtenerDietasAutorizadas,
} from "../dietService";

// Obtiene toda la información necesaria para mostrar
// los detalles de un menú y su dieta asociada.
export const obtenerDetallesMenu = async (idMenu) => {
  const menu = await obtenerMenuPorId(idMenu);

  const dieta = await obtenerDietaPorId(menu.id_dieta);

  return {
    menu,
    dieta,
  };
};

// Obtiene las dietas autorizadas para el nutricionista
// que ha iniciado sesión.
export const obtenerDatosNuevoMenuAutomatico = async () => {
  const dietas = await obtenerDietasAutorizadas();

  return {
    dietas,
  };
};

// Obtiene los grupos nutricionales asociados a una dieta.
// Solo devuelve los grupos pertenecientes a la dieta seleccionada.
export const obtenerGruposDeDietaParaMenu = async (idDieta) => {
  if (!idDieta) {
    return [];
  }

  const dieta = await obtenerDietaPorId(idDieta);

  return dieta.grupos || [];
};
