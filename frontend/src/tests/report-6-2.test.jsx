
import {
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';

import { MemoryRouter } from 'react-router-dom';

import { api } from '../services/api';
import { useAuth } from '../hooks/useAuth';

import {
  ReportTop10Rejection,
} from '../pages/Reports/ReportTop10Rejection';

import {
  exportTableToPdf,
} from '../utils/exportToPdf';

import {
  exportChartToPdf,
} from '../utils/exportChartToPdf';

// ============================================================
// MOCKS
// ============================================================

vi.mock('../services/api', () => ({
  api: {
    get: vi.fn(),
  },
}));

vi.mock('../hooks/useAuth', () => ({
  useAuth: vi.fn(),
}));

vi.mock('../utils/exportToPdf', () => ({
  exportTableToPdf: vi.fn(),
}));

vi.mock('../utils/exportChartToPdf', () => ({
  exportChartToPdf: vi.fn(),
}));

vi.mock('recharts', () => ({
  ResponsiveContainer: ({ children }) => (
    <div>{children}</div>
  ),

  BarChart: ({ data }) => (
    <div data-testid="rejection-chart">
      {JSON.stringify(data)}
    </div>
  ),

  Bar: () => null,
  XAxis: () => null,
  YAxis: () => null,
  CartesianGrid: () => null,
  Tooltip: () => null,
  Legend: () => null,
}));

// ============================================================
// DATOS DE PRUEBA
// ============================================================

const DIETS = [
  { id_dieta: 1, nombre_dieta: 'Hipocalórica' },
  { id_dieta: 2, nombre_dieta: 'Diabética' },
  { id_dieta: 3, nombre_dieta: 'Hiposódica' },
  { id_dieta: 4, nombre_dieta: 'Alta en proteínas' },
];

const CREATORS = {
  elena: {
    id_usuario: 3,
    nombre: 'Lic. Elena Torres',
  },
  raimundo: {
    id_usuario: 4,
    nombre: 'Lic. Raimundo Peña',
  },
  sofia: {
    id_usuario: 5,
    nombre: 'Lic. Sofía Valdés',
  },
};

function makeFood(
  id,
  name,
  level,
  creator,
  dietId,
  consumptions,
  rejections,
  rate
) {

  return {
    id_alimento: id,
    nombre_alimento: name,
    nivel_calorico: level,
    creador: CREATORS[creator],

    dieta: DIETS.find(
      (diet) => diet.id_dieta === dietId
    ),

    consumos: consumptions,
    rechazos: rejections,
    tasa_rechazo: rate,
  };
}

const FOODS = [
  makeFood(
    16, 'Jugo de naranja natural', 'medio',
    'elena', 3, 12, 9, 75
  ),
  makeFood(
    20, 'Flan', 'alto',
    'sofia', 4, 12, 8, 66.7
  ),
  makeFood(
    9, 'Tortilla de huevo', 'medio',
    'sofia', 4, 24, 14, 58.3
  ),
  makeFood(
    11, 'Puré de papa', 'medio',
    'sofia', 3, 12, 7, 58.3
  ),
  makeFood(
    8, 'Frijoles negros', 'medio',
    'sofia', 1, 29, 15, 51.7
  ),
  makeFood(
    17, 'Cerdo asado', 'alto',
    'sofia', 4, 12, 5, 41.7
  ),
  makeFood(
    10, 'Lentejas guisadas', 'medio',
    'sofia', 2, 24, 8, 33.3
  ),
  makeFood(
    22, 'Potaje de lentejas con vegetales', 'medio',
    'raimundo', 4, 12, 4, 33.3
  ),
  makeFood(
    1, 'Pechuga de pollo a la plancha', 'bajo',
    'raimundo', 1, 68, 19, 27.9
  ),
  makeFood(
    2, 'Sopa de verduras', 'bajo',
    'elena', 1, 68, 19, 27.9
  ),
];

// ============================================================
// FUNCIONES AUXILIARES
// ============================================================

function buildResponse(
  params = {},
  foods = FOODS
) {
  return {
    id_dieta: params.id_dieta ?? null,

    por_dieta: [],

    top_rechazados: foods.filter(
      (food) =>
        (
          params.id_dieta == null ||
          food.dieta.id_dieta === Number(params.id_dieta)
        ) &&
        food.consumos >= (params.min_consumos ?? 1)
    ).slice(0, 10),

    revalorizaciones: [],
  };
}

function mockApi(foods = FOODS) {

  api.get.mockImplementation(
    async (url, config = {}) => {

      if (url === '/dietas') {
        return { data: DIETS };
      }

      if (url === '/reportes/correlacion-calorica') {
        return {
          data: buildResponse(
            config.params,
            foods
          ),
        };
      }

      throw new Error(`Endpoint inesperado: ${url}`);
    }
  );
}

function mockUser(id = 3, role = 'jefe') {
  useAuth.mockReturnValue({
    user: {
      id_usuario: id,
      nombre: 'Usuario de prueba',
      rol: role,
    },
  });
}

function reportElement() {
  return (
    <MemoryRouter>
      <ReportTop10Rejection />
    </MemoryRouter>
  );
}

function renderReport() {
  return render(reportElement());
}

async function waitForResults() {
  await screen.findByRole('table');
}

function getRows() {
  return within(
    screen.getByRole('table')
  ).getAllByRole('row').slice(1);
}

function getFoodRow(name) {
  return getRows().find(
    (row) =>
      within(row).getAllByRole('cell')[1]
        .textContent === name
  );
}

function getFoodNames() {
  return getRows().map(
    (row) =>
      within(row).getAllByRole('cell')[1].textContent
  );
}

function getSummaryValue(label) {
  return screen.getByText(label, {
    selector: 'p',
    exact: true,
  }).nextElementSibling.textContent;
}

function getButton(name) {
  return screen.getByRole('button', {
    name,
    exact: true,
  });
}

function getChartData() {
  return JSON.parse(
    screen.getByTestId('rejection-chart').textContent
  );
}

function getReportCalls() {
  return api.get.mock.calls.filter(
    ([url]) =>
      url === '/reportes/correlacion-calorica'
  );
}

function selectDiet(value) {
  fireEvent.change(
    screen.getByLabelText('Dieta'),
    {
      target: { value },
    }
  );
}

function changeMinimum(value) {
  fireEvent.change(
    screen.getByLabelText('Mínimo de consumos'),
    {
      target: { value },
    }
  );
}

beforeEach(() => {
  vi.resetAllMocks();

  mockApi();
  mockUser();

  exportChartToPdf.mockResolvedValue(undefined);
});

// ============================================================
// CARGA INICIAL
// ============================================================

describe('Reporte 6.2 - Carga inicial', () => {

  it('muestra el encabezado del reporte', async () => {
    renderReport();

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: /Reporte 6.2/,
      })
    ).toBeInTheDocument();

    await waitForResults();
  });

  it('carga las cuatro dietas disponibles', async () => {
    renderReport();

    await waitForResults();

    expect(
      within(
        screen.getByLabelText('Dieta')
      ).getAllByRole('option')
    ).toHaveLength(5);
  });

  it('selecciona todas las dietas inicialmente', async () => {
    renderReport();

    await waitForResults();

    expect(
      screen.getByLabelText('Dieta')
    ).toHaveValue('');
  });

  it('establece inicialmente un mínimo de un consumo', async () => {
    renderReport();

    await waitForResults();

    expect(
      screen.getByLabelText('Mínimo de consumos')
    ).toHaveValue(1);
  });

  it('consulta el ranking automáticamente', async () => {
    renderReport();

    await waitForResults();

    expect(getReportCalls()).toEqual([
      [
        '/reportes/correlacion-calorica',
        {
          params: {
            min_consumos: 1,
          },
        },
      ],
    ]);
  });
});

