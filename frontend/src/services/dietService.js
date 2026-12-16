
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


// Crear una dieta nueva.
export const crearDieta = async (datosDieta) => {
  const respuesta = await api.post("/dietas", datosDieta);

  return respuesta.data;
};

// Editar una dieta existente.
export const actualizarDieta = async (id, datosDieta) => {
  const respuesta = await api.put(`/dietas/${id}`, datosDieta);

  return respuesta.data;
};

// Eliminar una dieta existente.
// La API impide eliminar dietas que tengan menús asociados.
export const eliminarDieta = async (idDieta) => {
  const respuesta = await api.delete(`/dietas/${idDieta}`);

  return respuesta.data;
};

// Asigna los nutricionistas que trabajarán con una dieta.
export const asignarNutricionistasADieta = async (
  idDieta,
  idsNutricionista
) => {
  const { data } = await api.put(
    `/dietas/${idDieta}/nutricionistas`,
    {
      ids_nutricionista: idsNutricionista,
    }
  );

  return data;
};

// Obtiene los pacientes asociados a una dieta.
// Solo pueden consultarlos el jefe o los nutricionistas
// autorizados para trabajar con esa dieta.
export const obtenerPacientesDeDieta = async (idDieta) => {
  const respuesta = await api.get(`/dietas/${idDieta}/pacientes`);

  return respuesta.data;
};

// Obtiene el resumen de disponibilidad calórica de una dieta.
// Incluye las calorías de los menús aprobados y la distribución
// de alimentos según su nivel calórico.
export const obtenerDisponibilidadCalorica = async (idDieta) => {
  const respuesta = await api.get(
    `/dietas/${idDieta}/disponibilidad-calorica`
  );

  return respuesta.data;
};



// Obtiene todos los pacientes asociados a las dietas
// autorizadas del nutricionista autenticado.
//
// Unifica los pacientes repetidos y conserva los IDs
// de las dietas a las que pertenece cada paciente.
export const obtenerMisPacientes = async () => {
  // 1. Obtener las dietas autorizadas.
  const dietas = await obtenerDietasAutorizadas();

  if (!dietas.length) {
    return [];
  }

  // 2. Obtener los pacientes de cada dieta.
  const resultados = await Promise.all(
    dietas.map(async (dieta) => {
      const pacientes = await obtenerPacientesDeDieta(
        Number(dieta.id_dieta)
      );

      return pacientes.map((paciente) => ({
        ...paciente,
        id_dieta: Number(dieta.id_dieta),
        nombre_dieta: dieta.nombre_dieta,
      }));
    })
  );

  // 3. Unificar pacientes repetidos.
  const pacientesUnificados = new Map();

  resultados.flat().forEach((paciente) => {
    const id = paciente.id_usuario;

    if (pacientesUnificados.has(id)) {
      const existente = pacientesUnificados.get(id);

      // Evitar repetir una dieta.
      if (!existente.ids_dietas.includes(paciente.id_dieta)) {
        existente.ids_dietas.push(paciente.id_dieta);
        existente.dietas.push({
          id_dieta: paciente.id_dieta,
          nombre_dieta: paciente.nombre_dieta,
        });
      }
    } else {
      pacientesUnificados.set(id, {
        ...paciente,
        ids_dietas: [paciente.id_dieta],
        dietas: [
          {
            id_dieta: paciente.id_dieta,
            nombre_dieta: paciente.nombre_dieta,
          },
        ],
      });
    }
  });

  // 4. Devolver los pacientes unificados.
  return Array.from(pacientesUnificados.values());
};
