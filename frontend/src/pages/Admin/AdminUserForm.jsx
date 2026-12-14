import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";

import {
  crearUsuario,
  registrarPaciente,
  obtenerUsuarioPorId,
  actualizarUsuario,
} from "../../services/userService";

import { Card } from "../../components/Card";
import { Button } from "../../components/Button";
import { Input } from "../../components/Input";
import { Select } from "../../components/Select";
import { Badge } from "../../components/Badge";
import ApiError from "../../components/ApiError";

import { useApiError } from "../../hooks/useApiError";

const OPCIONES_ROLES = [
  { value: "paciente", label: "Paciente" },
  { value: "nutricionista", label: "Nutricionista" },
  { value: "admin", label: "Administrador" },
];

const NOMBRES_ROLES = {
  paciente: "Paciente",
  nutricionista: "Nutricionista",
  jefe: "Jefe de nutrición",
  admin: "Administrador",
};

const FORMULARIO_INICIAL = {
  rol: "paciente",
  nombre: "",
  email: "",
  edad: "",
  sala: "",
  especialidad: "",
  contrasena: "",
  confirmarContrasena: "",
};

const EMAIL_PATTERN = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

// Convierte los datos del backend al formato del formulario.
const convertirUsuarioAFormulario = (usuario) => ({
  rol: usuario.rol,
  nombre: usuario.nombre ?? "",
  email: usuario.email ?? "",
  edad: usuario.edad == null ? "" : String(usuario.edad),
  sala: usuario.sala ?? "",
  especialidad: usuario.especialidad ?? "",
  contrasena: "",
  confirmarContrasena: "",
});

// Obtiene exclusivamente los campos editables que cambiaron.
const obtenerCambios = (formulario, original) => {
  if (!original) return {};

  const cambios = {};

  const comparar = (campo, valor, anterior) => {
    if (valor !== anterior) {
      cambios[campo] = valor;
    }
  };

  comparar(
    "nombre",
    formulario.nombre.trim(),
    original.nombre.trim()
  );

  comparar(
    "email",
    formulario.email.trim(),
    original.email.trim()
  );

  if (formulario.rol === "paciente") {
    comparar(
      "edad",
      Number(formulario.edad),
      Number(original.edad)
    );

    comparar(
      "sala",
      formulario.sala.trim(),
      original.sala.trim()
    );
  }

  if (
    formulario.rol === "nutricionista" ||
    formulario.rol === "jefe"
  ) {
    comparar(
      "especialidad",
      formulario.especialidad.trim(),
      original.especialidad.trim()
    );
  }

  return cambios;
};

// La clave garantiza que el formulario se reinicie
// al cambiar de usuario o de modo.
export const AdminUserForm = () => {
  const { id } = useParams();

  return (
    <FormularioUsuario
      key={id ?? "nuevo"}
      idUsuario={id}
    />
  );
};

