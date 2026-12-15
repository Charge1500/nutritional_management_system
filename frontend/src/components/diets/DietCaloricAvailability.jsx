
export const DietCaloricAvailability = ({
  disponibilidad,
  cargando,
  error,
}) => {
  if (cargando) {
    return (
      <div className="rounded-xl border border-surface-border bg-surface p-5">
        <p className="text-sm text-surface-muted">
          Calculando disponibilidad calórica...
        </p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-4">
        <p className="text-sm text-red-700">{error}</p>
      </div>
    );
  }

  if (!disponibilidad) return null;

  const {
    menus_aprobados,
    kcal_promedio_por_menu,
    kcal_minimo,
    kcal_maximo,
    alimentos_sin_ficha,
    alimentos_por_nivel = [],
  } = disponibilidad;

  const hayMenus = menus_aprobados > 0;

  const formatearKcal = (valor) =>
    valor != null
      ? `${Number(valor).toLocaleString("es-ES", {
          maximumFractionDigits: 2,
        })} kcal`
      : "—";

  const niveles = [
    {
      nombre: "Bajo",
      valor: "bajo",
      color: "bg-green-100 text-green-700",
    },
    {
      nombre: "Medio",
      valor: "medio",
      color: "bg-yellow-100 text-yellow-700",
    },
    {
      nombre: "Alto",
      valor: "alto",
      color: "bg-red-100 text-red-700",
    },
  ];

  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold text-surface-foreground">
          Disponibilidad calórica
        </h2>
        <p className="mt-1 text-sm text-surface-muted">
          Resumen nutricional de los menús aprobados de esta dieta.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-surface-border bg-surface p-4">
          <p className="text-sm text-surface-muted">
            Menús aprobados
          </p>
          <p className="mt-2 text-2xl font-semibold text-surface-foreground">
            {menus_aprobados}
          </p>
        </div>

        <div className="rounded-xl border border-surface-border bg-surface p-4">
          <p className="text-sm text-surface-muted">
            Promedio por menú
          </p>
          <p className="mt-2 text-xl font-semibold text-surface-foreground">
            {hayMenus
              ? formatearKcal(kcal_promedio_por_menu)
              : "Sin datos"}
          </p>
        </div>

        <div className="rounded-xl border border-surface-border bg-surface p-4">
          <p className="text-sm text-surface-muted">
            Mínimo registrado
          </p>
          <p className="mt-2 text-xl font-semibold text-surface-foreground">
            {hayMenus ? formatearKcal(kcal_minimo) : "Sin datos"}
          </p>
        </div>

        <div className="rounded-xl border border-surface-border bg-surface p-4">
          <p className="text-sm text-surface-muted">
            Máximo registrado
          </p>
          <p className="mt-2 text-xl font-semibold text-surface-foreground">
            {hayMenus ? formatearKcal(kcal_maximo) : "Sin datos"}
          </p>
        </div>
      </div>

      {!hayMenus ? (
        <div className="rounded-xl border border-surface-border bg-surface p-5">
          <p className="text-sm text-surface-muted">
            Esta dieta todavía no tiene menús aprobados. La disponibilidad
            calórica se mostrará cuando existan menús aprobados.
          </p>
        </div>
      ) : (
        <div className="rounded-xl border border-surface-border bg-surface p-5 space-y-4">
          <h3 className="font-medium text-surface-foreground">
            Alimentos por nivel calórico
          </h3>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {niveles.map((nivel) => {
              const elemento = alimentos_por_nivel.find(
                (item) => item.nivel_calorico === nivel.valor
              );

              return (
                <div
                  key={nivel.valor}
                  className="flex items-center justify-between rounded-lg bg-background p-3"
                >
                  <span className={`rounded-full px-3 py-1 text-xs font-medium ${nivel.color}`}>
                    {nivel.nombre}
                  </span>

                  <span className="font-semibold text-surface-foreground">
                    {elemento?.alimentos ?? 0}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="rounded-xl border border-surface-border bg-surface p-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h3 className="font-medium text-surface-foreground">
              Alimentos sin ficha nutricional
            </h3>
            <p className="mt-1 text-sm text-surface-muted">
              No se incluyen en los cálculos calóricos.
            </p>
          </div>

          <span className="text-2xl font-semibold text-surface-foreground">
            {alimentos_sin_ficha ?? 0}
          </span>
        </div>
      </div>
    </section>
  );
};
