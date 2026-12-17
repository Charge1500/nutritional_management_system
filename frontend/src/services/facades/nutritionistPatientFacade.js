import {
  obtenerMisPacientes,
  obtenerDietasAutorizadas,

} from "../dietService";

import {
  obtenerConsumosDePaciente,
} from "../asignacionService";

// Obtiene los pacientes y las dietas autorizadas.
export const obtenerDatosPacientesNutricionista = async () => {
  const [dietas, pacientes] = await Promise.all([
    obtenerDietasAutorizadas(),
    obtenerMisPacientes(),
  ]);

  return { dietas, pacientes };
};



// Obtiene los consumos de un paciente.
export const obtenerConsumosPaciente = (idPaciente) => {
  return obtenerConsumosDePaciente(idPaciente);
};