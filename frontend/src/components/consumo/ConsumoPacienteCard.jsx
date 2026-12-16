
import { Card } from "../Card";
import { formatearFecha } from "../../utils/dateUtils";

const ConsumoPacienteCard = ({ consumos = [] }) => {
  const obtenerEstiloResultado = (resultado) => {
    switch (resultado) {
      case "aceptado":
        return "bg-green-100 text-green-700";

      case "rechazado":
        return "bg-red-100 text-red-700";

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
    <Card className="space-y-4">
      {/* Encabezado */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="text-lg font-semibold text-gray-800">
            Historial de consumos
          </h3>

          <p className="mt-1 text-sm text-gray-500">
            Registro de alimentos consumidos por el paciente.
          </p>
        </div>

        <span className="w-fit rounded-full bg-health-50 px-3 py-1 text-sm font-medium text-health-700">
          {consumos.length} registros
        </span>
      </div>

      {/* Lista de consumos */}
      {consumos.length === 0 ? (
        <div className="py-10 text-center">
          <p className="text-sm text-gray-500">
            Este paciente todavía no tiene consumos registrados.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {consumos.map((consumo) => (
            <div
              key={consumo.id_consumo}
              className="rounded-lg border border-gray-100 bg-background p-4"
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                {/* Información del alimento */}
                <div className="min-w-0 space-y-2">
                  <div>
                    <h4 className="font-semibold text-gray-800">
                      {consumo.alimento?.nombre_alimento ||
                        "Alimento no disponible"}
                    </h4>

                    <p className="mt-1 text-xs text-gray-500">
                      ID de consumo: {consumo.id_consumo}
                    </p>
                  </div>

                  {/* Menú asociado */}
                  <div className="flex items-start gap-2 text-sm">
                    <span className="font-medium text-gray-500">
                      Menú:
                    </span>

                    <span className="text-gray-700">
                      {consumo.menu?.nombre_menu ||
                        "Menú no disponible"}
                    </span>
                  </div>

                  {/* Fecha */}
                  <p className="text-sm text-gray-500">
                    {formatearFecha(consumo.fecha_hora)}
                  </p>

                  {/* Nivel calórico */}
                  {consumo.alimento?.nivel_calorico && (
                    <span
                      className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium capitalize ${obtenerEstiloCalorico(
                        consumo.alimento.nivel_calorico
                      )}`}
                    >
                      Nivel calórico: {consumo.alimento.nivel_calorico}
                    </span>
                  )}
                </div>

                {/* Resultado */}
                <span
                  className={`w-fit shrink-0 rounded-full px-3 py-1 text-xs font-semibold capitalize ${obtenerEstiloResultado(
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
