
import {
  describe,
  it,
  expect,
  beforeEach,
  vi,
} from 'vitest';

// Simulación del cliente HTTP.
vi.mock('../services/api', () => ({
  api: {
    get: vi.fn(),
  },
}));

import { api } from '../services/api';

import {
  getPerformanceMenuOptions,
  getPerformancePatientOptions,
  getPerformanceByCaloricLevel,
} from '../services/reportService';

// ============================================================
// DATOS DE PRUEBA
// ============================================================

const REPORT_ENDPOINT = '/reportes/desempeno-menu';

const MENUS = [
  {
    id_menu: 2,
    nombre_menu: 'Hipocalórico - Semana 2',
    id_dieta: 1,
    estado: 'aprobado',
  },
  {
    id_menu: 3,
    nombre_menu: 'Hipocalórico reforzado',
    id_dieta: 1,
    estado: 'aprobado',
  },
];

const PATIENTS = [
  {
    id_usuario: 7,
    nombre: 'Bruno Díaz',
    sala: 'Sala A',
    estado_cuenta: 'activa',
  },
  {
    id_usuario: 8,
    nombre: 'Carla Pérez',
    sala: 'Sala B',
    estado_cuenta: 'activa',
  },
];

// Respuesta simulada con la estructura real de FastAPI.
const PERFORMANCE = {
  id_menu: 2,
  nombre_menu: 'Hipocalórico - Semana 2',
  id_paciente: null,
  consumos: 20,
  tasa_aceptacion: 75,

  por_nivel_calorico: [
    {
      nivel_calorico: 'bajo',
      consumos: 10,
      aceptados: 8,
      rechazados: 2,
      tasa_aceptacion: 80,
    },
    {
      nivel_calorico: 'medio',
      consumos: 6,
      aceptados: 6,
      rechazados: 0,
      tasa_aceptacion: 100,
    },
    {
      nivel_calorico: 'alto',
      consumos: 4,
      aceptados: 1,
      rechazados: 3,
      tasa_aceptacion: 25,
    },
  ],

  por_alimento: [
    {
      id_alimento: 1,
      nombre_alimento: 'Guayaba fresca',
      nivel_calorico: 'bajo',
      calorias_totales: 68,
      consumos: 10,
      aceptados: 8,
      tasa_aceptacion: 80,
    },
    {
      id_alimento: 2,
      nombre_alimento: 'Arroz',
      nivel_calorico: 'medio',
      calorias_totales: 130,
      consumos: 6,
      aceptados: 6,
      tasa_aceptacion: 100,
    },
    {
      id_alimento: 3,
      nombre_alimento: 'Queso',
      nivel_calorico: 'alto',
      calorias_totales: 350,
      consumos: 4,
      aceptados: 1,
      tasa_aceptacion: 25,
    },
  ],
};

beforeEach(() => {
  vi.resetAllMocks();
});

// ============================================================
// SELECTOR DE MENÚS
// ============================================================

describe('Reporte 4 - Selector de menús', () => {

  it('consulta únicamente los menús aprobados', async () => {
    api.get.mockResolvedValueOnce({
      data: MENUS,
    });

    await getPerformanceMenuOptions();

    expect(api.get).toHaveBeenCalledTimes(1);

    expect(api.get).toHaveBeenCalledWith('/menus', {
      params: {
        estado: 'aprobado',
      },
    });
  });

  it('transforma correctamente los menús recibidos', async () => {
    api.get.mockResolvedValueOnce({
      data: MENUS,
    });

    const result = await getPerformanceMenuOptions();

    expect(result).toEqual([
      {
        id: '2',
        name: 'Hipocalórico - Semana 2',
        dietId: '1',
      },
      {
        id: '3',
        name: 'Hipocalórico reforzado',
        dietId: '1',
      },
    ]);
  });

  it('devuelve una lista vacía cuando no existen menús disponibles', async () => {
    api.get.mockResolvedValueOnce({
      data: [],
    });

    await expect(
      getPerformanceMenuOptions()
    ).resolves.toEqual([]);
  });

  it('rechaza respuestas con formato incorrecto', async () => {
    api.get.mockResolvedValueOnce({
      data: {
        menus: MENUS,
      },
    });

    await expect(
      getPerformanceMenuOptions()
    ).rejects.toThrow(/formato esperado/i);
  });

  it('propaga los errores del backend al consultar menús', async () => {
    const error = {
      response: {
        status: 500,
        data: {
          codigo: 'ERROR_SERVIDOR',
          mensaje: 'Error interno del servidor',
        },
      },
    };

    api.get.mockRejectedValueOnce(error);

    await expect(
      getPerformanceMenuOptions()
    ).rejects.toBe(error);
  });
});

