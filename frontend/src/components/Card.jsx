/// <summary>
/// Contenedor visual con fondo, borde, esquinas redondeadas y sombra suave.
/// Punto de partida común para tarjetas de la UI (listados, resúmenes,
/// accesos rápidos). className permite extensiones puntuales (padding,
/// tamaño) sin duplicar estilos.
/// </summary>
/// <param name="children">Contenido de la tarjeta.</param>
/// <param name="className">Clases adicionales para el contenedor.</param>
export const Card = ({ children, className = '' }) => {
  return (
    <div className={`bg-surface rounded-xl shadow-soft border border-gray-100 p-6 ${className}`}>
      {children}
    </div>
  );
};