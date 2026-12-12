import { useMemo, useState } from "react";

export const ManualFoodSelector = ({
  alimentos = [],
  restricciones = [],
  idsSeleccionados = [],
  onChange,
}) => {
  const [busqueda, setBusqueda] = useState("");

  // Solo son obligatorias las restricciones
  // cuyo mínimo sea mayor que cero.
  const alimentosObligatorios = useMemo(() => {
    return restricciones.filter(
      (restriccion) => Number(restriccion.cantidad_minima) > 0
    );
  }, [restricciones]);

  // Identificadores de los alimentos obligatorios.
  const idsObligatorios = useMemo(() => {
    return alimentosObligatorios.map(
      (restriccion) => restriccion.alimento.id_alimento
    );
  }, [alimentosObligatorios]);

  // Alimentos del catálogo que todavía no están seleccionados.
  const alimentosDisponibles = useMemo(() => {
    return alimentos.filter(
      (alimento) =>
        !idsSeleccionados.includes(alimento.id_alimento)
    );
  }, [alimentos, idsSeleccionados]);

  // Filtrar catálogo por nombre.
  const alimentosFiltrados = useMemo(() => {
    const termino = busqueda.trim().toLowerCase();

    if (!termino) return alimentosDisponibles;

    return alimentosDisponibles.filter((alimento) =>
      alimento.nombre_alimento.toLowerCase().includes(termino)
    );
  }, [alimentosDisponibles, busqueda]);

  // Agregar alimento evitando IDs repetidos.
  const agregarAlimento = (idAlimento) => {
    if (idsSeleccionados.includes(idAlimento)) return;

    onChange([...idsSeleccionados, idAlimento]);
  };

  // Quitar alimento.
  const quitarAlimento = (idAlimento) => {
    onChange(
      idsSeleccionados.filter((id) => id !== idAlimento)
    );
  };

  const alimentosSeleccionados = alimentos.filter((alimento) =>
    idsSeleccionados.includes(alimento.id_alimento)
  );

  const obligatorioSeleccionado = (idAlimento) =>
    idsSeleccionados.includes(idAlimento);

  return (
    <div className="space-y-6">

      {/* Alimentos obligatorios */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-semibold text-surface-primary">
            Alimentos obligatorios
          </h3>

          <span className="text-sm text-surface-muted">
            {alimentosObligatorios.filter((restriccion) =>
              obligatorioSeleccionado(
                restriccion.alimento.id_alimento
              )
            ).length} / {alimentosObligatorios.length} incluidos
          </span>
        </div>

        {alimentosObligatorios.length === 0 ? (
          <p className="text-sm text-surface-muted">
            Esta dieta no tiene alimentos obligatorios.
          </p>
        ) : (
          <div className="space-y-2">
            {alimentosObligatorios.map((restriccion) => {
              const alimento = restriccion.alimento;
              const seleccionado = obligatorioSeleccionado(
                alimento.id_alimento
              );

              return (
                <div
                  key={alimento.id_alimento}
                  className="flex items-center justify-between gap-3 p-3 rounded-lg border border-surface-border"
                >
                  <div className="min-w-0">
                    <p className="font-medium text-surface-primary">
                      {alimento.nombre_alimento}
                    </p>

                    <p className="text-xs text-surface-muted mt-1">
                      Mínimo: {restriccion.cantidad_minima}
                      {" · "}
                      Máximo: {restriccion.cantidad_maxima}
                    </p>
                  </div>

                  {seleccionado ? (
                    <button
                      type="button"
                      onClick={() =>
                        quitarAlimento(alimento.id_alimento)
                      }
                      className="shrink-0 text-sm text-status-success hover:underline"
                    >
                      Incluido
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() =>
                        agregarAlimento(alimento.id_alimento)
                      }
                      className="shrink-0 text-sm text-health-600 hover:underline"
                    >
                      Agregar
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Catálogo de alimentos */}
      <section className="space-y-3">
        <h3 className="font-semibold text-surface-primary">
          Catálogo de alimentos
        </h3>

        <input
          type="text"
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          placeholder="Buscar alimento..."
          className="w-full rounded-lg border border-surface-border bg-background px-3 py-2 text-sm text-surface-primary outline-none focus:ring-2 focus:ring-health-500"
        />

        {alimentosFiltrados.length === 0 ? (
          <p className="text-sm text-surface-muted py-3">
            No hay alimentos disponibles que coincidan con la búsqueda.
          </p>
        ) : (
          <div className="space-y-2">
            {alimentosFiltrados.map((alimento) => (
              <div
                key={alimento.id_alimento}
                className="flex items-center justify-between gap-3 p-3 rounded-lg border border-surface-border"
              >
                <div className="min-w-0">
                  <p className="font-medium text-surface-primary">
                    {alimento.nombre_alimento}
                  </p>

                  <p className="text-xs text-surface-muted mt-1">
                    {alimento.tipo_preparacion} ·{" "}
                    {alimento.nivel_calorico}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    agregarAlimento(alimento.id_alimento)
                  }
                  className="shrink-0 text-sm text-health-600 hover:underline"
                >
                  Agregar +
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Alimentos seleccionados */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-semibold text-surface-primary">
            Alimentos seleccionados
          </h3>

          <span className="text-sm text-surface-muted">
            {alimentosSeleccionados.length} alimentos
          </span>
        </div>

        {alimentosSeleccionados.length === 0 ? (
          <p className="text-sm text-surface-muted">
            Todavía no has agregado alimentos al menú.
          </p>
        ) : (
          <div className="space-y-2">
            {alimentosSeleccionados.map((alimento) => {
              const esObligatorio = idsObligatorios.includes(
                alimento.id_alimento
              );

              return (
                <div
                  key={alimento.id_alimento}
                  className="flex items-center justify-between gap-3 p-3 rounded-lg bg-surface-secondary"
                >
                  <div className="min-w-0">
                    <p className="font-medium text-surface-primary">
                      {alimento.nombre_alimento}
                    </p>

                    {esObligatorio && (
                      <span className="text-xs text-status-warning">
                        Obligatorio para esta dieta
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      quitarAlimento(alimento.id_alimento)
                    }
                    className="text-sm text-status-error hover:underline"
                  >
                    Quitar
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};

