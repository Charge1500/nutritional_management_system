
import { Card } from "../Card";
import { Button } from "../Button";
import { useNavigate } from "react-router-dom";

export const DietCard = ({ diet }) => {
  const navigate = useNavigate();

  // Abre los detalles de la dieta seleccionada.
  const verDetalles = () => {
    navigate(`/nutricionista/dietas/${diet.id_dieta}`);
  };

  // Convierte la fecha ISO que devuelve el backend
  // en una fecha más cómoda para mostrar.
  const fechaCreacion = diet.fecha_creacion
    ? new Date(diet.fecha_creacion).toLocaleDateString("es", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      })
    : "No disponible";

  return (
    <Card className="flex flex-col space-y-4">

      {/* Nombre de la dieta. */}
      <h3 className="text-lg font-semibold text-content">
        {diet.nombre_dieta}
      </h3>

      {/* Identificador de la dieta. */}
      <p className="text-sm text-content-muted">
        ID: {diet.id_dieta}
      </p>

      {/* Programa al que pertenece la dieta. */}
      <p className="text-sm text-content">
        Programa: {diet.programa || "No especificado"}
      </p>

      {/* Estado de la dieta. */}
      <p className="text-sm text-content">
        Estado:{" "}
        <span className="font-medium text-health-500">
          {diet.estado}
        </span>
      </p>

      {/* Fecha de creación formateada. */}
      <p className="text-sm text-content-muted">
        Fecha de creación: {fechaCreacion}
      </p>

      {/* Botón para consultar el detalle. */}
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