// ============================================================
// SELECTOR DE PACIENTES
// ============================================================

describe('Reporte 4 - Selector de pacientes', () => {

  it('consulta los pacientes activos cuando el usuario es administrador', async () => {
    api.get.mockResolvedValueOnce({
      data: PATIENTS,
    });

    await getPerformancePatientOptions('1', 'admin');

    expect(api.get).toHaveBeenCalledTimes(1);

    expect(api.get).toHaveBeenCalledWith('/pacientes', {
      params: {
        estado_cuenta: 'activa',
      },
    });
  });

  it('consulta los pacientes de la dieta cuando el usuario es nutricionista', async () => {
    api.get.mockResolvedValueOnce({
      data: PATIENTS,
    });

    await getPerformancePatientOptions(
      '1',
      'nutricionista'
    );

    expect(api.get).toHaveBeenCalledTimes(1);

    expect(api.get).toHaveBeenCalledWith(
      '/dietas/1/pacientes'
    );
  });

  it('consulta los pacientes de la dieta cuando el usuario es jefe', async () => {
    api.get.mockResolvedValueOnce({
      data: PATIENTS,
    });

    await getPerformancePatientOptions('1', 'jefe');

    expect(api.get).toHaveBeenCalledTimes(1);

    expect(api.get).toHaveBeenCalledWith(
      '/dietas/1/pacientes'
    );
  });

  it('transforma correctamente los pacientes recibidos', async () => {
    api.get.mockResolvedValueOnce({
      data: PATIENTS,
    });

    const result = await getPerformancePatientOptions(
      '1',
      'nutricionista'
    );

    expect(result).toEqual([
      {
        id: '7',
        name: 'Bruno Díaz',
        room: 'Sala A',
      },
      {
        id: '8',
        name: 'Carla Pérez',
        room: 'Sala B',
      },
    ]);
  });

  it('maneja pacientes sin sala registrada', async () => {
    api.get.mockResolvedValueOnce({
      data: [
        {
          id_usuario: 9,
          nombre: 'Paciente de prueba',
        },
      ],
    });

    const result = await getPerformancePatientOptions(
      '1',
      'admin'
    );

    expect(result).toEqual([
      {
        id: '9',
        name: 'Paciente de prueba',
        room: null,
      },
    ]);
  });

  it('devuelve una lista vacía cuando no hay pacientes disponibles', async () => {
    api.get.mockResolvedValueOnce({
      data: [],
    });

    await expect(
      getPerformancePatientOptions(
        '1',
        'nutricionista'
      )
    ).resolves.toEqual([]);
  });

  it.each([
    'paciente',
    'desconocido',
    '',
    undefined,
  ])('rechaza un rol no autorizado: %s', async (role) => {
    await expect(
      getPerformancePatientOptions('1', role)
    ).rejects.toThrow(
      'El usuario no tiene permisos para consultar estos pacientes.'
    );

    expect(api.get).not.toHaveBeenCalled();
  });

  it.each([
    'abc',
    '0',
    '-1',
    '1.5',
    '',
  ])('rechaza un identificador de dieta inválido: %s', async (dietId) => {
    await expect(
      getPerformancePatientOptions(
        dietId,
        'nutricionista'
      )
    ).rejects.toThrow(
      'Identificador de dieta inválido'
    );

    expect(api.get).not.toHaveBeenCalled();
  });

  it('permite al administrador consultar pacientes sin identificador de dieta', async () => {
    api.get.mockResolvedValueOnce({
      data: PATIENTS,
    });

    await getPerformancePatientOptions('', 'admin');

    expect(api.get).toHaveBeenCalledWith('/pacientes', {
      params: {
        estado_cuenta: 'activa',
      },
    });
  });

  it('rechaza una respuesta de pacientes con formato incorrecto', async () => {
    api.get.mockResolvedValueOnce({
      data: null,
    });

    await expect(
      getPerformancePatientOptions('1', 'jefe')
    ).rejects.toThrow(/formato esperado/i);
  });

  it('propaga un error de autorización del backend', async () => {
    const error = {
      response: {
        status: 403,
        data: {
          codigo: 'NUTRICIONISTA_NO_AUTORIZADO',
          mensaje: 'No atiende esta dieta.',
        },
      },
    };

    api.get.mockRejectedValueOnce(error);

    await expect(
      getPerformancePatientOptions(
        '1',
        'nutricionista'
      )
    ).rejects.toBe(error);
  });
});

