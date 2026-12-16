
import { Card } from "../../../components/Card";
import FieldError from "../../../components/FieldError";

export const DietGroupSelector = ({
  grupos = [],
  gruposSeleccionados = [],
  onChange,
  error,
}) => {
  return (
    <Card className="space-y-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-health-50 text-health-700">
            <span className="text-lg font-bold">02</span>
          </div>

          <div>
            <h2 className="font-semibold text-content">
              Grupos nutricionales
            </h2>
            <p className="mt-1 text-sm text-content-muted">
              Selecciona los grupos que formarán parte de esta dieta.
            </p>
          </div>
        </div>

        <span className="w-fit rounded-full bg-health-50 px-3 py-1 text-xs font-semibold text-health-700">
          {gruposSeleccionados.length} seleccionados
        </span>
      </div>

      <div className="border-t border-border pt-5">
        {grupos.length > 0 ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {grupos.map((grupo) => {
              const idGrupo = Number(
                grupo.id_grupo_nutricional ?? grupo.id
              );

              const seleccionado =
                gruposSeleccionados.includes(idGrupo);

              return (
                <label
                  key={idGrupo}
                  className={`flex cursor-pointer items-center gap-3 rounded-xl border p-4 transition-all ${
                    seleccionado
                      ? "border-health-500 bg-health-50/70 shadow-sm"
                      : "border-border bg-surface hover:border-health-300 hover:bg-background"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={seleccionado}
                    onChange={() => onChange(idGrupo)}
                    className="h-4 w-4 shrink-0 cursor-pointer accent-health-600"
                  />

                  <span
                    className={`text-sm font-medium ${
                      seleccionado
                        ? "text-health-800"
                        : "text-content"
                    }`}
                  >
                    {grupo.nombre_grupo}
                  </span>
                </label>
              );
            })}
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-border bg-background p-6 text-center">
            <p className="text-sm text-content-muted">
              No hay grupos nutricionales disponibles.
            </p>
          </div>
        )}

        <FieldError mensaje={error} />
      </div>
    </Card>
  );
};

