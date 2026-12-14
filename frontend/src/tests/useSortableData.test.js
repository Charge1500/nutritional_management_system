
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

describe('useSortableData', () => {
  it('conserva los datos originales antes de ordenar', () => {
    const { result } = renderHook(() => useSortableData(rows, columns));

    expect(result.current.sortedRows).toEqual(rows);
  });

  it('ordena una columna de texto ascendentemente', () => {
    const { result } = renderHook(() => useSortableData(rows, columns));

    act(() => {
      result.current.requestSort('nombre');
    });

    expect(result.current.sortedRows.map((row) => row.nombre))
      .toEqual(['Arroz', 'Pollo', 'Zanahoria']);
  });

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

  it('ordena correctamente valores numéricos', () => {
    const { result } = renderHook(() => useSortableData(rows, columns));

    act(() => {
      result.current.requestSort('cantidad');
    });

    expect(result.current.sortedRows.map((row) => row.cantidad))
      .toEqual([3, 5, 8]);
  });

  it('no modifica el arreglo original recibido', () => {
    const original = [...rows];

    const { result } = renderHook(() => useSortableData(rows, columns));

    act(() => {
      result.current.requestSort('cantidad');
    });

    expect(rows).toEqual(original);
  });
});
