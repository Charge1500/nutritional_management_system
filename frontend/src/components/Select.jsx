/// <summary>
/// Select estilizado con label opcional, mensaje de error y tema por
/// contexto. El tema "food" usa colores de alimentos; por defecto "health".
/// Se pasa {...props} al <select> nativo para permitir value, onChange,
/// disabled, name, etc.
/// </summary>
/// <param name="label">Texto de la etiqueta (opcional).</param>
/// <param name="id">ID que conecta label y select vía htmlFor/id.</param>
/// <param name="options">Array de { value, label }.</param>
/// <param name="error">Si es truthy, pinta borde y ring rojos y muestra el mensaje.</param>
/// <param name="className">Clases extra para el contenedor.</param>
/// <param name="context">"health" (default) o "food" para el color del focus.</param>
export const Select = ({
  label,
  id,
  options = [],
  error,
  className = '',
  context = 'health',
  ...props
}) => {
  const focusRing = context === 'food' 
    ? 'focus:border-food-500 focus:ring-food-500' 
    : 'focus:border-health-500 focus:ring-health-500';

  return (
    <div className={`flex flex-col space-y-1.5 ${className}`}>
      {label && (
        <label htmlFor={id} className="text-sm font-medium text-content">
          {label}
        </label>
      )}
      <select
        id={id}
        className={`block w-full rounded-lg border border-gray-300 bg-surface px-3 py-2 text-sm text-content shadow-sm focus:outline-none focus:ring-1 transition-colors ${focusRing} ${error ? 'border-red-500 focus:border-red-500 focus:ring-red-500' : ''}`}
        {...props}
      >
        <option value="" disabled hidden>Seleccione una opción</option>
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>{opt.label}</option>
        ))}
      </select>
      {error && <span className="text-xs text-red-500">{error}</span>}
    </div>
  );
};