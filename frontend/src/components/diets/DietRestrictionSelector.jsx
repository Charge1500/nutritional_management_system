import { Select } from "../Select"; 
import FieldError from "../FieldError";
import { useState } from "react";


export const DietRestrictionSelector = ({
  alimentos = [],
  restricciones = [],
  onChange,
  onRemove,
  error,
}) => {
  const [alimentoSeleccionado, setAlimentoSeleccionado] = useState("");

  const idAlimento = Number(alimentoSeleccionado);

  const restriccionActual = restricciones.find(
    (restriccion) => restriccion.id_alimento === idAlimento
  );

  const opciones = [
    {
      tipo: "obligatorio",
      titulo: "Obligatorio",
      descripcion: "El alimento debe estar presente en el menú.",
      minimo: 1,
      maximo: 1,
    },
    {
      tipo: "prohibido",
      titulo: "Prohibido",
      descripcion: "El alimento no puede aparecer en el menú.",
      minimo: 0,
      maximo: 0,
    },
    {
      tipo: "sin_restriccion",
      titulo: "Sin restricción",
      descripcion: "El alimento puede aparecer o no.",
    },
  ];

  const obtenerNombreAlimento = (id) => {
    const alimento = alimentos.find(
      (item) => Number(item.id_alimento) === Number(id)
    );

    return alimento?.nombre_alimento ?? `Alimento ${id}`;
  };

  const manejarSeleccion = (tipo) => {
    if (!idAlimento) return;

    onChange(idAlimento, tipo);
  };

  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-border bg-background p-4 sm:p-5">
        <h3 className="mb-1 text-sm font-semibold text-content">
          Configurar alimento
        </h3>

        <p className="mb-4 text-sm text-content-muted">
          Selecciona un alimento y establece cómo debe comportarse dentro
          de los menús de esta dieta.
        </p>

        <Select
          label="Alimento"
          value={alimentoSeleccionado}
          onChange={(e) => setAlimentoSeleccionado(e.target.value)}
          options={alimentos.map((alimento) => ({
            value: alimento.id_alimento,
            label: alimento.nombre_alimento,
          }))}
        />

        {alimentoSeleccionado && (
          <div className="mt-5 space-y-3">
            <p className="text-sm font-medium text-content">
              ¿Qué condición debe cumplir este alimento?
            </p>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              {opciones.map((opcion) => {
                const seleccionado =
                  opcion.tipo === "sin_restriccion"
                    ? !restriccionActual
                    : restriccionActual?.tipo === opcion.tipo;

                return (
                  <button
                    key={opcion.tipo}
                    type="button"
                    onClick={() => manejarSeleccion(opcion.tipo)}
                    className={`rounded-xl border p-4 text-left transition-all ${
                      seleccionado
                        ? "border-health-500 bg-health-50/70 ring-1 ring-health-500"
                        : "border-border bg-surface hover:border-health-300"
                    }`}
                  >
                    <span className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-content">
                        {opcion.titulo}
                      </span>

                      <span
                        className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                          seleccionado
                            ? "border-health-600 bg-health-600"
                            : "border-border"
                        }`}
                      >
                        {seleccionado && (
                          <span className="h-1.5 w-1.5 rounded-full bg-white" />
                        )}
                      </span>
                    </span>

                    <span className="mt-2 block text-xs leading-relaxed text-content-muted">
                      {opcion.descripcion}
                    </span>
                  </button>
                );
              })}
            </div>

            {restriccionActual?.tipo === "incompatible" && (
              <p className="text-sm text-amber-700">
                Este alimento tiene una configuración anterior que debes
                actualizar seleccionando una de las tres opciones.
              </p>
            )}
          </div>
        )}
      </div>

      <FieldError mensaje={error} />

      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-content">
            Restricciones configuradas
          </h3>

          <span className="text-xs text-content-muted">
            {restricciones.length} en total
          </span>
        </div>

        {restricciones.length > 0 ? (
          <div className="space-y-2">
            {restricciones.map((restriccion) => (
              <div
                key={restriccion.id_alimento}
                className="flex flex-col gap-3 rounded-xl border border-border bg-surface p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <p className="font-medium text-content">
                    {obtenerNombreAlimento(restriccion.id_alimento)}
                  </p>

                  <span
                    className={`mt-1 inline-flex rounded-md px-2.5 py-1 text-xs font-medium ${
                      restriccion.tipo === "obligatorio"
                        ? "bg-green-50 text-green-700"
                        : restriccion.tipo === "prohibido"
                          ? "bg-red-50 text-red-700"
                          : "bg-amber-50 text-amber-700"
                    }`}
                  >
                    {restriccion.tipo === "obligatorio"
                      ? "Obligatorio"
                      : restriccion.tipo === "prohibido"
                        ? "Prohibido"
                        : `Configuración anterior: mínimo ${restriccion.cantidad_minima}, máximo ${restriccion.cantidad_maxima}`}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => onRemove(restriccion.id_alimento)}
                  className="self-start text-sm font-medium text-red-600 hover:text-red-700 sm:self-center"
                >
                  Quitar restricción
                </button>
              </div>
            ))}
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-border bg-background px-4 py-8 text-center">
            <p className="font-medium text-content">
              Todavía no hay restricciones
            </p>
            <p className="mt-1 text-sm text-content-muted">
              Puedes dejar los alimentos sin restricciones o configurar
              alguno como obligatorio o prohibido.
            </p>
          </div>
        )}
      </div>
    </div>
  );
};

