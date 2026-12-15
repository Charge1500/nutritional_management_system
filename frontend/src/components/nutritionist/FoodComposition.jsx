
const FoodCompositionSection = ({
  tipoAlimento,
  idsIngredientes = [],
  alimentosDisponibles = [],
  cargandoIngredientes = false,
  errorIngredientes = null,
  esEdicion = false,
  onTipoAlimentoChange,
  onIngredientesChange,
}) => {
  const seleccionarTipo = (tipo) => {
    if (esEdicion) return;

    onTipoAlimentoChange(tipo);

    // Si el alimento pasa a ser simple, elimina sus ingredientes.
    if (tipo === "simple") {
      onIngredientesChange([]);
    }
  };

  const cambiarIngrediente = (idIngrediente, seleccionado) => {
    const id = Number(idIngrediente);

    if (seleccionado) {
      // Evita agregar ingredientes duplicados.
      if (idsIngredientes.some((idActual) => Number(idActual) === id)) {
        return;
      }

      onIngredientesChange([...idsIngredientes, id]);
    } else {
      onIngredientesChange(
        idsIngredientes.filter((idActual) => Number(idActual) !== id)
      );
    }
  };

  const clasesTipo = (tipo) => {
    const seleccionado = tipoAlimento === tipo;

    return `rounded-xl border p-4 transition ${
      seleccionado
        ? "border-health-500 bg-health-50"
        : "border-slate-200 hover:border-health-300"
    } ${
      esEdicion
        ? "cursor-default"
        : "cursor-pointer"
    }`;
  };

  return (
    <section className="space-y-5">
      <div>
        <h2 className="text-lg font-semibold text-content">
          Composición del alimento
        </h2>

        <p className="mt-1 text-sm text-content-muted">
          {esEdicion
            ? "El tipo de alimento no se puede modificar durante la edición."
            : "Indica cómo está compuesto el alimento."}
        </p>
      </div>

      {/* Tipo de alimento */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className={clasesTipo("simple")}>
          <input
            type="radio"
            name="tipo_alimento"
            value="simple"
            checked={tipoAlimento === "simple"}
            onChange={() => seleccionarTipo("simple")}
            disabled={esEdicion}
            className="sr-only"
          />

          <span className="font-medium text-content">Simple</span>

          <p className="mt-1 text-sm text-content-muted">
            Alimento que no necesita ingredientes asociados.
          </p>
        </label>

        <label className={clasesTipo("compuesto")}>
          <input
            type="radio"
            name="tipo_alimento"
            value="compuesto"
            checked={tipoAlimento === "compuesto"}
            onChange={() => seleccionarTipo("compuesto")}
            disabled={esEdicion}
            className="sr-only"
          />

          <span className="font-medium text-content">Compuesto</span>

          <p className="mt-1 text-sm text-content-muted">
            Alimento elaborado a partir de otros alimentos.
          </p>
        </label>
      </div>

      {/* Ingredientes: se pueden modificar aunque estemos editando */}
      {tipoAlimento === "compuesto" && (
        <div className="space-y-3">
          <div>
            <h3 className="font-medium text-content">
              Ingredientes
            </h3>

            <p className="text-sm text-content-muted">
              Selecciona los alimentos que forman parte de este alimento.
            </p>
          </div>

          {cargandoIngredientes ? (
            <p className="text-sm text-content-muted">
              Cargando alimentos disponibles...
            </p>
          ) : errorIngredientes ? (
            <p className="text-sm text-red-600">
              {errorIngredientes}
            </p>
          ) : alimentosDisponibles.length === 0 ? (
            <p className="rounded-lg bg-slate-50 p-4 text-sm text-content-muted">
              No hay alimentos disponibles para seleccionar.
            </p>
          ) : (
            <div className="max-h-64 space-y-2 overflow-y-auto rounded-xl border border-slate-200 p-3">
              {alimentosDisponibles.map((alimento) => {
                const seleccionado = idsIngredientes.some(
                  (id) => Number(id) === Number(alimento.id_alimento)
                );

                return (
                  <label
                    key={alimento.id_alimento}
                    className="flex cursor-pointer items-center gap-3 rounded-lg p-3 hover:bg-slate-50"
                  >
                    <input
                      type="checkbox"
                      checked={seleccionado}
                      onChange={(e) =>
                        cambiarIngrediente(
                          alimento.id_alimento,
                          e.target.checked
                        )
                      }
                      className="h-4 w-4 rounded border-slate-300 text-health-600 focus:ring-health-500"
                    />

                    <span className="text-sm font-medium text-content">
                      {alimento.nombre_alimento}
                    </span>
                  </label>
                );
              })}
            </div>
          )}

          <p className="text-sm text-content-muted">
            {idsIngredientes.length} ingrediente(s) seleccionado(s).
          </p>
        </div>
      )}
    </section>
  );
};

export default FoodCompositionSection;
