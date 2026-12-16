import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import { useAuth } from "../../hooks/useAuth";
import { useApiError } from "../../hooks/useApiError";

import {
  obtenerAsignacionesDetalladas,
} from "../../services/facades/patientFacade";

import { Card } from "../../components/Card";
import { Button } from "../../components/Button";
import ApiError from "../../components/ApiError";

import { formatearFecha } from "../../utils/dateUtils";

// Etiquetas de los tipos de preparación.
const TIPOS_PREPARACION = {
  entrante: "Entrante",
  plato_fuerte: "Plato fuerte",
  postre: "Postre",
  bebida: "Bebida",
};

// Obtiene el consumo más reciente de cada alimento.
const obtenerAlimentosConConsumo = (asignacion) => {
  const alimentos = asignacion.alimentos ?? [];

  const consumos = [...(asignacion.consumos ?? [])].sort(
    (a, b) =>
      new Date(b.fecha_hora) - new Date(a.fecha_hora) ||
      Number(b.id_consumo) - Number(a.id_consumo)
  );

  return alimentos.map((alimento) => {
    const consumo = consumos.find(
      (registro) =>
        Number(registro.id_alimento) ===
        Number(alimento.id_alimento)
    );

    return {
      ...alimento,
      resultado: consumo?.resultado ?? null,
      fechaConsumo: consumo?.fecha_hora ?? null,
    };
  });
};

// Determina el estado del registro de consumo del menú.
const obtenerEstadoAsignacion = (alimentos) => {
  const registrados = alimentos.filter(
    (alimento) =>
      ["aceptado", "rechazado"].includes(alimento.resultado)
  ).length;

  const rechazados = alimentos.filter(
    (alimento) => alimento.resultado === "rechazado"
  ).length;

  const total = alimentos.length;

  if (registrados === 0) {
    return {
      texto: "Pendiente",
      color: "bg-yellow-100 text-yellow-700",
    };
  }

  if (rechazados > 0) {
    return {
      texto: "Con rechazos",
      color: "bg-red-100 text-red-700",
    };
  }

  if (registrados === total) {
    return {
      texto: "Aceptado",
      color: "bg-green-100 text-green-700",
    };
  }

  return {
    texto: "En progreso",
    color: "bg-blue-100 text-blue-700",
  };
};

// Muestra el resultado individual de un alimento.
const EstadoConsumo = ({ resultado }) => {
  if (resultado === "aceptado") {
    return (
      <span className="rounded-full bg-green-100 px-3 py-1 text-xs font-medium text-green-700">
        Aceptado
      </span>
    );
  }

  if (resultado === "rechazado") {
    return (
      <span className="rounded-full bg-red-100 px-3 py-1 text-xs font-medium text-red-700">
        Rechazado
      </span>
    );
  }

  return (
    <span className="rounded-full bg-yellow-100 px-3 py-1 text-xs font-medium text-yellow-700">
      Pendiente
    </span>
  );
};

