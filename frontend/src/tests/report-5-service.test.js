
import {
  describe,
  it,
  expect,
  beforeEach,
  vi,
} from 'vitest';

vi.mock('../services/api', () => ({
  api: {
    get: vi.fn(),
  },
}));

import { api } from '../services/api';

import {
  getDietComparison,
  getDietOptions,
} from '../services/reportService';

// ============================================================
// DATOS DE PRUEBA
// ============================================================

const ENDPOINT = '/reportes/comparacion-dietas';

const DIETS = [
  {
    id_dieta: 1,
    nombre_dieta: 'Alta en proteínas',
  },
  {
    id_dieta: 2,
    nombre_dieta: 'Diabética',
  },
];

const COMPARISON = [
  {
    id_dieta: 1,
    nombre_dieta: 'Alta en proteínas',
    menus_analizados: 2,

    distribucion_por_grupo: [
      { grupo: 'Carnes', alimentos: 7 },
      { grupo: 'Lácteos', alimentos: 4 },
      { grupo: 'Legumbres', alimentos: 2 },
      { grupo: 'Grasas', alimentos: 1 },
    ],

    distribucion_por_nivel: [
      { nivel_calorico: 'bajo', alimentos: 8 },
      { nivel_calorico: 'medio', alimentos: 4 },
      { nivel_calorico: 'alto', alimentos: 2 },
    ],

    kcal_promedio_por_menu: 1850,

    macronutrientes_pct: {
      proteinas: 35,
      carbohidratos: 40,
      grasas: 25,
    },

    ide: 7.5,
    cumple_equilibrio: false,
  },
  {
    id_dieta: 2,
    nombre_dieta: 'Diabética',
    menus_analizados: 2,

    distribucion_por_grupo: [
      { grupo: 'Carnes', alimentos: 3 },
      { grupo: 'Frutas', alimentos: 2 },
      { grupo: 'Lácteos', alimentos: 3 },
      { grupo: 'Legumbres', alimentos: 2 },
      { grupo: 'Verduras', alimentos: 5 },
      { grupo: 'Bebidas', alimentos: 1 },
    ],

    distribucion_por_nivel: [
      { nivel_calorico: 'bajo', alimentos: 14 },
      { nivel_calorico: 'medio', alimentos: 2 },
    ],

    kcal_promedio_por_menu: 1600,

    macronutrientes_pct: {
      proteinas: 25,
      carbohidratos: 45,
      grasas: 30,
    },

    ide: 2.5,
    cumple_equilibrio: false,
  },
];

beforeEach(() => {
  vi.resetAllMocks();
});

// ============================================================
// SELECTOR DE DIETAS
// ============================================================

describe('Reporte 5 - Selector de dietas', () => {

  it('consulta las dietas guardadas', async () => {
    api.get.mockResolvedValueOnce({
      data: DIETS,
    });

    await getDietOptions();

    expect(api.get).toHaveBeenCalledWith(
      '/dietas',
      {
        params: {
          estado: 'guardado',
        },
      }
    );
  });

  it('transforma las opciones de dietas', async () => {
    api.get.mockResolvedValueOnce({
      data: DIETS,
    });

    await expect(
      getDietOptions()
    ).resolves.toEqual([
      {
        id: '1',
        name: 'Alta en proteínas',
      },
      {
        id: '2',
        name: 'Diabética',
      },
    ]);
  });

  it('maneja una lista vacía de dietas', async () => {
    api.get.mockResolvedValueOnce({
      data: [],
    });

    await expect(
      getDietOptions()
    ).resolves.toEqual([]);
  });

  it('rechaza una respuesta incorrecta de dietas', async () => {
    api.get.mockResolvedValueOnce({
      data: null,
    });

    await expect(
      getDietOptions()
    ).rejects.toThrow(/formato esperado/i);
  });
});

// ============================================================
// PETICIONES HTTP
// ============================================================

