// Aquí se traducen las claves técnicas (parámetros de generación) a etiquetas legibles y formatea las fechas de forma segura.

/// <summary>
/// Diccionario de claves técnicas de parámetros de generación a etiquetas
/// legibles. Object.freeze evita mutaciones accidentales desde otros módulos.
/// Si una clave no está aquí, formatParameters cae al nombre crudo de la
/// clave (Object.hasOwn evita leer claves heredadas como "toString").
/// </summary>
const PARAMETER_LABELS = Object.freeze({
  targetCalories: 'Calorías objetivo',
  mealsPerDay: 'Comidas por día',
  excludedGroups: 'Grupos excluidos',
  maxRepeatDays: 'Máx. días de repetición',
  proporcion_preparacion: 'Proporción de preparación',
  cantidad_total_alimentos: 'Cantidad total de alimentos',
  proporciones: 'Proporciones por tipo de preparación',
  grupos_requeridos: 'Grupos nutricionales requeridos',
});

/// <summary>
/// Formatea una fecha ISO o "YYYY-MM-DD" a "dd/mm/aaaa" en locale español.
/// Acepta dos formatos porque el backend puede entregar fechas con o sin hora.
/// Devuelve "-" ante valores nulos, vacíos o inválidos (fecha no parseable),
/// para que la UI muestre un marcador en lugar de "Invalid Date".
/// </summary>
/// <param name="isoString">Fecha en ISO completo o "YYYY-MM-DD".</param>
/// <returns>Fecha formateada o "-" si es inválida.</returns>
export function formatDate(isoString) {
  if (!isoString) return '-';

  // Si la cadena es formato solo fecha YYYY-MM-DD (ej: "2026-10-02")
  if (/^\d{4}-\d{2}-\d{2}$/.test(isoString)) {
    const [year, month, day] = isoString.split('-').map(Number);
    const date = new Date(year, month - 1, day);
    return date.toLocaleDateString('es-ES', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
  }

  // Si la cadena contiene marca ISO/Hora completa
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '-';

  return date.toLocaleDateString('es-ES', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

/// <summary>
/// Convierte un valor de parámetro a texto legible: null/undefined → "Ninguno",
/// arreglos vacíos → "Ninguno", objetos → "k: v, k: v", primitivos → String.
/// Se usa recursivamente para anidar objetos y arreglos dentro de parámetros.
/// </summary>
/// <param name="val">Valor a stringificar.</param>
/// <returns>Representación textual legible.</returns>
function stringifyValue(val) {
  if (val === null || val === undefined) return 'Ninguno';
  if (Array.isArray(val)) return val.length > 0 ? val.map(stringifyValue).join(', ') : 'Ninguno';
  if (typeof val === 'object') {
    const pairs = Object.entries(val).map(([k, v]) => `${k}: ${stringifyValue(v)}`);
    return pairs.length > 0 ? pairs.join(', ') : 'Ninguno';
  }
  return String(val);
}

/// <summary>
/// Formatea el objeto de parámetros de generación de menús a un texto plano
/// legible. Soporta tres formas: null/undefined/objeto vacío → "Sin parámetros";
/// string → se devuelve tal cual; objeto → "Etiqueta: valor | Etiqueta: valor"
/// usando PARAMETER_LABELS para traducir claves conocidas.
/// </summary>
/// <param name="parameters">Parámetros del menú (objeto, string o null).</param>
/// <returns>Texto plano mostrable en tabla y PDF.</returns>
export function formatParameters(parameters) {
  if (!parameters) return 'Sin parámetros'; // valor ausente o de tipo inesperado
  if (typeof parameters == 'string') return parameters; 
  if (typeof parameters !== 'object') return String(parameters); 
  
  const entries = Object.entries(parameters); // lista de pares [clave, valor]
  if (entries.length === 0) return 'Sin parámetros'; // objeto vacío

  return entries
    .map(([key, value]) => {
      // hasOwn evita leer claves heredadas como "toString" 
      const label = Object.hasOwn(PARAMETER_LABELS, key) ? PARAMETER_LABELS[key] : key;
return `${label}: ${stringifyValue(value)}`;
    })
    .join(' | ');
}