// ============================================================
// CONSULTA DEL REPORTE
// ============================================================

describe('Reporte 4 - Consulta y parámetros', () => {

  it('consulta el desempeño general de un menú', async () => {
    api.get.mockResolvedValueOnce({
      data: PERFORMANCE,
    });

    await getPerformanceByCaloricLevel('2');

    expect(api.get).toHaveBeenCalledTimes(1);

    expect(api.get).toHaveBeenCalledWith(
      REPORT_ENDPOINT,
      {
        params: {
          id_menu: 2,
        },
      }
    );
  });

  it('consulta el desempeño de un paciente específico', async () => {
    api.get.mockResolvedValueOnce({
      data: {
        ...PERFORMANCE,
        id_paciente: 7,
      },
    });

    const result =
      await getPerformanceByCaloricLevel('2', '7');

    expect(api.get).toHaveBeenCalledWith(
      REPORT_ENDPOINT,
      {
        params: {
          id_menu: 2,
          id_paciente: 7,
        },
      }
    );

    expect(result.patientId).toBe(7);
  });

  it.each([
    '',
    null,
    undefined,
  ])('omite el filtro de paciente cuando está vacío: %s', async (patientId) => {
    api.get.mockResolvedValueOnce({
      data: PERFORMANCE,
    });

    await getPerformanceByCaloricLevel(
      '2',
      patientId
    );

    expect(api.get).toHaveBeenCalledWith(
      REPORT_ENDPOINT,
      {
        params: {
          id_menu: 2,
        },
      }
    );
  });

  it('acepta identificadores numéricos', async () => {
    api.get.mockResolvedValueOnce({
      data: PERFORMANCE,
    });

    await getPerformanceByCaloricLevel(2, 7);

    expect(api.get).toHaveBeenCalledWith(
      REPORT_ENDPOINT,
      {
        params: {
          id_menu: 2,
          id_paciente: 7,
        },
      }
    );
  });

  it.each([
    'abc',
    '0',
    '-1',
    '1.5',
    '',
    null,
    undefined,
  ])('rechaza un identificador de menú inválido: %s', async (menuId) => {
    await expect(
      getPerformanceByCaloricLevel(menuId)
    ).rejects.toThrow(
      'Identificador de menú inválido'
    );

    expect(api.get).not.toHaveBeenCalled();
  });

  it.each([
    'abc',
    '0',
    '-1',
    '1.5',
  ])('rechaza un identificador de paciente inválido: %s', async (patientId) => {
    await expect(
      getPerformanceByCaloricLevel(
        '2',
        patientId
      )
    ).rejects.toThrow(
      'Identificador de paciente inválido'
    );

    expect(api.get).not.toHaveBeenCalled();
  });
});

// ============================================================
// TRANSFORMACIÓN Y ESTADÍSTICAS
// ============================================================