// ============================================================
// FILTROS
// ============================================================

describe('Reporte 6.2 - Filtros', () => {

  it('filtra los alimentos por dieta', async () => {
    renderReport();

    await waitForResults();

    selectDiet('1');

    await waitForResults();

    expect(getFoodNames()).toEqual([
      'Frijoles negros',
      'Pechuga de pollo a la plancha',
      'Sopa de verduras',
    ]);
  });

  it('actualiza la consulta al cambiar el mínimo', async () => {
    renderReport();

    await waitForResults();

    changeMinimum('13');

    await waitForResults();

    expect(getRows()).toHaveLength(5);

    expect(api.get).toHaveBeenLastCalledWith(
      '/reportes/correlacion-calorica',
      {
        params: {
          min_consumos: 13,
        },
      }
    );
  });

  it('excluye los alimentos con menos consumos que el mínimo', async () => {
    renderReport();

    await waitForResults();

    changeMinimum('30');

    await waitForResults();

    expect(getFoodNames()).toEqual([
      'Pechuga de pollo a la plancha',
      'Sopa de verduras',
    ]);
  });

  it('combina la dieta y el mínimo de consumos', async () => {
    renderReport();

    await waitForResults();

    selectDiet('4');

    await waitForResults();

    changeMinimum('20');

    await waitForResults();

    expect(getFoodNames()).toEqual([
      'Tortilla de huevo',
    ]);

    expect(api.get).toHaveBeenLastCalledWith(
      '/reportes/correlacion-calorica',
      {
        params: {
          id_dieta: 4,
          min_consumos: 20,
        },
      }
    );
  });

  it.each([
    '0',
    '-1',
    '1.5',
    '',
  ])('impide consultar con mínimo inválido: %s', async (value) => {
    renderReport();

    await waitForResults();

    const previousCalls = getReportCalls().length;

    changeMinimum(value);

    expect(
      screen.getByRole('alert')
    ).toHaveTextContent(
      'El mínimo de consumos debe ser un número entero mayor o igual a 1.'
    );

    expect(getReportCalls()).toHaveLength(
      previousCalls
    );

    expect(
      getButton('Actualizar reporte')
    ).toBeDisabled();

    expect(
      screen.queryByRole('table')
    ).not.toBeInTheDocument();
  });

  it.each([5, 10, 12, 20])(
    'acepta un mínimo válido de %s',
    async (value) => {

      renderReport();

      await waitForResults();

      changeMinimum(String(value));

      await waitForResults();

      expect(api.get).toHaveBeenLastCalledWith(
        '/reportes/correlacion-calorica',
        {
          params: {
            min_consumos: value,
          },
        }
      );

      expect(
        screen.queryByRole('alert')
      ).not.toBeInTheDocument();
    }
  );

  it('recupera los resultados al corregir un mínimo inválido', async () => {
    renderReport();

    await waitForResults();

    changeMinimum('0');

    expect(
      screen.queryByRole('table')
    ).not.toBeInTheDocument();

    changeMinimum('5');

    await waitForResults();

    expect(getRows()).toHaveLength(10);
  });

  it('limpia ambos filtros', async () => {
    renderReport();

    await waitForResults();

    selectDiet('4');

    await waitForResults();

    changeMinimum('20');

    await waitForResults();

    fireEvent.click(getButton('Limpiar filtros'));

    await waitForResults();

    expect(
      screen.getByLabelText('Dieta')
    ).toHaveValue('');

    expect(
      screen.getByLabelText('Mínimo de consumos')
    ).toHaveValue(1);

    expect(getRows()).toHaveLength(10);
  });

  it('actualiza el reporte conservando los filtros', async () => {
    renderReport();

    await waitForResults();

    selectDiet('1');

    await waitForResults();

    changeMinimum('30');

    await waitForResults();

    const previousCalls = getReportCalls().length;

    fireEvent.click(getButton('Actualizar reporte'));

    await waitForResults();

    expect(getReportCalls()).toHaveLength(
      previousCalls + 1
    );

    expect(api.get).toHaveBeenLastCalledWith(
      '/reportes/correlacion-calorica',
      {
        params: {
          id_dieta: 1,
          min_consumos: 30,
        },
      }
    );
  });
});

