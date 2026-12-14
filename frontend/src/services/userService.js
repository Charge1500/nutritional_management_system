import { api } from "./api";

// Busca un usuario por su identificador en el listado general.
// El backend no dispone de un endpoint GET individual.
export const obtenerUsuarioPorId = async (idUsuario) => {
  const usuarios = await obtenerUsuarios();

  return usuarios.find(
    (usuario) =>
      String(usuario.id_usuario) === String(idUsuario)
  ) ?? null;
};

// Obtiene los nutricionistas y el jefe registrados.
export const obtenerNutricionistas = async () => {
  const { data } = await api.get("/nutricionistas");

  return data;
};

// Obtiene todos los usuarios registrados.
// Permite filtrar por rol y estado de cuenta.
export const obtenerUsuarios = async (filtros = {}) => {
  const { data } = await api.get("/usuarios", {
    params: filtros,
  });

  return data;
};

// Crea una cuenta de administrador o nutricionista.
export const crearUsuario = async (usuario) => {
  const { data } = await api.post(
    "/usuarios",
    usuario
  );

  return data;
};

// Actualiza los datos de un usuario existente.
// El rol, la contraseña y el estado de cuenta
// no se modifican mediante esta operación.
export const actualizarUsuario = async (
  idUsuario,
  datosUsuario
) => {
  const { data } = await api.put(
    `/usuarios/${idUsuario}`,
    datosUsuario
  );

  return data;
};

// Elimina un usuario mediante su identificador.
// El backend comprueba si existen datos asociados
// que impidan realizar la eliminación.
export const eliminarUsuario = async (idUsuario) => {
  await api.delete(`/usuarios/${idUsuario}`);
};

// Obtiene los pacientes registrados.
export const obtenerPacientes = async (filtros = {}) => {
  const { data } = await api.get("/pacientes", {
    params: filtros,
  });

  return data;
};

// Obtiene los pacientes pendientes de activación.
export const obtenerPacientesPendientes = async () => {
  return obtenerUsuarios({
    rol: "paciente",
    estado_cuenta: "pendiente",
  });
};

// Registra un nuevo paciente.
export const registrarPaciente = async (paciente) => {
  const { data } = await api.post(
    "/pacientes",
    paciente
  );

  return data;
};

// Activa la cuenta de un paciente pendiente.
// Solo puede realizar esta operación el administrador.
export const activarPaciente = async (
  idPaciente,
  datosActivacion
) => {
  const payload = {
    contrasena: datosActivacion.contrasena,
  };

  // El correo electrónico es opcional.
  const email = datosActivacion.email?.trim();

  if (email) {
    payload.email = email;
  }

  const { data } = await api.post(
    `/pacientes/${idPaciente}/activar`,
    payload
  );

  return data;
};