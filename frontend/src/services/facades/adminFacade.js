import { obtenerUsuarios } from "../userService";

import {
  obtenerAlimentos,
  obtenerAlimentosDuplicados,
} from "../foodService";

// Obtiene y organiza la información necesaria
// para el dashboard del administrador.
export const obtenerResumenAdmin = async () => {
  const [usuarios, alimentos, duplicados] =
    await Promise.all([
      obtenerUsuarios(),
      obtenerAlimentos(),
      obtenerAlimentosDuplicados(),
    ]);

  const pacientes = usuarios.filter(
    (usuario) => usuario.rol === "paciente"
  );

  const nutricionistas = usuarios.filter(
    (usuario) => usuario.rol === "nutricionista"
  );

  const administradores = usuarios.filter(
    (usuario) => usuario.rol === "admin"
  );

  const jefes = usuarios.filter(
    (usuario) => usuario.rol === "jefe"
  );

  const pacientesActivos = pacientes.filter(
    (paciente) => paciente.estado_cuenta === "activa"
  );

  const pacientesPendientes = pacientes.filter(
    (paciente) => paciente.estado_cuenta === "pendiente"
  );

  return {
    usuarios,
    pacientes,
    nutricionistas,
    administradores,
    jefes,
    pacientesActivos,
    pacientesPendientes,
    alimentos,
    duplicados,
  };
};