// este archivo es un hook reutilizable para ordenar tablas dinámicamente por columnas de texto o numéricas

import { useMemo, useState } from 'react';

/// <summary>
/// Determina si un valor debe tratarse como "vacío" al ordenar.
/// Los valores vacíos siempre van al final, sin importar la dirección,
/// para que las filas incompletas no dominen la vista.
/// </summary>
/// <param name="value">Valor a evaluar.</param>
/// <returns>true si es null, undefined o NaN.</returns>
const isEmpty = (value) => value === null || value === undefined || Number.isNaN(value);

/// <summary>
/// Compara dos valores no vacíos respetando el tipo.
/// Números: resta directa. Texto: localeCompare con locale español, orden
/// numérico interno ("2" antes de "10") y sensibilidad base (ignora tildes y
/// mayúsculas). Se eligió esta combinación para que el orden coincida con la
/// percepción del usuario en nombres de alimentos y fechas formateadas.
/// </summary>
/// <param name="a">Primer valor.</param>
/// <param name="b">Segundo valor.</param>
/// <returns>Número negativo, cero o positivo según el orden relativo.</returns>
const compareValues = (a, b) => {
  if (typeof a === 'number' && typeof b === 'number') return a - b; // números: resta directa

  // Texto: localeCompare respeta tildes y la ñ; numeric ordena "2" antes de "10".
  return String(a).localeCompare(String(b), 'es', { numeric: true, sensitivity: 'base' });
};

/// <summary>
/// Hook reutilizable para ordenar tablas dinámicamente por columnas de texto o
/// numéricas. No muta el arreglo recibido (usa [...rows].sort) y respeta el
/// orden original hasta que el usuario solicita un orden.
/// </summary>
/// <param name="rows">Filas a ordenar (no se modifican).</param>
/// <param name="columns">Definición de columnas: { key, getText, sortValue? }.
/// sortValue permite ordenar por un valor distinto al texto mostrado (p. ej.
/// la fecha real y no "14/09/2026").</param>
/// <returns>{ sortedRows, sortConfig, requestSort }: filas ordenadas, columna
/// y dirección activas, y función para solicitar un orden.</returns>
export function useSortableData(rows, columns) {
  const [sortConfig, setSortConfig] = useState({ key: null, direction: 'asc' }); // sin orden al inicio

  const sortedRows = useMemo(() => {
    if (!sortConfig.key) return rows; // sin columna elegida se respeta el orden original
    const column = columns.find((col) => col.key === sortConfig.key); // columna activa

    if (!column) return rows; // clave desconocida: no se ordena
    const getValue = column.sortValue ?? column.getText; // valor usado para comparar
    const factor = sortConfig.direction === 'asc' ? 1 : -1; // invierte el resultado si es descendente

    return [...rows].sort((rowA, rowB) => { // se copia el arreglo: sort() modifica el original
      const a = getValue(rowA);
      const b = getValue(rowB);

      if (isEmpty(a) && isEmpty(b)) return 0; // ambos vacíos: iguales
      if (isEmpty(a)) return 1; // vacío al final
      if (isEmpty(b)) return -1;
      return factor * compareValues(a, b); // comparación normal con el sentido elegido
    });
  }, [rows, columns, sortConfig]); // se recalcula solo si cambia alguno de estos

  /// <summary>
/// Solicita un nuevo ordenamiento por la columna indicada.
/// Regla no obvia: el primer clic en una columna nueva siempre es ascendente;
/// los clics subsiguientes en la misma columna alternan asc/desc.
/// </summary>
/// <param name="key">Clave de la columna (coincide con columns[].key).</param>
  const requestSort = (key) => {
    setSortConfig((current) => ({
      key,
      direction: current.key === key && current.direction === 'asc' ? 'desc' : 'asc',
    }));
  };

  return { sortedRows, sortConfig, requestSort };
}