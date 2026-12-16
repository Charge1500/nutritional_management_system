
import { useNavigate } from "react-router-dom";
import { useCallback, useEffect, useMemo, useState } from "react";

import { Button } from "../../components/Button";
import { Select } from "../../components/Select";
import ApiError from "../../components/ApiError";
import { ValoracionCard } from "../../components/valoraciones/ValoracionesCard";

import { useApiError } from "../../hooks/useApiError";

import { obtenerValoraciones } from "../../services/valoracionService";

import {
  obtenerDietasAutorizadas,
  obtenerPacientesDeDieta,
} from "../../services/dietService";

// --------------------------------------------------
// Normalizar pacientes
// --------------------------------------------------

const normalizarPaciente = (paciente) => {
  const datos = paciente?.paciente || paciente;

  return {
    id_usuario: datos?.id_usuario,
    nombre:
      datos?.nombre ||
      datos?.nombre_completo ||
      "Paciente sin nombre",
  };
};

export const NutritionistValorations = () => {
  const navigate = useNavigate();

  // --------------------------------------------------
  // Datos
  // --------------------------------------------------

  const [valoraciones, setValoraciones] = useState([]);
  const [dietas, setDietas] = useState([]);
  const [pacientesPorDieta, setPacientesPorDieta] = useState({});

  // --------------------------------------------------
  // Filtros
  // --------------------------------------------------

  // "todas" significa que no se aplica filtro por dieta.
  const [filtroDieta, setFiltroDieta] = useState("todas");
  const [filtroPaciente, setFiltroPaciente] = useState("");

  // --------------------------------------------------
  // Estados de carga
  // --------------------------------------------------

  const [cargando, setCargando] = useState(true);
  const [cargandoValoraciones, setCargandoValoraciones] = useState(false);
  const [cargandoPacientes, setCargandoPacientes] = useState(false);

  // --------------------------------------------------
  // Manejo de errores
  // --------------------------------------------------

  const {
    error: errorCarga,
    manejarError: manejarErrorCarga,
    limpiarErrores: limpiarErrorCarga,
  } = useApiError();

  const {
    error: errorPacientes,
    manejarError: manejarErrorPacientes,
    limpiarErrores: limpiarErrorPacientes,
  } = useApiError();

  const {
    error: errorBusqueda,
    manejarError: manejarErrorBusqueda,
    limpiarErrores: limpiarErrorBusqueda,
  } = useApiError();

  // --------------------------------------------------
  // Reintentos
  // --------------------------------------------------

  const [reintentoInicial, setReintentoInicial] = useState(0);

  // --------------------------------------------------
  // Cargar datos iniciales
  // --------------------------------------------------

  const cargarDatosIniciales = useCallback(
    async (estaActivo = () => true) => {
      try {
        if (estaActivo()) {
          setCargando(true);
          limpiarErrorCarga();
          limpiarErrorPacientes();
        }

        // Consultar dietas y valoraciones en paralelo.
        const [resultadoDietas, resultadoValoraciones] =
          await Promise.allSettled([
            obtenerDietasAutorizadas(),
            obtenerValoraciones(),
          ]);

        if (!estaActivo()) return;

        let dietasData = [];

        // Procesar dietas.
        if (resultadoDietas.status === "fulfilled") {
          dietasData = Array.isArray(resultadoDietas.value)
            ? resultadoDietas.value
            : [];

          setDietas(dietasData);
        } else {
          manejarErrorCarga(resultadoDietas.reason);
        }

        // Procesar valoraciones.
        if (resultadoValoraciones.status === "fulfilled") {
          setValoraciones(
            Array.isArray(resultadoValoraciones.value)
              ? resultadoValoraciones.value
              : []
          );
        } else {
          manejarErrorCarga(resultadoValoraciones.reason);
        }

        // Si falla la consulta de dietas, no podemos cargar pacientes.
        if (resultadoDietas.status !== "fulfilled") {
          setPacientesPorDieta({});
          return;
        }

        if (dietasData.length === 0) {
          setPacientesPorDieta({});
          return;
        }

        setCargandoPacientes(true);

        // Consultar pacientes de todas las dietas autorizadas.
        const resultadosPacientes = await Promise.allSettled(
          dietasData.map((dieta) =>
            obtenerPacientesDeDieta(Number(dieta.id_dieta))
          )
        );

        if (!estaActivo()) return;

        const pacientesAgrupados = {};
        let huboErrorPacientes = false;

        resultadosPacientes.forEach((resultado, index) => {
          const idDieta = String(dietasData[index].id_dieta);

          if (resultado.status === "rejected") {
            huboErrorPacientes = true;
            pacientesAgrupados[idDieta] = [];
            return;
          }

          const pacientes = Array.isArray(resultado.value)
            ? resultado.value.map(normalizarPaciente)
            : [];

          // Evitar pacientes repetidos dentro de una dieta.
          const pacientesUnicos = new Map();

          pacientes.forEach((paciente) => {
            if (paciente.id_usuario != null) {
              pacientesUnicos.set(
                paciente.id_usuario,
                paciente
              );
            }
          });

          pacientesAgrupados[idDieta] = Array.from(
            pacientesUnicos.values()
          );
        });

        setPacientesPorDieta(pacientesAgrupados);

        if (huboErrorPacientes) {
          manejarErrorPacientes({
            message:
              "No se pudieron cargar los pacientes de algunas dietas.",
          });
        }
      } finally {
        if (estaActivo()) {
          setCargando(false);
          setCargandoPacientes(false);
        }
      }
    },
    [
      manejarErrorCarga,
      manejarErrorPacientes,
      limpiarErrorCarga,
      limpiarErrorPacientes,
    ]
  );

  // --------------------------------------------------
  // Efecto de carga inicial
  // --------------------------------------------------

  useEffect(() => {
    let componenteActivo = true;

    const iniciarCarga = async () => {
      // Evita las actualizaciones síncronas de estado
      // directamente al ejecutar el efecto.
      await Promise.resolve();

      if (!componenteActivo) return;

      await cargarDatosIniciales(() => componenteActivo);
    };

    iniciarCarga();

    return () => {
      componenteActivo = false;
    };
  }, [cargarDatosIniciales, reintentoInicial]);

  // --------------------------------------------------
  // Obtener todos los pacientes sin duplicados
  // --------------------------------------------------

  const todosLosPacientes = useMemo(() => {
    const pacientesUnicos = new Map();

    Object.values(pacientesPorDieta).forEach((pacientes) => {
      pacientes.forEach((paciente) => {
        if (paciente.id_usuario != null) {
          pacientesUnicos.set(
            paciente.id_usuario,
            paciente
          );
        }
      });
    });

    return Array.from(pacientesUnicos.values()).sort(
      (a, b) => a.nombre.localeCompare(b.nombre, "es")
    );
  }, [pacientesPorDieta]);

  // --------------------------------------------------
  // Filtrar pacientes por dieta
  // --------------------------------------------------

  const pacientesDisponibles = useMemo(() => {
    if (filtroDieta === "todas") {
      return todosLosPacientes;
    }

    return pacientesPorDieta[filtroDieta] || [];
  }, [filtroDieta, pacientesPorDieta, todosLosPacientes]);

  // --------------------------------------------------
  // Opciones de los selectores
  // --------------------------------------------------

  const opcionesDietas = useMemo(
    () => [
      {
        value: "todas",
        label: "Todas las dietas",
      },
      ...dietas.map((dieta) => ({
        value: String(dieta.id_dieta),
        label: dieta.nombre_dieta,
      })),
    ],
    [dietas]
  );

  const opcionesPacientes = useMemo(
    () =>
      pacientesDisponibles.map((paciente) => ({
        value: String(paciente.id_usuario),
        label: paciente.nombre,
      })),
    [pacientesDisponibles]
  );

  // --------------------------------------------------
  // Buscar valoraciones
  // --------------------------------------------------

  const buscarValoraciones = useCallback(
    async (filtros = {}) => {
      try {
        setCargandoValoraciones(true);
        limpiarErrorBusqueda();

        const resultados = await obtenerValoraciones({
          id_dieta:
            filtros.id_dieta && filtros.id_dieta !== "todas"
              ? Number(filtros.id_dieta)
              : undefined,

          id_paciente: filtros.id_paciente
            ? Number(filtros.id_paciente)
            : undefined,
        });

        setValoraciones(
          Array.isArray(resultados) ? resultados : []
        );
      } catch (err) {
        manejarErrorBusqueda(err);
      } finally {
        setCargandoValoraciones(false);
      }
    },
    [manejarErrorBusqueda, limpiarErrorBusqueda]
  );

  // --------------------------------------------------
  // Aplicar filtros
  // --------------------------------------------------

  const handleBuscar = async (event) => {
    event.preventDefault();

    await buscarValoraciones({
      id_dieta: filtroDieta,
      id_paciente: filtroPaciente,
    });
  };

  // --------------------------------------------------
  // Limpiar filtros
  // --------------------------------------------------

  const handleLimpiar = async () => {
    setFiltroDieta("todas");
    setFiltroPaciente("");

    await buscarValoraciones();
  };

  // --------------------------------------------------
  // Cambiar dieta
  // --------------------------------------------------

  const handleCambioDieta = (nuevoIdDieta) => {
    setFiltroDieta(nuevoIdDieta);

    // Si se seleccionan todas las dietas,
    // conservamos el paciente seleccionado.
    if (nuevoIdDieta === "todas") {
      return;
    }

    // Comprobar si el paciente pertenece a la nueva dieta.
    const pacientesDeLaDieta =
      pacientesPorDieta[nuevoIdDieta] || [];

    const pacienteSigueDisponible = pacientesDeLaDieta.some(
      (paciente) =>
        String(paciente.id_usuario) === filtroPaciente
    );

    if (!pacienteSigueDisponible) {
      setFiltroPaciente("");
    }
  };

  // --------------------------------------------------
  // Estado de carga inicial
  // --------------------------------------------------

  if (cargando) {
    return (
      <div className="space-y-4 py-16">
        {errorCarga ? (
          <div className="mx-auto max-w-xl">
            <ApiError
              mensaje={errorCarga.mensaje}
              onRetry={() =>
                setReintentoInicial((actual) => actual + 1)
              }
            />
          </div>
        ) : (
          <div className="flex items-center justify-center">
            <div className="text-center">
              <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-health-500 border-t-transparent" />
              <p className="mt-3 text-sm text-content-secondary">
                Cargando valoraciones...
              </p>
            </div>
          </div>
        )}
      </div>
    );
  }

  // --------------------------------------------------
  // Renderizado
  // --------------------------------------------------

  return (
    <div className="space-y-6">

      {/* Encabezado */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-content">
            Valoraciones
          </h1>

          <p className="mt-1 text-content-secondary">
            Consulta y revisa las valoraciones realizadas a los pacientes.
          </p>
        </div>

        <Button
          onClick={() =>
            navigate("/nutricionista/valoraciones/nuevo")
          }
          className="shrink-0"
        >
          <span className="mr-2 text-lg">+</span>
          Agregar valoración
        </Button>
      </div>

      {/* Errores de carga */}
      <ApiError
        mensaje={errorCarga?.mensaje}
        onRetry={() =>
          setReintentoInicial((actual) => actual + 1)
        }
      />

      <ApiError
        mensaje={errorPacientes?.mensaje}
        onRetry={() =>
          setReintentoInicial((actual) => actual + 1)
        }
      />

      {/* Filtros */}
      <form
        onSubmit={handleBuscar}
        className="rounded-xl border border-gray-100 bg-surface p-5 shadow-soft"
      >
        <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-base font-semibold text-content">
            Filtrar valoraciones
          </h2>

          <span className="text-xs text-content-secondary">
            Puedes combinar ambos filtros.
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">

          {/* Filtro de dieta */}
          <Select
            id="filtro-dieta"
            label="Dieta"
            value={filtroDieta}
            onChange={(event) =>
              handleCambioDieta(event.target.value)
            }
            options={opcionesDietas}
            disabled={dietas.length === 0}
          />

          {/* Filtro de paciente */}
          <Select
            id="filtro-paciente"
            label="Paciente"
            value={filtroPaciente}
            onChange={(event) =>
              setFiltroPaciente(event.target.value)
            }
            options={opcionesPacientes}
            disabled={
              cargandoPacientes ||
              pacientesDisponibles.length === 0
            }
          />

        </div>

        {cargandoPacientes && (
          <p className="mt-2 text-xs text-content-secondary">
            Cargando pacientes...
          </p>
        )}

        {!cargandoPacientes &&
          pacientesDisponibles.length === 0 &&
          !errorPacientes && (
            <p className="mt-2 text-xs text-content-secondary">
              No hay pacientes disponibles para las dietas seleccionadas.
            </p>
          )}

        <div className="mt-5 flex flex-col-reverse justify-end gap-3 sm:flex-row">
          <button
            type="button"
            onClick={handleLimpiar}
            disabled={cargandoValoraciones}
            className="rounded-lg border border-gray-300 px-4 py-2 text-content-secondary transition-colors hover:bg-gray-50 disabled:opacity-50"
          >
            Limpiar filtros
          </button>

          <button
            type="submit"
            disabled={cargandoValoraciones}
            className="rounded-lg bg-health-600 px-5 py-2 font-medium text-white transition-colors hover:bg-health-700 disabled:opacity-50"
          >
            {cargandoValoraciones ? "Buscando..." : "Buscar"}
          </button>
        </div>
      </form>

      {/* Error de búsqueda */}
      <ApiError
        mensaje={errorBusqueda?.mensaje}
        onRetry={() =>
          buscarValoraciones({
            id_dieta: filtroDieta,
            id_paciente: filtroPaciente,
          })
        }
      />

      {/* Resultados */}
      <section className="space-y-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-lg font-semibold text-content">
            Resultados
          </h2>

          <span className="text-sm text-content-secondary">
            {valoraciones.length}{" "}
            {valoraciones.length === 1
              ? "valoración encontrada"
              : "valoraciones encontradas"}
          </span>
        </div>

        {cargandoValoraciones ? (
          <div className="py-10 text-center">
            <div className="mx-auto h-8 w-8 animate-spin rounded-full border-4 border-health-500 border-t-transparent" />
            <p className="mt-3 text-sm text-content-secondary">
              Buscando valoraciones...
            </p>
          </div>
        ) : valoraciones.length === 0 ? (
          <div className="rounded-xl border border-gray-100 bg-surface p-10 text-center">
            <p className="font-medium text-content">
              No se encontraron valoraciones.
            </p>

            <p className="mt-2 text-sm text-content-secondary">
              Prueba cambiando los filtros o limpiándolos para consultar
              todas las valoraciones disponibles.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4">
            {valoraciones.map((valoracion) => (
              <ValoracionCard
                key={valoracion.id_valoracion}
                valoracion={valoracion}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
};

export default NutritionistValorations;
