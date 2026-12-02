import { useEffect } from "react";

export const ConfirmModal = ({
  abierto,
  titulo,
  mensaje,
  textoConfirmar = "Confirmar",
  textoCancelar = "Cancelar",
  cargando = false,
  peligro = false,
  onConfirmar,
  onCancelar,
}) => {
  // Cerrar con la tecla Escape.
  useEffect(() => {
    if (!abierto) return;

    const handleKey = (e) => {
      if (e.key === "Escape" && !cargando) onCancelar();
    };

    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [abierto, cargando, onCancelar]);

  if (!abierto) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      onClick={() => !cargando && onCancelar()}
    >
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className="text-lg font-semibold text-content">{titulo}</h2>

        <p className="mt-2 text-sm text-content-muted">{mensaje}</p>

        <div className="mt-6 flex justify-end gap-3">
          <button
            type="button"
            onClick={onCancelar}
            disabled={cargando}
            className="rounded-lg border border-border px-4 py-2 text-sm font-medium text-content transition hover:bg-gray-50 disabled:opacity-40"
          >
            {textoCancelar}
          </button>

          <button
            type="button"
            onClick={onConfirmar}
            disabled={cargando}
            className={`rounded-lg px-4 py-2 text-sm font-medium text-white transition disabled:cursor-not-allowed disabled:opacity-40 ${
              peligro
                ? "bg-red-600 hover:bg-red-700"
                : "bg-health-500 hover:bg-health-600"
            }`}
          >
            {cargando ? "Procesando..." : textoConfirmar}
          </button>
        </div>
      </div>
    </div>
  );
};