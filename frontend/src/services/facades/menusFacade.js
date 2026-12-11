
import { obtenerMenuPorId } from "../menuService";
import { obtenerDietaPorId } from "../dietService";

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