// ============================================================
// ESTADÍSTICAS Y TABLA
// ============================================================

describe('Reporte 6.2 - Estadísticas y tabla', () => {

  it('muestra los cuatro indicadores generales', async () => {
    renderReport();

    await waitForResults();

    expect(
      getSummaryValue('Alimentos en el ranking')
    ).toBe('10');

    expect(
      getSummaryValue('Consumos registrados')
    ).toBe('273');

    expect(
      getSummaryValue('Rechazos registrados')
    ).toBe('108');

    expect(
      getSummaryValue('Mayor tasa de rechazo')
    ).toBe('75.00 %');
  });

  it('muestra los diez alimentos del ranking', async () => {
    renderReport();

    await waitForResults();

    expect(getRows()).toHaveLength(10);
  });

  it('muestra todas las columnas del alimento', async () => {
    renderReport();

    await waitForResults();

    const cells = within(
      getFoodRow('Jugo de naranja natural')
    ).getAllByRole('cell');

    expect(cells.map((cell) => cell.textContent)).toEqual([
      '1',
      'Jugo de naranja natural',
      'Medio',
      'Lic. Elena Torres',
      'Hiposódica',
      '12',
      '9',
      '75.00 %',
    ]);
  });

  it('conserva el redondeo de las tasas del backend', async () => {
    renderReport();

    await waitForResults();

    expect(
      within(
        getFoodRow('Pechuga de pollo a la plancha')
      ).getByText('27.90 %')
    ).toBeInTheDocument();
  });

  it('muestra las posiciones originales del ranking', async () => {
    renderReport();

    await waitForResults();

    const ranks = getRows().map(
      (row) =>
        Number(
          within(row).getAllByRole('cell')[0].textContent
        )
    );

    expect(ranks).toEqual([
      1, 2, 3, 4, 5, 6, 7, 8, 9, 10,
    ]);
  });

  it('actualiza los indicadores con los alimentos filtrados', async () => {
    renderReport();

    await waitForResults();

    changeMinimum('30');

    await waitForResults();

    expect(
      getSummaryValue('Alimentos en el ranking')
    ).toBe('2');

    expect(
      getSummaryValue('Consumos registrados')
    ).toBe('136');

    expect(
      getSummaryValue('Rechazos registrados')
    ).toBe('38');

    expect(
      getSummaryValue('Mayor tasa de rechazo')
    ).toBe('27.90 %');
  });

  it('muestra el mensaje de ausencia de resultados', async () => {
    renderReport();

    await waitForResults();

    changeMinimum('100');

    expect(
      await screen.findByText(
        'No hay alimentos que cumplan los filtros de dieta y mínimo de consumos.'
      )
    ).toBeInTheDocument();

    expect(
      screen.queryByRole('table')
    ).not.toBeInTheDocument();
  });

  it('conserva una tasa de rechazo igual a cero', async () => {
    mockApi([
      {
        ...FOODS[0],
        rechazos: 0,
        tasa_rechazo: 0,
      },
    ]);

    renderReport();

    await waitForResults();

    expect(
      getSummaryValue('Mayor tasa de rechazo')
    ).toBe('0.00 %');

    expect(getChartData()[0].tasa_rechazo).toBe(0);
  });

  it('conserva una tasa de rechazo igual a cien', async () => {
    mockApi([
      {
        ...FOODS[0],
        rechazos: 12,
        tasa_rechazo: 100,
      },
    ]);

    renderReport();

    await waitForResults();

    expect(
      getSummaryValue('Mayor tasa de rechazo')
    ).toBe('100.00 %');
  });
});

