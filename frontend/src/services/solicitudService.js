import { api } from "./api";

// Consulta las solicitudes del usuario autenticado.
export const obtenerSolicitudes = async (
  filtros = {}
) => {
  const { data } = await api.get("/solicitudes", {
    params: filtros,
  });

  return data;
};

// Consulta las solicitudes de revalorización.
export const obtenerSolicitudesRevalorizacion = async (
  filtros = {}
) => {
  return obtenerSolicitudes({
    ...filtros,
    tipo: "revalorizacion",
  });
};

// Envía una solicitud de revalorización
// al nutricionista seleccionado.
export const crearSolicitudRevalorizacion = async (
  idNutricionista,
  descripcion
) => {
  const { data } = await api.post(
    "/solicitudes/revalorizacion",
    {
      id_destinatario: Number(idNutricionista),
      descripcion: descripcion.trim(),
    }
  );

  return data;
};


// Envía una solicitud de creación de menú o alimento
// a otro nutricionista o al jefe.
export const crearSolicitudNutricionista = async (
  idDestinatario,
  tipo,
  descripcion
) => {
  const { data } = await api.post("/solicitudes/nutricionista", {
    id_destinatario: Number(idDestinatario),
    tipo,
    descripcion: descripcion.trim(),
  });

  return data;
};

export const atenderSolicitud = async (id, datos = null) => {
  const ruta = `/solicitudes/${id}/atender`;

  const respuesta = datos
    ? await api.post(ruta, datos)
    : await api.post(ruta);

  return respuesta.data;
};