describe('Reporte 5 - Consulta al backend', () => {

  it('consulta la comparación con tolerancia predeterminada', async () => {
    api.get.mockResolvedValueOnce({
      data: COMPARISON,
    });

    await getDietComparison(['1', '2']);

    expect(api.get).toHaveBeenCalledTimes(1);

    expect(api.get).toHaveBeenCalledWith(
      ENDPOINT,
      {
        params: {
          ids_dieta: '1,2',
          tolerancia: 5,
        },
      }
    );
  });

  it('envía una tolerancia personalizada', async () => {
    api.get.mockResolvedValueOnce({
      data: COMPARISON,
    });

    await getDietComparison(['1', '2'], 10);

    expect(api.get).toHaveBeenCalledWith(
      ENDPOINT,
      {
        params: {
          ids_dieta: '1,2',
          tolerancia: 10,
        },
      }
    );
  });

  it('acepta identificadores numéricos', async () => {
    api.get.mockResolvedValueOnce({
      data: COMPARISON,
    });

    await getDietComparison([1, 2]);

    expect(api.get).toHaveBeenCalledWith(
      ENDPOINT,
      {
        params: {
          ids_dieta: '1,2',
          tolerancia: 5,
        },
      }
    );
  });

  it('acepta una tolerancia expresada como texto', async () => {
    api.get.mockResolvedValueOnce({
      data: COMPARISON,
    });

    await getDietComparison(['1', '2'], '7.5');

    expect(api.get).toHaveBeenCalledWith(
      ENDPOINT,
      {
        params: {
          ids_dieta: '1,2',
          tolerancia: 7.5,
        },
      }
    );
  });

  it('elimina identificadores duplicados', async () => {
    api.get.mockResolvedValueOnce({
      data: COMPARISON,
    });

    await getDietComparison([
      '1',
      1,
      '2',
      2,
      '1',
    ]);

    expect(api.get).toHaveBeenCalledWith(
      ENDPOINT,
      {
        params: {
          ids_dieta: '1,2',
          tolerancia: 5,
        },
      }
    );
  });

  it('conserva el orden de selección de las dietas', async () => {
    api.get.mockResolvedValueOnce({
      data: [...COMPARISON].reverse(),
    });

    const result = await getDietComparison([
      '2',
      '1',
      '2',
    ]);

    expect(api.get).toHaveBeenCalledWith(
      ENDPOINT,
      {
        params: {
          ids_dieta: '2,1',
          tolerancia: 5,
        },
      }
    );

    expect(
      result.map((diet) => diet.id)
    ).toEqual(['2', '1']);
  });

  it('permite consultar una única dieta desde el servicio', async () => {
    api.get.mockResolvedValueOnce({
      data: [COMPARISON[0]],
    });

    const result =
      await getDietComparison(['1']);

    expect(api.get).toHaveBeenCalledWith(
      ENDPOINT,
      {
        params: {
          ids_dieta: '1',
          tolerancia: 5,
        },
      }
    );

    expect(result).toHaveLength(1);
  });

  it.each([0, 100, 0.5, 7.25])(
    'acepta una tolerancia válida: %s',
    async (tolerance) => {

      api.get.mockResolvedValueOnce({
        data: COMPARISON,
      });

      await getDietComparison(
        ['1', '2'],
        tolerance
      );

      expect(api.get).toHaveBeenCalledWith(
        ENDPOINT,
        {
          params: {
            ids_dieta: '1,2',
            tolerancia: tolerance,
          },
        }
      );
    }
  );
});

// ============================================================
// VALIDACIÓN DE IDENTIFICADORES
// ============================================================

describe('Reporte 5 - Validación de dietas', () => {

  it.each([
    [],
    null,
    undefined,
    '1,2',
    1,
    {},
  ])(
    'rechaza una selección inválida: %j',
    async (selection) => {

      await expect(
        getDietComparison(selection)
      ).rejects.toThrow(
        'Debes seleccionar al menos una dieta.'
      );

      expect(api.get).not.toHaveBeenCalled();
    }
  );

  it.each([
    'abc',
    '0',
    '-1',
    '1.5',
    '',
    null,
    undefined,
    Infinity,
    NaN,
    Number.MAX_SAFE_INTEGER + 1,
  ])(
    'rechaza un identificador inválido: %s',
    async (dietId) => {

      await expect(
        getDietComparison(['1', dietId])
      ).rejects.toThrow(
        'Identificador de dieta inválido'
      );

      expect(api.get).not.toHaveBeenCalled();
    }
  );
});

// ============================================================
// VALIDACIÓN DE TOLERANCIA
// ============================================================

