
import { Input } from "../Input";
import { Card } from "../Card"; 

export const MenuProportions = ({
  proporciones,
  onChange,
  error,
}) => {
  const total = Object.values(proporciones).reduce(
    (suma, valor) => suma + (Number(valor) || 0),
    0
  );

  const proporcionesCompletas = Object.values(proporciones).every(
    (valor) => valor !== ""
  );

  const totalValido = proporcionesCompletas && total === 100;

  return (
    <Card>
      <div className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold text-surface-primary">
            Distribución de alimentos
          </h2>

          <p className="text-sm text-surface-muted mt-1">
            Define qué porcentaje del menú corresponderá a cada
            tipo de preparación. La suma debe ser 100%.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            label="Entrantes (%)"
            type="number"
            min="0"
            max="100"
            step="1"
            value={proporciones.entrante}
            onChange={(e) => onChange("entrante", e.target.value)}
          />

          <Input
            label="Platos fuertes (%)"
            type="number"
            min="0"
            max="100"
            step="1"
            value={proporciones.plato_fuerte}
            onChange={(e) =>
              onChange("plato_fuerte", e.target.value)
            }
          />

          <Input
            label="Postres (%)"
            type="number"
            min="0"
            max="100"
            step="1"
            value={proporciones.postre}
            onChange={(e) => onChange("postre", e.target.value)}
          />

          <Input
            label="Bebidas (%)"
            type="number"
            min="0"
            max="100"
            step="1"
            value={proporciones.bebida}
            onChange={(e) => onChange("bebida", e.target.value)}
          />
        </div>

        <div className="flex justify-between items-center p-3 rounded-lg bg-surface-secondary">
          <span className="text-sm text-surface-muted">
            Total de proporciones
          </span>

          <span
            className={`font-semibold ${
              totalValido
                ? "text-status-success"
                : "text-status-error"
            }`}
          >
            {total}%
          </span>
        </div>

        {error && (
          <p className="text-sm text-status-error">
            {error}
          </p>
        )}
      </div>
    </Card>
  );
};
