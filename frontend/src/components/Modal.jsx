/// <summary>
/// Modal genérico controlado por isOpen/onClose. Si isOpen es false no
/// renderiza nada (evita capturar clics). Incluye cabecera con título y
/// botón de cierre, y cuerpo con children. El overlay detiene la interacción
/// con el fondo (bg-opacity + z-50).
/// </summary>
/// <param name="isOpen">Controla la visibilidad.</param>
/// <param name="onClose">Callback al pulsar la ✕.</param>
/// <param name="title">Texto de la cabecera.</param>
/// <param name="children">Contenido del cuerpo.</param>
export const Modal = ({ isOpen, onClose, title, children }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto overflow-x-hidden bg-content bg-opacity-50 p-4">
      <div className="relative w-full max-w-lg rounded-xl bg-surface p-6 shadow-soft">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold text-content">{title}</h3>
          <button 
            onClick={onClose}
            className="text-content-muted hover:text-content focus:outline-none"
          >
            ✕
          </button>
        </div>
        <div className="mt-2">
          {children}
        </div>
      </div>
    </div>
  );
};