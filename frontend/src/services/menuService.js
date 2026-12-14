
import { api } from "./api";

// Obtiene los menús registrados, aplicando los filtros disponibles.
export const obtenerMenus = async (filtros = {}) => {
  const params = {};

  if (filtros.id_dieta) {
    params.id_dieta = filtros.id_dieta;
  }

  if (filtros.estado) {
    params.estado = filtros.estado;
  }

  const respuesta = await api.get("/menus", { params });

  return respuesta.data;
};

// Obtiene el detalle completo de un menú desde el backend.
//Ya viene con la informacion de los alimentos que tiene
export const obtenerMenuPorId = async (idMenu) => {
  const respuesta = await api.get(`/menus/${idMenu}`);

  return respuesta.data;
};


// Actualiza un menú existente.
export const actualizarMenu = async (idMenu, datosMenu) => {
  const respuesta = await api.put(`/menus/${idMenu}`, datosMenu);

  return respuesta.data;
};

// Elimina un menú existente.
// Solo el creador o el jefe pueden eliminarlo,
// y únicamente si está en estado borrador.
export const eliminarMenu = async (idMenu) => {
  const respuesta = await api.delete(`/menus/${idMenu}`);

  return respuesta.data;
};

// Genera automáticamente un menú para una dieta.
// Lo utiliza el nutricionista que atiende esa dieta.
export const crearMenuAutomatico = async (datosMenu) => {
  const respuesta = await api.post(
    "/menus/automatico",
    datosMenu
  );

  return respuesta.data;
};

export const enviarMenuRevision = async (idMenu) => {
  const respuesta = await api.post(`/menus/${idMenu}/enviar-revision`);
  return respuesta.data;
};

export const crearMenuManual = async (datosMenu) => {
  const respuesta = await api.post("/menus/manual", datosMenu);
  return respuesta.data;
};

export const validarMenu = async (idMenu, datosRevision) => {
  const respuesta = await api.post(
    `/menus/${idMenu}/revision`,
    datosRevision
  );

  return respuesta.data;
};
//parte de los pacientes

import {
  menusAsignados,
  menus,
  contenidoMenuAlimento,
  alimentos,
  solicitudes,
  consumosPorAlimento,
  dietas,
  valoraciones,
  usuarios,
} from "../data/mockData";



// ============================================================
// DIETAS DEL PACIENTE
// ============================================================

// Obtiene las dietas inscritas del paciente desde el backend.
export const obtenerDietasInscritas = async (idPaciente) => {
  const { data } = await api.get(`/pacientes/${idPaciente}/dietas`);
  return data;
};

// ============================================================
// MENÚS ASIGNADOS
// ============================================================

// Obtiene los menús asignados a un paciente.
// Enriquece cada asignación con el menú y la dieta correspondientes.
export const obtenerMenusAsignados = (idPaciente) => {
  return menusAsignados
    .filter(
      (asignacion) => asignacion.id_usuario === Number(idPaciente)
    )
    .map((asignacion) => {
      const menu = menus.find(
        (menu) => menu.id_menu === asignacion.id_menu
      );

      const dieta = menu
        ? dietas.find((dieta) => dieta.id_dieta === menu.id_dieta)
        : null;

      return { ...asignacion, menu, dieta };
    });
};


// ============================================================
// CONSUMOS INDIVIDUALES POR ALIMENTO
// ============================================================

// Obtiene los consumos individuales registrados por un paciente.
// Enriquece cada registro con su asignación, menú y alimento.
export const obtenerConsumosDePaciente = (idPaciente) => {
  const asignacionesPaciente = obtenerMenusAsignados(idPaciente);

  const idsAsignaciones = new Set(
    asignacionesPaciente.map(
      (asignacion) => Number(asignacion.id_asignacion)
    )
  );

  return consumosPorAlimento
    .filter((consumo) =>
      idsAsignaciones.has(Number(consumo.id_menu_asignado))
    )
    .map((consumo) => {
      const asignacion = asignacionesPaciente.find(
        (a) =>
          Number(a.id_asignacion) ===
          Number(consumo.id_menu_asignado)
      );

      const alimento = alimentos.find(
        (a) => a.id_alimento === Number(consumo.id_alimento)
      );

      return {
        ...consumo,
        asignacion,
        menu: asignacion?.menu || null,
        alimento: alimento || null,
      };
    })
    .sort(
      (a, b) =>
        new Date(b.fecha_hora) - new Date(a.fecha_hora)
    );
};

// ============================================================
// VALORACIONES DEL PACIENTE
// ============================================================

// Obtiene las valoraciones recibidas por un paciente.
export const obtenerValoracionesDePaciente = (idPaciente) => {
  return valoraciones
    .filter(
      (valoracion) => valoracion.id_usuario === Number(idPaciente)
    )
    .map((valoracion) => {
      const nutricionista = usuarios.find(
        (usuario) =>
          usuario.id_usuario === valoracion.id_usuario_nutricionista
      );

      return { ...valoracion, nutricionista };
    })
    .sort(
      (a, b) =>
        new Date(b.fecha_valoracion) -
        new Date(a.fecha_valoracion)
    );
};