describe('Reporte 5 - Validación de tolerancia', () => {

  it.each([
    -1,
    101,
    -0.1,
    100.1,
    'abc',
    '',
    '   ',
    null,
    true,
    false,
    NaN,
    Infinity,
    {},
    [],
  ])(
    'rechaza una tolerancia inválida: %j',
    async (tolerance) => {

      await expect(
        getDietComparison(
          ['1', '2'],
          tolerance
        )
      ).rejects.toThrow(
        'La tolerancia debe ser un número entre 0 y 100.'
      );

      expect(api.get).not.toHaveBeenCalled();
    }
  );

  it('utiliza la tolerancia predeterminada cuando es undefined', async () => {
    api.get.mockResolvedValueOnce({
      data: COMPARISON,
    });

    await getDietComparison(
      ['1', '2'],
      undefined
    );

    expect(api.get).toHaveBeenCalledWith(
      ENDPOINT,
      {
        params: {
          ids_dieta: '1,2',
          tolerancia: 5,
        },
      }
    );
  });
});

// ============================================================
// TRANSFORMACIÓN DE RESULTADOS
// ============================================================

describe('Reporte 5 - Transformación de resultados', () => {

  it('transforma correctamente los datos generales', async () => {
    api.get.mockResolvedValueOnce({
      data: COMPARISON,
    });

    const result =
      await getDietComparison(['1', '2']);

    expect(result).toHaveLength(2);

    expect(result[0]).toMatchObject({
      id: '1',
      dietId: 1,
      dietName: 'Alta en proteínas',
      analyzedMenus: 2,
      totalFoodAppearances: 14,
      averageCalories: 1850,
      ide: 7.5,
      meetsBalance: false,
    });

    expect(result[1]).toMatchObject({
      id: '2',
      dietId: 2,
      dietName: 'Diabética',
      analyzedMenus: 2,
      totalFoodAppearances: 16,
      averageCalories: 1600,
      ide: 2.5,
      meetsBalance: false,
    });
  });

  it('transforma la distribución por grupos nutricionales', async () => {
    api.get.mockResolvedValueOnce({
      data: COMPARISON,
    });

    const result =
      await getDietComparison(['1', '2']);

    expect(result[0].byGroup).toEqual([
      {
        id: 'Carnes',
        group: 'Carnes',
        foodCount: 7,
      },
      {
        id: 'Lácteos',
        group: 'Lácteos',
        foodCount: 4,
      },
      {
        id: 'Legumbres',
        group: 'Legumbres',
        foodCount: 2,
      },
      {
        id: 'Grasas',
        group: 'Grasas',
        foodCount: 1,
      },
    ]);
  });

  it('transforma la distribución por niveles calóricos', async () => {
    api.get.mockResolvedValueOnce({
      data: COMPARISON,
    });

    const result =
      await getDietComparison(['1', '2']);

    expect(result[0].byLevel).toEqual([
      {
        id: 'bajo',
        level: 'bajo',
        foodCount: 8,
      },
      {
        id: 'medio',
        level: 'medio',
        foodCount: 4,
      },
      {
        id: 'alto',
        level: 'alto',
        foodCount: 2,
      },
    ]);
  });

  it('calcula las apariciones a partir de los niveles calóricos', async () => {
    api.get.mockResolvedValueOnce({
      data: COMPARISON,
    });

    const result =
      await getDietComparison(['1', '2']);

    expect(
      result.map(
        (diet) => diet.totalFoodAppearances
      )
    ).toEqual([14, 16]);
  });

  it('no cuenta dos veces los alimentos presentes en varios grupos', async () => {
    api.get.mockResolvedValueOnce({
      data: [
        {
          ...COMPARISON[0],

          distribucion_por_grupo: [
            { grupo: 'Carnes', alimentos: 10 },
            { grupo: 'Otros', alimentos: 10 },
          ],
        },
      ],
    });

    const result =
      await getDietComparison(['1']);

    expect(
      result[0].totalFoodAppearances
    ).toBe(14);
  });

  it('transforma los porcentajes de macronutrientes', async () => {
    api.get.mockResolvedValueOnce({
      data: COMPARISON,
    });

    const result =
      await getDietComparison(['1', '2']);

    expect(result[0].macronutrients).toEqual({
      proteins: 35,
      carbohydrates: 40,
      fats: 25,
    });

    expect(result[1].macronutrients).toEqual({
      proteins: 25,
      carbohydrates: 45,
      fats: 30,
    });
  });

  it('conserva el aporte calórico promedio', async () => {
    api.get.mockResolvedValueOnce({
      data: COMPARISON,
    });

    const result =
      await getDietComparison(['1', '2']);

    expect(
      result.map((diet) => diet.averageCalories)
    ).toEqual([1850, 1600]);
  });

  it('conserva el IDE sin modificarlo', async () => {
    api.get.mockResolvedValueOnce({
      data: COMPARISON,
    });

    const result =
      await getDietComparison(['1', '2']);

    expect(
      result.map((diet) => diet.ide)
    ).toEqual([7.5, 2.5]);
  });

  it('conserva los tres estados del equilibrio', async () => {
    api.get.mockResolvedValueOnce({
      data: [
        {
          ...COMPARISON[0],
          cumple_equilibrio: true,
        },
        {
          ...COMPARISON[1],
          cumple_equilibrio: false,
        },
        {
          ...COMPARISON[0],
          id_dieta: 3,
          nombre_dieta: 'Hipocalórica',
          ide: null,
          cumple_equilibrio: null,
        },
      ],
    });

    const result =
      await getDietComparison(['1', '2', '3']);

    expect(
      result.map((diet) => diet.meetsBalance)
    ).toEqual([true, false, null]);
  });

  it('no recalcula el equilibrio únicamente a partir del IDE', async () => {
    api.get.mockResolvedValueOnce({
      data: COMPARISON,
    });

    const result =
      await getDietComparison(['1', '2'], 10);

    expect(result[1].ide).toBe(2.5);

    expect(
      result[1].meetsBalance
    ).toBe(false);
  });

  it('refleja el cambio de equilibrio enviado por el backend', async () => {
    api.get.mockResolvedValueOnce({
      data: COMPARISON,
    });

    api.get.mockResolvedValueOnce({
      data: [
        {
          ...COMPARISON[0],
          cumple_equilibrio: true,
        },
        COMPARISON[1],
      ],
    });

    const first =
      await getDietComparison(['1', '2'], 5);

    const second =
      await getDietComparison(['1', '2'], 10);

    expect(first[0].meetsBalance).toBe(false);
    expect(second[0].meetsBalance).toBe(true);

    expect(first[0].ide).toBe(second[0].ide);

    expect(
      second[0].totalFoodAppearances
    ).toBe(first[0].totalFoodAppearances);
  });
});

