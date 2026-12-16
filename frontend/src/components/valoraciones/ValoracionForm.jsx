
import { Input } from "../Input";
import { Button } from "../Button";
import FieldError from "../FieldError";

export const ValoracionForm = ({
  puntuacion,
  onChangePuntuacion,
  observaciones,
  onChangeObservaciones,
  onSubmit,
  guardando = false,
  disabled = false,
  textoBoton = "Registrar valoración",
  errorPuntuacion,
  errorObservaciones,
}) => {
  const formularioDeshabilitado = disabled || guardando;

  const handleSubmit = (event) => {
    event.preventDefault();
    onSubmit?.(event);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div>
        <h2 className="text-base font-semibold text-content">
          Datos de la valoración
        </h2>

        <p className="mt-1 text-sm text-content-secondary">
          Introduce la puntuación y las observaciones correspondientes.
        </p>
      </div>

      <div>
        <Input
          id="puntuacion"
          label="Puntuación (de 1 a 100)"
          type="number"
          min="1"
          max="100"
          step="1"
          placeholder="Introduce una puntuación"
          value={puntuacion}
          onChange={onChangePuntuacion}
          required
          disabled={formularioDeshabilitado}
        />

        <FieldError mensaje={errorPuntuacion} />
      </div>

      <div className="flex flex-col space-y-1.5">
        <label
          htmlFor="observaciones"
          className="text-sm font-medium text-content"
        >
          Observaciones (opcional)
        </label>

        <textarea
          id="observaciones"
          rows={4}
          value={observaciones}
          onChange={onChangeObservaciones}
          placeholder="Escribe las observaciones de la valoración..."
          disabled={formularioDeshabilitado}
          className="block w-full resize-y rounded-lg border border-gray-300 bg-surface px-3 py-2 text-sm text-content placeholder-gray-400 shadow-sm transition-colors focus:border-health-500 focus:outline-none focus:ring-1 focus:ring-health-500 disabled:cursor-not-allowed disabled:opacity-50"
        />

        <FieldError mensaje={errorObservaciones} />
      </div>

      <div className="flex justify-end">
        <Button
          type="submit"
          disabled={formularioDeshabilitado || !puntuacion}
        >
          {guardando ? "Guardando..." : textoBoton}
        </Button>
      </div>
    </form>
  );
};
