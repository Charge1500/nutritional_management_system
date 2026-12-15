
import { Card } from "../Card";

const formatearFecha = (fecha) => {
  if (!fecha) return "Fecha no disponible";

  const fechaValida = new Date(fecha);

  if (Number.isNaN(fechaValida.getTime())) {
    return "Fecha no disponible";
  }

  return new Intl.DateTimeFormat("es-ES", {
    day: "2-digit",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(fechaValida);
};

const obtenerColorPuntuacion = (puntuacion) => {
  if (puntuacion >= 80) {
    return "text-green-700 bg-green-50";
  }

  if (puntuacion >= 60) {
    return "text-yellow-700 bg-yellow-50";
  }

  return "text-red-700 bg-red-50";
};

export const ValoracionCard = ({ valoracion }) => {
  if (!valoracion) return null;

  const {
    id_valoracion,
    fecha,
    puntuacion,
    observaciones,
    tipo,
    paciente,
    nutricionista,
    menu,
    dieta,
  } = valoracion;

  const esRevalorizacion = tipo === "revalorizacion";

  return (
    <Card className="transition-all duration-200 hover:shadow-md">
      {/* Encabezado */}
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="text-lg font-semibold text-gray-800">
              {paciente?.nombre || "Paciente no disponible"}
            </h3>

            <span
              className={`px-3 py-1 rounded-full text-xs font-medium ${
                esRevalorizacion
                  ? "bg-purple-50 text-purple-700"
                  : "bg-blue-50 text-blue-700"
              }`}
            >
              {esRevalorizacion ? "Revalorización" : "Ordinaria"}
            </span>
          </div>

          <p className="text-sm text-gray-500 mt-1">
            Valoración #{id_valoracion}
          </p>
        </div>

        <div className="flex flex-col sm:items-end">
          <span
            className={`text-2xl font-bold px-3 py-1 rounded-lg ${obtenerColorPuntuacion(
              puntuacion
            )}`}
          >
            {puntuacion ?? "—"}
            <span className="text-sm font-medium ml-1">/ 100</span>
          </span>

          <span className="text-xs text-gray-500 mt-1">
            Puntuación
          </span>
        </div>
      </div>

      {/* Información del menú y la dieta */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-5">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-gray-400">
            Menú evaluado
          </p>
          <p className="text-sm font-medium text-gray-700 mt-1">
            {menu?.nombre_menu || "Menú no disponible"}
          </p>
        </div>

        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-gray-400">
            Dieta
          </p>
          <p className="text-sm font-medium text-gray-700 mt-1">
            {dieta?.nombre_dieta || "Dieta no disponible"}
          </p>
        </div>
      </div>

      {/* Observaciones */}
      <div className="mt-5">
        <p className="text-xs font-medium uppercase tracking-wide text-gray-400">
          Observaciones
        </p>

        <p className="text-sm text-gray-600 mt-1 leading-relaxed">
          {observaciones?.trim() || "Sin observaciones registradas."}
        </p>
      </div>

      {/* Pie de la tarjeta */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-t border-gray-100 mt-5 pt-4">
        <div>
          <p className="text-xs text-gray-400">Nutricionista responsable</p>
          <p className="text-sm text-gray-600 font-medium">
            {nutricionista?.nombre || "No disponible"}
          </p>
        </div>

        <p className="text-xs text-gray-500">
          {formatearFecha(fecha)}
        </p>
      </div>
    </Card>
  );
};