// ============================================================
// ORDENAMIENTO
// ============================================================

describe('Reporte 6.2 - Ordenamiento', () => {

  it('ordena los niveles calóricos según su valor nutricional', async () => {
  renderReport();

  await waitForResults();

  const button = within(
    screen.getByRole('table')
  ).getByRole('button', {
    name: 'Nivel calórico',
  });

  const getLevels = () =>
    getRows().map(
      (row) =>
        within(row).getAllByRole('cell')[2].textContent
    );

  fireEvent.click(button);

  expect(getLevels()).toEqual([
    'Bajo',
    'Bajo',
    'Medio',
    'Medio',
    'Medio',
    'Medio',
    'Medio',
    'Medio',
    'Alto',
    'Alto',
  ]);

  fireEvent.click(button);

  expect(getLevels()).toEqual([
    'Alto',
    'Alto',
    'Medio',
    'Medio',
    'Medio',
    'Medio',
    'Medio',
    'Medio',
    'Bajo',
    'Bajo',
  ]);
});

  it('ordena los alimentos alfabéticamente', async () => {
    renderReport();

    await waitForResults();

    fireEvent.click(
      within(screen.getByRole('table')).getByRole(
        'button',
        { name: 'Alimento' }
      )
    );

    const expected = FOODS
      .map((food) => food.nombre_alimento)
      .sort((a, b) =>
        a.localeCompare(b, 'es', {
          sensitivity: 'base',
          numeric: true,
        })
      );

    expect(getFoodNames()).toEqual(expected);
  });

  it.each([
    { label: 'Consumos', index: 5 },
    { label: 'Rechazos', index: 6 },
    { label: 'Tasa de rechazo (%)', index: 7 },
  ])('ordena numéricamente la columna $label', async ({
    label,
    index,
  }) => {

    renderReport();

    await waitForResults();

    const button = within(
      screen.getByRole('table')
    ).getByRole('button', {
      name: label,
    });

    const values = () =>
      getRows().map(
        (row) =>
          parseFloat(
            within(row).getAllByRole('cell')[index]
              .textContent
          )
      );

    fireEvent.click(button);

    expect(values()).toEqual(
      [...values()].sort((a, b) => a - b)
    );

    fireEvent.click(button);

    expect(values()).toEqual(
      [...values()].sort((a, b) => b - a)
    );
  });

  it('mantiene la posición original al ordenar por rechazos', async () => {
    renderReport();

    await waitForResults();

    const button = within(
      screen.getByRole('table')
    ).getByRole('button', {
      name: 'Rechazos',
    });

    fireEvent.click(button);
    fireEvent.click(button);

    expect(getFoodNames()[0]).toBe(
      'Pechuga de pollo a la plancha'
    );

    const cells = within(
      getFoodRow('Pechuga de pollo a la plancha')
    ).getAllByRole('cell');

    expect(cells[0]).toHaveTextContent('9');
  });

  it('ordena numéricamente las posiciones del ranking', async () => {
    renderReport();

    await waitForResults();

    const button = within(
      screen.getByRole('table')
    ).getByRole('button', {
      name: 'Posición',
    });

    fireEvent.click(button);
    fireEvent.click(button);

    const ranks = getRows().map(
      (row) =>
        Number(
          within(row).getAllByRole('cell')[0].textContent
        )
    );

    expect(ranks).toEqual([
      10, 9, 8, 7, 6, 5, 4, 3, 2, 1,
    ]);
  });

  it('no modifica los indicadores al ordenar', async () => {
    renderReport();

    await waitForResults();

    fireEvent.click(
      within(screen.getByRole('table')).getByRole(
        'button',
        { name: 'Alimento' }
      )
    );

    expect(
      getSummaryValue('Consumos registrados')
    ).toBe('273');

    expect(
      getSummaryValue('Rechazos registrados')
    ).toBe('108');
  });
});

