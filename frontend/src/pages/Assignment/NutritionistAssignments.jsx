
import { useState, useEffect, useCallback, useMemo } from "react";

import {
  obtenerDietasAutorizadas,
  obtenerMisPacientes,
} from "../../services/dietService";

import { obtenerMenusAsignados } from "../../services/asignacionService";

import { useApiError } from "../../hooks/useApiError";
import ApiError from "../../components/ApiError";
import { Select } from "../../components/Select";
import { AsignacionCard } from "../../components/asignaciones/AsignacionCard";

const NutritionistAssignments = () => {
  // Datos
  const [dietas, setDietas] = useState([]);
  const [pacientes, setPacientes] = useState([]);
  const [asignaciones, setAsignaciones] = useState([]);

  // Filtros
  const [idDieta, setIdDieta] = useState("todas");
  const [idPaciente, setIdPaciente] = useState("");

  // Estados de carga
  const [cargandoDietas, setCargandoDietas] = useState(true);
  const [cargandoPacientes, setCargandoPacientes] = useState(true);
  const [cargandoAsignaciones, setCargandoAsignaciones] = useState(false);

  // Identifica qué petición falló para permitir reintentarla.
  const [origenError, setOrigenError] = useState(null);

  // Reintentos
  const [reintentoDietas, setReintentoDietas] = useState(0);
  const [reintentoPacientes, setReintentoPacientes] = useState(0);
  const [reintentoAsignaciones, setReintentoAsignaciones] = useState(0);

  const { error, manejarError, limpiarErrores } = useApiError();

  // Cargar dietas autorizadas para el filtro.
  useEffect(() => {
    let componenteActivo = true;

    const cargarDietas = async () => {
      await Promise.resolve();

      if (!componenteActivo) return;

      try {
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
  }, [reintentoDietas, manejarError]);

  // Cargar todos los pacientes asociados a las dietas autorizadas.
  useEffect(() => {
    let componenteActivo = true;

    const cargarPacientes = async () => {
      await Promise.resolve();

      if (!componenteActivo) return;

      try {
        const datos = await obtenerMisPacientes();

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
  }, [reintentoPacientes, manejarError]);

  // Filtrar pacientes según la dieta seleccionada.
  const pacientesFiltrados = useMemo(() => {
    if (idDieta === "todas") {
      return pacientes;
    }

    return pacientes.filter((paciente) =>
      paciente.ids_dietas.includes(Number(idDieta))
    );
  }, [pacientes, idDieta]);

  // Cargar asignaciones del paciente seleccionado.
  useEffect(() => {
    let componenteActivo = true;

    const cargarAsignaciones = async () => {
      await Promise.resolve();

      if (!componenteActivo) return;

      if (!idPaciente) {
        setAsignaciones([]);
        setCargandoAsignaciones(false);
        return;
      }

      try {
        setCargandoAsignaciones(true);

        // La dieta es opcional.
        const filtros =
          idDieta === "todas"
            ? {}
            : { id_dieta: Number(idDieta) };

        const datos = await obtenerMenusAsignados(
          Number(idPaciente),
          filtros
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
  ]);

  // Cambiar dieta y conservar el paciente si pertenece a ella.
  const handleCambiarDieta = (nuevoIdDieta) => {
    setIdDieta(nuevoIdDieta);
    setAsignaciones([]);
    setCargandoAsignaciones(false);

    if (idPaciente && nuevoIdDieta !== "todas") {
      const pacientePertenece = pacientes.some(
        (paciente) =>
          paciente.id_usuario === Number(idPaciente) &&
          paciente.ids_dietas.includes(Number(nuevoIdDieta))
      );

      if (!pacientePertenece) {
        setIdPaciente("");
      }
    }

    limpiarErrores();
    setOrigenError(null);
  };

  // Cambiar paciente seleccionado.
  const handleCambiarPaciente = (nuevoIdPaciente) => {
    setIdPaciente(nuevoIdPaciente);
    setAsignaciones([]);
    setCargandoAsignaciones(false);

    limpiarErrores();
    setOrigenError(null);
  };

  // Reintentar la petición que produjo el error.
  const handleReintentar = useCallback(() => {
    limpiarErrores();
    setOrigenError(null);

    switch (origenError) {
      case "dietas":
        setCargandoDietas(true);
        setReintentoDietas((actual) => actual + 1);
        break;

      case "pacientes":
        setCargandoPacientes(true);
        setReintentoPacientes((actual) => actual + 1);
        break;

      case "asignaciones":
        setCargandoAsignaciones(true);
        setReintentoAsignaciones((actual) => actual + 1);
        break;

      default:
        break;
    }
  }, [origenError, limpiarErrores]);

  // Opciones de los filtros.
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
      pacientesFiltrados.map((paciente) => ({
        value: String(paciente.id_usuario),
        label: paciente.nombre,
      })),
    [pacientesFiltrados]
  );

  // Renderizado.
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

          <Select
            label="Dieta"
            id="dieta"
            value={idDieta}
            onChange={(e) => handleCambiarDieta(e.target.value)}
            options={opcionesDietas}
            disabled={cargandoDietas}
          />

          <Select
            label="Paciente"
            id="paciente"
            value={idPaciente}
            onChange={(e) => handleCambiarPaciente(e.target.value)}
            options={opcionesPacientes}
            disabled={cargandoPacientes || cargandoDietas}
          />

        </div>

        {cargandoPacientes && (
          <p className="mt-3 text-sm text-text-muted">
            Cargando pacientes de las dietas autorizadas...
          </p>
        )}

        {!cargandoPacientes &&
          !error &&
          pacientesFiltrados.length === 0 && (
            <p className="mt-3 text-sm text-text-muted">
              {idDieta === "todas"
                ? "No hay pacientes asociados a las dietas autorizadas."
                : "No hay pacientes asociados a esta dieta."}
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
                {idDieta === "todas"
                  ? "Este paciente todavía no tiene menús asignados."
                  : "Este paciente todavía no tiene menús asignados para la dieta seleccionada."}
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
      {!idPaciente &&
        !cargandoDietas &&
        !cargandoPacientes &&
        !error && (
          <div className="bg-surface rounded-xl border border-gray-100 p-8 text-center">
            <p className="font-medium text-text-primary">
              Selecciona un paciente para consultar sus asignaciones
            </p>

            <p className="mt-1 text-sm text-text-muted">
              Puedes consultar todas sus asignaciones o filtrarlas por una dieta.
            </p>
          </div>
        )}

    </div>
  );
};

export default NutritionistAssignments;