describe('Reporte 4 - Transformación de resultados', () => {

  it('transforma correctamente la información general del menú', async () => {
    api.get.mockResolvedValueOnce({
      data: PERFORMANCE,
    });

    const result =
      await getPerformanceByCaloricLevel('2');

    expect(result).toMatchObject({
      id: '2',
      menuId: 2,
      menuName: 'Hipocalórico - Semana 2',
      patientId: null,
      totalConsumptions: 20,
      acceptedConsumptions: 15,
      rejectedConsumptions: 5,
      acceptanceRate: 75,
    });
  });

  it('calcula los consumos aceptados sumando los niveles calóricos', async () => {
    api.get.mockResolvedValueOnce({
      data: PERFORMANCE,
    });

    const result =
      await getPerformanceByCaloricLevel('2');

    expect(result.acceptedConsumptions).toBe(15);
  });

  it('calcula los consumos rechazados sumando los niveles calóricos', async () => {
    api.get.mockResolvedValueOnce({
      data: PERFORMANCE,
    });

    const result =
      await getPerformanceByCaloricLevel('2');

    expect(result.rejectedConsumptions).toBe(5);

    expect(
      result.acceptedConsumptions +
      result.rejectedConsumptions
    ).toBe(result.totalConsumptions);
  });

  it('transforma los tres niveles calóricos', async () => {
    api.get.mockResolvedValueOnce({
      data: PERFORMANCE,
    });

    const result =
      await getPerformanceByCaloricLevel('2');

    expect(result.byLevel).toEqual([
      {
        id: 'bajo',
        level: 'bajo',
        totalConsumptions: 10,
        acceptedConsumptions: 8,
        rejectedConsumptions: 2,
        acceptanceRate: 80,
      },
      {
        id: 'medio',
        level: 'medio',
        totalConsumptions: 6,
        acceptedConsumptions: 6,
        rejectedConsumptions: 0,
        acceptanceRate: 100,
      },
      {
        id: 'alto',
        level: 'alto',
        totalConsumptions: 4,
        acceptedConsumptions: 1,
        rejectedConsumptions: 3,
        acceptanceRate: 25,
      },
    ]);
  });

  it('transforma correctamente el desempeño por alimento', async () => {
    api.get.mockResolvedValueOnce({
      data: PERFORMANCE,
    });

    const result =
      await getPerformanceByCaloricLevel('2');

    expect(result.byFood).toEqual([
      {
        id: '1',
        foodId: 1,
        name: 'Guayaba fresca',
        level: 'bajo',
        calories: 68,
        totalConsumptions: 10,
        acceptedConsumptions: 8,
        rejectedConsumptions: 2,
        acceptanceRate: 80,
      },
      {
        id: '2',
        foodId: 2,
        name: 'Arroz',
        level: 'medio',
        calories: 130,
        totalConsumptions: 6,
        acceptedConsumptions: 6,
        rejectedConsumptions: 0,
        acceptanceRate: 100,
      },
      {
        id: '3',
        foodId: 3,
        name: 'Queso',
        level: 'alto',
        calories: 350,
        totalConsumptions: 4,
        acceptedConsumptions: 1,
        rejectedConsumptions: 3,
        acceptanceRate: 25,
      },
    ]);
  });

  it('calcula los rechazos de cada alimento', async () => {
    api.get.mockResolvedValueOnce({
      data: PERFORMANCE,
    });

    const result =
      await getPerformanceByCaloricLevel('2');

    expect(
      result.byFood.map(
        (food) => food.rejectedConsumptions
      )
    ).toEqual([2, 0, 3]);
  });

  it('conserva los porcentajes devueltos por el backend sin multiplicarlos nuevamente', async () => {
    api.get.mockResolvedValueOnce({
      data: PERFORMANCE,
    });

    const result =
      await getPerformanceByCaloricLevel('2');

    expect(result.acceptanceRate).toBe(75);

    expect(
      result.byLevel.map(
        (level) => level.acceptanceRate
      )
    ).toEqual([80, 100, 25]);

    expect(
      result.byFood.map(
        (food) => food.acceptanceRate
      )
    ).toEqual([80, 100, 25]);
  });

  it('conserva las calorías cuando están disponibles', async () => {
    api.get.mockResolvedValueOnce({
      data: PERFORMANCE,
    });

    const result =
      await getPerformanceByCaloricLevel('2');

    expect(
      result.byFood.map((food) => food.calories)
    ).toEqual([68, 130, 350]);
  });

  it('maneja alimentos sin información calórica', async () => {
    api.get.mockResolvedValueOnce({
      data: {
        ...PERFORMANCE,

        por_alimento: PERFORMANCE.por_alimento.map(
          (food) => ({
            ...food,
            calorias_totales: null,
          })
        ),
      },
    });

    const result =
      await getPerformanceByCaloricLevel('2');

    expect(
      result.byFood.map((food) => food.calories)
    ).toEqual([null, null, null]);

    expect(result.totalConsumptions).toBe(20);
    expect(result.acceptanceRate).toBe(75);
  });

  it('conserva un valor calórico igual a cero', async () => {
    api.get.mockResolvedValueOnce({
      data: {
        ...PERFORMANCE,
        por_alimento: [
          {
            ...PERFORMANCE.por_alimento[0],
            calorias_totales: 0,
          },
          ...PERFORMANCE.por_alimento.slice(1),
        ],
      },
    });

    const result =
      await getPerformanceByCaloricLevel('2');

    expect(result.byFood[0].calories).toBe(0);
  });
});

