
import { Card } from "../ui/Card";
import { formatearFecha } from "../../utils/formatters";

const ConsumoCard = ({ alimentos = [], consumos = [] }) => {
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

  const consumosConAlimento = consumos.map((consumo) => {
    const alimento = alimentos.find(
      (item) => item.id_alimento === consumo.id_alimento
    );

    return {
      ...consumo,
      nombre_alimento:
        alimento?.nombre_alimento || "Alimento no disponible",
      tipo_preparacion: alimento?.tipo_preparacion,
    };
  });

  return (
    <Card className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold text-gray-800">
            Consumos registrados
          </h3>
          <p className="text-sm text-gray-500 mt-1">
            Registro de alimentos consumidos por el paciente.
          </p>
        </div>

        <span className="rounded-full bg-health-50 text-health-700 px-3 py-1 text-sm font-medium">
          {consumos.length} registros
        </span>
      </div>

      {consumosConAlimento.length === 0 ? (
        <div className="py-8 text-center text-sm text-gray-500">
          No hay consumos registrados para esta asignación.
        </div>
      ) : (
        <div className="divide-y divide-gray-100">
          {consumosConAlimento.map((consumo) => (
            <div
              key={consumo.id_consumo}
              className="flex items-center justify-between gap-4 py-4 first:pt-2 last:pb-0"
            >
              <div className="min-w-0">
                <p className="font-medium text-gray-800">
                  {consumo.nombre_alimento}
                </p>

                {consumo.tipo_preparacion && (
                  <p className="text-xs text-gray-500 mt-1 capitalize">
                    {consumo.tipo_preparacion.replaceAll("_", " ")}
                  </p>
                )}

                <p className="text-xs text-gray-400 mt-1">
                  {formatearFecha(consumo.fecha_hora)}
                </p>
              </div>

              <span
                className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold capitalize ${obtenerEstiloResultado(consumo.resultado)}`}
              >
                {consumo.resultado || "Sin resultado"}
              </span>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
};

export default ConsumoCard;