// ============================================================
// GRÁFICOS
// ============================================================

describe('Reporte 6.2 - Gráfico', () => {

  it('representa los diez alimentos', async () => {
    renderReport();

    await waitForResults();

    expect(getChartData()).toHaveLength(10);
  });

  it('conserva las posiciones en las etiquetas', async () => {
    renderReport();

    await waitForResults();

    expect(getChartData()[0].chartLabel).toBe(
      '1. Jugo de naranja natural'
    );
  });

  it('representa las tasas sin recalcularlas', async () => {
    renderReport();

    await waitForResults();

    expect(
      getChartData().map((row) => row.tasa_rechazo)
    ).toEqual(
      FOODS.map((food) => food.tasa_rechazo)
    );
  });

  it('sincroniza el orden del gráfico con la tabla', async () => {
    renderReport();

    await waitForResults();

    const button = within(
      screen.getByRole('table')
    ).getByRole('button', {
      name: 'Rechazos',
    });

    fireEvent.click(button);
    fireEvent.click(button);

    expect(
      getChartData().map((row) => row.nombre_alimento)
    ).toEqual(getFoodNames());
  });

  it('actualiza los datos del gráfico al filtrar', async () => {
    renderReport();

    await waitForResults();

    changeMinimum('30');

    await waitForResults();

    expect(getChartData()).toHaveLength(2);
  });
});