// ============================================================
// RESULTADOS VACÍOS Y CASOS LÍMITE
// ============================================================

describe('Reporte 4 - Casos límite', () => {

  it('maneja un menú sin consumos registrados', async () => {
    api.get.mockResolvedValueOnce({
      data: {
        ...PERFORMANCE,
        consumos: 0,
        tasa_aceptacion: null,

        por_nivel_calorico:
          PERFORMANCE.por_nivel_calorico.map(
            (level) => ({
              ...level,
              consumos: 0,
              aceptados: 0,
              rechazados: 0,
              tasa_aceptacion: null,
            })
          ),

        por_alimento:
          PERFORMANCE.por_alimento.map(
            (food) => ({
              ...food,
              consumos: 0,
              aceptados: 0,
              tasa_aceptacion: null,
            })
          ),
      },
    });

    const result =
      await getPerformanceByCaloricLevel('2');

    expect(result.totalConsumptions).toBe(0);
    expect(result.acceptedConsumptions).toBe(0);
    expect(result.rejectedConsumptions).toBe(0);

    expect(result.acceptanceRate).toBeNull();

    expect(result.byLevel).toHaveLength(3);
    expect(result.byFood).toHaveLength(3);

    expect(
      result.byLevel.every(
        (level) =>
          level.acceptanceRate === null
      )
    ).toBe(true);

    expect(
      result.byFood.every(
        (food) =>
          food.acceptanceRate === null
      )
    ).toBe(true);
  });

  it('diferencia una aceptación de cero por ciento de la ausencia de consumos', async () => {
    api.get.mockResolvedValueOnce({
      data: {
        ...PERFORMANCE,
        tasa_aceptacion: 0,

        por_nivel_calorico:
          PERFORMANCE.por_nivel_calorico.map(
            (level) => ({
              ...level,
              aceptados: 0,
              rechazados: level.consumos,
              tasa_aceptacion: 0,
            })
          ),

        por_alimento:
          PERFORMANCE.por_alimento.map(
            (food) => ({
              ...food,
              aceptados: 0,
              tasa_aceptacion: 0,
            })
          ),
      },
    });

    const result =
      await getPerformanceByCaloricLevel('2');

    expect(result.totalConsumptions).toBe(20);
    expect(result.acceptedConsumptions).toBe(0);
    expect(result.rejectedConsumptions).toBe(20);

    expect(result.acceptanceRate).toBe(0);

    expect(
      result.byLevel.map(
        (level) => level.acceptanceRate
      )
    ).toEqual([0, 0, 0]);

    expect(
      result.byFood.map(
        (food) => food.acceptanceRate
      )
    ).toEqual([0, 0, 0]);
  });

  it('maneja un menú con todos los consumos aceptados', async () => {
    api.get.mockResolvedValueOnce({
      data: {
        ...PERFORMANCE,
        tasa_aceptacion: 100,

        por_nivel_calorico:
          PERFORMANCE.por_nivel_calorico.map(
            (level) => ({
              ...level,
              aceptados: level.consumos,
              rechazados: 0,
              tasa_aceptacion: 100,
            })
          ),

        por_alimento:
          PERFORMANCE.por_alimento.map(
            (food) => ({
              ...food,
              aceptados: food.consumos,
              tasa_aceptacion: 100,
            })
          ),
      },
    });

    const result =
      await getPerformanceByCaloricLevel('2');

    expect(result.acceptedConsumptions).toBe(20);
    expect(result.rejectedConsumptions).toBe(0);
    expect(result.acceptanceRate).toBe(100);
  });

  it('maneja un menú que contiene un único nivel calórico', async () => {
    api.get.mockResolvedValueOnce({
      data: {
        ...PERFORMANCE,
        consumos: 10,
        tasa_aceptacion: 80,
        por_nivel_calorico: [
          PERFORMANCE.por_nivel_calorico[0],
        ],
        por_alimento: [
          PERFORMANCE.por_alimento[0],
        ],
      },
    });

    const result =
      await getPerformanceByCaloricLevel('2');

    expect(result.byLevel).toHaveLength(1);
    expect(result.byLevel[0].level).toBe('bajo');

    expect(result.totalConsumptions).toBe(10);
    expect(result.acceptedConsumptions).toBe(8);
    expect(result.rejectedConsumptions).toBe(2);
  });

  it('maneja arreglos de resultados vacíos', async () => {
    api.get.mockResolvedValueOnce({
      data: {
        ...PERFORMANCE,
        consumos: 0,
        tasa_aceptacion: null,
        por_nivel_calorico: [],
        por_alimento: [],
      },
    });

    const result =
      await getPerformanceByCaloricLevel('2');

    expect(result.byLevel).toEqual([]);
    expect(result.byFood).toEqual([]);

    expect(result.totalConsumptions).toBe(0);
    expect(result.acceptedConsumptions).toBe(0);
    expect(result.rejectedConsumptions).toBe(0);
    expect(result.acceptanceRate).toBeNull();
  });

  it('conserva tasas de aceptación con decimales', async () => {
    api.get.mockResolvedValueOnce({
      data: {
        ...PERFORMANCE,
        consumos: 24,
        tasa_aceptacion: 70.83,

        por_nivel_calorico: [
          {
            nivel_calorico: 'bajo',
            consumos: 24,
            aceptados: 17,
            rechazados: 7,
            tasa_aceptacion: 70.83,
          },
        ],

        por_alimento: [
          {
            ...PERFORMANCE.por_alimento[0],
            consumos: 24,
            aceptados: 17,
            tasa_aceptacion: 70.83,
          },
        ],
      },
    });

    const result =
      await getPerformanceByCaloricLevel('2');

    expect(result.acceptanceRate).toBe(70.83);

    expect(
      result.byLevel[0].acceptanceRate
    ).toBe(70.83);

    expect(
      result.byFood[0].acceptanceRate
    ).toBe(70.83);
  });
});

