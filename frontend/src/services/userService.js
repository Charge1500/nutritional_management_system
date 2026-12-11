
import {api} from "./api";

// Busca un usuario por su identificador.
export const obtenerUsuarioPorId = async (idUsuario) => {
  const { data } = await api.get(`/usuarios/${idUsuario}`);
  return data;
};

// Obtiene los nutricionistas y el jefe registrados.
export const obtenerNutricionistas = async () => {
  const { data } = await api.get("/nutricionistas");
  return data;
};
