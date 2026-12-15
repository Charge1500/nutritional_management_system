
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { useSortableData } from '../hooks/useSortableData';

const rows = [
  { nombre: 'Zanahoria', cantidad: 8 },
  { nombre: 'Arroz', cantidad: 3 },
  { nombre: 'Pollo', cantidad: 5 },
];

const columns = [
  {
    key: 'nombre',
    label: 'Nombre',
    getText: (row) => row.nombre,
    sortValue: (row) => row.nombre,
  },
  {
    key: 'cantidad',
    label: 'Cantidad',
    getText: (row) => row.cantidad,
    sortValue: (row) => row.cantidad,
  },
];

/// <summary>
/// Suite de pruebas unitarias para useSortableData.
/// Presupone que requestSort recibe la clave de la columna y que el primer
/// orden solicitado para una columna nueva es ascendente.
/// Verifica: orden inicial intacto, orden de texto y números, inversión de
/// dirección al segundo clic y no-mutación del arreglo original.
/// </summary>
describe('useSortableData', () => {
    
  /// <summary>Sin columna seleccionada, sortedRows devuelve las filas tal cual.</summary>
  it('conserva los datos originales antes de ordenar', () => {
    const { result } = renderHook(() => useSortableData(rows, columns));

    expect(result.current.sortedRows).toEqual(rows);
  });

  /// <summary>Primer clic en columna de texto → orden ascendente alfabético.</summary>
  it('ordena una columna de texto ascendentemente', () => {
    const { result } = renderHook(() => useSortableData(rows, columns));

    act(() => {
      result.current.requestSort('nombre');
    });

    expect(result.current.sortedRows.map((row) => row.nombre))
      .toEqual(['Arroz', 'Pollo', 'Zanahoria']);
  });

   /// <summary>Segundo clic en la misma columna invierte a descendente.</summary>
  it('invierte el orden al solicitar otra vez la misma columna', () => {
    const { result } = renderHook(() => useSortableData(rows, columns));

    act(() => {
      result.current.requestSort('nombre');
    });

    act(() => {
      result.current.requestSort('nombre');
    });

    expect(result.current.sortedRows.map((row) => row.nombre))
      .toEqual(['Zanahoria', 'Pollo', 'Arroz']);
  });

/// <summary>Columna numérica: orden ascendente por valor, no por texto.</summary>
  it('ordena correctamente valores numéricos', () => {
    const { result } = renderHook(() => useSortableData(rows, columns));

    act(() => {
      result.current.requestSort('cantidad');
    });

    expect(result.current.sortedRows.map((row) => row.cantidad))
      .toEqual([3, 5, 8]);
  });

  /// <summary>El arreglo original recibido no debe mutar al ordenar.</summary>
  it('no modifica el arreglo original recibido', () => {
    const original = [...rows];

    const { result } = renderHook(() => useSortableData(rows, columns));

    act(() => {
      result.current.requestSort('cantidad');
    });

    expect(rows).toEqual(original);
  });
});