// ============================================================
// MANEJO DE ERRORES
// ============================================================

describe('Reporte 4 - Manejo de errores', () => {

  it.each([
    null,
    undefined,
    [],
    'respuesta incorrecta',
    123,
  ])('rechaza una respuesta general inválida: %s', async (data) => {
    api.get.mockResolvedValueOnce({ data });

    await expect(
      getPerformanceByCaloricLevel('2')
    ).rejects.toThrow(
      'La respuesta del Reporte 4 no tiene el formato esperado.'
    );
  });

  it('rechaza una respuesta sin el arreglo de niveles calóricos', async () => {
    api.get.mockResolvedValueOnce({
      data: {
        ...PERFORMANCE,
        por_nivel_calorico: null,
      },
    });

    await expect(
      getPerformanceByCaloricLevel('2')
    ).rejects.toThrow(/formato esperado/i);
  });

  it('rechaza una respuesta sin el arreglo de alimentos', async () => {
    api.get.mockResolvedValueOnce({
      data: {
        ...PERFORMANCE,
        por_alimento: null,
      },
    });

    await expect(
      getPerformanceByCaloricLevel('2')
    ).rejects.toThrow(/formato esperado/i);
  });

  it('propaga un error 404 cuando el menú no existe', async () => {
    const error = {
      response: {
        status: 404,
        data: {
          codigo: 'NO_ENCONTRADO',
          mensaje: 'El menú no existe.',
        },
      },
    };

    api.get.mockRejectedValueOnce(error);

    await expect(
      getPerformanceByCaloricLevel('999')
    ).rejects.toBe(error);
  });

  it('propaga un error 403 de permisos', async () => {
    const error = {
      response: {
        status: 403,
        data: {
          codigo: 'SIN_PERMISO',
          mensaje: 'No tiene permisos.',
        },
      },
    };

    api.get.mockRejectedValueOnce(error);

    await expect(
      getPerformanceByCaloricLevel('2')
    ).rejects.toBe(error);
  });

  it('propaga un error 500 del servidor', async () => {
    const error = {
      response: {
        status: 500,
        data: {
          codigo: 'ERROR_SERVIDOR',
          mensaje: 'Error interno del servidor',
        },
      },
    };

    api.get.mockRejectedValueOnce(error);

    await expect(
      getPerformanceByCaloricLevel('2')
    ).rejects.toBe(error);
  });

  it('propaga los errores de conexión', async () => {
    const error = new Error(
      'No se pudo conectar con el servidor'
    );

    api.get.mockRejectedValueOnce(error);

    await expect(
      getPerformanceByCaloricLevel('2')
    ).rejects.toBe(error);
  });
});
