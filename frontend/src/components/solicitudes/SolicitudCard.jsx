
import { Card } from "../Card";

// Configuración visual de los tipos de solicitud.
const tiposSolicitud = {
  revalorizacion: {
    label: "Revalorización",
    color: "bg-purple-100 text-purple-700",
  },
  nutricionista: {
    label: "Solicitud entre nutricionistas",
    color: "bg-blue-100 text-blue-700",
  },
};

// Configuración de los subtipos.
const subtiposSolicitud = {
  menu: "Creación de menú",
  alimento: "Creación de alimento",
};

// Configuración visual de los estados.
const estadosSolicitud = {
  pendiente: {
    label: "Pendiente",
    color: "bg-amber-100 text-amber-700",
  },
  atendida: {
    label: "Atendida",
    color: "bg-green-100 text-green-700",
  },
  rechazada: {
    label: "Rechazada",
    color: "bg-red-100 text-red-700",
  },
};

export const SolicitudCard = ({
  solicitud,
  esRecibida,
  onAtender,
  onAtenderRevalorizacion,
  atendiendo = false,
}) => {
  const {
    id_solicitud,
    tipo,
    subtipo,
    remitente,
    destinatario,
    fecha_solicitud,
    estado,
    descripcion,
  } = solicitud;

  const tipoInfo = tiposSolicitud[tipo] || {
    label: tipo || "Tipo no disponible",
    color: "bg-gray-100 text-gray-700",
  };

  const estadoInfo = estadosSolicitud[estado] || {
    label: estado || "Estado desconocido",
    color: "bg-gray-100 text-gray-700",
  };

  const fechaFormateada = fecha_solicitud
    ? new Date(fecha_solicitud).toLocaleString("es-ES", {
        day: "2-digit",
        month: "long",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "Fecha no disponible";

  // Solo las solicitudes recibidas y pendientes pueden atenderse.
  const puedeAtender =
    esRecibida && estado === "pendiente";

  const esSolicitudNutricionista = tipo === "nutricionista";
  const esSolicitudRevalorizacion = tipo === "revalorizacion";

  return (
    <Card className="flex flex-col gap-4">
      {/* Encabezado */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <span
            className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${tipoInfo.color}`}
          >
            {tipoInfo.label}
          </span>

          {subtipo && (
            <p className="mt-2 text-sm font-medium text-gray-600">
              {subtiposSolicitud[subtipo] || subtipo}
            </p>
          )}
        </div>

        <span
          className={`rounded-full px-3 py-1 text-xs font-semibold ${estadoInfo.color}`}
        >
          {estadoInfo.label}
        </span>
      </div>

      {/* Información de los participantes */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <p className="text-xs text-gray-500">Remitente</p>
          <p className="font-medium text-gray-800">
            {remitente?.nombre || "No disponible"}
          </p>
        </div>

        <div>
          <p className="text-xs text-gray-500">Destinatario</p>
          <p className="font-medium text-gray-800">
            {destinatario?.nombre || "No disponible"}
          </p>
        </div>
      </div>

      {/* Descripción */}
      <div>
        <p className="mb-1 text-xs font-medium text-gray-500">
          Descripción
        </p>

        <p className="text-sm leading-relaxed text-gray-700">
          {descripcion || "Sin descripción"}
        </p>
      </div>

      {/* Fecha e identificador */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-gray-100 pt-3">
        <span className="text-xs text-gray-500">
          {fechaFormateada}
        </span>

        <span className="text-xs text-gray-400">
          Solicitud #{id_solicitud}
        </span>
      </div>

      {/* Acciones según el tipo de solicitud */}
      {puedeAtender && (
        <>
          {/* Solicitud entre nutricionistas */}
          {esSolicitudNutricionista && (
            <div className="flex justify-end border-t border-gray-100 pt-3">
              <button
                type="button"
                onClick={() => onAtender?.(id_solicitud)}
                disabled={atendiendo}
                className="rounded-lg bg-health-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-health-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {atendiendo
                  ? "Atendiendo..."
                  : "Marcar como atendida"}
              </button>
            </div>
          )}

          {/* Solicitud de revalorización */}
          {esSolicitudRevalorizacion && (
            <div className="flex justify-end border-t border-gray-100 pt-3">
              <button
                type="button"
                onClick={() =>
                  onAtenderRevalorizacion?.(id_solicitud)
                }
                className="rounded-lg bg-purple-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-purple-700"
              >
                Atender
              </button>
            </div>
          )}
        </>
      )}
    </Card>
  );
};
