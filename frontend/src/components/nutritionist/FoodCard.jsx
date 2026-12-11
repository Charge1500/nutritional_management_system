
import { Card } from "../Card";
import { Button } from "../Button";
import { useNavigate } from "react-router-dom";
import { Badge } from "../Badge";

const TIPOS_PREPARACION = [
  { value: "entrante", label: "Entrante" },
  { value: "plato_fuerte", label: "Plato fuerte" },
  { value: "bebida", label: "Bebida" },
  { value: "postre", label: "Postre" },
];
// Componente que representa una tarjeta con la información de un alimento.
export const FoodCard = ({ food }) => {
  const navigate = useNavigate();

  // Abre los detalles del alimento seleccionado.
  const verDetalles = () => {
    navigate(`/nutricionista/alimentos/${food.id_alimento}`);
  };

  return (
    <Card className="flex h-full flex-col space-y-4">

      {/* Encabezado: nombre y estado del alimento */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-wider text-content-muted">
            Alimento
          </p>

          <h3 className="mt-1 break-words text-lg font-semibold text-health-700">
            {food.nombre_alimento}
          </h3>
        </div>

        <div className="shrink-0">
          <Badge status={food.estado} />
        </div>
      </div>

      {/* Identificador */}
      <p className="text-sm text-content-muted">
        ID: {food.id_alimento}
      </p>

      {/* Tipo de alimento */}
      <p className="text-sm text-content">
        Tipo de plato:{" "}
        <span className="font-medium">
          {food.tipo_alimento === "compuesto" ? "Compuesto" : "Simple"}
        </span>
      </p>

      {/* Preparación */}
      <p className="text-sm text-content">
        Tipo de preparación: {TIPOS_PREPARACION.find(
      (tipo) => tipo.value === food.tipo_preparacion
    )?.label ?? food.tipo_preparacion}
      </p>

      {/* Nivel calórico */}
      <p className="text-sm text-content">
        Nivel calórico: {food.nivel_calorico}
      </p>

      <div className="mt-auto pt-2">
        <Button
          variant="health"
          onClick={verDetalles}
          className="w-full"
        >
          Ver detalles
        </Button>
      </div>
    </Card>
  );
};
