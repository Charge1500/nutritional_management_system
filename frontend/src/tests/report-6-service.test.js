
import {
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import { api } from '../services/api';

import {
  DEFAULT_MIN_CONSUMPTIONS,
  getCaloricCorrelation,
  getCaloricCorrelationByDiet,
  getTop10FoodsByRejectionRate,
  getRevaluationVsRoomAverage,
} from '../services/reportService';

vi.mock('../services/api', () => ({
  api: {
    get: vi.fn(),
  },
}));

// ============================================================
// DATOS DE PRUEBA
// ============================================================

const REPORT = {
  id_dieta: null,

  por_dieta: [
    {
      id_dieta: 1,
      nombre_dieta: 'Hipocalórica',
      menus: 3,
      valoraciones: 13,
      coeficiente: -0.404,

      puntos: [
        {
          id_menu: 1,
          nivel_calorico_medio: 1,
          puntuacion_promedio: 86,
          valoraciones: 5,
        },
        {
          id_menu: 2,
          nivel_calorico_medio: 1.25,
          puntuacion_promedio: 78.5,
          valoraciones: 4,
        },
        {
          id_menu: 3,
          nivel_calorico_medio: 1,
          puntuacion_promedio: 77.5,
          valoraciones: 4,
        },
      ],

      por_nivel_calorico: [
        {
          nivel_calorico: 'bajo',
          menus: 3,
          valoraciones: 13,
          valoracion_promedio: 81.1,
        },
        {
          nivel_calorico: 'medio',
          menus: 0,
          valoraciones: 0,
          valoracion_promedio: null,
        },
        {
          nivel_calorico: 'alto',
          menus: 0,
          valoraciones: 0,
          valoracion_promedio: null,
        },
      ],
    },

    {
      id_dieta: 2,
      nombre_dieta: 'Diabética',
      menus: 2,
      valoraciones: 6,
      coeficiente: null,

      puntos: [
        {
          id_menu: 4,
          nivel_calorico_medio: 1,
          puntuacion_promedio: 87.7,
          valoraciones: 3,
        },
        {
          id_menu: 5,
          nivel_calorico_medio: 1.25,
          puntuacion_promedio: 87.7,
          valoraciones: 3,
        },
      ],

      por_nivel_calorico: [
        {
          nivel_calorico: 'bajo',
          menus: 2,
          valoraciones: 6,
          valoracion_promedio: 87.7,
        },
      ],
    },
  ],

  top_rechazados: [
    {
      id_alimento: 16,
      nombre_alimento: 'Jugo de naranja natural',
      nivel_calorico: 'medio',

      creador: {
        id_usuario: 3,
        nombre: 'Lic. Elena Torres',
      },

      dieta: {
        id_dieta: 3,
        nombre_dieta: 'Hiposódica',
      },

      consumos: 12,
      rechazos: 9,
      tasa_rechazo: 75,
    },

    {
      id_alimento: 20,
      nombre_alimento: 'Flan',
      nivel_calorico: 'alto',

      creador: {
        id_usuario: 5,
        nombre: 'Lic. Sofía Valdés',
      },

      dieta: {
        id_dieta: 4,
        nombre_dieta: 'Alta en proteínas',
      },

      consumos: 12,
      rechazos: 8,
      tasa_rechazo: 66.7,
    },

    {
      id_alimento: 1,
      nombre_alimento: 'Pechuga de pollo a la plancha',
      nivel_calorico: 'bajo',

      creador: {
        id_usuario: 4,
        nombre: 'Lic. Raimundo Peña',
      },

      dieta: {
        id_dieta: 1,
        nombre_dieta: 'Hipocalórica',
      },

      consumos: 68,
      rechazos: 19,
      tasa_rechazo: 27.9,
    },
  ],

  revalorizaciones: [
    {
      id_paciente: 6,
      nombre: 'Ana Lopez',
      sala: 'Sala A',

      dietas: [
        {
          id_dieta: 1,
          nombre_dieta: 'Hipocalórica',
        },
      ],

      aceptacion: {
        paciente: 78.9,
        sala: 74.4,
        diferencia: 4.5,
        pacientes_sala: 2,
      },

      valoracion: {
        paciente: 86.2,
        sala: 79.7,
        diferencia: 6.6,
        pacientes_sala: 2,
      },
    },

    {
      id_paciente: 13,
      nombre: 'Héctor Varela',
      sala: 'Sala C',

      dietas: [
        {
          id_dieta: 4,
          nombre_dieta: 'Alta en proteínas',
        },
      ],

      aceptacion: {
        paciente: 73.2,
        sala: 70.5,
        diferencia: 2.7,
        pacientes_sala: 2,
      },

      valoracion: {
        paciente: 70,
        sala: 86.5,
        diferencia: -16.5,
        pacientes_sala: 2,
      },
    },
  ],
};

function cloneReport() {
  return structuredClone(REPORT);
}

beforeEach(() => {
  vi.resetAllMocks();

  api.get.mockResolvedValue({
    data: cloneReport(),
  });
});

// ============================================================
// CONSULTAS HTTP
// ============================================================

describe('Reporte 6 - Consulta al backend', () => {

  it('establece un mínimo de consumos predeterminado de uno', () => {
    expect(DEFAULT_MIN_CONSUMPTIONS).toBe(1);
  });

  it('consulta todas las dietas por defecto', async () => {
    await getCaloricCorrelation();

    expect(api.get).toHaveBeenCalledWith(
      '/reportes/correlacion-calorica',
      {
        params: {
          min_consumos: 1,
        },
      }
    );
  });

  it('realiza una única petición para obtener los tres subreportes', async () => {
    const result = await getCaloricCorrelation();

    expect(api.get).toHaveBeenCalledTimes(1);

    expect(result.correlations).toHaveLength(2);
    expect(result.rejectedFoods).toHaveLength(3);
    expect(result.revaluations).toHaveLength(2);
  });

  it('envía el identificador de la dieta seleccionada', async () => {
    await getCaloricCorrelation('2');

    expect(api.get).toHaveBeenCalledWith(
      '/reportes/correlacion-calorica',
      {
        params: {
          id_dieta: 2,
          min_consumos: 1,
        },
      }
    );
  });

  it('acepta identificadores numéricos', async () => {
    await getCaloricCorrelation(2);

    expect(api.get).toHaveBeenCalledWith(
      '/reportes/correlacion-calorica',
      {
        params: {
          id_dieta: 2,
          min_consumos: 1,
        },
      }
    );
  });

  it('envía un mínimo de consumos personalizado', async () => {
    await getCaloricCorrelation('', 10);

    expect(api.get).toHaveBeenCalledWith(
      '/reportes/correlacion-calorica',
      {
        params: {
          min_consumos: 10,
        },
      }
    );
  });

  it('acepta el mínimo de consumos expresado como texto', async () => {
    await getCaloricCorrelation('', '5');

    expect(api.get).toHaveBeenCalledWith(
      '/reportes/correlacion-calorica',
      {
        params: {
          min_consumos: 5,
        },
      }
    );
  });

  it('combina ambos filtros', async () => {
    await getCaloricCorrelation('3', '15');

    expect(api.get).toHaveBeenCalledWith(
      '/reportes/correlacion-calorica',
      {
        params: {
          id_dieta: 3,
          min_consumos: 15,
        },
      }
    );
  });

  it.each([
    { value: '' },
    { value: null },
    { value: undefined },
  ])('omite una dieta no seleccionada: $value', async ({ value }) => {
    await getCaloricCorrelation(value);

    expect(api.get).toHaveBeenCalledWith(
      '/reportes/correlacion-calorica',
      {
        params: {
          min_consumos: 1,
        },
      }
    );
  });

  it('conserva el identificador de dieta devuelto por el backend', async () => {
    const data = cloneReport();

    data.id_dieta = 1;

    api.get.mockResolvedValue({ data });

    const result = await getCaloricCorrelation(1);

    expect(result.dietId).toBe(1);
  });
});

// ============================================================
// VALIDACIÓN DE FILTROS
// ============================================================

describe('Reporte 6 - Validación de filtros', () => {

  it.each([
    { value: 0 },
    { value: -1 },
    { value: 1.5 },
    { value: 'abc' },
    { value: '   ' },
    { value: true },
    { value: false },
    { value: NaN },
    { value: Infinity },
    { value: {} },
    { value: [] },
    { value: [1] },
    { value: Number.MAX_SAFE_INTEGER + 1 },
  ])('rechaza una dieta inválida: $value', async ({ value }) => {
    await expect(
      getCaloricCorrelation(value)
    ).rejects.toThrow('Identificador de dieta inválido');

    expect(api.get).not.toHaveBeenCalled();
  });

  it.each([
    { value: 0 },
    { value: -1 },
    { value: 1.5 },
    { value: '' },
    { value: '   ' },
    { value: 'abc' },
    { value: null },
    { value: true },
    { value: false },
    { value: NaN },
    { value: Infinity },
    { value: {} },
    { value: [] },
    { value: [5] },
    { value: Number.MAX_SAFE_INTEGER + 1 },
  ])('rechaza un mínimo inválido: $value', async ({ value }) => {
    await expect(
      getCaloricCorrelation('', value)
    ).rejects.toThrow('Mínimo de consumos inválido');

    expect(api.get).not.toHaveBeenCalled();
  });

  it('utiliza el mínimo predeterminado si es undefined', async () => {
    await getCaloricCorrelation('', undefined);

    expect(api.get).toHaveBeenCalledWith(
      '/reportes/correlacion-calorica',
      {
        params: {
          min_consumos: 1,
        },
      }
    );
  });

  it.each([1, 5, 10, 100, 1000])(
    'acepta un mínimo entero positivo: %s',
    async (minimum) => {

      await getCaloricCorrelation('', minimum);

      expect(api.get).toHaveBeenCalledWith(
        '/reportes/correlacion-calorica',
        {
          params: {
            min_consumos: minimum,
          },
        }
      );
    }
  );
});

// ============================================================
// REPORTE 6.1
// ============================================================

describe('Reporte 6.1 - Transformación de correlaciones', () => {

  it('transforma los datos generales de una dieta', async () => {
    const result = await getCaloricCorrelationByDiet();

    expect(result[0]).toMatchObject({
      id: '1',
      dietId: 1,
      dieta: 'Hipocalórica',
      totalMenus: 3,
      totalValoraciones: 13,
    });
  });

  it('conserva el coeficiente de Pearson del backend', async () => {
    const result = await getCaloricCorrelationByDiet();

    expect(result[0].pearson).toBe(-0.404);
  });

  it.each([-1, 0, 0.5, 1])(
    'conserva un coeficiente igual a %s',
    async (coefficient) => {

      const data = cloneReport();

      data.por_dieta[0].coeficiente = coefficient;

      api.get.mockResolvedValue({ data });

      const result = await getCaloricCorrelationByDiet();

      expect(result[0].pearson).toBe(coefficient);
      expect(result[0].insufficient).toBe(false);
    }
  );

  it('conserva un coeficiente no calculable como null', async () => {
    const result = await getCaloricCorrelationByDiet();

    expect(result[1].pearson).toBeNull();
    expect(result[1].insufficient).toBe(true);
  });

  it('no considera insuficiente una correlación igual a cero', async () => {
    const data = cloneReport();

    data.por_dieta[0].coeficiente = 0;

    api.get.mockResolvedValue({ data });

    const result = await getCaloricCorrelationByDiet();

    expect(result[0].insufficient).toBe(false);
  });

  it('extrae las puntuaciones promedio por nivel calórico', async () => {
    const result = await getCaloricCorrelationByDiet();

    expect(result[0].promedioBajo).toBe(81.1);
    expect(result[0].promedioMedio).toBeNull();
    expect(result[0].promedioAlto).toBeNull();
  });

  it('conserva los niveles no representados como null', async () => {
    const result = await getCaloricCorrelationByDiet();

    expect(result[1].promedioMedio).toBeNull();
    expect(result[1].promedioAlto).toBeNull();
  });

  it('transforma el detalle por nivel calórico', async () => {
    const result = await getCaloricCorrelationByDiet();

    expect(result[0].byLevel[0]).toEqual({
      id: 'bajo',
      level: 'bajo',
      menus: 3,
      valuations: 13,
      averageScore: 81.1,
    });
  });

  it('transforma los puntos del gráfico de dispersión', async () => {
    const result = await getCaloricCorrelationByDiet();

    expect(result[0].points[1]).toEqual({
      id: '2',
      menuId: 2,
      averageLevel: 1.25,
      averageScore: 78.5,
      valuations: 4,
    });
  });

  it('conserva los puntos aunque Pearson no sea calculable', async () => {
    const result = await getCaloricCorrelationByDiet();

    expect(result[1].pearson).toBeNull();
    expect(result[1].points).toHaveLength(2);
  });

  it('conserva puntuaciones aunque Pearson no sea calculable', async () => {
    const result = await getCaloricCorrelationByDiet();

    expect(result[1].promedioBajo).toBe(87.7);
  });

  it('no recalcula los valores enviados por el backend', async () => {
    const data = cloneReport();

    data.por_dieta[0].coeficiente = 0.123;
    data.por_dieta[0].por_nivel_calorico[0]
      .valoracion_promedio = 65.4;

    api.get.mockResolvedValue({ data });

    const result = await getCaloricCorrelationByDiet();

    expect(result[0].pearson).toBe(0.123);
    expect(result[0].promedioBajo).toBe(65.4);
  });

  it('maneja una dieta sin menús valorados', async () => {
    const data = cloneReport();

    data.por_dieta[0] = {
      id_dieta: 1,
      nombre_dieta: 'Hipocalórica',
      menus: 0,
      valoraciones: 0,
      coeficiente: null,
      puntos: [],
      por_nivel_calorico: [],
    };

    api.get.mockResolvedValue({ data });

    const result = await getCaloricCorrelationByDiet();

    expect(result[0]).toMatchObject({
      totalMenus: 0,
      totalValoraciones: 0,
      pearson: null,
      insufficient: true,
      promedioBajo: null,
      promedioMedio: null,
      promedioAlto: null,
      points: [],
      byLevel: [],
    });
  });

  it('envía el filtro de dieta desde el adaptador', async () => {
    await getCaloricCorrelationByDiet('1');

    expect(api.get).toHaveBeenCalledWith(
      '/reportes/correlacion-calorica',
      {
        params: {
          id_dieta: 1,
          min_consumos: 1,
        },
      }
    );
  });
});

// ============================================================
// REPORTE 6.2
// ============================================================

describe('Reporte 6.2 - Transformación del ranking', () => {

  it('transforma la información de los alimentos', async () => {
    const result = await getTop10FoodsByRejectionRate();

    expect(result[0]).toEqual({
      id: '16',
      rank: 1,
      id_alimento: 16,
      nombre_alimento: 'Jugo de naranja natural',
      nivel_calorico: 'medio',
      nutricionista_creador: 'Lic. Elena Torres',
      creatorId: 3,
      dieta_asociada: 'Hiposódica',
      dietId: 3,
      consumptions: 12,
      rejections: 9,
      tasa_rechazo: 75,
    });
  });

  it('asigna las posiciones según el orden del backend', async () => {
    const result = await getTop10FoodsByRejectionRate();

    expect(result.map((row) => row.rank)).toEqual([1, 2, 3]);
  });

  it('conserva el orden original de los alimentos', async () => {
    const result = await getTop10FoodsByRejectionRate();

    expect(result.map((row) => row.id_alimento)).toEqual([
      16, 20, 1,
    ]);
  });

  it('conserva las cantidades de consumos y rechazos', async () => {
    const result = await getTop10FoodsByRejectionRate();

    expect(result[2].consumptions).toBe(68);
    expect(result[2].rejections).toBe(19);
  });

  it('conserva el redondeo de la tasa realizado por el backend', async () => {
    const result = await getTop10FoodsByRejectionRate();

    expect(result[2].tasa_rechazo).toBe(27.9);
  });

  it('no recalcula la tasa de rechazo', async () => {
    const data = cloneReport();

    data.top_rechazados[0].tasa_rechazo = 74.99;

    api.get.mockResolvedValue({ data });

    const result = await getTop10FoodsByRejectionRate();

    expect(result[0].tasa_rechazo).toBe(74.99);
  });

  it('conserva una tasa de rechazo de cero', async () => {
    const data = cloneReport();

    data.top_rechazados[0].rechazos = 0;
    data.top_rechazados[0].tasa_rechazo = 0;

    api.get.mockResolvedValue({ data });

    const result = await getTop10FoodsByRejectionRate();

    expect(result[0].rejections).toBe(0);
    expect(result[0].tasa_rechazo).toBe(0);
  });

  it('conserva una tasa de rechazo de cien', async () => {
    const data = cloneReport();

    data.top_rechazados[0].rechazos = 12;
    data.top_rechazados[0].tasa_rechazo = 100;

    api.get.mockResolvedValue({ data });

    const result = await getTop10FoodsByRejectionRate();

    expect(result[0].tasa_rechazo).toBe(100);
  });

  it('conserva el ranking recibido aunque tenga menos de diez alimentos', async () => {
    const result = await getTop10FoodsByRejectionRate();

    expect(result).toHaveLength(3);
  });

  it('envía los dos filtros desde el adaptador', async () => {
    await getTop10FoodsByRejectionRate('4', 10);

    expect(api.get).toHaveBeenCalledWith(
      '/reportes/correlacion-calorica',
      {
        params: {
          id_dieta: 4,
          min_consumos: 10,
        },
      }
    );
  });
});

// ============================================================
// REPORTE 6.3
// ============================================================

describe('Reporte 6.3 - Transformación de revalorizaciones', () => {

  it('transforma los datos de cada paciente', async () => {
    const result = await getRevaluationVsRoomAverage();

    expect(result[0]).toMatchObject({
      id: '6',
      patientId: 6,
      patientName: 'Ana Lopez',
      room: 'Sala A',
    });
  });

  it('transforma las dietas del paciente', async () => {
    const result = await getRevaluationVsRoomAverage();

    expect(result[0].diets).toEqual([
      {
        id: '1',
        name: 'Hipocalórica',
      },
    ]);
  });

  it('permite pacientes con varias dietas', async () => {
    const data = cloneReport();

    data.revalorizaciones[0].dietas.push({
      id_dieta: 2,
      nombre_dieta: 'Diabética',
    });

    api.get.mockResolvedValue({ data });

    const result = await getRevaluationVsRoomAverage();

    expect(result[0].diets).toHaveLength(2);

    expect(result[0].diets[1]).toEqual({
      id: '2',
      name: 'Diabética',
    });
  });

  it('transforma la comparación de aceptación', async () => {
    const result = await getRevaluationVsRoomAverage();

    expect(result[0].acceptance).toEqual({
      patient: 78.9,
      room: 74.4,
      difference: 4.5,
      roomPatients: 2,
    });
  });

  it('transforma la comparación de valoraciones', async () => {
    const result = await getRevaluationVsRoomAverage();

    expect(result[0].valuation).toEqual({
      patient: 86.2,
      room: 79.7,
      difference: 6.6,
      roomPatients: 2,
    });
  });

  it('conserva una diferencia negativa', async () => {
    const result = await getRevaluationVsRoomAverage();

    expect(result[1].valuation.difference).toBe(-16.5);
  });

  it('no recalcula las diferencias redondeadas por el backend', async () => {
    const result = await getRevaluationVsRoomAverage();

    expect(result[0].valuation.difference).toBe(6.6);
  });

  it('conserva una diferencia igual a cero', async () => {
    const data = cloneReport();

    data.revalorizaciones[0].aceptacion.diferencia = 0;

    api.get.mockResolvedValue({ data });

    const result = await getRevaluationVsRoomAverage();

    expect(result[0].acceptance.difference).toBe(0);
  });

  it('conserva una aceptación igual a cero', async () => {
    const data = cloneReport();

    data.revalorizaciones[0].aceptacion.paciente = 0;

    api.get.mockResolvedValue({ data });

    const result = await getRevaluationVsRoomAverage();

    expect(result[0].acceptance.patient).toBe(0);
  });

  it('maneja una comparación sin datos suficientes', async () => {
    const data = cloneReport();

    data.revalorizaciones[0].aceptacion = {
      paciente: null,
      sala: null,
      diferencia: null,
      pacientes_sala: 0,
    };

    api.get.mockResolvedValue({ data });

    const result = await getRevaluationVsRoomAverage();

    expect(result[0].acceptance).toEqual({
      patient: null,
      room: null,
      difference: null,
      roomPatients: 0,
    });
  });

  it('conserva el indicador individual aunque falte el promedio de sala', async () => {
    const data = cloneReport();

    data.revalorizaciones[0].valoracion = {
      paciente: 86.2,
      sala: null,
      diferencia: null,
      pacientes_sala: 0,
    };

    api.get.mockResolvedValue({ data });

    const result = await getRevaluationVsRoomAverage();

    expect(result[0].valuation.patient).toBe(86.2);
    expect(result[0].valuation.room).toBeNull();
    expect(result[0].valuation.difference).toBeNull();
  });

  it('mantiene independientes los pacientes de referencia de cada métrica', async () => {
    const data = cloneReport();

    data.revalorizaciones[0].aceptacion.pacientes_sala = 3;
    data.revalorizaciones[0].valoracion.pacientes_sala = 1;

    api.get.mockResolvedValue({ data });

    const result = await getRevaluationVsRoomAverage();

    expect(result[0].acceptance.roomPatients).toBe(3);
    expect(result[0].valuation.roomPatients).toBe(1);
  });

  it('normaliza los indicadores opcionales ausentes', async () => {
    const data = cloneReport();

    data.revalorizaciones[0].aceptacion = {};

    api.get.mockResolvedValue({ data });

    const result = await getRevaluationVsRoomAverage();

    expect(result[0].acceptance).toEqual({
      patient: null,
      room: null,
      difference: null,
      roomPatients: 0,
    });
  });

  it('envía el filtro de dieta desde el adaptador', async () => {
    await getRevaluationVsRoomAverage('4');

    expect(api.get).toHaveBeenCalledWith(
      '/reportes/correlacion-calorica',
      {
        params: {
          id_dieta: 4,
          min_consumos: 1,
        },
      }
    );
  });
});

// ============================================================
// RESPUESTAS VACÍAS
// ============================================================

describe('Reporte 6 - Respuestas vacías', () => {

  it('maneja los tres subreportes sin resultados', async () => {
    api.get.mockResolvedValue({
      data: {
        id_dieta: null,
        por_dieta: [],
        top_rechazados: [],
        revalorizaciones: [],
      },
    });

    const result = await getCaloricCorrelation();

    expect(result).toEqual({
      dietId: null,
      correlations: [],
      rejectedFoods: [],
      revaluations: [],
    });
  });

  it.each([
    {
      field: 'por_dieta',
      fetcher: getCaloricCorrelationByDiet,
    },
    {
      field: 'top_rechazados',
      fetcher: getTop10FoodsByRejectionRate,
    },
    {
      field: 'revalorizaciones',
      fetcher: getRevaluationVsRoomAverage,
    },
  ])('maneja una sección vacía: $field', async ({
    field,
    fetcher,
  }) => {

    const data = cloneReport();

    data[field] = [];

    api.get.mockResolvedValue({ data });

    await expect(fetcher()).resolves.toEqual([]);
  });
});

// ============================================================
// RESPUESTAS INVÁLIDAS Y ERRORES
// ============================================================

describe('Reporte 6 - Manejo de errores', () => {

  it.each([
    { value: null },
    { value: undefined },
    { value: [] },
    { value: 'respuesta inválida' },
    { value: 123 },
    { value: true },
  ])('rechaza una respuesta general inválida: $value', async ({ value }) => {
    api.get.mockResolvedValue({
      data: value,
    });

    await expect(
      getCaloricCorrelation()
    ).rejects.toThrow('formato esperado');
  });

  it.each([
    'por_dieta',
    'top_rechazados',
    'revalorizaciones',
  ])('rechaza una sección inválida: %s', async (field) => {
    const data = cloneReport();

    data[field] = null;

    api.get.mockResolvedValue({ data });

    await expect(
      getCaloricCorrelation()
    ).rejects.toThrow('formato esperado');
  });

  it.each([
    'puntos',
    'por_nivel_calorico',
  ])('rechaza una distribución inválida: %s', async (field) => {
    const data = cloneReport();

    data.por_dieta[0][field] = {};

    api.get.mockResolvedValue({ data });

    await expect(
      getCaloricCorrelationByDiet()
    ).rejects.toThrow('formato esperado');
  });

  it('rechaza una lista de dietas del paciente inválida', async () => {
    const data = cloneReport();

    data.revalorizaciones[0].dietas = null;

    api.get.mockResolvedValue({ data });

    await expect(
      getRevaluationVsRoomAverage()
    ).rejects.toThrow('formato esperado');
  });

  it.each(['aceptacion', 'valoracion'])(
    'rechaza una comparación inválida: %s',
    async (field) => {

      const data = cloneReport();

      data.revalorizaciones[0][field] = null;

      api.get.mockResolvedValue({ data });

      await expect(
        getRevaluationVsRoomAverage()
      ).rejects.toThrow('formato esperado');
    }
  );

  it.each([400, 401, 403, 404, 422, 500])(
    'propaga el error HTTP %s',
    async (status) => {

      const error = {
        response: {
          status,
          data: {
            mensaje: 'Error del backend',
          },
        },
      };

      api.get.mockRejectedValue(error);

      await expect(
        getCaloricCorrelation()
      ).rejects.toBe(error);
    }
  );

  it('propaga los errores de conexión', async () => {
    const error = new Error('Network Error');

    api.get.mockRejectedValue(error);

    await expect(
      getCaloricCorrelation()
    ).rejects.toBe(error);
  });

  it.each([
    {
      name: '6.1',
      fetcher: getCaloricCorrelationByDiet,
    },
    {
      name: '6.2',
      fetcher: getTop10FoodsByRejectionRate,
    },
    {
      name: '6.3',
      fetcher: getRevaluationVsRoomAverage,
    },
  ])('propaga los errores desde el adaptador $name', async ({ fetcher }) => {
    const error = new Error('Error de consulta');

    api.get.mockRejectedValue(error);

    await expect(fetcher()).rejects.toBe(error);
  });
});
