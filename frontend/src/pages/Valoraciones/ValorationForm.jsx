
import { useCallback, useEffect, useMemo, useState } from "react";

import { useApiError } from "../../hooks/useApiError";

import {
  obtenerDietasAutorizadas,
  obtenerPacientesDeDieta,
} from "../../services/dietService";

import {
  obtenerMenusAsignados,
} from "../../services/asignacionService";

import {
  crearValoracion,
} from "../../services/valoracionService";

import { Select } from "../../components/Select";
import { Input } from "../../components/Input";
import { Button } from "../../components/Button";
import ApiError from "../../components/ApiError";

// Formatea una fecha YYYY-MM-DD sin introducir cambios
// de día por conversiones de zona horaria.
const formatearFecha = (fecha) => {
  if (!fecha) return "Fecha no disponible";

  const partes = fecha.split("-");

  if (partes.length !== 3) return fecha;

  return `${partes[2]}/${partes[1]}/${partes[0]}`;
};

export const NutritionistValoracionForm = () => {
  // Datos obtenidos de la API.
  const [dietas, setDietas] = useState([]);
  const [pacientes, setPacientes] = useState([]);
  const [asignaciones, setAsignaciones] = useState([]);

  // Selecciones del formulario.
  const [idDieta, setIdDieta] = useState("");
  const [idPaciente, setIdPaciente] = useState("");
  const [idMenuAsignado, setIdMenuAsignado] = useState("");

  // Datos de la valoración.
  const [puntuacion, setPuntuacion] = useState("");
  const [observaciones, setObservaciones] = useState("");

  // Estados de carga.
  const [cargandoDietas, setCargandoDietas] = useState(true);
  const [cargandoPacientes, setCargandoPacientes] = useState(false);
  const [cargandoAsignaciones, setCargandoAsignaciones] = useState(false);
  const [guardando, setGuardando] = useState(false);

  const [mensajeExito, setMensajeExito] = useState("");

  // Manejo independiente de errores.
  const {
    error: errorDietas,
    manejarError: manejarErrorDietas,
    limpiarErrores: limpiarErrorDietas,
  } = useApiError();

  const {
    error: errorPacientes,
    manejarError: manejarErrorPacientes,
    limpiarErrores: limpiarErrorPacientes,
  } = useApiError();

  const {
    error: errorAsignaciones,
    manejarError: manejarErrorAsignaciones,
    limpiarErrores: limpiarErrorAsignaciones,
  } = useApiError();

  const {
    error: errorFormulario,
    manejarError: manejarErrorFormulario,
    limpiarErrores: limpiarErrorFormulario,
  } = useApiError();

  // --------------------------------------------------
  // CARGA DE DIETAS
  // --------------------------------------------------

  const cargarDietas = useCallback(
    async (estaActivo = () => true) => {
      try {
        if (estaActivo()) {
          setCargandoDietas(true);
          limpiarErrorDietas();
        }

        const resultado = await obtenerDietasAutorizadas();

        if (!estaActivo()) return;

        setDietas(Array.isArray(resultado) ? resultado : []);
      } catch (error) {
        if (estaActivo()) {
          manejarErrorDietas(error);
        }
      } finally {
        if (estaActivo()) {
          setCargandoDietas(false);
        }
      }
    },
    [manejarErrorDietas, limpiarErrorDietas]
  );

  useEffect(() => {
    let componenteActivo = true;

    cargarDietas(() => componenteActivo);

    return () => {
      componenteActivo = false;
    };
  }, [cargarDietas]);

  // --------------------------------------------------
  // CARGA DE PACIENTES SEGÚN LA DIETA
  // --------------------------------------------------

  useEffect(() => {
    let componenteActivo = true;

    const cargarPacientes = async () => {
      if (!idDieta) {
        setPacientes([]);
        setCargandoPacientes(false);
        return;
      }

      try {
        setCargandoPacientes(true);
        limpiarErrorPacientes();

        const resultado = await obtenerPacientesDeDieta(
          Number(idDieta)
        );

        if (!componenteActivo) return;

        setPacientes(Array.isArray(resultado) ? resultado : []);
      } catch (error) {
        if (componenteActivo) {
          setPacientes([]);
          manejarErrorPacientes(error);
        }
      } finally {
        if (componenteActivo) {
          setCargandoPacientes(false);
        }
      }
    };

    cargarPacientes();

    return () => {
      componenteActivo = false;
    };
  }, [
    idDieta,
    manejarErrorPacientes,
    limpiarErrorPacientes,
  ]);

  // --------------------------------------------------
  // CARGA DE ASIGNACIONES SEGÚN PACIENTE Y DIETA
  // --------------------------------------------------

  useEffect(() => {
    let componenteActivo = true;

    const cargarAsignaciones = async () => {
      if (!idPaciente || !idDieta) {
        setAsignaciones([]);
        setCargandoAsignaciones(false);
        return;
      }

      try {
        setCargandoAsignaciones(true);
        limpiarErrorAsignaciones();

        const resultado = await obtenerMenusAsignados(
          Number(idPaciente),
          {
            id_dieta: Number(idDieta),
          }
        );

        if (!componenteActivo) return;

        setAsignaciones(
          Array.isArray(resultado) ? resultado : []
        );
      } catch (error) {
        if (componenteActivo) {
          setAsignaciones([]);
          manejarErrorAsignaciones(error);
        }
      } finally {
        if (componenteActivo) {
          setCargandoAsignaciones(false);
        }
      }
    };

    cargarAsignaciones();

    return () => {
      componenteActivo = false;
    };
  }, [
    idPaciente,
    idDieta,
    manejarErrorAsignaciones,
    limpiarErrorAsignaciones,
  ]);

  // --------------------------------------------------
  // OPCIONES DE LOS SELECTORES
  // --------------------------------------------------

  const opcionesDietas = useMemo(
    () =>
      dietas.map((dieta) => ({
        value: String(dieta.id_dieta),
        label: dieta.nombre_dieta,
      })),
    [dietas]
  );

  const opcionesPacientes = useMemo(
    () =>
      pacientes.map((paciente) => ({
        value: String(paciente.id_usuario),
        label: paciente.nombre,
      })),
    [pacientes]
  );

  const opcionesAsignaciones = useMemo(
    () =>
      asignaciones.map((asignacion) => ({
        value: String(asignacion.id_menu_asignado),
        label: [
          asignacion.menu?.nombre_menu || "Menú sin nombre",
          formatearFecha(asignacion.fecha_asignacion),
          `Asignación #${asignacion.id_menu_asignado}`,
        ].join(" — "),
      })),
    [asignaciones]
  );

  // --------------------------------------------------
  // CAMBIOS EN LOS SELECTORES
  // --------------------------------------------------

  const handleCambioDieta = (event) => {
    setIdDieta(event.target.value);

    // Limpia todas las selecciones dependientes.
    setIdPaciente("");
    setIdMenuAsignado("");

    setPacientes([]);
    setAsignaciones([]);

    limpiarErrorPacientes();
    limpiarErrorAsignaciones();
    limpiarErrorFormulario();

    setMensajeExito("");
  };

  const handleCambioPaciente = (event) => {
    setIdPaciente(event.target.value);

    // La asignación anterior ya no corresponde.
    setIdMenuAsignado("");
    setAsignaciones([]);

    limpiarErrorAsignaciones();
    limpiarErrorFormulario();

    setMensajeExito("");
  };

  const handleCambioAsignacion = (event) => {
    setIdMenuAsignado(event.target.value);
    limpiarErrorFormulario();
    setMensajeExito("");
  };

  // --------------------------------------------------
  // REGISTRO DE LA VALORACIÓN
  // --------------------------------------------------

  const handleSubmit = async (event) => {
    event.preventDefault();

    limpiarErrorFormulario();
    setMensajeExito("");

    if (!idDieta || !idPaciente || !idMenuAsignado) {
      return;
    }

    const puntuacionNumerica = Number(puntuacion);

    if (
      !Number.isInteger(puntuacionNumerica) ||
      puntuacionNumerica < 1 ||
      puntuacionNumerica > 5
    ) {
      manejarErrorFormulario({
        message: "La puntuación debe ser un número entero entre 1 y 5.",
      });
      return;
    }

    try {
      setGuardando(true);

      await crearValoracion({
        id_menu_asignado: Number(idMenuAsignado),
        puntuacion: puntuacionNumerica,
        observaciones: observaciones.trim() || undefined,
      });

      setMensajeExito("La valoración se ha registrado correctamente.");

      // Limpia los campos de la valoración.
      setIdMenuAsignado("");
      setPuntuacion("");
      setObservaciones("");

      // Conservamos dieta y paciente para permitir
      // registrar otra valoración si lo necesita.
    } catch (error) {
      manejarErrorFormulario(error);
    } finally {
      setGuardando(false);
    }
  };

  // --------------------------------------------------
  // RENDERIZADO
  // --------------------------------------------------

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {/* Encabezado */}
      <div>
        <h1 className="text-2xl font-bold text-content">
          Nueva valoración
        </h1>

        <p className="mt-1 text-sm text-content-secondary">
          Selecciona un paciente y el menú asignado que deseas valorar.
        </p>
      </div>

      {/* Error al cargar dietas */}
      <ApiError
        mensaje={errorDietas?.mensaje}
        onRetry={() => cargarDietas()}
      />

      {cargandoDietas ? (
        <div className="flex items-center justify-center py-12">
          <div className="text-center">
            <div className="mx-auto h-9 w-9 animate-spin rounded-full border-4 border-health-500 border-t-transparent" />
            <p className="mt-3 text-sm text-content-secondary">
              Cargando dietas...
            </p>
          </div>
        </div>
      ) : (
        <form
          onSubmit={handleSubmit}
          className="space-y-6"
        >
          {/* Selección de paciente y asignación */}
          <section className="rounded-xl border border-gray-100 bg-surface p-5 shadow-soft">
            <h2 className="mb-1 text-base font-semibold text-content">
              Selección del paciente
            </h2>

            <p className="mb-5 text-sm text-content-secondary">
              Primero selecciona la dieta y después el paciente.
            </p>

            <div className="space-y-4">
              <Select
                id="dieta"
                label="Dieta"
                value={idDieta}
                onChange={handleCambioDieta}
                options={opcionesDietas}
                required
                disabled={dietas.length === 0}
              />

              {dietas.length === 0 && !errorDietas && (
                <p className="text-sm text-content-secondary">
                  No tienes dietas autorizadas disponibles.
                </p>
              )}

              <Select
                id="paciente"
                label="Paciente"
                value={idPaciente}
                onChange={handleCambioPaciente}
                options={opcionesPacientes}
                required
                disabled={!idDieta || cargandoPacientes}
              />

              {cargandoPacientes && (
                <p className="text-xs text-content-secondary">
                  Cargando pacientes...
                </p>
              )}

              <ApiError
                mensaje={errorPacientes?.mensaje}
                onRetry={() => {
                  if (idDieta) {
                    obtenerPacientesDeDieta(Number(idDieta))
                      .then((resultado) => {
                        setPacientes(
                          Array.isArray(resultado) ? resultado : []
                        );
                        limpiarErrorPacientes();
                      })
                      .catch(manejarErrorPacientes);
                  }
                }}
              />

              {idDieta && !cargandoPacientes &&
                pacientes.length === 0 && !errorPacientes && (
                  <p className="text-sm text-content-secondary">
                    Esta dieta no tiene pacientes asociados.
                  </p>
                )}

              <Select
                id="asignacion"
                label="Menú asignado que deseas valorar"
                value={idMenuAsignado}
                onChange={handleCambioAsignacion}
                options={opcionesAsignaciones}
                required
                disabled={!idPaciente || cargandoAsignaciones}
              />

              {cargandoAsignaciones && (
                <p className="text-xs text-content-secondary">
                  Consultando menús asignados...
                </p>
              )}

              <ApiError
                mensaje={errorAsignaciones?.mensaje}
                onRetry={async () => {
                  if (!idPaciente || !idDieta) return;

                  try {
                    limpiarErrorAsignaciones();
                    setCargandoAsignaciones(true);

                    const resultado = await obtenerMenusAsignados(
                      Number(idPaciente),
                      { id_dieta: Number(idDieta) }
                    );

                    setAsignaciones(
                      Array.isArray(resultado) ? resultado : []
                    );
                  } catch (error) {
                    manejarErrorAsignaciones(error);
                  } finally {
                    setCargandoAsignaciones(false);
                  }
                }}
              />

              {idPaciente && !cargandoAsignaciones &&
                asignaciones.length === 0 && !errorAsignaciones && (
                  <p className="text-sm text-content-secondary">
                    Este paciente no tiene menús asignados para la dieta seleccionada.
                  </p>
                )}
            </div>
          </section>

          {/* Datos de la valoración */}
          <section className="rounded-xl border border-gray-100 bg-surface p-5 shadow-soft">
            <h2 className="mb-1 text-base font-semibold text-content">
              Datos de la valoración
            </h2>

            <p className="mb-5 text-sm text-content-secondary">
              Introduce la puntuación y las observaciones correspondientes.
            </p>

            <div className="space-y-4">
              <Input
                id="puntuacion"
                label="Puntuación (de 1 a 100)"
                type="number"
                min="1"
                max="100"
                step="1"
                placeholder="Introduce una puntuación"
                value={puntuacion}
                onChange={(event) => {
                  setPuntuacion(event.target.value);
                  limpiarErrorFormulario();
                  setMensajeExito("");
                }}
                required
                disabled={!idMenuAsignado || guardando}
              />

              <div className="flex flex-col space-y-1.5">
                <label
                  htmlFor="observaciones"
                  className="text-sm font-medium text-content"
                >
                  Observaciones
                </label>

                <textarea
                  id="observaciones"
                  rows={4}
                  value={observaciones}
                  onChange={(event) => {
                    setObservaciones(event.target.value);
                    setMensajeExito("");
                  }}
                  placeholder="Escribe las observaciones sobre el menú..."
                  disabled={!idMenuAsignado || guardando}
                  className="block w-full resize-y rounded-lg border border-gray-300 bg-surface px-3 py-2 text-sm text-content placeholder-gray-400 shadow-sm transition-colors focus:border-health-500 focus:outline-none focus:ring-1 focus:ring-health-500 disabled:cursor-not-allowed disabled:opacity-50"
                />
              </div>
            </div>
          </section>

          {/* Resultado de la operación */}
          <ApiError mensaje={errorFormulario?.mensaje} />

          {mensajeExito && (
            <div
              role="status"
              className="rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-700"
            >
              {mensajeExito}
            </div>
          )}

          {/* Acciones */}
          <div className="flex justify-end gap-3">
            <Button
              type="button"
              variant="outline"
              onClick={() => window.history.back()}
              disabled={guardando}
            >
              Cancelar
            </Button>

            <Button
              type="submit"
              disabled={!idMenuAsignado || guardando}
            >
              {guardando ? "Guardando..." : "Registrar valoración"}
            </Button>
          </div>
        </form>
      )}
    </div>
  );
};

export default NutritionistValoracionForm;