// ============================================================
// DATOS NULOS Y CASOS LÍMITE
// ============================================================

describe('Reporte 5 - Casos límite', () => {

  it('conserva las calorías desconocidas como null', async () => {
    api.get.mockResolvedValueOnce({
      data: [
        {
          ...COMPARISON[0],
          kcal_promedio_por_menu: null,
        },
      ],
    });

    const result =
      await getDietComparison(['1']);

    expect(
      result[0].averageCalories
    ).toBeNull();
  });

  it('conserva los macronutrientes desconocidos como null', async () => {
    api.get.mockResolvedValueOnce({
      data: [
        {
          ...COMPARISON[0],
          macronutrientes_pct: null,
        },
      ],
    });

    const result =
      await getDietComparison(['1']);

    expect(
      result[0].macronutrients
    ).toBeNull();
  });

  it('maneja una dieta sin IDE calculable', async () => {
    api.get.mockResolvedValueOnce({
      data: [
        {
          ...COMPARISON[0],
          ide: null,
          cumple_equilibrio: null,
        },
      ],
    });

    const result =
      await getDietComparison(['1']);

    expect(result[0].ide).toBeNull();

    expect(
      result[0].meetsBalance
    ).toBeNull();
  });

  it('conserva los valores numéricos iguales a cero', async () => {
    api.get.mockResolvedValueOnce({
      data: [
        {
          ...COMPARISON[0],
          kcal_promedio_por_menu: 0,
          ide: 0,

          macronutrientes_pct: {
            proteinas: 0,
            carbohidratos: 100,
            grasas: 0,
          },

          cumple_equilibrio: true,
        },
      ],
    });

    const result =
      await getDietComparison(['1']);

    expect(result[0].averageCalories).toBe(0);
    expect(result[0].ide).toBe(0);

    expect(
      result[0].macronutrients
    ).toEqual({
      proteins: 0,
      carbohydrates: 100,
      fats: 0,
    });
  });

  it('maneja una dieta sin menús aprobados', async () => {
    api.get.mockResolvedValueOnce({
      data: [
        {
          id_dieta: 1,
          nombre_dieta: 'Alta en proteínas',
          menus_analizados: 0,
          distribucion_por_grupo: [],
          distribucion_por_nivel: [],
          kcal_promedio_por_menu: null,
          macronutrientes_pct: null,
          ide: null,
          cumple_equilibrio: null,
        },
      ],
    });

    const result =
      await getDietComparison(['1']);

    expect(result[0]).toEqual({
      id: '1',
      dietId: 1,
      dietName: 'Alta en proteínas',
      analyzedMenus: 0,
      byGroup: [],
      byLevel: [],
      totalFoodAppearances: 0,
      averageCalories: null,
      macronutrients: null,
      ide: null,
      meetsBalance: null,
    });
  });

  it('maneja una dieta con un único nivel calórico', async () => {
    api.get.mockResolvedValueOnce({
      data: [
        {
          ...COMPARISON[0],

          distribucion_por_nivel: [
            {
              nivel_calorico: 'bajo',
              alimentos: 14,
            },
          ],
        },
      ],
    });

    const result =
      await getDietComparison(['1']);

    expect(result[0].byLevel).toHaveLength(1);

    expect(
      result[0].totalFoodAppearances
    ).toBe(14);
  });

  it('conserva los valores decimales', async () => {
    api.get.mockResolvedValueOnce({
      data: [
        {
          ...COMPARISON[0],
          kcal_promedio_por_menu: 1850.75,

          macronutrientes_pct: {
            proteinas: 22.4,
            carbohidratos: 48.1,
            grasas: 29.5,
          },

          ide: 3.275,
        },
      ],
    });

    const result =
      await getDietComparison(['1']);

    expect(
      result[0].averageCalories
    ).toBe(1850.75);

    expect(result[0].ide).toBe(3.275);

    expect(
      result[0].macronutrients
    ).toEqual({
      proteins: 22.4,
      carbohydrates: 48.1,
      fats: 29.5,
    });
  });

  it('maneja una respuesta sin dietas', async () => {
    api.get.mockResolvedValueOnce({
      data: [],
    });

    await expect(
      getDietComparison(['1', '2'])
    ).resolves.toEqual([]);
  });

  it('normaliza campos opcionales ausentes a null', async () => {
    api.get.mockResolvedValueOnce({
      data: [
        {
          id_dieta: 1,
          nombre_dieta: 'Alta en proteínas',
          menus_analizados: 0,
          distribucion_por_grupo: [],
          distribucion_por_nivel: [],
        },
      ],
    });

    const result =
      await getDietComparison(['1']);

    expect(result[0].averageCalories).toBeNull();
    expect(result[0].macronutrients).toBeNull();
    expect(result[0].ide).toBeNull();
    expect(result[0].meetsBalance).toBeNull();
  });
});

