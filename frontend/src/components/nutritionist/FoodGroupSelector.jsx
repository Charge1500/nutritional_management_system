
const FoodGroupSelector = ({
  gruposDisponibles = [],
  idGrupoSeleccionado,
  cargando = false,
  error = null,
  onGrupoChange,
}) => {
  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold text-content">
          Grupo nutricional
        </h2>
        <p className="mt-1 text-sm text-content-muted">
          Selecciona el grupo nutricional al que pertenece este alimento.
        </p>
      </div>

      {cargando ? (
        <p className="text-sm text-content-muted">
          Cargando grupos nutricionales...
        </p>
      ) : error ? (
        <p className="text-sm text-red-600">{error}</p>
      ) : gruposDisponibles.length === 0 ? (
        <p className="rounded-xl bg-slate-50 p-4 text-sm text-content-muted">
          No hay grupos nutricionales disponibles.
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {gruposDisponibles.map((grupo) => {
            const seleccionado =
              Number(idGrupoSeleccionado) ===
              Number(grupo.id_grupo_nutricional);

            return (
              <label
                key={grupo.id_grupo_nutricional}
                className={`flex cursor-pointer items-center gap-3 rounded-xl border p-4 transition ${
                  seleccionado
                    ? "border-health-500 bg-health-50"
                    : "border-slate-200 hover:border-health-300"
                }`}
              >
                <input
                  type="radio"
                  name="grupo_nutricional"
                  value={grupo.id_grupo_nutricional}
                  checked={seleccionado}
                  onChange={() =>
                    onGrupoChange(grupo.id_grupo_nutricional)
                  }
                  className="h-4 w-4 accent-health-600"
                />

                <span className="text-sm font-medium text-content">
                  {grupo.nombre_grupo}
                </span>
              </label>
            );
          })}
        </div>
      )}
    </section>
  );
};

export default FoodGroupSelector;
