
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
import { Button } from "../../components/Button";
import ApiError from "../../components/ApiError";

import { AsignacionSelector } from "../../components/asignaciones/AssignacionSelector";
import { ValoracionForm } from "../../components/valoraciones/FormValoration";

export const NutritionistValoracionForm = () => {

  // DATOS OBTENIDOS DE LA API
  const [dietas, setDietas] = useState([]);
  const [pacientes, setPacientes] = useState([]);
  const [asignaciones, setAsignaciones] = useState([]);

  // --------------------------------------------------
  // SELECCIONES DEL FORMULARIO
  // --------------------------------------------------

  const [idDieta, setIdDieta] = useState("");
  const [idPaciente, setIdPaciente] = useState("");
  const [idMenuAsignado, setIdMenuAsignado] = useState("");

  // --------------------------------------------------
  // DATOS DE LA VALORACIÓN
  // --------------------------------------------------

  const [puntuacion, setPuntuacion] = useState("");
  const [observaciones, setObservaciones] = useState("");

  // --------------------------------------------------
  // ESTADOS DE CARGA
  // --------------------------------------------------

  const [cargandoDietas, setCargandoDietas] = useState(true);
  const [cargandoPacientes, setCargandoPacientes] = useState(false);
  const [cargandoAsignaciones, setCargandoAsignaciones] = useState(false);
  const [guardando, setGuardando] = useState(false);

  const [mensajeExito, setMensajeExito] = useState("");

  // --------------------------------------------------
  // MANEJO DE ERRORES
  // --------------------------------------------------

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

  // --------------------------------------------------
  // CAMBIOS EN LOS SELECTORES
  // --------------------------------------------------

  const handleCambioDieta = (event) => {
    setIdDieta(event.target.value);

    // Limpia las selecciones dependientes.
    setIdPaciente("");
    setIdMenuAsignado("");

    setPacientes([]);
    setAsignaciones([]);

    setPuntuacion("");
    setObservaciones("");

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

    setPuntuacion("");
    setObservaciones("");

    limpiarErrorAsignaciones();
    limpiarErrorFormulario();

    setMensajeExito("");
  };

  const handleCambioAsignacion = (idAsignacion) => {
    setIdMenuAsignado(String(idAsignacion));

    // Cada nueva asignación comienza con datos de valoración limpios.
    setPuntuacion("");
    setObservaciones("");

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
      manejarErrorFormulario({
        message: "Debes seleccionar una dieta, un paciente y una asignación.",
      });
      return;
    }

    const puntuacionNumerica = Number(puntuacion);

    if (
      !Number.isInteger(puntuacionNumerica) ||
      puntuacionNumerica < 1 ||
      puntuacionNumerica > 100
    ) {
      manejarErrorFormulario({
        message: "La puntuación debe ser un número entero entre 1 y 100.",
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

      setMensajeExito(
        "La valoración se ha registrado correctamente."
      );

      // Limpiamos los datos de la valoración.
      setIdMenuAsignado("");
      setPuntuacion("");
      setObservaciones("");

    } catch (error) {
      manejarErrorFormulario(error);
    } finally {
      setGuardando(false);
    }
  };

  // --------------------------------------------------
  // REINTENTAR CARGA DE PACIENTES
  // --------------------------------------------------

  const reintentarCargaPacientes = async () => {
    if (!idDieta) return;

    try {
      setCargandoPacientes(true);
      limpiarErrorPacientes();

      const resultado = await obtenerPacientesDeDieta(
        Number(idDieta)
      );

      setPacientes(Array.isArray(resultado) ? resultado : []);
    } catch (error) {
      manejarErrorPacientes(error);
    } finally {
      setCargandoPacientes(false);
    }
  };

  // --------------------------------------------------
  // REINTENTAR CARGA DE ASIGNACIONES
  // --------------------------------------------------

  const reintentarCargaAsignaciones = async () => {
    if (!idPaciente || !idDieta) return;

    try {
      setCargandoAsignaciones(true);
      limpiarErrorAsignaciones();

      const resultado = await obtenerMenusAsignados(
        Number(idPaciente),
        {
          id_dieta: Number(idDieta),
        }
      );

      setAsignaciones(
        Array.isArray(resultado) ? resultado : []
      );
    } catch (error) {
      manejarErrorAsignaciones(error);
    } finally {
      setCargandoAsignaciones(false);
    }
  };

  // --------------------------------------------------
  // RENDERIZADO
  // --------------------------------------------------

  return (
    <div className="mx-auto max-w-3xl space-y-6">

      {/* Encabezado */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-content">
            Nueva valoración
          </h1>

          <p className="mt-1 text-sm text-content-secondary">
            Selecciona un paciente y el menú asignado que deseas valorar.
          </p>
        </div>

        <Button
          type="button"
          variant="outline"
          onClick={() => window.history.back()}
          disabled={guardando}
        >
          Cancelar
        </Button>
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
        <div className="space-y-6">

          {/* Selección de dieta y paciente */}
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
                onRetry={reintentarCargaPacientes}
              />

              {idDieta &&
                !cargandoPacientes &&
                pacientes.length === 0 &&
                !errorPacientes && (
                  <p className="text-sm text-content-secondary">
                    Esta dieta no tiene pacientes asociados.
                  </p>
                )}

            </div>
          </section>

          {/* Selección de asignación */}
          {idPaciente && (
            <section className="rounded-xl border border-gray-100 bg-surface p-5 shadow-soft space-y-4">

              <AsignacionSelector
                asignaciones={asignaciones}
                idAsignacionSeleccionada={idMenuAsignado}
                onSeleccionar={handleCambioAsignacion}
                cargando={cargandoAsignaciones}
              />

              <ApiError
                mensaje={errorAsignaciones?.mensaje}
                onRetry={reintentarCargaAsignaciones}
              />

              {!cargandoAsignaciones &&
                asignaciones.length === 0 &&
                !errorAsignaciones && (
                  <p className="text-sm text-content-secondary">
                    Este paciente no tiene menús asignados para la dieta seleccionada.
                  </p>
                )}

            </section>
          )}

          {/* Datos de la valoración */}
          {idMenuAsignado && (
            <section className="rounded-xl border border-gray-100 bg-surface p-5 shadow-soft space-y-5">

              <ValoracionForm
                puntuacion={puntuacion}
                onChangePuntuacion={(event) => {
                  setPuntuacion(event.target.value);
                  limpiarErrorFormulario();
                  setMensajeExito("");
                }}
                observaciones={observaciones}
                onChangeObservaciones={(event) => {
                  setObservaciones(event.target.value);
                  setMensajeExito("");
                }}
                onSubmit={handleSubmit}
                guardando={guardando}
                textoBoton="Registrar valoración"
              />

            </section>
          )}

          {/* Error del registro */}
          <ApiError mensaje={errorFormulario?.mensaje} />

          {/* Confirmación */}
          {mensajeExito && (
            <div
              role="status"
              className="rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-700"
            >
              {mensajeExito}
            </div>
          )}

        </div>
      )}
    </div>
  );
};

export default NutritionistValoracionForm;