export const MisMenus = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const idPaciente = user?.id_usuario;

  // Datos reales obtenidos desde el backend.
  const [asignaciones, setAsignaciones] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [intentoCarga, setIntentoCarga] = useState(0);

  // Identificador de la asignación expandida.
  const [expandedMenuId, setExpandedMenuId] = useState(null);

  // Filtro por dieta.
  const [filtroDieta, setFiltroDieta] = useState("");

  // Manejo centralizado de errores.
  const {
    error,
    manejarError,
    limpiarErrores,
  } = useApiError();

  // Carga los menús asignados al paciente.
  useEffect(() => {
    if (!idPaciente) return;

    let activo = true;

    const cargarAsignaciones = async () => {
      try {
        setCargando(true);
        limpiarErrores();
        setAsignaciones([]);
        setExpandedMenuId(null);
        setFiltroDieta("");

        const datos = await obtenerAsignacionesDetalladas(
          idPaciente
        );

        if (activo) {
          setAsignaciones(datos);
        }
      } catch (err) {
        if (activo) {
          manejarError(err);
        }
      } finally {
        if (activo) {
          setCargando(false);
        }
      }
    };

    cargarAsignaciones();

    return () => {
      activo = false;
    };
  }, [
    idPaciente,
    intentoCarga,
    manejarError,
    limpiarErrores,
  ]);

  // Actualiza los datos o reintenta una petición.
  const actualizarAsignaciones = () => {
    setIntentoCarga((anterior) => anterior + 1);
  };

  // Expande o colapsa el detalle de una asignación.
  const toggleExpanded = (idAsignacion) => {
    setExpandedMenuId((actual) =>
      actual === idAsignacion ? null : idAsignacion
    );
  };

  // Comprueba que exista un usuario autenticado.
  if (!user) {
    return (
      <Card>
        <p className="text-sm text-content-muted">
          No se encontró el usuario.
        </p>
      </Card>
    );
  }

  // Obtiene las dietas presentes en las asignaciones.
  const dietasDisponibles = Array.from(
    new Map(
      asignaciones
        .filter((asignacion) => asignacion.dieta)
        .map((asignacion) => [
          asignacion.dieta.id_dieta,
          asignacion.dieta,
        ])
    ).values()
  ).sort((a, b) =>
    a.nombre_dieta.localeCompare(b.nombre_dieta, "es")
  );

  // Aplica el filtro por dieta.
  const asignacionesFiltradas = asignaciones.filter(
    (asignacion) =>
      !filtroDieta ||
      String(asignacion.dieta?.id_dieta) === filtroDieta
  );

  // Calcula las estadísticas del listado completo.
  const totalEvaluados = asignaciones.filter((asignacion) => {
    const alimentos = obtenerAlimentosConConsumo(asignacion);

    return (
      alimentos.length > 0 &&
      alimentos.every((alimento) =>
        ["aceptado", "rechazado"].includes(alimento.resultado)
      )
    );
  }).length;

  const totalPendientes =
    asignaciones.length - totalEvaluados;

  return (
    <section className="mx-auto max-w-7xl space-y-6">

      {/* Cabecera */}
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-content">
            Mis menús
          </h1>

          <p className="mt-1 text-sm text-content-muted">
            Consulta el detalle de los menús que te fueron
            asignados.
          </p>
        </div>

        <Button
          variant="outline"
          onClick={actualizarAsignaciones}
          disabled={cargando}
        >
          Actualizar listado
        </Button>
      </header>

      {/* Estados de carga y error */}
      {cargando ? (
        <Card className="py-10 text-center">
          <p className="text-sm text-content-muted">
            Cargando menús asignados...
          </p>
        </Card>
      ) : error ? (
        <ApiError
          mensaje={error.mensaje}
          onRetry={actualizarAsignaciones}
        />
      ) : (
        <>
          {/* Resumen de asignaciones */}
          <section
            aria-label="Resumen de menús"
            className="grid grid-cols-1 gap-4 sm:grid-cols-3"
          >
            <Card className="space-y-2">
              <p className="text-sm text-content-muted">
                Menús asignados
              </p>

              <p className="text-3xl font-bold text-content">
                {asignaciones.length}
              </p>

              <p className="text-xs text-content-muted">
                Total de menús recibidos
              </p>
            </Card>

            <Card className="space-y-2">
              <p className="text-sm text-content-muted">
                Menús evaluados
              </p>

              <p className="text-3xl font-bold text-health-600">
                {totalEvaluados}
              </p>

              <p className="text-xs text-content-muted">
                Todos sus alimentos tienen consumo registrado
              </p>
            </Card>

            <Card className="space-y-2">
              <p className="text-sm text-content-muted">
                Menús pendientes
              </p>

              <p className="text-3xl font-bold text-yellow-600">
                {totalPendientes}
              </p>

              <p className="text-xs text-content-muted">
                Con registros de consumo pendientes
              </p>
            </Card>
          </section>

          {/* Filtros */}
          {asignaciones.length > 0 && (
            <Card className="space-y-4">
              <h2 className="text-base font-semibold text-content">
                Filtros de búsqueda
              </h2>

              <div className="flex flex-wrap items-end gap-4">
                <div className="w-full max-w-sm">
                  <label
                    htmlFor="filtro-dieta"
                    className="mb-1 block text-sm font-medium text-content"
                  >
                    Dieta
                  </label>

                  <select
                    id="filtro-dieta"
                    value={filtroDieta}
                    onChange={(event) => {
                      setFiltroDieta(event.target.value);
                      setExpandedMenuId(null);
                    }}
                    className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-content focus:border-health-500 focus:outline-none focus:ring-1 focus:ring-health-500"
                  >
                    <option value="">
                      Todas las dietas
                    </option>

                    {dietasDisponibles.map((dieta) => (
                      <option
                        key={dieta.id_dieta}
                        value={String(dieta.id_dieta)}
                      >
                        {dieta.nombre_dieta}
                      </option>
                    ))}
                  </select>
                </div>

                <Button
                  variant="outline"
                  onClick={() => {
                    setFiltroDieta("");
                    setExpandedMenuId(null);
                  }}
                >
                  Limpiar filtros
                </Button>
              </div>

              <p className="text-sm text-content-muted">
                {asignacionesFiltradas.length} de{" "}
                {asignaciones.length} menús encontrados.
              </p>
            </Card>
          )}

          {/* Listado de menús */}
          {asignaciones.length === 0 ? (
            <Card className="py-10 text-center">
              <p className="text-sm text-content-muted">
                Todavía no tienes menús asignados.
              </p>
            </Card>
          ) : asignacionesFiltradas.length === 0 ? (
            <Card className="py-10 text-center">
              <p className="text-sm text-content-muted">
                No se encontraron menús para la dieta
                seleccionada.
              </p>
            </Card>
          ) : (
            <div className="space-y-4">
              {asignacionesFiltradas.map((asignacion) => {
                const {
                  id_menu_asignado,
                  menu,
                  dieta,
                  fecha_asignacion,
                } = asignacion;

                const alimentos =
                  obtenerAlimentosConConsumo(asignacion);

                const estado =
                  obtenerEstadoAsignacion(alimentos);

                const isExpanded =
                  expandedMenuId === id_menu_asignado;

                const totalAlimentos = alimentos.length;

                const totalAceptados = alimentos.filter(
                  (alimento) =>
                    alimento.resultado === "aceptado"
                ).length;

                const totalRechazados = alimentos.filter(
                  (alimento) =>
                    alimento.resultado === "rechazado"
                ).length;

                const totalRegistrados =
                  totalAceptados + totalRechazados;

                const alimentosPendientes =
                  totalAlimentos - totalRegistrados;

                const todosRegistrados =
                  totalAlimentos > 0 &&
                  totalRegistrados === totalAlimentos;

                const progreso =
                  totalAlimentos > 0
                    ? (totalRegistrados / totalAlimentos) * 100
                    : 0;

                return (
                  <Card
                    key={id_menu_asignado}
                    className="space-y-4"
                  >
                    {/* Cabecera de la asignación */}
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <h2 className="text-lg font-semibold text-content">
                          {menu?.nombre_menu ??
                            "Menú no encontrado"}
                        </h2>

                        {dieta && (
                          <p className="mt-1 text-sm text-content-muted">
                            Dieta: {dieta.nombre_dieta} —{" "}
                            {dieta.programa}
                          </p>
                        )}

                        <p className="mt-1 text-sm text-content-muted">
                          Asignado el{" "}
                          {formatearFecha(
                            fecha_asignacion?.length === 10
                              ? `${fecha_asignacion}T00:00:00`
                              : fecha_asignacion
                          )}
                        </p>

                        <p className="mt-1 text-xs text-content-muted">
                          Asignación #{id_menu_asignado}
                        </p>
                      </div>

                      <span
                        className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium ${estado.color}`}
                      >
                        {estado.texto}
                      </span>
                    </div>

                    {/* Progreso del registro */}
                    <div>
                      <div className="flex justify-between text-sm text-content-muted">
                        <span>Progreso del registro</span>

                        <span>
                          {totalRegistrados}/{totalAlimentos}
                        </span>
                      </div>

                      <div
                        role="progressbar"
                        aria-label="Progreso del registro de consumo"
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-valuenow={Math.round(progreso)}
                        className="mt-2 h-2 overflow-hidden rounded-full bg-gray-100"
                      >
                        <div
                          className="h-full rounded-full bg-health-500 transition-all"
                          style={{ width: `${progreso}%` }}
                        />
                      </div>

                      <div className="mt-2 flex flex-wrap gap-4 text-xs">
                        <span className="text-green-700">
                          {totalAceptados} aceptados
                        </span>

                        <span className="text-red-700">
                          {totalRechazados} rechazados
                        </span>

                        <span className="text-yellow-700">
                          {alimentosPendientes} pendientes
                        </span>
                      </div>
                    </div>

                    {/* Acciones */}
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <button
                        type="button"
                        aria-expanded={isExpanded}
                        onClick={() =>
                          toggleExpanded(id_menu_asignado)
                        }
                        className="text-sm font-medium text-health-600 transition-colors hover:text-health-700"
                      >
                        {isExpanded
                          ? "Ocultar detalle ▲"
                          : "Ver detalle ▼"}
                      </button>

                      <Button
                        variant="health"
                        disabled={totalAlimentos === 0}
                        onClick={() =>
                          navigate(
                            `/paciente/consumo?idAsignacion=${id_menu_asignado}`
                          )
                        }
                      >
                        {todosRegistrados
                          ? "Revisar consumos"
                          : totalRegistrados > 0
                            ? "Continuar registro"
                            : "Registrar consumo"}
                      </Button>
                    </div>

                    {/* Detalle expandido */}
                    {isExpanded && (
                      <div className="space-y-4 border-t border-gray-100 pt-4">

                        {/* Información general del menú */}
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                          <div>
                            <p className="text-xs font-medium uppercase tracking-wider text-content-muted">
                              Identificador del menú
                            </p>

                            <p className="mt-1 text-sm text-content">
                              #{menu?.id_menu ??
                                asignacion.id_menu}
                            </p>
                          </div>

                          <div>
                            <p className="text-xs font-medium uppercase tracking-wider text-content-muted">
                              Origen del menú
                            </p>

                            <p className="mt-1 text-sm text-content">
                              {menu?.origen === "automatico"
                                ? "Automático"
                                : menu?.origen === "manual"
                                  ? "Manual"
                                  : "—"}
                            </p>
                          </div>

                          <div>
                            <p className="text-xs font-medium uppercase tracking-wider text-content-muted">
                              Estado del menú
                            </p>

                            <p className="mt-1 text-sm capitalize text-content">
                              {menu?.estado ?? "—"}
                            </p>
                          </div>
                        </div>

                        {/* Alimentos del menú */}
                        <div>
                          <p className="text-xs font-medium uppercase tracking-wider text-content-muted">
                            Alimentos del menú
                          </p>

                          {alimentos.length === 0 ? (
                            <p className="mt-3 text-sm text-content-muted">
                              Este menú no contiene alimentos
                              registrados.
                            </p>
                          ) : (
                            <ul className="mt-3 space-y-2">
                              {alimentos.map((alimento) => (
                                <li
                                  key={alimento.id_alimento}
                                  className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-gray-50 px-4 py-3"
                                >
                                  <div className="space-y-1">
                                    <p className="text-sm font-medium text-content">
                                      {alimento.nombre_alimento}
                                    </p>

                                    <p className="text-xs text-content-muted">
                                      {TIPOS_PREPARACION[
                                        alimento.tipo_preparacion
                                      ] ??
                                        alimento.tipo_preparacion}
                                      {" — Nivel calórico: "}
                                      {alimento.nivel_calorico}
                                    </p>

                                    {alimento.fechaConsumo && (
                                      <p className="text-xs text-content-muted">
                                        Último registro:{" "}
                                        {formatearFecha(
                                          alimento.fechaConsumo
                                        )}
                                      </p>
                                    )}
                                  </div>

                                  <EstadoConsumo
                                    resultado={
                                      alimento.resultado
                                    }
                                  />
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                      </div>
                    )}
                  </Card>
                );
              })}
            </div>
          )}
        </>
      )}
    </section>
  );
};