// ============================================================
// CARGA Y ERRORES
// ============================================================

describe('Reporte 6.2 - Carga y errores', () => {

  it('permite reintentar la carga de dietas', async () => {
    api.get.mockRejectedValueOnce(
      new Error('Network Error')
    );

    renderReport();

    await screen.findByRole('alert');

    fireEvent.click(getButton('Reintentar'));

    await waitForResults();

    expect(getRows()).toHaveLength(10);
  });

  it('permite reintentar una consulta fallida', async () => {
    api.get
      .mockResolvedValueOnce({ data: DIETS })
      .mockRejectedValueOnce(
        new Error('Network Error')
      );

    renderReport();

    await screen.findByRole('alert');

    fireEvent.click(getButton('Reintentar'));

    await waitForResults();

    expect(getRows()).toHaveLength(10);
  });

  it('ignora respuestas antiguas al cambiar el mínimo', async () => {
    let resolveOldRequest;

    const oldRequest = new Promise((resolve) => {
      resolveOldRequest = resolve;
    });

    api.get.mockImplementation(
      async (url, config = {}) => {

        if (url === '/dietas') {
          return { data: DIETS };
        }

        if (config.params?.min_consumos === 5) {
          return oldRequest;
        }

        return {
          data: buildResponse(config.params),
        };
      }
    );

    renderReport();

    await waitForResults();

    changeMinimum('5');

    await waitFor(() => {
      expect(api.get).toHaveBeenLastCalledWith(
        '/reportes/correlacion-calorica',
        {
          params: {
            min_consumos: 5,
          },
        }
      );
    });

    changeMinimum('30');

    await waitForResults();

    expect(getRows()).toHaveLength(2);

    await act(async () => {
      resolveOldRequest({
        data: buildResponse({
          min_consumos: 5,
        }),
      });
    });

    expect(getRows()).toHaveLength(2);
  });
});

// ============================================================
// EXPORTACIONES
// ============================================================

