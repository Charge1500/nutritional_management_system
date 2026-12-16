import { useEffect, useMemo, useState } from "react";

import { obtenerSolicitudes } from "../../services/solicitudService";

import { Card } from "../../components/Card";
import { Button } from "../../components/Button";
import { Input } from "../../components/Input";
import { Select } from "../../components/Select";
import { ReportTable } from "../../components/ReportTable";

import ApiError from "../../components/ApiError";

import { useAuth } from "../../hooks/useAuth";
import { useApiError } from "../../hooks/useApiError";
import { useSortableData } from "../../hooks/useSortableData";

import { exportTableToPdf } from "../../utils/exportToPdf";

// ============================================================
// CONSTANTES
// ============================================================

const OPCIONES_TIPO = [
  {
    value: "todos",
    label: "Todos los tipos",
  },
  {
    value: "revalorizacion",
    label: "Revalorización",
  },
  {
    value: "nutricionista",
    label: "Nutricionista",
  },
];

const OPCIONES_SUBTIPO = [
  {
    value: "todos",
    label: "Todos los subtipos",
  },
  {
    value: "menu",
    label: "Creación de menú",
  },
  {
    value: "alimento",
    label: "Creación de alimento",
  },
];

const OPCIONES_ESTADO = [
  {
    value: "todos",
    label: "Todos los estados",
  },
  {
    value: "pendiente",
    label: "Pendiente",
  },
  {
    value: "atendida",
    label: "Atendida",
  },
];

const TIPOS = {
  revalorizacion: "Revalorización",
  nutricionista: "Nutricionista",
};

const SUBTIPOS = {
  menu: "Creación de menú",
  alimento: "Creación de alimento",
};

const ESTADOS = {
  pendiente: "Pendiente",
  atendida: "Atendida",
};

const FILTROS_INICIALES = {
  busqueda: "",
  tipo: "",
  subtipo: "",
  estado: "",
};

// ============================================================
// FUNCIONES AUXILIARES
// ============================================================

