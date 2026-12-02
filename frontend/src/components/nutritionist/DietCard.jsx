
import { Card } from "../Card";
import { Button } from "../Button";
import { useNavigate } from "react-router-dom";

export const DietCard = ({ diet }) => {
  const navigate = useNavigate();

  const verDetalles = () => {
    navigate(`/nutricionista/dietas/${diet.id_dieta}`);
  };

  const fechaCreacion = diet.fecha_creacion
    ? new Date(diet.fecha_creacion).toLocaleDateString("es", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      })
    : "No disponible";

  const esBorrador = diet.estado === "borrador";

  return (
    <Card className="relative flex flex-col space-y-4">

      {/* Etiqueta del estado en la esquina superior derecha. */}
      <span
        className={`absolute right-4 top-4 rounded-full px-3 py-1 text-xs font-semibold ${
          esBorrador
            ? "bg-red-100 text-red-700"
            : "bg-green-100 text-green-700"
        }`}
      >
        {esBorrador ? "Borrador" : "Guardado"}
      </span>

      {/* Nombre de la dieta. */}
      <h3 className="pr-24 text-lg font-semibold text-content">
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

      {/* Fecha de creación. */}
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
