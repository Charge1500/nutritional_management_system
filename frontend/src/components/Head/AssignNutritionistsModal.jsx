
import { useState } from "react";
import { Card } from "../Card";
import { Button } from "../Button";

export const AssignNutritionistsModal = (props) => {
  if (!props.abierto) return null;

  return <ModalContenido {...props} />;
};

const ModalContenido = ({
  nutricionistas = [],
  asignados = [],
  cargando = false,
  guardando = false,
  error = "",
  onConfirmar,
  onCancelar,
}) => {
  const [seleccionados, setSeleccionados] = useState(
    () => asignados.map((nutricionista) => nutricionista.id_usuario)
  );

  const estaSeleccionado = (idUsuario) => {
    return seleccionados.includes(idUsuario);
  };

  const cambiarSeleccion = (idUsuario) => {
    setSeleccionados((actuales) => {
      if (actuales.includes(idUsuario)) {
        return actuales.filter((id) => id !== idUsuario);
      }

      return [...actuales, idUsuario];
    });
  };

  const confirmarAsignacion = () => {
    onConfirmar(seleccionados);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <Card className="w-full max-w-lg space-y-5">

        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-xl font-semibold text-health-900">
              Asignar nutricionistas
            </h2>

            <p className="mt-1 text-sm text-gray-500">
              Selecciona los nutricionistas que tendrán acceso a esta dieta.
            </p>
          </div>

          <button
            type="button"
            onClick={onCancelar}
            disabled={guardando}
            aria-label="Cerrar modal"
          >
            ✕
          </button>
        </div>

        {error && (
          <p
            role="alert"
            className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
          >
            {error}
          </p>
        )}

        <div className="max-h-80 space-y-2 overflow-y-auto">
          {cargando ? (
            <p className="py-8 text-center text-sm text-gray-500">
              Cargando nutricionistas...
            </p>
          ) : nutricionistas.length === 0 ? (
            <p className="py-8 text-center text-sm text-gray-500">
              No hay nutricionistas disponibles.
            </p>
          ) : (
            nutricionistas.map((nutricionista) => {
              const idUsuario = nutricionista.id_usuario;
              const seleccionado = estaSeleccionado(idUsuario);

              return (
                <label
                  key={idUsuario}
                  className={`flex cursor-pointer items-center gap-3 rounded-lg border p-3 transition ${
                    seleccionado
                      ? "border-health-500 bg-health-50"
                      : "border-gray-200 hover:bg-gray-50"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={seleccionado}
                    onChange={() => cambiarSeleccion(idUsuario)}
                    disabled={guardando}
                    className="h-4 w-4 accent-health-600"
                  />

                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-gray-800">
                      {nutricionista.nombre}
                    </p>

                    {nutricionista.email && (
                      <p className="truncate text-sm text-gray-500">
                        {nutricionista.email}
                      </p>
                    )}
                  </div>

                  {seleccionado && (
                    <span className="text-xs font-medium text-health-700">
                      Seleccionado
                    </span>
                  )}
                </label>
              );
            })
          )}
        </div>

        {!cargando && (
          <p className="text-sm text-gray-500">
            {seleccionados.length} nutricionista
            {seleccionados.length !== 1 ? "s" : ""} seleccionado
            {seleccionados.length !== 1 ? "s" : ""}
          </p>
        )}

        <div className="flex justify-end gap-3 border-t border-gray-100 pt-4">
          <Button
            variant="secondary"
            onClick={onCancelar}
            disabled={guardando}
          >
            Cancelar
          </Button>

          <Button
            onClick={confirmarAsignacion}
            disabled={cargando || guardando}
          >
            {guardando ? "Guardando..." : "Guardar asignación"}
          </Button>
        </div>
      </Card>
    </div>
  );
};
