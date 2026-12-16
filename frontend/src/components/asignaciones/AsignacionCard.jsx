
import { useNavigate } from "react-router-dom";

import { Card } from "../Card";
import { Button } from "../Button";
import { formatearFecha } from "../../utils/dateUtils";

export const AsignacionCard = ({
  asignacion,
  seleccionada = false,
  onClick,
  seleccionable = false,
}) => {
  const navigate = useNavigate();

  const {
    id_menu_asignado,
    id_paciente,
    nutricionista,
    fecha_asignacion,
    menu,
    dieta,
  } = asignacion;

  const irADetalles = () => {
    navigate(`/nutricionista/asignaciones/${id_menu_asignado}`);
  };

  const contenido = (
    <div className="flex flex-col gap-4">
      {/* Encabezado */}
      <div className="flex items-start justify-between gap-3">
        <div>
          <span className="text-xs font-medium text-text-muted uppercase tracking-wide">
            Asignación #{id_menu_asignado}
          </span>

          <h3 className="text-lg font-semibold text-text-primary mt-1">
            {menu?.nombre_menu || "Menú sin nombre"}
          </h3>
        </div>

        <span className="px-3 py-1 rounded-full text-xs font-medium bg-green-100 text-green-700">
          {menu?.estado || "Sin estado"}
        </span>
      </div>

      {/* Información */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <p className="text-xs text-text-muted">Paciente</p>
          <p className="text-sm font-medium text-text-primary">
            Paciente #{id_paciente}
          </p>
        </div>

        <div>
          <p className="text-xs text-text-muted">Nutricionista</p>
          <p className="text-sm font-medium text-text-primary">
            {nutricionista?.nombre || "No disponible"}
          </p>
        </div>

        <div>
          <p className="text-xs text-text-muted">Dieta</p>
          <p className="text-sm font-medium text-text-primary">
            {dieta?.nombre_dieta || "Sin dieta"}
          </p>
        </div>

        <div>
          <p className="text-xs text-text-muted">
            Fecha de asignación
          </p>
          <p className="text-sm font-medium text-text-primary">
            {formatearFecha(fecha_asignacion)}
          </p>
        </div>
      </div>

      {/* Acciones */}
      {!seleccionable && (
        <div className="flex justify-end border-t border-gray-100 pt-4">
          <Button
            variant="health"
            onClick={irADetalles}
            className="gap-2"
          >
            Ver consumos
            <span aria-hidden="true">→</span>
          </Button>
        </div>
      )}

      {/* Indicador de selección */}
      {seleccionable && (
        <div
          className={`flex items-center justify-between border-t pt-3 ${
            seleccionada ? "border-green-200" : "border-gray-100"
          }`}
        >
          <span
            className={`text-sm font-medium ${
              seleccionada
                ? "text-green-700"
                : "text-content-secondary"
            }`}
          >
            {seleccionada
              ? "Asignación seleccionada"
              : "Seleccionar esta asignación"}
          </span>

          <span
            className={`flex items-center justify-center w-6 h-6 rounded-full border-2 transition-colors ${
              seleccionada
                ? "bg-green-600 border-green-600 text-white"
                : "border-gray-300 text-transparent"
            }`}
          >
            {seleccionada && (
              <svg
                className="w-4 h-4"
                viewBox="0 0 20 20"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
              >
                <path
                  d="m4 10 4 4 8-8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            )}
          </span>
        </div>
      )}
    </div>
  );

  if (!seleccionable) {
    return (
      <Card className="hover:shadow-md transition-shadow">
        {contenido}
      </Card>
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={seleccionada}
      className={`w-full rounded-xl text-left transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-green-500 focus:ring-offset-2 ${
        seleccionada
          ? "border-2 border-green-500 bg-green-50 shadow-md"
          : "border border-gray-200 bg-surface hover:border-green-300 hover:bg-green-50/40 hover:shadow-sm"
      }`}
    >
      <div className="p-4">
        {contenido}
      </div>
    </button>
  );
};
