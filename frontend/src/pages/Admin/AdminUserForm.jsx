import { useState } from "react";
import { useNavigate } from "react-router-dom";

import {
  crearUsuario,
  registrarPaciente,
} from "../../services/userService";

import { Card } from "../../components/Card";
import { Button } from "../../components/Button";
import { Input } from "../../components/Input";
import { Select } from "../../components/Select";

const OPCIONES_ROLES = [
  { value: "paciente", label: "Paciente" },
  { value: "nutricionista", label: "Nutricionista" },
  { value: "admin", label: "Administrador" },
];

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

// Normaliza los errores devueltos por el backend.
const obtenerErrorApi = (error) => {
  if (!error.response) {
    return {
      codigo: "SIN_CONEXION",
      mensaje: "No se pudo conectar con el servidor.",
      campos: {},
    };
  }

  const datos = error.response.data;

  return {
    codigo: datos?.codigo ?? "ERROR_DESCONOCIDO",
    mensaje:
      datos?.mensaje ??
      "No se pudo registrar el usuario.",
    campos:
      datos?.campos && typeof datos.campos === "object"
        ? datos.campos
        : {},
  };
};

export const AdminUserForm = () => {
  const navigate = useNavigate();

  const [formulario, setFormulario] = useState({
    ...FORMULARIO_INICIAL,
  });

  const [guardando, setGuardando] = useState(false);
  const [erroresValidacion, setErroresValidacion] =
    useState({});
  const [errorApi, setErrorApi] = useState(null);
  const [usuarioCreado, setUsuarioCreado] = useState(null);

  const esPaciente = formulario.rol === "paciente";

  const esNutricionista =
    formulario.rol === "nutricionista";

  // Actualiza un campo y limpia su error.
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

    setErrorApi(null);
  };

  // Limpia los campos específicos del rol anterior.
  const cambiarRol = (rol) => {
    setFormulario((anterior) => ({
      ...FORMULARIO_INICIAL,
      nombre: anterior.nombre,
      email: anterior.email,
      rol,
    }));

    setErroresValidacion({});
    setErrorApi(null);
  };

  // Valida los campos según el tipo de usuario.
  const validarFormulario = () => {
    const errores = {};

    if (!formulario.nombre.trim()) {
      errores.nombre = "El nombre es obligatorio.";
    } else if (formulario.nombre.trim().length > 100) {
      errores.nombre =
        "El nombre no puede superar los 100 caracteres.";
    }

    const email = formulario.email.trim();

    if (email && !EMAIL_PATTERN.test(email)) {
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

      if (!formulario.sala.trim()) {
        errores.sala = "La sala es obligatoria.";
      } else if (formulario.sala.trim().length > 50) {
        errores.sala =
          "La sala no puede superar los 50 caracteres.";
      }
    } else {
      if (esNutricionista) {
        if (!formulario.especialidad.trim()) {
          errores.especialidad =
            "La especialidad es obligatoria.";
        } else if (
          formulario.especialidad.trim().length > 100
        ) {
          errores.especialidad =
            "La especialidad no puede superar los 100 caracteres.";
        }
      }

      if (formulario.contrasena.length < 6) {
        errores.contrasena =
          "La contraseña debe tener al menos 6 caracteres.";
      } else if (formulario.contrasena.length > 72) {
        errores.contrasena =
          "La contraseña no puede superar los 72 caracteres.";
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

  // Registra el usuario mediante el endpoint correspondiente.
  const guardarUsuario = async (event) => {
    event.preventDefault();

    if (guardando || usuarioCreado) return;

    setErrorApi(null);

    if (!validarFormulario()) return;

    const datosBasicos = {
      nombre: formulario.nombre.trim(),
      email: formulario.email.trim() || null,
    };

    try {
      setGuardando(true);

      let usuario;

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
          especialidad: esNutricionista
            ? formulario.especialidad.trim()
            : null,
          contrasena: formulario.contrasena,
        });
      }

      setUsuarioCreado(usuario);

      // No conservar las contraseñas después del registro.
      setFormulario({ ...FORMULARIO_INICIAL });
      setErroresValidacion({});
    } catch (error) {
      const errorProcesado = obtenerErrorApi(error);

      setErroresValidacion(errorProcesado.campos);
      setErrorApi(errorProcesado);
    } finally {
      setGuardando(false);
    }
  };

  const registrarOtroUsuario = () => {
    setFormulario({ ...FORMULARIO_INICIAL });
    setUsuarioCreado(null);
    setErroresValidacion({});
    setErrorApi(null);
  };

  // Confirmación de registro exitoso.
  if (usuarioCreado) {
    return (
      <section className="mx-auto max-w-3xl space-y-6">
        <Card className="space-y-5">
          <div className="rounded-lg border border-green-200 bg-green-50 p-4">
            <h1 className="text-lg font-semibold text-green-700">
              Usuario registrado correctamente
            </h1>

            <p className="mt-2 text-sm text-green-700">
              La cuenta se ha creado satisfactoriamente.
            </p>
          </div>

          <div className="space-y-3">
            <p className="text-sm text-content">
              <strong>Identificador:</strong>{" "}
              {usuarioCreado.id_usuario}
            </p>

            <p className="text-sm text-content">
              <strong>Nombre:</strong>{" "}
              {usuarioCreado.nombre}
            </p>

            <p className="break-all text-sm text-content">
              <strong>Correo electrónico:</strong>{" "}
              {usuarioCreado.email || "No disponible"}
            </p>

            {usuarioCreado.rol === "paciente" && (
              <p className="text-sm text-content">
                <strong>Estado de cuenta:</strong>{" "}
                {usuarioCreado.estado_cuenta || "No disponible"}
              </p>
            )}
          </div>

          {usuarioCreado.estado_cuenta === "pendiente" && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-4">
              <p className="text-sm text-amber-700">
                La cuenta del paciente está pendiente de
                activación.
              </p>
            </div>
          )}

          <div className="flex flex-col gap-3 sm:flex-row sm:justify-end">
            <Button
              variant="outline"
              onClick={registrarOtroUsuario}
            >
              Registrar otro usuario
            </Button>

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
          Registrar usuario
        </h1>

        <p className="mt-1 text-sm text-content-muted">
          Completa los datos necesarios para crear una
          nueva cuenta en el sistema nutricional.
        </p>
      </header>

      <form
        onSubmit={guardarUsuario}
        noValidate
        className="space-y-6"
      >
        <fieldset
          disabled={guardando}
          className="space-y-6"
        >
          {/* Tipo de usuario */}
          <Card className="space-y-4">
            <h2 className="text-lg font-semibold text-content">
              Tipo de usuario
            </h2>

            <Select
              id="rol"
              label="Rol *"
              options={OPCIONES_ROLES}
              value={formulario.rol}
              error={erroresValidacion.rol}
              onChange={(event) =>
                cambiarRol(event.target.value)
              }
            />

            <p className="text-xs text-content-muted">
              Selecciona el rol que tendrá el usuario
              dentro del sistema.
            </p>
          </Card>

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
              error={erroresValidacion.nombre}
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
              label="Correo electrónico"
              placeholder="usuario@correo.com"
              value={formulario.email}
              maxLength={150}
              error={erroresValidacion.email}
              onChange={(event) =>
                actualizarCampo(
                  "email",
                  event.target.value
                )
              }
            />

            <p className="text-xs text-content-muted">
              Si no se proporciona un correo electrónico,
              el sistema podrá generar uno institucional.
            </p>
          </Card>

          {/* Información del paciente */}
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
                  error={erroresValidacion.edad}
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
                  error={erroresValidacion.sala}
                  onChange={(event) =>
                    actualizarCampo(
                      "sala",
                      event.target.value
                    )
                  }
                />
              </div>

              <div className="rounded-lg border border-amber-200 bg-amber-50 p-4">
                <p className="text-sm text-amber-700">
                  Si la cuenta queda pendiente, deberá
                  activarse antes de que el paciente pueda
                  iniciar sesión.
                </p>
              </div>
            </Card>
          )}

          {/* Información del nutricionista */}
          {esNutricionista && (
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
                error={erroresValidacion.especialidad}
                onChange={(event) =>
                  actualizarCampo(
                    "especialidad",
                    event.target.value
                  )
                }
              />
            </Card>
          )}

          {/* Credenciales del personal */}
          {!esPaciente && (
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
                error={erroresValidacion.contrasena}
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
                error={
                  erroresValidacion.confirmarContrasena
                }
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

        {/* Errores del backend */}
        {errorApi && (
          <div
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 p-4"
          >
            <p className="font-medium text-red-700">
              {errorApi.mensaje}
            </p>

            <p className="mt-1 text-xs text-red-600">
              Código: {errorApi.codigo}
            </p>
          </div>
        )}

        <p className="text-xs text-content-muted">
          Los campos marcados con * son obligatorios.
        </p>

        {/* Acciones */}
        <div className="flex flex-col-reverse justify-end gap-3 sm:flex-row">
          <Button
            variant="outline"
            disabled={guardando}
            onClick={() => navigate("/admin/usuarios")}
          >
            Cancelar
          </Button>

          <Button
            type="submit"
            variant="health"
            disabled={guardando}
          >
            {guardando
              ? "Registrando..."
              : "Registrar usuario"}
          </Button>
        </div>
      </form>
    </section>
  );
};