describe('Reporte 6.2 - Exportaciones a PDF', () => {

  it('exporta la tabla del ranking', async () => {
    renderReport();

    await waitForResults();

    fireEvent.click(
      getButton(
        'Exportar tabla: Top 10 alimentos con mayor rechazo'
      )
    );

    expect(exportTableToPdf).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Reporte 6.2: Top 10 alimentos con mayor rechazo',
        fileName: 'reporte-6-2-top-10-rechazo-todas-min-1',
        rows: expect.any(Array),
        columns: expect.any(Array),
      })
    );

    expect(
      exportTableToPdf.mock.calls[0][0].rows
    ).toHaveLength(10);
  });

  it('exporta el gráfico del ranking', async () => {
    renderReport();

    await waitForResults();

    const button = getButton(
      'Exportar gráfico: Comparativa de tasa de rechazo'
    );

    fireEvent.click(button);

    expect(exportChartToPdf).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Reporte 6.2: Comparativa de tasa de rechazo',
        fileName: 'reporte-6-2-grafico-tasa-rechazo-todas-min-1',
        element: expect.any(HTMLElement),
      })
    );

    await waitFor(() => {
      expect(button).toBeEnabled();
    });
  });

  it('incluye ambos filtros en el PDF', async () => {
    renderReport();

    await waitForResults();

    selectDiet('1');

    await waitForResults();

    changeMinimum('30');

    await waitForResults();

    fireEvent.click(
      getButton(
        'Exportar tabla: Top 10 alimentos con mayor rechazo'
      )
    );

    const exported = exportTableToPdf.mock.calls[0][0];

    expect(exported.fileName).toBe(
      'reporte-6-2-top-10-rechazo-1-min-30'
    );

    expect(exported.subtitle).toContain(
      'Dieta: Hipocalórica'
    );

    expect(exported.subtitle).toContain(
      'Mínimo de consumos: 30'
    );

    expect(exported.rows).toHaveLength(2);
  });

  it('exporta las filas conservando su orden y posición', async () => {
    renderReport();

    await waitForResults();

    const button = within(
      screen.getByRole('table')
    ).getByRole('button', {
      name: 'Rechazos',
    });

    fireEvent.click(button);
    fireEvent.click(button);

    fireEvent.click(
      getButton(
        'Exportar tabla: Top 10 alimentos con mayor rechazo'
      )
    );

    const rows = exportTableToPdf.mock.calls[0][0].rows;

    expect(
      rows.map((row) => row.nombre_alimento)
    ).toEqual(getFoodNames());

    expect(rows[0].rank).toBe(9);
  });

  it('bloquea los filtros durante la exportación del gráfico', async () => {
    let finishExport;

    exportChartToPdf.mockImplementation(
      () => new Promise((resolve) => {
        finishExport = resolve;
      })
    );

    renderReport();

    await waitForResults();

    fireEvent.click(
      getButton(
        'Exportar gráfico: Comparativa de tasa de rechazo'
      )
    );

    expect(
      screen.getByLabelText('Dieta')
    ).toBeDisabled();

    expect(
      screen.getByLabelText('Mínimo de consumos')
    ).toBeDisabled();

    expect(
      getButton('Actualizar reporte')
    ).toBeDisabled();

    expect(
      getButton(
        'Exportar tabla: Top 10 alimentos con mayor rechazo'
      )
    ).toBeDisabled();

    await act(async () => {
      finishExport();
    });

    expect(
      screen.getByLabelText('Mínimo de consumos')
    ).toBeEnabled();
  });

  it('impide ordenar durante la exportación del gráfico', async () => {
    let finishExport;

    exportChartToPdf.mockImplementation(
      () => new Promise((resolve) => {
        finishExport = resolve;
      })
    );

    renderReport();

    await waitForResults();

    const initialOrder = getFoodNames();

    fireEvent.click(
      getButton(
        'Exportar gráfico: Comparativa de tasa de rechazo'
      )
    );

    fireEvent.click(
      within(screen.getByRole('table')).getByRole(
        'button',
        { name: 'Alimento' }
      )
    );

    expect(getFoodNames()).toEqual(initialOrder);

    await act(async () => {
      finishExport();
    });
  });

  it('muestra los errores de exportación de tablas', async () => {
    exportTableToPdf.mockImplementation(() => {
      throw new Error('Error de PDF');
    });

    renderReport();

    await waitForResults();

    fireEvent.click(
      getButton(
        'Exportar tabla: Top 10 alimentos con mayor rechazo'
      )
    );

    expect(
      screen.getByText(
        'No se pudo exportar la tabla a PDF.'
      )
    ).toBeInTheDocument();
  });

  it('muestra los errores de exportación de gráficos', async () => {
    exportChartToPdf.mockRejectedValue(
      new Error('Error de PDF')
    );

    renderReport();

    await waitForResults();

    fireEvent.click(
      getButton(
        'Exportar gráfico: Comparativa de tasa de rechazo'
      )
    );

    expect(
      await screen.findByText(
        'No se pudo exportar el gráfico a PDF.'
      )
    ).toBeInTheDocument();

    expect(
      screen.getByLabelText('Mínimo de consumos')
    ).toBeEnabled();
  });
});

// ============================================================
// SESIÓN
// ============================================================

describe('Reporte 6.2 - Sesión del usuario', () => {

  it('reinicia ambos filtros cuando cambia el usuario', async () => {
    const view = renderReport();

    await waitForResults();

    selectDiet('1');

    await waitForResults();

    changeMinimum('30');

    await waitForResults();

    mockUser(4, 'nutricionista');

    view.rerender(reportElement());

    await waitForResults();

    expect(
      screen.getByLabelText('Dieta')
    ).toHaveValue('');

    expect(
      screen.getByLabelText('Mínimo de consumos')
    ).toHaveValue(1);

    expect(getRows()).toHaveLength(10);
  });
});
