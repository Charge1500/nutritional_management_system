
import { useMemo, useState } from "react";

export const ManualFoodSelector = ({
  alimentos = [],
  restricciones = [],
  idsSeleccionados = [],
  onChange,
}) => {
  const [busqueda, setBusqueda] = useState("");

  // Normalizamos los identificadores para evitar problemas
  // al comparar números con cadenas.
  const idsNormalizados = useMemo(
    () => idsSeleccionados.map(Number),
    [idsSeleccionados]
  );

  // Solo las restricciones con cantidad mínima mayor que cero
  // representan alimentos obligatorios.
  const alimentosObligatorios = useMemo(
    () =>
      restricciones.filter(
        (restriccion) => Number(restriccion.cantidad_minima) > 0
      ),
    [restricciones]
  );

  const idsObligatorios = useMemo(
    () =>
      alimentosObligatorios
        .map((restriccion) => Number(restriccion.alimento?.id_alimento))
        .filter(Number.isFinite),
    [alimentosObligatorios]
  );

  // Evitamos mostrar en el catálogo los alimentos ya seleccionados.
  const alimentosDisponibles = useMemo(
    () =>
      alimentos.filter(
        (alimento) =>
          !idsNormalizados.includes(Number(alimento.id_alimento))
      ),
    [alimentos, idsNormalizados]
  );

  // Filtramos el catálogo por nombre.
  const alimentosFiltrados = useMemo(() => {
    const termino = busqueda.trim().toLowerCase();

    if (!termino) return alimentosDisponibles;

    return alimentosDisponibles.filter((alimento) =>
      alimento.nombre_alimento?.toLowerCase().includes(termino)
    );
  }, [alimentosDisponibles, busqueda]);

  // Agregar alimento.
  const agregarAlimento = (idAlimento) => {
    const id = Number(idAlimento);

    if (!Number.isFinite(id) || idsNormalizados.includes(id)) return;

    onChange([...idsNormalizados, id]);
  };

  // Quitar alimento. Los obligatorios no se pueden eliminar.
  const quitarAlimento = (idAlimento) => {
    const id = Number(idAlimento);

    if (idsObligatorios.includes(id)) return;

    onChange(idsNormalizados.filter((idSeleccionado) => idSeleccionado !== id));
  };

  // Alimentos que están actualmente seleccionados.
  const alimentosSeleccionados = useMemo(
    () =>
      alimentos.filter((alimento) =>
        idsNormalizados.includes(Number(alimento.id_alimento))
      ),
    [alimentos, idsNormalizados]
  );

  const obligatorioSeleccionado = (idAlimento) =>
    idsNormalizados.includes(Number(idAlimento));

  return (
    <div className="space-y-6">
      {/* Alimentos obligatorios según la dieta */}
      <section className="space-y-3">
        <div>
          <h3 className="text-base font-semibold text-surface-primary">
            Alimentos obligatorios
          </h3>
          <p className="text-sm text-surface-muted mt-1">
            Estos alimentos deben formar parte del menú porque son requeridos
            por las restricciones de la dieta.
          </p>
        </div>

        {alimentosObligatorios.length === 0 ? (
          <p className="text-sm text-surface-muted">
            Esta dieta no tiene alimentos obligatorios.
          </p>
        ) : (
          <div className="space-y-2">
            {alimentosObligatorios.map((restriccion) => {
              const alimento = restriccion.alimento;

              if (!alimento?.id_alimento) return null;

              const seleccionado = obligatorioSeleccionado(
                alimento.id_alimento
              );

              return (
                <div
                  key={alimento.id_alimento}
                  className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 p-3 rounded-lg border border-surface-border bg-surface-secondary"
                >
                  <div>
                    <p className="font-medium text-surface-primary">
                      {alimento.nombre_alimento}
                    </p>

                    <p className="text-xs text-surface-muted mt-1">
                      Cantidad mínima: {restriccion.cantidad_minima}
                      {restriccion.cantidad_maxima != null &&
                        ` · Cantidad máxima: ${restriccion.cantidad_maxima}`}
                    </p>
                  </div>

                  <span className="text-xs font-medium text-status-success">
                    {seleccionado ? "Incluido · Obligatorio" : "Pendiente"}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Catálogo de alimentos */}
      <section className="space-y-3">
        <div>
          <h3 className="text-base font-semibold text-surface-primary">
            Catálogo de alimentos
          </h3>
          <p className="text-sm text-surface-muted mt-1">
            Busca y agrega los alimentos que deseas incluir en el menú.
          </p>
        </div>

        <input
          type="text"
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          placeholder="Buscar alimento..."
          className="w-full px-4 py-2.5 rounded-lg border border-surface-border bg-surface-primary text-surface-primary placeholder:text-surface-muted focus:outline-none focus:ring-2 focus:ring-health-500"
        />

        {alimentosFiltrados.length === 0 ? (
          <p className="text-sm text-surface-muted py-4 text-center">
            {busqueda.trim()
              ? "No se encontraron alimentos con ese nombre."
              : "No hay más alimentos disponibles para agregar."}
          </p>
        ) : (
          <div className="space-y-2">
            {alimentosFiltrados.map((alimento) => (
              <div
                key={alimento.id_alimento}
                className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 p-3 rounded-lg border border-surface-border"
              >
                <div>
                  <p className="font-medium text-surface-primary">
                    {alimento.nombre_alimento}
                  </p>

                  <p className="text-xs text-surface-muted mt-1">
                    {alimento.tipo_preparacion?.replaceAll("_", " ")}
                    {alimento.nivel_calorico &&
                      ` · Nivel calórico: ${alimento.nivel_calorico}`}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => agregarAlimento(alimento.id_alimento)}
                  className="px-3 py-2 rounded-lg text-sm font-medium text-health-700 bg-health-50 hover:bg-health-100 transition-colors"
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
        <div className="flex items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-surface-primary">
              Alimentos seleccionados
            </h3>
            <p className="text-sm text-surface-muted mt-1">
              Revisa los alimentos que formarán parte del menú.
            </p>
          </div>

          <span className="text-sm font-semibold text-surface-primary">
            {idsNormalizados.length}
          </span>
        </div>

        {idsNormalizados.length === 0 ? (
          <p className="text-sm text-surface-muted py-4 text-center">
            Todavía no has seleccionado alimentos.
          </p>
        ) : (
          <div className="space-y-2">
            {idsNormalizados.map((idAlimento) => {
              const alimento = alimentos.find(
                (item) => Number(item.id_alimento) === idAlimento
              );

              const esObligatorio = idsObligatorios.includes(idAlimento);

              return (
                <div
                  key={idAlimento}
                  className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 p-3 rounded-lg border border-surface-border"
                >
                  <div>
                    <p className="font-medium text-surface-primary">
                      {alimento?.nombre_alimento ||
                        `Alimento #${idAlimento}`}
                    </p>

                    {esObligatorio && (
                      <span className="text-xs text-status-success">
                        Obligatorio para esta dieta
                      </span>
                    )}

                    {alimento && (
                      <p className="text-xs text-surface-muted mt-1">
                        {alimento.tipo_preparacion?.replaceAll("_", " ")}
                        {alimento.nivel_calorico &&
                          ` · Nivel calórico: ${alimento.nivel_calorico}`}
                      </p>
                    )}
                  </div>

                  {esObligatorio ? (
                    <span className="text-xs font-medium text-status-success">
                      No se puede quitar
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => quitarAlimento(idAlimento)}
                      className="px-3 py-2 rounded-lg text-sm font-medium text-status-error hover:bg-status-error/10 transition-colors"
                    >
                      Quitar
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
