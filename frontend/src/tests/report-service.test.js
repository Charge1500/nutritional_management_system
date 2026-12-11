import { describe, it, expect, beforeEach, vi } from 'vitest';

// Simular el cliente HTTP sin necesitar FastAPI durante los tests
vi.mock('../services/api', () => ({
  api: {
    get: vi.fn(),
  },
}));

import { api } from '../services/api';
import { getDietOptions } from '../services/reportApiService';

describe('ReportService - Selector de dietas', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('consulta solamente las dietas guardadas', async () => {
    api.get.mockResolvedValue({
      data: [
        {
          id_dieta: 1,
          nombre_dieta: 'Hipocalórica',
          programa: 'Control de peso',
          estado: 'guardado',
          fecha_creacion: '2026-08-10T10:00:00',
        },
      ],
    });

    const result = await getDietOptions();

    expect(api.get).toHaveBeenCalledWith(
      '/dietas',
      {
        params: {
          estado: 'guardado',
        },
      }
    );

    expect(result).toHaveLength(1);

    // El ID se adapta a texto para utilizarlo en el selector HTML
    expect(result[0].id).toBe('1');
    expect(typeof result[0].id).toBe('string');

    expect(result[0].name).toBe('Hipocalórica');

    // El servicio solo entrega los campos necesarios para el selector
    expect(result[0]).not.toHaveProperty('estado');
  });

  it('devuelve una lista vacía si no existen dietas guardadas', async () => {
    api.get.mockResolvedValue({
      data: [],
    });

    const result = await getDietOptions();

    expect(result).toEqual([]);
  });

  it('propaga los errores de FastAPI', async () => {
    api.get.mockRejectedValue({
      response: {
        status: 500,
        data: {
          codigo: 'ERROR_SERVIDOR',
          mensaje: 'Error interno',
          campos: null,
        },
      },
    });

    await expect(
      getDietOptions()
    ).rejects.toMatchObject({
      response: {
        status: 500,
      },
    });
  });
});