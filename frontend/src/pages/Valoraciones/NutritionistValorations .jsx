import { useNavigate } from "react-router-dom";
import { Button } from "../../components/Button";
import { useCallback, useEffect, useMemo, useState } from "react";

import { useApiError } from "../../hooks/useApiError";

import { obtenerValoraciones } from "../../services/valoracionService";

import {
  obtenerDietasAutorizadas,
  obtenerPacientesDeDieta,
} from "../../services/dietService";

import { Select } from "../../components/Select";
import { ValoracionCard } from "../../components/valoraciones/ValoracionesCard";
import ApiError from "../../components/ApiError";

// Normaliza la respuesta de pacientes para trabajar con una estructura común.
const normalizarPaciente = (paciente) => {
  const datos = paciente?.paciente || paciente;

  return {
    id_usuario: datos?.id_usuario,
    nombre: datos?.nombre || datos?.nombre_completo || "Paciente sin nombre",
  };
};

export const NutritionistValorations = () => {
  const  navigate=useNavigate()
  // Datos principales.
  const [valoraciones, setValoraciones] = useState([]);
  const [dietas, setDietas] = useState([]);

  // Pacientes agrupados por dieta.
  const [pacientesPorDieta, setPacientesPorDieta] = useState({});

  // Filtros.
  const [filtroDieta, setFiltroDieta] = useState("");
  const [filtroPaciente, setFiltroPaciente] = useState("");

  // Estados de carga.
  const [cargando, setCargando] = useState(true);
  const [cargandoValoraciones, setCargandoValoraciones] = useState(false);
  const [cargandoPacientes, setCargandoPacientes] = useState(false);

  // Manejo independiente de errores.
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

  // Carga las dietas, valoraciones y pacientes asociados.
  const cargarDatosIniciales = useCallback(
    async (estaActivo = () => true) => {
      try {
        if (estaActivo()) {
          setCargando(true);
          limpiarErrorCarga();
          limpiarErrorPacientes();
        }

        // Las dietas y las valoraciones son operaciones independientes.
        const [resultadoDietas, resultadoValoraciones] =
          await Promise.allSettled([
            obtenerDietasAutorizadas(),
            obtenerValoraciones(),
          ]);

        if (!estaActivo()) return;

        let dietasData = [];

        // Procesa las dietas.
        if (resultadoDietas.status === "fulfilled") {
          dietasData = Array.isArray(resultadoDietas.value)
            ? resultadoDietas.value
            : [];

          setDietas(dietasData);
        } else {
          manejarErrorCarga(resultadoDietas.reason);
        }

        // Procesa las valoraciones.
        if (resultadoValoraciones.status === "fulfilled") {
          setValoraciones(
            Array.isArray(resultadoValoraciones.value)
              ? resultadoValoraciones.value
              : []
          );
        } else {
          manejarErrorCarga(resultadoValoraciones.reason);
        }

        // Si no se pudieron cargar las dietas, no se pueden
        // consultar los pacientes asociados a ellas.
        if (resultadoDietas.status !== "fulfilled") {
          setPacientesPorDieta({});
          return;
        }

        // Si no hay dietas, tampoco es necesario consultar pacientes.
        if (dietasData.length === 0) {
          setPacientesPorDieta({});
          return;
        }

        setCargandoPacientes(true);

        // Consulta los pacientes de todas las dietas disponibles.
        const resultadosPacientes = await Promise.allSettled(
          dietasData.map((dieta) =>
            obtenerPacientesDeDieta(dieta.id_dieta)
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

          // Elimina pacientes repetidos dentro de cada dieta.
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

        // Informa si alguna consulta de pacientes falló.
        if (huboErrorPacientes) {
          manejarErrorPacientes({
            message: "No se pudieron cargar los pacientes de algunas dietas.",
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

  // Carga inicial.
  useEffect(() => {
    let componenteActivo = true;

    cargarDatosIniciales(() => componenteActivo);

    return () => {
      componenteActivo = false;
    };
  }, [cargarDatosIniciales]);

  // Obtiene todos los pacientes disponibles sin repetirlos.
  const todosLosPacientes = useMemo(() => {
    const pacientesUnicos = new Map();

    Object.values(pacientesPorDieta).forEach((pacientes) => {
      pacientes.forEach((paciente) => {
        pacientesUnicos.set(paciente.id_usuario, paciente);
      });
    });

    return Array.from(pacientesUnicos.values()).sort((a, b) =>
      a.nombre.localeCompare(b.nombre, "es")
    );
  }, [pacientesPorDieta]);

  // Si se selecciona una dieta, muestra solamente sus pacientes.
  const pacientesDisponibles = useMemo(() => {
    if (!filtroDieta) {
      return todosLosPacientes;
    }

    return pacientesPorDieta[filtroDieta] || [];
  }, [filtroDieta, pacientesPorDieta, todosLosPacientes]);

  // Opciones de los selectores.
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
      pacientesDisponibles.map((paciente) => ({
        value: String(paciente.id_usuario),
        label: paciente.nombre,
      })),
    [pacientesDisponibles]
  );

  // Carga las valoraciones aplicando los filtros seleccionados.
  const buscarValoraciones = useCallback(
    async (filtros = {}) => {
      try {
        setCargandoValoraciones(true);
        limpiarErrorBusqueda();

        const resultados = await obtenerValoraciones({
          id_dieta: filtros.id_dieta || undefined,
          id_paciente: filtros.id_paciente || undefined,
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

  // Aplica los filtros.
  const handleBuscar = async (event) => {
    event.preventDefault();

    await buscarValoraciones({
      id_dieta: filtroDieta,
      id_paciente: filtroPaciente,
    });
  };

  // Limpia los filtros y consulta todas las valoraciones.
  const handleLimpiar = async () => {
    setFiltroDieta("");
    setFiltroPaciente("");

    await buscarValoraciones();
  };

  // Comprueba si el paciente seleccionado pertenece a la nueva dieta.
  const handleCambioDieta = (idDieta) => {
    setFiltroDieta(idDieta);

    if (!idDieta) {
      setFiltroPaciente("");
      return;
    }

    const pacientesDeLaDieta =
      pacientesPorDieta[idDieta] || [];

    const pacienteSigueDisponible = pacientesDeLaDieta.some(
      (paciente) =>
        String(paciente.id_usuario) === filtroPaciente
    );

    if (!pacienteSigueDisponible) {
      setFiltroPaciente("");
    }
  };

  if (cargando) {
    return (
      <div className="space-y-4 py-16">
        {errorCarga ? (
          <div className="mx-auto max-w-xl">
            <ApiError
              mensaje={errorCarga.mensaje}
              onRetry={() => cargarDatosIniciales()}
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
    onClick={() => navigate("/nutricionista/valoraciones/nuevo")}
    className="shrink-0"
  >
    <span className="mr-2 text-lg">+</span>
    Agregar valoración
  </Button>
</div>

      {/* Errores de carga */}
      <ApiError
        mensaje={errorCarga?.mensaje}
        onRetry={() => cargarDatosIniciales()}
      />

      <ApiError
        mensaje={errorPacientes?.mensaje}
        onRetry={() => cargarDatosIniciales()}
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

          <Select
            id="filtro-paciente"
            label="Paciente"
            value={filtroPaciente}
            onChange={(event) =>
              setFiltroPaciente(event.target.value)
            }
            options={opcionesPacientes}
            disabled={
              cargandoPacientes || pacientesDisponibles.length === 0
            }
          />
        </div>

        {cargandoPacientes && (
          <p className="mt-2 text-xs text-content-secondary">
            Cargando pacientes...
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