// Normaliza textos para realizar búsquedas sin distinguir
// mayúsculas, minúsculas ni acentos.
const normalizarTexto = (valor) =>
  String(valor ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();

// Obtiene el nombre legible del tipo de solicitud.
const obtenerTipo = (solicitud) =>
  TIPOS[solicitud.tipo] ??
  solicitud.tipo ??
  "—";

// Obtiene el nombre legible del subtipo.
const obtenerSubtipo = (solicitud) =>
  SUBTIPOS[solicitud.subtipo] ??
  solicitud.subtipo ??
  "—";

// Obtiene el nombre legible del estado.
const obtenerEstado = (solicitud) =>
  ESTADOS[solicitud.estado] ??
  solicitud.estado ??
  "—";

// Muestra el nombre y el identificador del usuario.
const obtenerUsuario = (usuario) => {
  if (!usuario) {
    return "—";
  }

  const nombre = usuario.nombre ?? "Sin nombre";
  const id = usuario.id_usuario;

  return id == null
    ? nombre
    : `${nombre} (#${id})`;
};

// Obtiene un valor numérico para ordenar fechas.
// Los valores desconocidos permanecen al final.
const obtenerFechaNumerica = (valor) => {
  if (!valor) {
    return NaN;
  }

  const fecha = new Date(valor).getTime();

  return Number.isFinite(fecha)
    ? fecha
    : NaN;
};

// Formatea la fecha y la hora de la solicitud.
const formatearFechaSolicitud = (valor) => {
  const fecha = obtenerFechaNumerica(valor);

  if (!Number.isFinite(fecha)) {
    return "—";
  }

  return new Intl.DateTimeFormat("es-ES", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date(fecha));
};

// Formatea una descripción ausente o vacía.
const obtenerDescripcion = (solicitud) =>
  solicitud.descripcion?.trim() ||
  "Sin descripción";

// Formatea el identificador de la valoración vinculada.
const obtenerValoracion = (solicitud) =>
  solicitud.id_valoracion == null
    ? "—"
    : String(solicitud.id_valoracion);

// Calcula los indicadores sobre el listado completo.
const calcularEstadisticas = (solicitudes) => {
  const total = solicitudes.length;

  const pendientes = solicitudes.filter(
    (solicitud) =>
      solicitud.estado === "pendiente"
  ).length;

  const atendidas = solicitudes.filter(
    (solicitud) =>
      solicitud.estado === "atendida"
  ).length;

  const porcentajeAtendido =
    total > 0
      ? (atendidas / total) * 100
      : null;

  const revalorizaciones = solicitudes.filter(
    (solicitud) =>
      solicitud.tipo === "revalorizacion"
  ).length;

  const nutricionistas = solicitudes.filter(
    (solicitud) =>
      solicitud.tipo === "nutricionista"
  ).length;

  return {
    total,
    pendientes,
    atendidas,
    porcentajeAtendido,
    revalorizaciones,
    nutricionistas,
  };
};

// Comprueba si una solicitud coincide con los filtros.
const coincideConFiltros = (
  solicitud,
  filtros
) => {
  if (
    filtros.tipo &&
    solicitud.tipo !== filtros.tipo
  ) {
    return false;
  }

  if (
    filtros.subtipo &&
    solicitud.subtipo !== filtros.subtipo
  ) {
    return false;
  }

  if (
    filtros.estado &&
    solicitud.estado !== filtros.estado
  ) {
    return false;
  }

  const termino = normalizarTexto(
    filtros.busqueda
  );

  if (!termino) {
    return true;
  }

  const campos = [
    solicitud.id_solicitud,
    solicitud.tipo,
    solicitud.subtipo,
    solicitud.estado,
    obtenerTipo(solicitud),
    obtenerSubtipo(solicitud),
    obtenerEstado(solicitud),
    solicitud.remitente?.id_usuario,
    solicitud.remitente?.nombre,
    solicitud.destinatario?.id_usuario,
    solicitud.destinatario?.nombre,
    solicitud.descripcion,
    solicitud.id_valoracion,
    formatearFechaSolicitud(
      solicitud.fecha_solicitud
    ),
  ];

  return campos.some((campo) =>
    normalizarTexto(campo).includes(termino)
  );
};

// ============================================================
// COMPONENTES AUXILIARES
// ============================================================

// Representación visual del estado de una solicitud.
const EstadoSolicitud = ({ estado }) => {
  const estilos = {
    pendiente:
      "bg-amber-100 text-amber-800",

    atendida:
      "bg-green-100 text-green-800",
  };

  return (
    <span
      className={`
        inline-flex
        whitespace-nowrap
        rounded-full
        px-3
        py-1
        text-xs
        font-semibold
        ${
          estilos[estado] ??
          "bg-gray-100 text-gray-700"
        }
      `}
    >
      {ESTADOS[estado] ?? estado ?? "—"}
    </span>
  );
};

// Tarjeta de indicador estadístico.
const Indicador = ({
  titulo,
  valor,
  descripcion,
  color = "text-health-700",
}) => (
  <Card className="space-y-2">
    <p className="text-sm text-content-muted">
      {titulo}
    </p>

    <p
      className={`text-3xl font-bold ${color}`}
    >
      {valor}
    </p>

    <p className="text-xs text-content-muted">
      {descripcion}
    </p>
  </Card>
);

// Campo individual del detalle.
const DetalleCampo = ({
  etiqueta,
  valor,
}) => (
  <div>
    <p className="text-xs text-content-muted">
      {etiqueta}
    </p>

    <p className="mt-1 break-words text-sm font-medium text-content">
      {valor ?? "—"}
    </p>
  </div>
);

// Panel de consulta detallada.
// No realiza peticiones adicionales ni permite modificaciones.
const DetalleSolicitud = ({
  solicitud,
  onCerrar,
}) => (
  <Card className="space-y-5">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h2 className="text-lg font-semibold text-content">
          Solicitud #{solicitud.id_solicitud}
        </h2>

        <p className="mt-1 text-sm text-content-muted">
          Información detallada de la solicitud
        </p>
      </div>

      <EstadoSolicitud
        estado={solicitud.estado}
      />
    </div>

    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
      <DetalleCampo
        etiqueta="Tipo de solicitud"
        valor={obtenerTipo(solicitud)}
      />

      <DetalleCampo
        etiqueta="Subtipo"
        valor={obtenerSubtipo(solicitud)}
      />

      <DetalleCampo
        etiqueta="Fecha y hora"
        valor={formatearFechaSolicitud(
          solicitud.fecha_solicitud
        )}
      />

      <DetalleCampo
        etiqueta="Remitente"
        valor={obtenerUsuario(
          solicitud.remitente
        )}
      />

      <DetalleCampo
        etiqueta="Destinatario"
        valor={obtenerUsuario(
          solicitud.destinatario
        )}
      />

      <DetalleCampo
        etiqueta="Valoración vinculada"
        valor={
          solicitud.id_valoracion == null
            ? "Sin valoración vinculada"
            : `#${solicitud.id_valoracion}`
        }
      />
    </div>

    <div className="space-y-2 border-t border-gray-200 pt-4">
      <h3 className="text-sm font-semibold text-content">
        Descripción de la solicitud
      </h3>

      <div className="whitespace-pre-wrap break-words rounded-lg bg-background p-4 text-sm text-content">
        {obtenerDescripcion(solicitud)}
      </div>
    </div>

    <p className="text-xs text-content-muted">
      Esta información se encuentra disponible
      exclusivamente para su consulta y auditoría.
    </p>

    <div className="flex justify-end">
      <Button
        variant="outline"
        onClick={onCerrar}
      >
        Cerrar detalle
      </Button>
    </div>
  </Card>
);

// ============================================================
// COLUMNAS DE DATOS
// ============================================================

// Estas columnas se reutilizan tanto para la tabla
// como para la exportación a PDF.
const COLUMNAS_DATOS = [
  {
    key: "id_solicitud",
    label: "ID",

    getText: (solicitud) =>
      String(solicitud.id_solicitud),

    sortValue: (solicitud) =>
      solicitud.id_solicitud,
  },

  {
    key: "tipo",
    label: "Tipo",

    getText: obtenerTipo,
  },

  {
    key: "subtipo",
    label: "Subtipo",

    getText: obtenerSubtipo,
  },

  {
    key: "remitente",
    label: "Remitente",

    getText: (solicitud) =>
      obtenerUsuario(solicitud.remitente),

    sortValue: (solicitud) =>
      solicitud.remitente?.nombre ?? "",
  },

  {
    key: "destinatario",
    label: "Destinatario",

    getText: (solicitud) =>
      obtenerUsuario(solicitud.destinatario),

    sortValue: (solicitud) =>
      solicitud.destinatario?.nombre ?? "",
  },

  {
    key: "fecha_solicitud",
    label: "Fecha y hora",

    getText: (solicitud) =>
      formatearFechaSolicitud(
        solicitud.fecha_solicitud
      ),

    sortValue: (solicitud) =>
      obtenerFechaNumerica(
        solicitud.fecha_solicitud
      ),
  },

  {
    key: "estado",
    label: "Estado",

    getText: obtenerEstado,

    render: (solicitud) => (
      <EstadoSolicitud
        estado={solicitud.estado}
      />
    ),
  },

  {
    key: "descripcion",
    label: "Descripción",

    getText: obtenerDescripcion,

    render: (solicitud) => (
      <span
        className="block max-w-xs truncate"
        title={obtenerDescripcion(solicitud)}
      >
        {obtenerDescripcion(solicitud)}
      </span>
    ),
  },

  {
    key: "id_valoracion",
    label: "Valoración vinculada",

    getText: obtenerValoracion,

    sortValue: (solicitud) =>
      solicitud.id_valoracion ?? NaN,
  },
];

// ============================================================
// PANTALLA DE AUDITORÍA
// ============================================================

const AdminRequestsContent = () => {
  const [solicitudes, setSolicitudes] =
    useState([]);

  const [filtros, setFiltros] = useState(
    FILTROS_INICIALES
  );

  const [
    solicitudSeleccionadaId,
    setSolicitudSeleccionadaId,
  ] = useState(null);

  const [cargando, setCargando] =
    useState(true);

  const [intentoCarga, setIntentoCarga] =
    useState(0);

  const [errorExportacion, setErrorExportacion] =
    useState("");

  const {
    error,
    manejarError,
    limpiarErrores,
  } = useApiError();

  // ----------------------------------------------------------
  // CARGA DE SOLICITUDES
  // ----------------------------------------------------------

  useEffect(() => {
    let cancelado = false;

    const cargarSolicitudes = async () => {
      try {
        setCargando(true);
        limpiarErrores();

        // El administrador puede consultar todas las
        // solicitudes cuando no utiliza recibidas=true.
        const datos = await obtenerSolicitudes();

        if (!Array.isArray(datos)) {
          throw new Error(
            "La respuesta de solicitudes no tiene el formato esperado."
          );
        }

        if (!cancelado) {
          setSolicitudes(datos);
        }
      } catch (error) {
        if (!cancelado) {
          setSolicitudes([]);
          manejarError(error);
        }
      } finally {
        if (!cancelado) {
          setCargando(false);
        }
      }
    };

    cargarSolicitudes();

    // Impide aplicar respuestas después del desmontaje
    // o después de iniciar una nueva consulta.
    return () => {
      cancelado = true;
    };
  }, [
    intentoCarga,
    manejarError,
    limpiarErrores,
  ]);

  // ----------------------------------------------------------
  // ESTADÍSTICAS Y FILTROS
  // ----------------------------------------------------------

  const estadisticas = useMemo(
    () => calcularEstadisticas(solicitudes),
    [solicitudes]
  );

  const solicitudesFiltradas = useMemo(
    () =>
      solicitudes.filter((solicitud) =>
        coincideConFiltros(
          solicitud,
          filtros
        )
      ),
    [solicitudes, filtros]
  );

  const hayFiltrosActivos = Object.values(
    filtros
  ).some((valor) => valor !== "");

  const subtipoDeshabilitado =
    filtros.tipo === "revalorizacion";

  const solicitudSeleccionada =
    solicitudesFiltradas.find(
      (solicitud) =>
        solicitud.id_solicitud ===
        solicitudSeleccionadaId
    ) ?? null;

  // ----------------------------------------------------------
  // ORDENAMIENTO
  // ----------------------------------------------------------

  const {
    sortedRows,
    sortConfig,
    requestSort,
  } = useSortableData(
    solicitudesFiltradas,
    COLUMNAS_DATOS
  );

  // ----------------------------------------------------------
  // EVENTOS DE LA INTERFAZ
  // ----------------------------------------------------------

  const cambiarFiltro = (
    campo,
    valor
  ) => {
    setFiltros((anteriores) => ({
      ...anteriores,

      [campo]: valor,

      // Las solicitudes de revalorización
      // no tienen subtipo de menú o alimento.
      ...(campo === "tipo" &&
      valor === "revalorizacion"
        ? { subtipo: "" }
        : {}),
    }));

    setSolicitudSeleccionadaId(null);
    setErrorExportacion("");
  };

  const limpiarFiltros = () => {
    setFiltros(FILTROS_INICIALES);
    setSolicitudSeleccionadaId(null);
    setErrorExportacion("");
  };

  const actualizarListado = () => {
    setCargando(true);
    setSolicitudSeleccionadaId(null);
    setErrorExportacion("");

    setIntentoCarga(
      (anterior) => anterior + 1
    );
  };

  const seleccionarSolicitud = (id) => {
    setSolicitudSeleccionadaId(
      (anterior) =>
        anterior === id
          ? null
          : id
    );
  };

  // ----------------------------------------------------------
  // COLUMNAS DE LA TABLA
  // ----------------------------------------------------------

  const columnasTabla = [
    ...COLUMNAS_DATOS.map((columna) =>
      columna.key === "id_solicitud"
        ? {
            ...columna,

            render: (solicitud) => (
              <button
                type="button"
                className="font-semibold text-health-700 underline hover:text-health-800"
                aria-label={`Ver detalle de solicitud ${solicitud.id_solicitud}`}
                aria-expanded={
                  solicitudSeleccionadaId ===
                  solicitud.id_solicitud
                }
                onClick={() =>
                  seleccionarSolicitud(
                    solicitud.id_solicitud
                  )
                }
              >
                #{solicitud.id_solicitud}
              </button>
            ),
          }
        : columna
    ),
  ];

  // ----------------------------------------------------------
  // EXPORTACIÓN A PDF
  // ----------------------------------------------------------

  const exportarTabla = () => {
    if (
      cargando ||
      error ||
      sortedRows.length === 0
    ) {
      return;
    }

    setErrorExportacion("");

    try {
      const tipo =
        TIPOS[filtros.tipo] ??
        "Todos";

      const subtipo =
        SUBTIPOS[filtros.subtipo] ??
        "Todos";

      const estado =
        ESTADOS[filtros.estado] ??
        "Todos";

      const busqueda =
        filtros.busqueda.trim() ||
        "Sin búsqueda";

      const fecha =
        new Date().toLocaleDateString(
          "es-ES"
        );

      const subtitulo = [
        `Tipo: ${tipo}`,
        `Subtipo: ${subtipo}`,
        `Estado: ${estado}`,
        `Búsqueda: ${busqueda}`,
        `Resultados: ${sortedRows.length}`,
        `Fecha: ${fecha}`,
      ].join(" | ");

      exportTableToPdf({
        title: "Auditoría de solicitudes",

        subtitle: subtitulo,

        columns: COLUMNAS_DATOS,

        rows: sortedRows,

        fileName: "auditoria-solicitudes",
      });
    } catch {
      setErrorExportacion(
        "No se pudo exportar la tabla a PDF."
      );
    }
  };

  // ==========================================================
  // RENDERIZADO
  // ==========================================================

  return (
    <section className="space-y-6">
      {/* Encabezado de la pantalla */}
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-health-700">
            Auditoría de solicitudes
          </h1>

          <p className="mt-1 text-sm text-content-muted">
            Consulta y supervisa las solicitudes
            registradas en el sistema.
          </p>
        </div>

        <Button
          variant="outline"
          disabled={cargando}
          onClick={actualizarListado}
        >
          Actualizar listado
        </Button>
      </header>

      {/* Información sobre los permisos */}
      <div className="rounded-xl border border-blue-200 bg-blue-50 p-4">
        <h2 className="text-sm font-semibold text-blue-800">
          Consulta administrativa
        </h2>

        <p className="mt-1 text-sm text-blue-700">
          Puedes consultar las solicitudes de todos
          los usuarios del sistema. Esta pantalla
          es exclusivamente de auditoría y no
          permite atender, modificar ni eliminar
          solicitudes.
        </p>
      </div>

      {/* Indicadores generales del sistema */}
      {!cargando && !error && (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Indicador
              titulo="Total de solicitudes"
              valor={estadisticas.total}
              descripcion="Solicitudes registradas en el sistema"
            />

            <Indicador
              titulo="Pendientes"
              valor={estadisticas.pendientes}
              descripcion="Solicitudes pendientes de atención"
              color="text-amber-700"
            />

            <Indicador
              titulo="Atendidas"
              valor={estadisticas.atendidas}
              descripcion="Solicitudes que ya fueron atendidas"
            />

            <Indicador
              titulo="Porcentaje atendido"
              valor={
                estadisticas.porcentajeAtendido ==
                null
                  ? "—"
                  : `${estadisticas.porcentajeAtendido.toFixed(1)} %`
              }
              descripcion="Respecto al total de solicitudes"
            />
          </div>

          {/* Distribución por tipo */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Indicador
              titulo="Revalorizaciones"
              valor={
                estadisticas.revalorizaciones
              }
              descripcion="Solicitudes de pacientes"
            />

            <Indicador
              titulo="Solicitudes de nutricionistas"
              valor={
                estadisticas.nutricionistas
              }
              descripcion="Solicitudes de creación de menús o alimentos"
            />
          </div>
        </>
      )}

      {/* Filtros de búsqueda */}
      <Card className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold text-content">
            Filtros de búsqueda
          </h2>

          <p className="mt-1 text-xs text-content-muted">
            Los filtros se aplican al listado.
            Los indicadores representan el
            total del sistema.
          </p>
        </div>

        <Input
          id="auditoria-busqueda"
          label="Buscar solicitud"
          placeholder="Identificador, usuario o descripción"
          value={filtros.busqueda}
          disabled={cargando || Boolean(error)}
          onChange={(event) =>
            cambiarFiltro(
              "busqueda",
              event.target.value
            )
          }
        />

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {/* Se utiliza "todos" como valor visual para evitar
              el placeholder vacío del Select compartido. */}
          <Select
            id="auditoria-tipo"
            label="Tipo de solicitud"
            options={OPCIONES_TIPO}
            value={filtros.tipo || "todos"}
            disabled={
              cargando || Boolean(error)
            }
            onChange={(event) =>
              cambiarFiltro(
                "tipo",
                event.target.value === "todos"
                  ? ""
                  : event.target.value
              )
            }
          />

          <Select
            id="auditoria-subtipo"
            label="Subtipo"
            options={OPCIONES_SUBTIPO}
            value={filtros.subtipo || "todos"}
            disabled={
              cargando ||
              Boolean(error) ||
              subtipoDeshabilitado
            }
            onChange={(event) =>
              cambiarFiltro(
                "subtipo",
                event.target.value === "todos"
                  ? ""
                  : event.target.value
              )
            }
          />

          <Select
            id="auditoria-estado"
            label="Estado"
            options={OPCIONES_ESTADO}
            value={filtros.estado || "todos"}
            disabled={
              cargando || Boolean(error)
            }
            onChange={(event) =>
              cambiarFiltro(
                "estado",
                event.target.value === "todos"
                  ? ""
                  : event.target.value
              )
            }
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-content-muted">
            {!cargando && !error
              ? `${solicitudesFiltradas.length} de ${solicitudes.length} solicitudes`
              : "Consulta de solicitudes"}
          </p>

          <Button
            variant="outline"
            disabled={
              cargando ||
              !hayFiltrosActivos
            }
            onClick={limpiarFiltros}
          >
            Limpiar filtros
          </Button>
        </div>
      </Card>

      {/* Listado de solicitudes */}
      <Card className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-content">
              Solicitudes registradas
            </h2>

            <p className="mt-1 text-xs text-content-muted">
              Selecciona el identificador de una
              solicitud para consultar su detalle.
            </p>
          </div>

          <Button
            variant="outline"
            disabled={
              cargando ||
              Boolean(error) ||
              sortedRows.length === 0
            }
            onClick={exportarTabla}
          >
            Exportar tabla a PDF
          </Button>
        </div>

        {errorExportacion && (
          <p
            role="alert"
            className="rounded-lg bg-red-50 p-3 text-sm text-red-700"
          >
            {errorExportacion}
          </p>
        )}

        {cargando ? (
          <div
            role="status"
            className="py-10 text-center"
          >
            <p className="text-sm text-content-muted">
              Cargando solicitudes...
            </p>
          </div>
        ) : error ? (
       <ApiError
  mensaje={error.mensaje}
  onRetry={actualizarListado}
/>
        ) : solicitudes.length === 0 ? (
          <div className="space-y-2 py-10 text-center">
            <h3 className="font-semibold text-content">
              No hay solicitudes registradas
            </h3>

            <p className="text-sm text-content-muted">
              Todavía no existen solicitudes
              en el sistema.
            </p>
          </div>
        ) : solicitudesFiltradas.length === 0 ? (
          <div className="space-y-3 py-10 text-center">
            <h3 className="font-semibold text-content">
              No se encontraron solicitudes
            </h3>

            <p className="text-sm text-content-muted">
              Ninguna solicitud coincide con
              los filtros seleccionados.
            </p>

            <Button
              variant="outline"
              onClick={limpiarFiltros}
            >
              Limpiar filtros
            </Button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <ReportTable
              columns={columnasTabla}
              rows={sortedRows}
              sortConfig={sortConfig}
              onSort={requestSort}
              emptyMessage="No hay solicitudes disponibles."
            />
          </div>
        )}
      </Card>

      {/* Información detallada de la solicitud */}
      {!cargando &&
        !error &&
        solicitudSeleccionada && (
          <DetalleSolicitud
            solicitud={solicitudSeleccionada}
            onCerrar={() =>
              setSolicitudSeleccionadaId(null)
            }
          />
        )}
    </section>
  );
};

// Reinicia la información cuando cambia la sesión,
// evitando conservar datos de otro usuario.
export const AdminRequests = () => {
  const { user } = useAuth();

  const sessionKey = JSON.stringify([
    user?.id_usuario ?? null,
    user?.rol ?? null,
  ]);

  return (
    <AdminRequestsContent
      key={sessionKey}
    />
  );
};