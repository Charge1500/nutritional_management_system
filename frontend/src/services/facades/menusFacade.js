
import {
  obtenerMenuPorId,
} from "../menuService";

import {
  obtenerDietaPorId,
  obtenerDietasAutorizadas,
  obtenerTodasLasDietas
} from "../dietService";
import { obtenerAlimentos } from "../foodService";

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




// Datos iniciales para crear un menú manual.
export const obtenerDatosNuevoMenuManual = async () => {
  const [dietas, alimentos] = await Promise.all([
    obtenerTodasLasDietas("guardado"),
    obtenerAlimentos({ estado: "guardado" }),
  ]);

  return {
    dietas,
    alimentos,
  };
};

// Obtener restricciones de la dieta seleccionada.
export const obtenerDietaParaMenuManual = async (idDieta) => {
  return await obtenerDietaPorId(idDieta);
};