import { api } from "./api";

// Obtener todos los grupos nutricionales guardados desde el backend.
export const obtenerGruposNutricionales = async () => {
  const response = await api.get("/grupos?estado=guardado");

  return response.data;
};


 // Obtener un grupo nutricional por su identificador.
export const obtenerGrupoPorId = async (idGrupo) => {
  const response = await api.get(`/grupos/${idGrupo}`);

  return response.data;
};

