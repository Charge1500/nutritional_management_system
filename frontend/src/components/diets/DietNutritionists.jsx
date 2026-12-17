
import { Card } from "../Card";
import { Button } from "../Button";

export const DietNutritionists = ({
  nutricionistas = [],
  esJefe = false,
  onAsignar,
}) => {
  const cantidad = nutricionistas.length;

  return (
    <Card className="space-y-5">
      {/* Encabezado */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-content">
            Nutricionistas asignados
          </h2>

          <p className="mt-1 text-sm text-content-muted">
            Profesionales que trabajan con esta dieta.
          </p>
        </div>

        <span className="rounded-full bg-health-50 px-3 py-1 text-xs font-medium text-health-700">
          {cantidad} {cantidad === 1 ? "asignado" : "asignados"}
        </span>
      </div>

      {/* Lista de nutricionistas */}
      {cantidad === 0 ? (
        <div className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-gray-300 px-4 py-8 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-100">
            <span className="text-xl text-slate-500" aria-hidden="true">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.7"
                className="h-6 w-6"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2m12-13a4 4 0 1 1-8 0 4 4 0 0 1 8 0Zm2 5a4 4 0 0 1 4 4v2m-1-11a4 4 0 0 0 0-8"
                />
              </svg>
            </span>
          </div>

          <p className="font-medium text-content">
            No hay nutricionistas asignados
          </p>

          <p className="max-w-sm text-sm text-content-muted">
            Todavía no hay profesionales trabajando con esta dieta.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {nutricionistas.map((nutricionista) => (
            <div
              key={nutricionista.id_usuario}
              className="flex items-center gap-3 rounded-lg border border-gray-200 p-4"
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-health-50 text-health-700">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.7"
                  className="h-5 w-5"
                  aria-hidden="true"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M20 21a8 8 0 0 0-16 0m12-13a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z"
                  />
                </svg>
              </div>

              <div className="min-w-0">
                <p className="truncate font-medium text-content">
                  {nutricionista.nombre}
                </p>

                <p className="text-xs text-content-muted">
                  Nutricionista
                </p>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Acción exclusiva del jefe */}
      {esJefe && (
        <div className="flex justify-end border-t border-gray-100 pt-4">
          <Button
            variant="health"
            onClick={onAsignar}
            className="gap-2"
          >
            <span aria-hidden="true">+</span>
            Asignar
          </Button>
        </div>
      )}
    </Card>
  );
};