const FormularioUsuario = ({ idUsuario }) => {
  const navigate = useNavigate();

  const esEdicion = idUsuario !== undefined;

  const [formulario, setFormulario] = useState({
    ...FORMULARIO_INICIAL,
  });

  const [formularioOriginal, setFormularioOriginal] =
    useState(null);

  const [usuarioOriginal, setUsuarioOriginal] =
    useState(null);

  const [usuarioGuardado, setUsuarioGuardado] =
    useState(null);

  const [cargando, setCargando] =
    useState(esEdicion);

  const [guardando, setGuardando] = useState(false);

  const [intentoCarga, setIntentoCarga] = useState(0);

  const [erroresValidacion, setErroresValidacion] =
    useState({});

  const [requiereActualizar, setRequiereActualizar] =
    useState(false);

  const [mensajeLocal, setMensajeLocal] =
    useState("");

  const operacionEnCurso = useRef(false);
  const componenteActivo = useRef(true);

  // Manejo independiente de errores de carga.
  const {
    error: errorCarga,
    manejarError: manejarErrorCarga,
    limpiarErrores: limpiarErroresCarga,
  } = useApiError();

  // Manejo independiente de errores de guardado.
  const {
    error: errorGuardado,
    erroresCampos,
    manejarError: manejarErrorGuardado,
    limpiarErrores: limpiarErroresGuardado,
    limpiarErrorCampo,
  } = useApiError();

  const esPaciente = formulario.rol === "paciente";

  const tieneEspecialidad =
    formulario.rol === "nutricionista" ||
    formulario.rol === "jefe";

  const cambios = esEdicion
    ? obtenerCambios(formulario, formularioOriginal)
    : {};

  const hayCambios =
    Object.keys(cambios).length > 0;

  useEffect(() => {
    componenteActivo.current = true;

    return () => {
      componenteActivo.current = false;
    };
  }, []);

  // Carga los datos reales cuando se accede en modo edición.
  useEffect(() => {
    if (!esEdicion) return;

    let activo = true;

    const cargarUsuario = async () => {
      setCargando(true);
      limpiarErroresCarga();

      try {
        const usuario = await obtenerUsuarioPorId(
          idUsuario
        );

        if (
          !usuario ||
          Number(usuario.id_usuario) !==
            Number(idUsuario) ||
          !NOMBRES_ROLES[usuario.rol]
        ) {
          throw new Error(
            "La información del usuario no es válida."
          );
        }

        if (!activo) return;

        const datos =
          convertirUsuarioAFormulario(usuario);

        setUsuarioOriginal(usuario);
        setFormulario(datos);
        setFormularioOriginal({ ...datos });
        setRequiereActualizar(false);
      } catch (error) {
        if (activo) {
          manejarErrorCarga(error);
        }
      } finally {
        if (activo) {
          setCargando(false);
        }
      }
    };

    cargarUsuario();

    return () => {
      activo = false;
    };
  }, [
    esEdicion,
    idUsuario,
    intentoCarga,
    limpiarErroresCarga,
    manejarErrorCarga,
  ]);

  // Actualiza un campo y elimina sus errores anteriores.
  const actualizarCampo = (campo, valor) => {
    setFormulario((anterior) => ({
      ...anterior,
      [campo]: valor,
    }));

    setErroresValidacion((anterior) => {
      const errores = { ...anterior };

      delete errores[campo];

      if (campo === "contrasena") {
        delete errores.confirmarContrasena;
      }

      return errores;
    });

    limpiarErrorCampo(campo);
    setMensajeLocal("");
  };

  // El rol solo puede cambiarse durante el registro.
  const cambiarRol = (rol) => {
    if (esEdicion) return;

    setFormulario((anterior) => ({
      ...FORMULARIO_INICIAL,
      nombre: anterior.nombre,
      email: anterior.email,
      rol,
    }));

    setErroresValidacion({});
    limpiarErroresGuardado();
    setMensajeLocal("");
  };

  const obtenerErrorCampo = (campo) =>
    erroresValidacion[campo] ||
    erroresCampos[campo];

  // Valida los campos correspondientes a cada rol.
  const validarFormulario = () => {
    const errores = {};

    const nombre = formulario.nombre.trim();
    const email = formulario.email.trim();

    if (!nombre) {
      errores.nombre = "El nombre es obligatorio.";
    } else if (nombre.length > 100) {
      errores.nombre =
        "El nombre no puede superar los 100 caracteres.";
    }

    if (esEdicion && !email) {
      errores.email =
        "El correo electrónico es obligatorio.";
    } else if (email && !EMAIL_PATTERN.test(email)) {
      errores.email =
        "Introduce un correo electrónico válido.";
    } else if (email.length > 150) {
      errores.email =
        "El correo no puede superar los 150 caracteres.";
    }

    if (esPaciente) {
      const edad = Number(formulario.edad);

      if (formulario.edad.trim() === "") {
        errores.edad = "La edad es obligatoria.";
      } else if (
        !Number.isInteger(edad) ||
        edad < 0 ||
        edad > 120
      ) {
        errores.edad =
          "La edad debe ser un número entero entre 0 y 120.";
      }

      const sala = formulario.sala.trim();

      if (!sala) {
        errores.sala = "La sala es obligatoria.";
      } else if (sala.length > 50) {
        errores.sala =
          "La sala no puede superar los 50 caracteres.";
      }
    }

    if (tieneEspecialidad) {
      const especialidad =
        formulario.especialidad.trim();

      if (!especialidad) {
        errores.especialidad =
          "La especialidad es obligatoria.";
      } else if (especialidad.length > 100) {
        errores.especialidad =
          "La especialidad no puede superar los 100 caracteres.";
      }
    }

    // Las contraseñas solo se configuran al registrar
    // administradores o nutricionistas.
    if (!esEdicion && !esPaciente) {
      if (
        !formulario.contrasena.trim() ||
        formulario.contrasena.length < 6
      ) {
        errores.contrasena =
          "La contraseña debe tener al menos 6 caracteres.";
      } else if (
        new TextEncoder().encode(
          formulario.contrasena
        ).length > 72
      ) {
        errores.contrasena =
          "La contraseña no puede superar los 72 bytes.";
      }

      if (!formulario.confirmarContrasena) {
        errores.confirmarContrasena =
          "Confirma la contraseña.";
      } else if (
        formulario.contrasena !==
        formulario.confirmarContrasena
      ) {
        errores.confirmarContrasena =
          "Las contraseñas no coinciden.";
      }
    }

    setErroresValidacion(errores);

    return Object.keys(errores).length === 0;
  };

  // Restaura los valores obtenidos del backend.
  const restablecerFormulario = () => {
    if (
      !formularioOriginal ||
      operacionEnCurso.current ||
      requiereActualizar
    ) {
      return;
    }

    setFormulario({ ...formularioOriginal });
    setErroresValidacion({});
    limpiarErroresGuardado();
    setMensajeLocal("");
  };

  // Recarga el usuario si no se pudo confirmar una edición.
  const recargarUsuario = () => {
    if (operacionEnCurso.current) return;

    setCargando(true);
    setErroresValidacion({});
    limpiarErroresGuardado();
    setMensajeLocal("");
    setIntentoCarga((valor) => valor + 1);
  };

  // Registra o actualiza según el modo del formulario.
  const guardarUsuario = async (event) => {
    event.preventDefault();

    if (
      operacionEnCurso.current ||
      usuarioGuardado ||
      cargando ||
      errorCarga ||
      requiereActualizar ||
      (esEdicion && !usuarioOriginal)
    ) {
      return;
    }

    limpiarErroresGuardado();
    setMensajeLocal("");

    if (!validarFormulario()) return;

    if (esEdicion && !hayCambios) {
      setMensajeLocal(
        "No has realizado cambios en el usuario."
      );

      return;
    }

    operacionEnCurso.current = true;
    setGuardando(true);

    try {
      let usuario;

      if (esEdicion) {
        // No se envían rol, contraseña ni estado de cuenta.
        usuario = await actualizarUsuario(
          idUsuario,
          cambios
        );
      } else {
        const datosBasicos = {
          nombre: formulario.nombre.trim(),
        };

        const email = formulario.email.trim();

        if (email) {
          datosBasicos.email = email;
        }

        if (esPaciente) {
          usuario = await registrarPaciente({
            ...datosBasicos,
            edad: Number(formulario.edad),
            sala: formulario.sala.trim(),
          });
        } else {
          usuario = await crearUsuario({
            ...datosBasicos,
            rol: formulario.rol,
            ...(tieneEspecialidad
              ? {
                  especialidad:
                    formulario.especialidad.trim(),
                }
              : {}),
            contrasena: formulario.contrasena,
          });
        }
      }

      // Comprueba la respuesta antes de mostrar éxito.
      if (
        !usuario ||
        usuario.id_usuario == null ||
        (esEdicion &&
          Number(usuario.id_usuario) !==
            Number(idUsuario))
      ) {
        throw new Error(
          "El servidor no confirmó el guardado del usuario."
        );
      }

      if (!componenteActivo.current) return;

      setUsuarioGuardado(usuario);

      // Elimina cualquier contraseña del formulario.
      setFormulario({ ...FORMULARIO_INICIAL });
      setErroresValidacion({});
      limpiarErroresGuardado();
    } catch (error) {
      if (!componenteActivo.current) return;

      const errorNormalizado =
        manejarErrorGuardado(error);

      const resultadoIncierto =
        errorNormalizado?.tipo === "red" ||
        errorNormalizado?.tipo === "cancelacion" ||
        errorNormalizado?.tipo === "inesperado" ||
        errorNormalizado?.status >= 500;

      if (resultadoIncierto) {
        setRequiereActualizar(true);

        setFormulario((anterior) => ({
          ...anterior,
          contrasena: "",
          confirmarContrasena: "",
        }));
      }

      if (
        esEdicion &&
        errorNormalizado?.status === 404
      ) {
        setRequiereActualizar(true);
      }
    } finally {
      operacionEnCurso.current = false;

      if (componenteActivo.current) {
        setGuardando(false);
      }
    }
  };

  const registrarOtroUsuario = () => {
    setFormulario({ ...FORMULARIO_INICIAL });
    setUsuarioGuardado(null);
    setErroresValidacion({});
    setMensajeLocal("");
    setRequiereActualizar(false);
    limpiarErroresGuardado();
  };

  // Estado de carga.
  if (cargando) {
    return (
      <Card className="p-8 text-center">
        <p className="text-content-muted">
          Cargando información del usuario...
        </p>
      </Card>
    );
  }

  // Error al recuperar el usuario.
  if (
    esEdicion &&
    (errorCarga || !usuarioOriginal)
  ) {
    return (
      <section className="mx-auto max-w-3xl space-y-4">
        <h1 className="text-2xl font-bold text-health-700">
          Editar usuario
        </h1>

        <ApiError
          mensaje={
            errorCarga?.mensaje ||
            "No se pudo obtener el usuario."
          }
          onRetry={recargarUsuario}
        />

        <Button
          variant="outline"
          onClick={() => navigate("/admin/usuarios")}
        >
          Volver a usuarios
        </Button>
      </section>
    );
  }

  // Confirmación de registro o edición exitosa.
  if (usuarioGuardado) {
    return (
      <section className="mx-auto max-w-3xl space-y-6">
        <Card className="space-y-5">
          <div
            role="status"
            className="rounded-lg border border-green-200 bg-green-50 p-4"
          >
            <h1 className="text-lg font-semibold text-green-700">
              {esEdicion
                ? "Usuario actualizado correctamente"
                : "Usuario registrado correctamente"}
            </h1>

            <p className="mt-2 text-sm text-green-700">
              {esEdicion
                ? "Los cambios se han guardado satisfactoriamente."
                : "La cuenta se ha creado satisfactoriamente."}
            </p>
          </div>

          <div className="space-y-3">
            <p className="text-sm text-content">
              <strong>Identificador:</strong>{" "}
              {usuarioGuardado.id_usuario}
            </p>

            <p className="text-sm text-content">
              <strong>Nombre:</strong>{" "}
              {usuarioGuardado.nombre}
            </p>

            <p className="break-all text-sm text-content">
              <strong>Correo electrónico:</strong>{" "}
              {usuarioGuardado.email || "No disponible"}
            </p>

            <p className="text-sm text-content">
              <strong>Rol:</strong>{" "}
              {NOMBRES_ROLES[usuarioGuardado.rol] ||
                usuarioGuardado.rol}
            </p>

            {usuarioGuardado.rol === "paciente" && (
              <>
                <p className="text-sm text-content">
                  <strong>Edad:</strong>{" "}
                  {usuarioGuardado.edad ?? "—"}
                </p>

                <p className="text-sm text-content">
                  <strong>Sala:</strong>{" "}
                  {usuarioGuardado.sala || "—"}
                </p>

                <p className="text-sm text-content">
                  <strong>Estado de cuenta:</strong>{" "}
                  {usuarioGuardado.estado_cuenta ||
                    "No disponible"}
                </p>
              </>
            )}

            {(usuarioGuardado.rol === "nutricionista" ||
              usuarioGuardado.rol === "jefe") && (
              <p className="text-sm text-content">
                <strong>Especialidad:</strong>{" "}
                {usuarioGuardado.especialidad || "—"}
              </p>
            )}
          </div>

          {usuarioGuardado.estado_cuenta === "pendiente" && (
            <div className="space-y-3 rounded-lg border border-amber-200 bg-amber-50 p-4">
              <p className="text-sm text-amber-700">
                La cuenta del paciente está pendiente
                de activación.
              </p>

              <Button
                variant="outline"
                onClick={() =>
                  navigate("/admin/usuarios/pendientes")
                }
              >
                Gestionar activación
              </Button>
            </div>
          )}

          <div className="flex flex-col gap-3 sm:flex-row sm:justify-end">
            {!esEdicion && (
              <Button
                variant="outline"
                onClick={registrarOtroUsuario}
              >
                Registrar otro usuario
              </Button>
            )}

            <Button
              variant="health"
              onClick={() => navigate("/admin/usuarios")}
            >
              Ver usuarios
            </Button>
          </div>
        </Card>
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-3xl space-y-6 pb-10">
      {/* Encabezado */}
      <header>
        <button
          type="button"
          disabled={guardando}
          onClick={() => navigate("/admin/usuarios")}
          className="mb-3 text-sm font-medium text-health-600 hover:underline"
        >
          ← Regresar
        </button>

        <h1 className="text-2xl font-bold text-health-700">
          {esEdicion
            ? "Editar usuario"
            : "Registrar usuario"}
        </h1>

        <p className="mt-1 text-sm text-content-muted">
          {esEdicion
            ? "Modifica los datos del usuario seleccionado."
            : "Completa los datos necesarios para crear una nueva cuenta."}
        </p>
      </header>

      {/* Identificación del usuario que se edita */}
      {esEdicion && usuarioOriginal && (
        <Card className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs text-content-muted">
                Usuario #{usuarioOriginal.id_usuario}
              </p>

              <h2 className="mt-1 text-lg font-semibold text-content">
                {usuarioOriginal.nombre}
              </h2>
            </div>

            {usuarioOriginal.estado_cuenta ===
              "pendiente" && (
              <Badge status="pendiente" />
            )}

            {usuarioOriginal.estado_cuenta ===
              "activa" && (
              <span className="rounded-full bg-green-100 px-3 py-1 text-xs font-medium text-green-700">
                Activa
              </span>
            )}
          </div>

          <div className="rounded-lg bg-background p-4">
            <p className="text-xs text-content-muted">
              Rol del usuario
            </p>

            <p className="mt-1 font-medium text-content">
              {NOMBRES_ROLES[formulario.rol]}
            </p>

            <p className="mt-2 text-xs text-content-muted">
              El identificador, el rol, la contraseña y
              el estado de cuenta no pueden modificarse
              desde este formulario.
            </p>
          </div>
        </Card>
      )}

      {/* Operaciones cuyo resultado no pudo confirmarse */}
      {requiereActualizar && (
        <div
          role="alert"
          className="space-y-3 rounded-lg border border-amber-200 bg-amber-50 p-4"
        >
          <p className="text-sm font-semibold text-amber-800">
            Es necesario comprobar el estado del usuario.
          </p>

          <p className="text-sm text-amber-700">
            No se pudo confirmar el resultado de la
            operación. Comprueba los datos antes de
            volver a guardar.
          </p>

          <Button
            variant="outline"
            disabled={guardando}
            onClick={
              esEdicion
                ? recargarUsuario
                : () => navigate("/admin/usuarios")
            }
          >
            {esEdicion
              ? "Recargar datos del usuario"
              : "Comprobar usuarios registrados"}
          </Button>
        </div>
      )}

      <form
        onSubmit={guardarUsuario}
        noValidate
        className="space-y-6"
      >
        <fieldset
          disabled={guardando || requiereActualizar}
          className="space-y-6"
        >
          {/* El rol solo se selecciona durante el registro */}
          {!esEdicion && (
            <Card className="space-y-4">
              <h2 className="text-lg font-semibold text-content">
                Tipo de usuario
              </h2>

              <Select
                id="rol"
                label="Rol *"
                options={OPCIONES_ROLES}
                value={formulario.rol}
                error={obtenerErrorCampo("rol")}
                onChange={(event) =>
                  cambiarRol(event.target.value)
                }
              />

              <p className="text-xs text-content-muted">
                Selecciona el rol que tendrá el usuario
                dentro del sistema.
              </p>
            </Card>
          )}

          {/* Información personal */}
          <Card className="space-y-4">
            <h2 className="text-lg font-semibold text-content">
              Información personal
            </h2>

            <Input
              id="nombre"
              label="Nombre completo *"
              placeholder="Introduce el nombre completo"
              value={formulario.nombre}
              maxLength={100}
              error={obtenerErrorCampo("nombre")}
              onChange={(event) =>
                actualizarCampo(
                  "nombre",
                  event.target.value
                )
              }
            />

            <Input
              id="email"
              type="email"
              label={
                esEdicion
                  ? "Correo electrónico *"
                  : "Correo electrónico"
              }
              placeholder="usuario@correo.com"
              value={formulario.email}
              maxLength={150}
              error={obtenerErrorCampo("email")}
              onChange={(event) =>
                actualizarCampo(
                  "email",
                  event.target.value
                )
              }
            />

            {!esEdicion && (
              <p className="text-xs text-content-muted">
                Si no proporcionas un correo electrónico,
                el sistema generará uno institucional.
              </p>
            )}

            {esEdicion && (
              <p className="text-xs text-content-muted">
                Si modificas el correo electrónico,
                el usuario deberá utilizar el nuevo
                correo cuando inicie sesión por correo.
              </p>
            )}
          </Card>

          {/* Información específica del paciente */}
          {esPaciente && (
            <Card className="space-y-4">
              <h2 className="text-lg font-semibold text-content">
                Información del paciente
              </h2>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Input
                  id="edad"
                  type="number"
                  label="Edad *"
                  placeholder="Introduce la edad"
                  min={0}
                  max={120}
                  step={1}
                  value={formulario.edad}
                  error={obtenerErrorCampo("edad")}
                  onChange={(event) =>
                    actualizarCampo(
                      "edad",
                      event.target.value
                    )
                  }
                />

                <Input
                  id="sala"
                  label="Sala *"
                  placeholder="Ej. Sala A"
                  maxLength={50}
                  value={formulario.sala}
                  error={obtenerErrorCampo("sala")}
                  onChange={(event) =>
                    actualizarCampo(
                      "sala",
                      event.target.value
                    )
                  }
                />
              </div>

              {!esEdicion && (
                <div className="rounded-lg border border-amber-200 bg-amber-50 p-4">
                  <p className="text-sm text-amber-700">
                    La cuenta deberá activarse antes
                    de que el paciente pueda iniciar
                    sesión.
                  </p>
                </div>
              )}
            </Card>
          )}

          {/* Nutricionistas y jefe de nutrición */}
          {tieneEspecialidad && (
            <Card className="space-y-4">
              <h2 className="text-lg font-semibold text-content">
                Información profesional
              </h2>

              <Input
                id="especialidad"
                label="Especialidad *"
                placeholder="Ej. Nutrición clínica"
                maxLength={100}
                value={formulario.especialidad}
                error={obtenerErrorCampo("especialidad")}
                onChange={(event) =>
                  actualizarCampo(
                    "especialidad",
                    event.target.value
                  )
                }
              />
            </Card>
          )}

          {/* Credenciales exclusivas del registro */}
          {!esEdicion && !esPaciente && (
            <Card className="space-y-4">
              <h2 className="text-lg font-semibold text-content">
                Credenciales de acceso
              </h2>

              <Input
                id="contrasena"
                type="password"
                label="Contraseña *"
                placeholder="Mínimo 6 caracteres"
                autoComplete="new-password"
                maxLength={72}
                value={formulario.contrasena}
                error={obtenerErrorCampo("contrasena")}
                onChange={(event) =>
                  actualizarCampo(
                    "contrasena",
                    event.target.value
                  )
                }
              />

              <Input
                id="confirmar-contrasena"
                type="password"
                label="Confirmar contraseña *"
                placeholder="Repite la contraseña"
                autoComplete="new-password"
                maxLength={72}
                value={formulario.confirmarContrasena}
                error={obtenerErrorCampo(
                  "confirmarContrasena"
                )}
                onChange={(event) =>
                  actualizarCampo(
                    "confirmarContrasena",
                    event.target.value
                  )
                }
              />
            </Card>
          )}
        </fieldset>

        {/* Resumen de campos modificados */}
        {esEdicion && !requiereActualizar && (
          <Card className="space-y-3">
            <h2 className="text-sm font-semibold text-content">
              Cambios pendientes
            </h2>

            {hayCambios ? (
              <>
                <p className="text-sm text-health-700">
                  Has modificado{" "}
                  {Object.keys(cambios).length} campo(s).
                </p>

                <div className="flex flex-wrap gap-2">
                  {Object.keys(cambios).map((campo) => (
                    <span
                      key={campo}
                      className="rounded-full bg-green-100 px-3 py-1 text-xs font-medium text-green-700"
                    >
                      {{
                        nombre: "Nombre",
                        email: "Correo electrónico",
                        edad: "Edad",
                        sala: "Sala",
                        especialidad: "Especialidad",
                      }[campo]}
                    </span>
                  ))}
                </div>
              </>
            ) : (
              <p className="text-sm text-content-muted">
                No hay cambios pendientes de guardar.
              </p>
            )}
          </Card>
        )}

        {errorGuardado && (
          <ApiError mensaje={errorGuardado.mensaje} />
        )}

        {mensajeLocal && (
          <div
            role="status"
            className="rounded-lg bg-background p-4 text-sm text-content-muted"
          >
            {mensajeLocal}
          </div>
        )}

        <p className="text-xs text-content-muted">
          Los campos marcados con * son obligatorios.
        </p>

        {/* Acciones */}
        <div className="flex flex-wrap justify-end gap-3">
          <Button
            type="button"
            variant="outline"
            disabled={guardando}
            onClick={() => navigate("/admin/usuarios")}
          >
            Cancelar
          </Button>

          {esEdicion && (
            <Button
              type="button"
              variant="outline"
              disabled={
                guardando ||
                !hayCambios ||
                requiereActualizar
              }
              onClick={restablecerFormulario}
            >
              Restablecer cambios
            </Button>
          )}

          <Button
            type="submit"
            variant="health"
            disabled={
              guardando ||
              requiereActualizar ||
              (esEdicion && !hayCambios)
            }
          >
            {guardando
              ? esEdicion
                ? "Guardando cambios..."
                : "Registrando..."
              : esEdicion
                ? "Guardar cambios"
                : "Registrar usuario"}
          </Button>
        </div>
      </form>
    </section>
  );
};