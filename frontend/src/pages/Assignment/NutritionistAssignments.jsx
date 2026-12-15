
import { useState, useEffect, useCallback } from "react";


import {
  obtenerDietasAutorizadas,
  obtenerPacientesDeDieta,
} from "../../services/dietService";

import {
  obtenerMenusAsignados,
} from "../../services/asignacionService";

import { useApiError } from "../../hooks/useApiError";
import ApiError from "../../components/ApiError";
import { AsignacionCard } from "../../components/asignaciones/AsignacionCard";

const NutritionistAssignments = () => {
 

  // Datos
  const [dietas, setDietas] = useState([]);
  const [pacientes, setPacientes] = useState([]);
  const [asignaciones, setAsignaciones] = useState([]);

  // Filtros
  const [idDieta, setIdDieta] = useState("");
  const [idPaciente, setIdPaciente] = useState("");

  // Cargas independientes
  const [cargandoDietas, setCargandoDietas] = useState(true);
  const [cargandoPacientes, setCargandoPacientes] = useState(false);
  const [cargandoAsignaciones, setCargandoAsignaciones] = useState(false);

  // Permite saber qué petición falló para reintentarla.
  const [origenError, setOrigenError] = useState(null);

  // Reintentos independientes
  const [reintentoDietas, setReintentoDietas] = useState(0);
  const [reintentoPacientes, setReintentoPacientes] = useState(0);
  const [reintentoAsignaciones, setReintentoAsignaciones] = useState(0);

  const {
    error,
    manejarError,
    limpiarErrores,
  } = useApiError();

  // --------------------------------------------------
  // Cargar dietas autorizadas
  // --------------------------------------------------

  useEffect(() => {
    let componenteActivo = true;

    const cargarDietas = async () => {
      try {
        setCargandoDietas(true);
        limpiarErrores();
        setOrigenError(null);

        const datos = await obtenerDietasAutorizadas();

        if (componenteActivo) {
          setDietas(datos);
        }
      } catch (err) {
        const errorNormalizado = manejarError(err);

        if (
          componenteActivo &&
          errorNormalizado.tipo !== "cancelacion"
        ) {
          setOrigenError("dietas");
        }
      } finally {
        if (componenteActivo) {
          setCargandoDietas(false);
        }
      }
    };

    cargarDietas();

    return () => {
      componenteActivo = false;
    };
  }, [reintentoDietas, manejarError, limpiarErrores]);

  // --------------------------------------------------
  // Cargar pacientes de la dieta seleccionada
  // --------------------------------------------------

  useEffect(() => {
    let componenteActivo = true;

    const cargarPacientes = async () => {
      if (!idDieta) {
        setPacientes([]);
        return;
      }

      try {
        setCargandoPacientes(true);
        limpiarErrores();
        setOrigenError(null);

        const datos = await obtenerPacientesDeDieta(
          Number(idDieta)
        );

        if (componenteActivo) {
          setPacientes(datos);
        }
      } catch (err) {
        const errorNormalizado = manejarError(err);

        if (
          componenteActivo &&
          errorNormalizado.tipo !== "cancelacion"
        ) {
          setOrigenError("pacientes");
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
    reintentoPacientes,
    manejarError,
    limpiarErrores,
  ]);

  // --------------------------------------------------
  // Cargar asignaciones del paciente y dieta
  // --------------------------------------------------

  useEffect(() => {
    let componenteActivo = true;

    const cargarAsignaciones = async () => {
      if (!idPaciente || !idDieta) {
        setAsignaciones([]);
        return;
      }

      try {
        setCargandoAsignaciones(true);
        limpiarErrores();
        setOrigenError(null);

        const datos = await obtenerMenusAsignados(
          Number(idPaciente),
          {
            id_dieta: Number(idDieta),
          }
        );

        if (componenteActivo) {
          setAsignaciones(datos);
        }
      } catch (err) {
        const errorNormalizado = manejarError(err);

        if (
          componenteActivo &&
          errorNormalizado.tipo !== "cancelacion"
        ) {
          setOrigenError("asignaciones");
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
    reintentoAsignaciones,
    manejarError,
    limpiarErrores,
  ]);

  // --------------------------------------------------
  // Cambiar filtros
  // --------------------------------------------------

  const handleCambiarDieta = (nuevoIdDieta) => {
    setIdDieta(nuevoIdDieta);

    // Al cambiar la dieta, el paciente anterior deja de ser válido.
    setIdPaciente("");
    setPacientes([]);
    setAsignaciones([]);

    limpiarErrores();
    setOrigenError(null);
  };

  const handleCambiarPaciente = (nuevoIdPaciente) => {
    setIdPaciente(nuevoIdPaciente);
    setAsignaciones([]);

    limpiarErrores();
    setOrigenError(null);
  };

  // --------------------------------------------------
  // Reintentar petición fallida
  // --------------------------------------------------

  const handleReintentar = useCallback(() => {
    limpiarErrores();

    switch (origenError) {
      case "dietas":
        setReintentoDietas((actual) => actual + 1);
        break;

      case "pacientes":
        setReintentoPacientes((actual) => actual + 1);
        break;

      case "asignaciones":
        setReintentoAsignaciones((actual) => actual + 1);
        break;

      default:
        break;
    }
  }, [origenError, limpiarErrores]);

  // --------------------------------------------------
  // Renderizado
  // --------------------------------------------------

  return (
    <div className="space-y-6">

      {/* Encabezado */}
      <div>
        <h1 className="text-2xl font-bold text-text-primary">
          Asignaciones de menús
        </h1>

        <p className="mt-1 text-sm text-text-muted">
          Consulta los menús asignados a los pacientes.
        </p>
      </div>

      {/* Filtros */}
      <div className="bg-surface rounded-xl border border-gray-100 shadow-soft p-6">
        <h2 className="text-base font-semibold text-text-primary mb-4">
          Filtrar asignaciones
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">

          {/* Filtro de dieta */}
          <div>
            <label
              htmlFor="dieta"
              className="block text-sm font-medium text-text-primary mb-2"
            >
              Dieta
            </label>

            <select
              id="dieta"
              value={idDieta}
              onChange={(e) => handleCambiarDieta(e.target.value)}
              disabled={cargandoDietas}
              className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-text-primary focus:outline-none focus:ring-2 focus:ring-health-500 disabled:opacity-50"
            >
              <option value="">
                {cargandoDietas
                  ? "Cargando dietas..."
                  : "Selecciona una dieta"}
              </option>

              {dietas.map((dieta) => (
                <option
                  key={dieta.id_dieta}
                  value={dieta.id_dieta}
                >
                  {dieta.nombre_dieta}
                </option>
              ))}
            </select>
          </div>

          {/* Filtro de paciente */}
          <div>
            <label
              htmlFor="paciente"
              className="block text-sm font-medium text-text-primary mb-2"
            >
              Paciente
            </label>

            <select
              id="paciente"
              value={idPaciente}
              onChange={(e) => handleCambiarPaciente(e.target.value)}
              disabled={!idDieta || cargandoPacientes}
              className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-text-primary focus:outline-none focus:ring-2 focus:ring-health-500 disabled:opacity-50"
            >
              <option value="">
                {!idDieta
                  ? "Selecciona primero una dieta"
                  : cargandoPacientes
                    ? "Cargando pacientes..."
                    : "Selecciona un paciente"}
              </option>

              {pacientes.map((paciente) => (
                <option
                  key={paciente.id_usuario}
                  value={paciente.id_usuario}
                >
                  {paciente.nombre}
                </option>
              ))}
            </select>
          </div>

        </div>

        {idDieta && !cargandoPacientes && pacientes.length === 0 && !error && (
          <p className="mt-3 text-sm text-text-muted">
            No hay pacientes asociados a esta dieta.
          </p>
        )}
      </div>

      {/* Error de API */}
      {error && (
        <ApiError
          mensaje={error.mensaje}
          onRetry={handleReintentar}
        />
      )}

      {/* Resultados */}
      {idPaciente && (
        <section className="space-y-4">

          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-semibold text-text-primary">
                Asignaciones
              </h2>

              <p className="text-sm text-text-muted">
                {cargandoAsignaciones
                  ? "Consultando asignaciones..."
                  : `${asignaciones.length} ${
                      asignaciones.length === 1
                        ? "asignación encontrada"
                        : "asignaciones encontradas"
                    }`}
              </p>
            </div>
          </div>

          {cargandoAsignaciones ? (
            <div className="flex justify-center py-12">
              <p className="text-sm text-text-muted">
                Cargando asignaciones...
              </p>
            </div>
          ) : error && origenError === "asignaciones" ? (
            null
          ) : asignaciones.length === 0 ? (
            <div className="bg-surface rounded-xl border border-gray-100 p-8 text-center">
              <p className="font-medium text-text-primary">
                No hay asignaciones disponibles
              </p>

              <p className="mt-1 text-sm text-text-muted">
                Este paciente todavía no tiene menús asignados para la dieta seleccionada.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {asignaciones.map((asignacion) => (
                <AsignacionCard
                  key={asignacion.id_menu_asignado}
                  asignacion={asignacion}
                />
              ))}
            </div>
          )}

        </section>
      )}

      {/* Estado inicial */}
      {!idDieta && !cargandoDietas && !error && (
        <div className="bg-surface rounded-xl border border-gray-100 p-8 text-center">
          <p className="font-medium text-text-primary">
            Selecciona una dieta para comenzar
          </p>

          <p className="mt-1 text-sm text-text-muted">
            Después podrás elegir un paciente y consultar sus asignaciones.
          </p>
        </div>
      )}

    </div>
  );
};

export default NutritionistAssignments;