// ============================================================
// NUTRICIONISTAS
// ============================================================

// Obtiene los nutricionistas disponibles.
export const obtenerNutricionistas = () => {
  return usuarios.filter(
    (usuario) => usuario.rol === "nutricionista"
  );
};


// ============================================================
// REGISTRO DE CONSUMO INDIVIDUAL
// ============================================================

// Registra el resultado de consumo de un alimento concreto.
//
// Cada asignación y alimento tienen un registro actualizado.
// Si ya existe, se modifica.
// Si no existe, se crea uno nuevo.
//
// Resultados permitidos:
// - aceptado
// - rechazado
export const registrarConsumo = (
  idAsignacion,
  idAlimento,
  resultado
) => {
  const asignacionId = Number(idAsignacion);
  const alimentoId = Number(idAlimento);

  // Validamos que exista la asignación.
  const asignacion = menusAsignados.find(
    (a) => Number(a.id_asignacion) === asignacionId
  );

  if (!asignacion) {
    throw new Error("No se encontró la asignación del menú.");
  }

  // Validamos el resultado.
  if (!["aceptado", "rechazado"].includes(resultado)) {
    throw new Error("El resultado del consumo no es válido.");
  }

  // Comprobamos que el alimento pertenezca al menú asignado.
  const alimentoIncluido = contenidoMenuAlimento.some(
    (relacion) =>
      relacion.id_menu === Number(asignacion.id_menu) &&
      relacion.id_alimento === alimentoId
  );

  if (!alimentoIncluido) {
    throw new Error(
      "El alimento no pertenece al menú asignado."
    );
  }

  // Fecha y hora del registro.
  const fechaHora = new Date().toISOString();

  // Buscamos un registro previo de ese alimento
  // dentro de esa asignación.
  const consumoExistente = consumosPorAlimento.find(
    (consumo) =>
      Number(consumo.id_menu_asignado) === asignacionId &&
      Number(consumo.id_alimento) === alimentoId
  );

  if (consumoExistente) {
    consumoExistente.resultado = resultado;
    consumoExistente.fecha_hora = fechaHora;

    return consumoExistente;
  }

  // Generamos un identificador nuevo sin depender
  // de que los identificadores anteriores sean consecutivos.
  const nuevoId =
    consumosPorAlimento.reduce(
      (maximo, consumo) =>
        Math.max(maximo, Number(consumo.id_consumo) || 0),
      0
    ) + 1;

  // Creamos el nuevo registro.
  const nuevoConsumo = {
    id_consumo: nuevoId,
    id_menu_asignado: asignacionId,
    id_alimento: alimentoId,
    fecha_hora: fechaHora,
    resultado,
  };

  consumosPorAlimento.push(nuevoConsumo);

  return nuevoConsumo;
};


// ============================================================
// SOLICITUDES DE REVALORIZACIÓN
// ============================================================

// Crea una solicitud de revalorización nutricional.
// Comprueba que no exista otra solicitud pendiente
// para el mismo nutricionista.
export const crearSolicitud = (
  idUsuario,
  idNutricionista,
  descripcion
) => {
  const solicitudExistente = solicitudes.find(
    (s) =>
      s.id_usuario === Number(idUsuario) &&
      s.estado_solicitud === "pendiente" &&
      s.tipo_solicitud === "revaloracion" &&
      s.id_nutricionista === Number(idNutricionista)
  );

  if (solicitudExistente) {
    return {
      solicitud: null,
      error:
        "Ya tienes una solicitud pendiente para ese nutricionista. Espera a que sea atendida.",
    };
  }

  const nuevaSolicitud = {
    id_solicitud: solicitudes.length + 1,
    id_usuario: Number(idUsuario),
    tipo_solicitud: "revaloracion",
    id_nutricionista: Number(idNutricionista),
    descripcion,
    estado_solicitud: "pendiente",
    fecha_solicitud: new Date().toISOString().split("T")[0],
    observaciones: null,
  };

  solicitudes.push(nuevaSolicitud);

  return {
    solicitud: nuevaSolicitud,
    error: null,
  };
};


export const obtenerAlimentosDeMenu = (idMenu) => {
  const relaciones = contenidoMenuAlimento.filter(
    (relacion) => relacion.id_menu === Number(idMenu)
  );

  return relaciones
    .map((relacion) => {
      const alimento = alimentos.find(
        (alimento) => alimento.id_alimento === relacion.id_alimento
      );

      return alimento
        ? {
            ...alimento,
            cantidad: relacion.cantidad,
            unidad_medida: relacion.unidad_medida,
          }
        : null;
    })
    .filter(Boolean);
};