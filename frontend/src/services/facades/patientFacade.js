import {
  obtenerDietasInscritas,
} from "../menuService";

import {
  obtenerMenusAsignados,
  obtenerAsignacionPorId,
} from "../asignacionService";

import {
  obtenerValoracionesDePaciente,
} from "../valoracionService";

// Comprueba si todos los alimentos de una
// asignación tienen un consumo registrado.
export const estaMenuEvaluado = (asignacion) => {
  const alimentos = asignacion.alimentos ?? [];
  const consumos = asignacion.consumos ?? [];

  if (alimentos.length === 0) {
    return false;
  }

  return alimentos.every((alimento) =>
    consumos.some(
      (consumo) =>
        Number(consumo.id_alimento) ===
          Number(alimento.id_alimento) &&
        ["aceptado", "rechazado"].includes(
          consumo.resultado
        )
    )
  );
};

// Obtiene las asignaciones junto con sus detalles.
export const obtenerAsignacionesDetalladas = async (
  idPaciente
) => {
  const asignaciones = await obtenerMenusAsignados(
    idPaciente
  );

  return Promise.all(
    asignaciones.map((asignacion) =>
      obtenerAsignacionPorId(
        asignacion.id_menu_asignado
      )
    )
  );
};

// Centraliza la información del dashboard del paciente.
export const obtenerResumenPaciente = async (
  idPaciente
) => {
  const [dietas, asignaciones, valoraciones] =
    await Promise.all([
      obtenerDietasInscritas(idPaciente),
      obtenerAsignacionesDetalladas(idPaciente),
      obtenerValoracionesDePaciente(idPaciente, {
        recientes: true,
      }),
    ]);

  const menusEvaluados = asignaciones.filter(
    estaMenuEvaluado
  ).length;

  return {
    dietas,
    asignaciones,
    valoraciones,
    menusEvaluados,
    totalMenus: asignaciones.length,
    totalDietas: dietas.length,
  };
};