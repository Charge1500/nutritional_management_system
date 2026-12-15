
import { useState } from "react";
import { Select } from "../Select";
import { Card } from "../Card";
import { Button } from "../Button";
export const SolicitudNutricionistaForm = ({
  destinatarios = [],
  onSubmit,
  onCancel,
  cargando = false,
  error = "",
}) => {
  const [idDestinatario, setIdDestinatario] = useState("");
  const [tipo, setTipo] = useState("menu");
  const [descripcion, setDescripcion] = useState("");
  const [errores, setErrores] = useState({});

  const opcionesDestinatarios = destinatarios.map((usuario) => ({
    value: String(usuario.id_usuario),
    label: `${usuario.nombre}${usuario.rol === "jefe" ? " (Jefe)" : ""}`,
  }));

  const opcionesTipo = [
    { value: "menu", label: "Creación de menú" },
    { value: "alimento", label: "Creación de alimento" },
  ];

  const validarFormulario = () => {
    const nuevosErrores = {};

    if (!idDestinatario) {
      nuevosErrores.id_destinatario = "Selecciona un destinatario.";
    }

    if (!descripcion.trim()) {
      nuevosErrores.descripcion = "La descripción es obligatoria.";
    } else if (descripcion.trim().length > 2000) {
      nuevosErrores.descripcion =
        "La descripción no puede superar los 2000 caracteres.";
    }

    setErrores(nuevosErrores);

    return Object.keys(nuevosErrores).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!validarFormulario()) return;

    await onSubmit({
      id_destinatario: Number(idDestinatario),
      tipo,
      descripcion: descripcion.trim(),
    });
  };

  return (
    <Card className="space-y-5">
      <div>
        <h2 className="text-lg font-semibold text-content">
          Nueva solicitud
        </h2>
        <p className="mt-1 text-sm text-gray-500">
          Solicita a otro profesional la creación de un menú o alimento.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Destinatario */}
        <Select
          id="destinatario"
          label="Enviar solicitud a"
          options={opcionesDestinatarios}
          value={idDestinatario}
          onChange={(e) => {
            setIdDestinatario(e.target.value);
            setErrores((prev) => ({
              ...prev,
              id_destinatario: "",
            }));
          }}
          error={errores.id_destinatario}
          disabled={cargando}
        />

        {/* Tipo de solicitud */}
        <Select
          id="tipo"
          label="Tipo de solicitud"
          options={opcionesTipo}
          value={tipo}
          onChange={(e) => setTipo(e.target.value)}
          disabled={cargando}
        />

        {/* Descripción */}
        <div className="flex flex-col space-y-1.5">
          <label
            htmlFor="descripcion"
            className="text-sm font-medium text-content"
          >
            Descripción de la solicitud
          </label>

          <textarea
            id="descripcion"
            value={descripcion}
            onChange={(e) => {
              setDescripcion(e.target.value);
              setErrores((prev) => ({
                ...prev,
                descripcion: "",
              }));
            }}
            placeholder="Explica qué necesitas que realice el otro profesional..."
            rows={4}
            maxLength={2000}
            disabled={cargando}
            className="w-full resize-y rounded-lg border border-gray-300 bg-surface px-3 py-2 text-sm text-content shadow-sm focus:border-health-500 focus:outline-none focus:ring-1 focus:ring-health-500 disabled:opacity-60"
          />

          <div className="flex justify-between">
            {errores.descripcion ? (
              <span className="text-xs text-red-500">
                {errores.descripcion}
              </span>
            ) : (
              <span className="text-xs text-gray-400">
                Máximo 2000 caracteres.
              </span>
            )}

            <span className="text-xs text-gray-400">
              {descripcion.length}/2000
            </span>
          </div>
        </div>

        {/* Error del backend */}
        {error && (
          <div className="rounded-lg bg-red-50 p-3 text-sm text-red-600">
            {error}
          </div>
        )}

        {/* Acciones */}
        <div className="flex justify-end gap-3">
          <Button
            type="button"
            variant="secondary"
            onClick={onCancel}
            disabled={cargando}
          >
            Cancelar
          </Button>

          <Button
            type="submit"
            variant="health"
            disabled={cargando || destinatarios.length === 0}
          >
            {cargando ? "Enviando..." : "Enviar solicitud"}
          </Button>
        </div>
      </form>
    </Card>
  );
};