// ============================================================
// MANEJO DE ERRORES
// ============================================================

describe('Reporte 5 - Manejo de errores', () => {

  it.each([
    null,
    undefined,
    {},
    'respuesta inválida',
    123,
  ])(
    'rechaza una respuesta general inválida: %j',
    async (data) => {

      api.get.mockResolvedValueOnce({ data });

      await expect(
        getDietComparison(['1', '2'])
      ).rejects.toThrow(/formato esperado/i);
    }
  );

  it('rechaza una distribución por grupos inválida', async () => {
    api.get.mockResolvedValueOnce({
      data: [
        {
          ...COMPARISON[0],
          distribucion_por_grupo: null,
        },
      ],
    });

    await expect(
      getDietComparison(['1'])
    ).rejects.toThrow(
      /distribución por grupo nutricional/i
    );
  });

  it('rechaza una distribución por niveles inválida', async () => {
    api.get.mockResolvedValueOnce({
      data: [
        {
          ...COMPARISON[0],
          distribucion_por_nivel: null,
        },
      ],
    });

    await expect(
      getDietComparison(['1'])
    ).rejects.toThrow(
      /distribución por nivel calórico/i
    );
  });

  it.each([400, 403, 404, 422, 500])(
    'propaga el error HTTP %s',
    async (status) => {

      const error = {
        response: {
          status,
          data: {
            codigo: 'ERROR_PRUEBA',
            mensaje: 'Error del backend',
          },
        },
      };

      api.get.mockRejectedValueOnce(error);

      await expect(
        getDietComparison(['1', '2'])
      ).rejects.toBe(error);
    }
  );

  it('propaga los errores de conexión', async () => {
    const error = new Error(
      'No se pudo conectar con el servidor'
    );

    api.get.mockRejectedValueOnce(error);

    await expect(
      getDietComparison(['1', '2'])
    ).rejects.toBe(error);
  });
});
