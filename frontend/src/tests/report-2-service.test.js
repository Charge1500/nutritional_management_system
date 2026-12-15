
import { describe, it, expect, beforeEach, vi } from 'vitest';

vi.mock('../services/api', () => ({
  api: {
    get: vi.fn(),
  },
}));

import { api } from '../services/api';

import {
  getMostUsedFoodsByDiet,
  getReportGroupOptions,
  DEFAULT_MOST_USED_LIMIT,
} from '../services/reportService';

beforeEach(() => {
  vi.resetAllMocks();
});

describe('Reporte 2 - Alimentos más utilizados', () => {

  it('consulta los alimentos de una dieta con límite predeterminado', async () => {
    api.get.mockResolvedValue({ data: [] });

    await getMostUsedFoodsByDiet('1');

    expect(DEFAULT_MOST_USED_LIMIT).toBe(10);

    expect(api.get).toHaveBeenCalledWith(
      '/reportes/alimentos-mas-utilizados',
      {
        params: {
          id_dieta: 1,
          limite: 10,
        },
      }
    );
  });

  it('transforma correctamente los alimentos devueltos por el backend', async () => {
    api.get.mockResolvedValue({
      data: [
        {
          id_alimento: 5,
          nombre_alimento: 'Pechuga de pollo',
          nivel_calorico: 'bajo',
          grupo: {
            id_grupo_nutricional: 3,
            nombre_grupo: 'Carnes',
          },
          veces_en_menus: 8,
        },
      ],
    });

    const result = await getMostUsedFoodsByDiet('1');

    expect(result).toEqual([
      {
        id: '5',
        id_alimento: 5,
        nombre_alimento: 'Pechuga de pollo',
        nivel_calorico: 'bajo',
        grupo: 'Carnes',
        veces_en_menus: 8,
      },
    ]);
  });

  it('envía correctamente todos los filtros seleccionados', async () => {
    api.get.mockResolvedValue({ data: [] });

    await getMostUsedFoodsByDiet('2', 20, {
      nivel_calorico: 'medio',
      id_grupo: '3',
    });

    expect(api.get).toHaveBeenCalledWith(
      '/reportes/alimentos-mas-utilizados',
      {
        params: {
          id_dieta: 2,
          limite: 20,
          nivel_calorico: 'medio',
          id_grupo: 3,
        },
      }
    );
  });

  it('omite los filtros opcionales cuando están vacíos', async () => {
    api.get.mockResolvedValue({ data: [] });

    await getMostUsedFoodsByDiet('1', 10, {
      nivel_calorico: '',
      id_grupo: '',
    });

    expect(api.get).toHaveBeenCalledWith(
      '/reportes/alimentos-mas-utilizados',
      {
        params: {
          id_dieta: 1,
          limite: 10,
        },
      }
    );
  });

  it('maneja alimentos sin grupo nutricional', async () => {
    api.get.mockResolvedValue({
      data: [
        {
          id_alimento: 8,
          nombre_alimento: 'Alimento de prueba',
          nivel_calorico: 'alto',
          grupo: null,
          veces_en_menus: 2,
        },
      ],
    });

    const result = await getMostUsedFoodsByDiet('1');

    expect(result[0].grupo).toBe('—');
  });

  it('devuelve una lista vacía cuando no existen resultados', async () => {
    api.get.mockResolvedValue({ data: [] });

    const result = await getMostUsedFoodsByDiet('1');

    expect(result).toEqual([]);
  });

  it.each(['abc', '0', '-1', '1.5', ''])(
    'rechaza el identificador de dieta inválido: %s',
    async (dietId) => {
      await expect(
        getMostUsedFoodsByDiet(dietId)
      ).rejects.toThrow('Identificador de dieta inválido');

      expect(api.get).not.toHaveBeenCalled();
    }
  );

  it.each([0, -1, 101, 2.5, 'abc'])(
    'rechaza el límite inválido: %s',
    async (limit) => {
      await expect(
        getMostUsedFoodsByDiet('1', limit)
      ).rejects.toThrow(
        'El límite debe ser un número entero entre 1 y 100.'
      );

      expect(api.get).not.toHaveBeenCalled();
    }
  );

  it.each([1, 100])(
    'acepta el límite válido: %s',
    async (limit) => {
      api.get.mockResolvedValue({ data: [] });

      await getMostUsedFoodsByDiet('1', limit);

      expect(api.get).toHaveBeenCalledWith(
        '/reportes/alimentos-mas-utilizados',
        {
          params: {
            id_dieta: 1,
            limite: limit,
          },
        }
      );
    }
  );

  it('rechaza un nivel calórico no válido', async () => {
    await expect(
      getMostUsedFoodsByDiet('1', 10, {
        nivel_calorico: 'extremo',
      })
    ).rejects.toThrow('Nivel calórico inválido');

    expect(api.get).not.toHaveBeenCalled();
  });

  it('rechaza un identificador de grupo no válido', async () => {
    await expect(
      getMostUsedFoodsByDiet('1', 10, {
        id_grupo: 'abc',
      })
    ).rejects.toThrow(
      'Identificador de grupo nutricional inválido'
    );

    expect(api.get).not.toHaveBeenCalled();
  });

  it('rechaza una respuesta del backend con formato incorrecto', async () => {
    api.get.mockResolvedValue({
      data: { alimentos: [] },
    });

    await expect(
      getMostUsedFoodsByDiet('1')
    ).rejects.toThrow();
  });

  it('propaga los errores devueltos por FastAPI', async () => {
    const error = {
      response: {
        status: 500,
        data: {
          codigo: 'ERROR_SERVIDOR',
          mensaje: 'Error interno',
          campos: null,
        },
      },
    };

    api.get.mockRejectedValue(error);

    await expect(
      getMostUsedFoodsByDiet('1')
    ).rejects.toBe(error);
  });
});

describe('Reporte 2 - Selector de grupos nutricionales', () => {

  it('consulta y transforma los grupos nutricionales', async () => {
    api.get.mockResolvedValue({
      data: [
        {
          id_grupo_nutricional: 1,
          nombre_grupo: 'Frutas',
        },
        {
          id_grupo_nutricional: 2,
          nombre_grupo: 'Verduras',
        },
      ],
    });

    const result = await getReportGroupOptions();

    expect(api.get).toHaveBeenCalledWith('/grupos');

    expect(result).toEqual([
      { id: '1', name: 'Frutas' },
      { id: '2', name: 'Verduras' },
    ]);
  });

  it('devuelve una lista vacía cuando no existen grupos', async () => {
    api.get.mockResolvedValue({ data: [] });

    expect(await getReportGroupOptions()).toEqual([]);
  });

  it('rechaza respuestas con formato incorrecto', async () => {
    api.get.mockResolvedValue({ data: null });

    await expect(
      getReportGroupOptions()
    ).rejects.toThrow();
  });

  it('propaga los errores al consultar los grupos', async () => {
    const error = {
      response: {
        status: 503,
      },
    };

    api.get.mockRejectedValue(error);

    await expect(
      getReportGroupOptions()
    ).rejects.toBe(error);
  });
});
