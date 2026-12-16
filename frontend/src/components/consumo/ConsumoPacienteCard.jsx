
import { Card } from "../Card";
import { formatearFecha } from "../../utils/dateUtils";

const ConsumoPacienteCard = ({ consumos = [] }) => {
  const obtenerEstiloResultado = (resultado) => {
    switch (resultado) {
      case "aceptado":
        return "bg-green-50 text-green-700";

      case "rechazado":
        return "bg-red-50 text-red-700";

      default:
        return "bg-gray-100 text-gray-600";
    }
  };

  const obtenerEstiloCalorico = (nivel) => {
    switch (nivel) {
      case "bajo":
        return "bg-green-50 text-green-700";

      case "medio":
        return "bg-yellow-50 text-yellow-700";

      case "alto":
        return "bg-red-50 text-red-700";

      default:
        return "bg-gray-100 text-gray-600";
    }
  };

  return (
    <Card className="space-y-5">
      {/* Encabezado */}
      <div className="flex items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-semibold text-gray-800">
            Historial de consumos
          </h3>
          <p className="mt-1 text-sm text-gray-500">
            Registro de alimentos consumidos por el paciente.
          </p>
        </div>

        <span className="shrink-0 rounded-full bg-health-50 px-3 py-1 text-sm font-medium text-health-700">
          {consumos.length} {consumos.length === 1 ? "consumo" : "consumos"}
        </span>
      </div>

      {/* Contenido */}
      {consumos.length === 0 ? (
        <div className="rounded-lg border border-dashed border-gray-200 py-10 text-center">
          <p className="font-medium text-gray-700">
            No hay consumos registrados
          </p>
          <p className="mt-1 text-sm text-gray-500">
            Cuando el paciente registre algún consumo, aparecerá aquí.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-gray-100">
          {consumos.map((consumo) => (
            <div
              key={consumo.id_consumo}
              className="flex flex-col gap-4 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
            >
              {/* Información principal */}
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h4 className="font-semibold text-gray-800">
                    {consumo.alimento?.nombre_alimento ||
                      "Alimento no disponible"}
                  </h4>

                  {consumo.alimento?.nivel_calorico && (
                    <span
                      className={`rounded-full px-2.5 py-1 text-xs font-medium capitalize ${obtenerEstiloCalorico(
                        consumo.alimento.nivel_calorico
                      )}`}
                    >
                      Calórico {consumo.alimento.nivel_calorico}
                    </span>
                  )}
                </div>

                <div className="mt-2 space-y-1">
                  <p className="text-sm text-gray-600">
                    <span className="font-medium">Menú:</span>{" "}
                    {consumo.menu?.nombre_menu || "No disponible"}
                  </p>

                  <p className="text-sm text-gray-500">
                    {formatearFecha(consumo.fecha_hora)}
                  </p>
                </div>
              </div>

              {/* Estado del consumo */}
              <div className="flex shrink-0 sm:justify-end">
                <span
                  className={`rounded-full px-3 py-1.5 text-xs font-semibold capitalize ${obtenerEstiloResultado(
                    consumo.resultado
                  )}`}
                >
                  {consumo.resultado || "Sin resultado"}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
};

export default ConsumoPacienteCard;
