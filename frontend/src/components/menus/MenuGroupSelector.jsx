
import { Card } from "../Card";

export const MenuGroupSelector = ({
  grupos,
  gruposSeleccionados,
  onChange,
  idDieta,
  cargando,
}) => {
  return (
    <Card>
      <div className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold text-surface-primary">
            Grupos nutricionales requeridos
          </h2>

          <p className="text-sm text-surface-muted mt-1">
            Selecciona los grupos que deben considerarse al
            generar el menú. Solo aparecen los grupos de la dieta
            seleccionada.
          </p>
        </div>

        {!idDieta ? (
          <p className="text-sm text-surface-muted">
            Primero debes seleccionar una dieta.
          </p>
        ) : cargando ? (
          <p className="text-sm text-surface-muted">
            Cargando grupos nutricionales...
          </p>
        ) : grupos.length === 0 ? (
          <p className="text-sm text-surface-muted">
            Esta dieta no tiene grupos nutricionales asociados.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {grupos.map((grupo) => {
              const idGrupo = grupo.id_grupo_nutricional;

              return (
                <label
                  key={idGrupo}
                  className="flex items-center gap-3 p-3 rounded-lg border border-surface-border cursor-pointer hover:bg-surface-secondary transition-colors"
                >
                  <input
                    type="checkbox"
                    checked={gruposSeleccionados.includes(idGrupo)}
                    onChange={() => onChange(idGrupo)}
                    className="accent-health-600"
                  />

                  <span className="text-sm text-surface-primary">
                    {grupo.nombre_grupo}
                  </span>
                </label>
              );
            })}
          </div>
        )}
      </div>
    </Card>
  );
};
