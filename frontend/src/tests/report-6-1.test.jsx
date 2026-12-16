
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
  ReportCaloricCorrelation,
} from '../pages/Reports/ReportCaloricCorrelation';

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
    <div data-testid="level-chart">
      {JSON.stringify(data)}
    </div>
  ),

  ScatterChart: ({ children }) => (
    <div data-testid="scatter-chart">
      {children}
    </div>
  ),

  Scatter: ({ data, name }) => (
    <div
      data-testid="scatter-series"
      data-name={name}
    >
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
  {
    id_dieta: 1,
    nombre_dieta: 'Hipocalórica',
  },
  {
    id_dieta: 2,
    nombre_dieta: 'Diabética',
  },
  {
    id_dieta: 3,
    nombre_dieta: 'Hiposódica',
  },
  {
    id_dieta: 4,
    nombre_dieta: 'Alta en proteínas',
  },
];

const CORRELATIONS = [
  {
    id_dieta: 4,
    nombre_dieta: 'Alta en proteínas',
    menus: 2,
    valoraciones: 7,
    coeficiente: -1,

    puntos: [
      {
        id_menu: 9,
        nivel_calorico_medio: 1.75,
        puntuacion_promedio: 73,
        valoraciones: 4,
      },
      {
        id_menu: 10,
        nivel_calorico_medio: 1.33,
        puntuacion_promedio: 88,
        valoraciones: 3,
      },
    ],

    por_nivel_calorico: [
      {
        nivel_calorico: 'bajo',
        menus: 1,
        valoraciones: 3,
        valoracion_promedio: 88,
      },
      {
        nivel_calorico: 'medio',
        menus: 1,
        valoraciones: 4,
        valoracion_promedio: 73,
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
    ],
  },

  {
    id_dieta: 3,
    nombre_dieta: 'Hiposódica',
    menus: 1,
    valoraciones: 3,
    coeficiente: null,

    puntos: [
      {
        id_menu: 7,
        nivel_calorico_medio: 1.5,
        puntuacion_promedio: 77,
        valoraciones: 3,
      },
    ],

    por_nivel_calorico: [
      {
        nivel_calorico: 'medio',
        menus: 1,
        valoraciones: 3,
        valoracion_promedio: 77,
      },
    ],
  },
];

// ============================================================
// FUNCIONES AUXILIARES
// ============================================================

function buildResponse(
  dietId,
  correlations = CORRELATIONS
) {
  return {
    id_dieta: dietId ?? null,

    por_dieta: correlations.filter(
      (diet) =>
        dietId == null ||
        diet.id_dieta === Number(dietId)
    ),

    top_rechazados: [],
    revalorizaciones: [],
  };
}

function mockApi(correlations = CORRELATIONS) {

  api.get.mockImplementation(
    async (url, config = {}) => {

      if (url === '/dietas') {
        return { data: DIETS };
      }

      if (url === '/reportes/correlacion-calorica') {
        return {
          data: buildResponse(
            config.params?.id_dieta,
            correlations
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
      <ReportCaloricCorrelation />
    </MemoryRouter>
  );
}

function renderReport() {
  return render(reportElement());
}

async function waitForResults() {
  await screen.findByRole('heading', {
    name: 'Correlación calórica por dieta',
  });

  await waitFor(() => {
    expect(screen.getAllByRole('table')).toHaveLength(2);
  });
}

function getGeneralTable() {
  return screen.getAllByRole('table')[0];
}

function getPointsTable() {
  return screen.getAllByRole('table')[1];
}

function getRows(table) {
  return within(table)
    .getAllByRole('row')
    .slice(1);
}

function getDietRow(name) {
  return getRows(getGeneralTable()).find(
    (row) =>
      within(row).getAllByRole('cell')[0]
        .textContent === name
  );
}

function getDietNames() {
  return getRows(getGeneralTable()).map(
    (row) =>
      within(row).getAllByRole('cell')[0].textContent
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
    screen.getByTestId('level-chart').textContent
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

beforeEach(() => {
  vi.resetAllMocks();

  mockApi();
  mockUser();

  exportChartToPdf.mockResolvedValue(undefined);
});

// ============================================================
// CARGA INICIAL
// ============================================================

describe('Reporte 6.1 - Carga inicial', () => {

  it('muestra el encabezado del reporte', async () => {
    renderReport();

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: /Reporte 6.1/,
      })
    ).toBeInTheDocument();

    await waitForResults();
  });

  it('carga las dietas guardadas', async () => {
    renderReport();

    await waitForResults();

    expect(api.get).toHaveBeenCalledWith(
      '/dietas',
      {
        params: {
          estado: 'guardado',
        },
      }
    );

    const select = screen.getByLabelText('Dieta');

    expect(
      within(select).getAllByRole('option')
    ).toHaveLength(5);
  });

  it('selecciona todas las dietas inicialmente', async () => {
    renderReport();

    await waitForResults();

    expect(
      screen.getByLabelText('Dieta')
    ).toHaveValue('');
  });

  it('consulta el reporte automáticamente', async () => {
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

  it('no muestra el filtro de mínimo de consumos', async () => {
    renderReport();

    await waitForResults();

    expect(
      screen.queryByLabelText('Mínimo de consumos')
    ).not.toBeInTheDocument();
  });

  it('muestra la carga de dietas', async () => {
    api.get.mockImplementationOnce(
      () => new Promise(() => {})
    );

    renderReport();

    expect(
      screen.getByText('Cargando dietas...')
    ).toBeInTheDocument();
  });
});

// ============================================================
// FILTROS
// ============================================================

describe('Reporte 6.1 - Filtros', () => {

  it('consulta una dieta específica', async () => {
    renderReport();

    await waitForResults();

    selectDiet('1');

    await waitForResults();

    expect(getDietNames()).toEqual([
      'Hipocalórica',
    ]);

    expect(api.get).toHaveBeenLastCalledWith(
      '/reportes/correlacion-calorica',
      {
        params: {
          id_dieta: 1,
          min_consumos: 1,
        },
      }
    );
  });

  it('actualiza los indicadores al cambiar la dieta', async () => {
    renderReport();

    await waitForResults();

    selectDiet('1');

    await waitForResults();

    expect(getSummaryValue('Dietas analizadas')).toBe('1');
    expect(getSummaryValue('Menús valorados')).toBe('3');
    expect(getSummaryValue('Valoraciones')).toBe('13');

    expect(
      getSummaryValue('Correlaciones calculables')
    ).toBe('1/1');
  });

  it('regresa a todas las dietas al limpiar los filtros', async () => {
    renderReport();

    await waitForResults();

    selectDiet('2');

    await waitForResults();

    fireEvent.click(getButton('Limpiar filtros'));

    await waitForResults();

    expect(
      screen.getByLabelText('Dieta')
    ).toHaveValue('');

    expect(getDietNames()).toHaveLength(4);
  });

  it('actualiza el reporte conservando la dieta', async () => {
    renderReport();

    await waitForResults();

    selectDiet('4');

    await waitForResults();

    const previousCalls = getReportCalls().length;

    fireEvent.click(getButton('Actualizar reporte'));

    await waitForResults();

    expect(getReportCalls()).toHaveLength(
      previousCalls + 1
    );

    expect(
      screen.getByLabelText('Dieta')
    ).toHaveValue('4');
  });

  it('deshabilita limpiar filtros cuando no hay filtros activos', async () => {
    renderReport();

    await waitForResults();

    expect(
      getButton('Limpiar filtros')
    ).toBeDisabled();
  });
});

// ============================================================
// INDICADORES Y TABLAS
// ============================================================

describe('Reporte 6.1 - Indicadores y tablas', () => {

  it('muestra los cuatro indicadores generales', async () => {
    renderReport();

    await waitForResults();

    expect(getSummaryValue('Dietas analizadas')).toBe('4');
    expect(getSummaryValue('Menús valorados')).toBe('8');
    expect(getSummaryValue('Valoraciones')).toBe('29');

    expect(
      getSummaryValue('Correlaciones calculables')
    ).toBe('2/4');
  });

  it('muestra las dos tablas del reporte', async () => {
    renderReport();

    await waitForResults();

    expect(getRows(getGeneralTable())).toHaveLength(4);
    expect(getRows(getPointsTable())).toHaveLength(8);
  });

  it('muestra correctamente una correlación negativa perfecta', async () => {
    renderReport();

    await waitForResults();

    const row = getDietRow('Alta en proteínas');

    expect(
      within(row).getByText('-1.000')
    ).toBeInTheDocument();

    expect(
      within(row).getByText('Fuerte negativa')
    ).toBeInTheDocument();
  });

  it('muestra correctamente una correlación moderada negativa', async () => {
    renderReport();

    await waitForResults();

    const row = getDietRow('Hipocalórica');

    expect(
      within(row).getByText('-0.404')
    ).toBeInTheDocument();

    expect(
      within(row).getByText('Moderada negativa')
    ).toBeInTheDocument();
  });

  it('muestra una correlación no calculable', async () => {
    renderReport();

    await waitForResults();

    const row = getDietRow('Diabética');

    expect(
      within(row).getByText('No calculable')
    ).toBeInTheDocument();
  });

  it('conserva las puntuaciones de una dieta sin Pearson', async () => {
    renderReport();

    await waitForResults();

    const row = getDietRow('Diabética');

    expect(
      within(row).getByText('87.7')
    ).toBeInTheDocument();
  });

  it('representa los niveles sin datos mediante guiones', async () => {
    renderReport();

    await waitForResults();

    const cells = within(
      getDietRow('Hipocalórica')
    ).getAllByRole('cell');

    expect(cells[3]).toHaveTextContent('81.1');
    expect(cells[4]).toHaveTextContent('—');
    expect(cells[5]).toHaveTextContent('—');
  });

  it('muestra los datos individuales de cada menú', async () => {
    renderReport();

    await waitForResults();

    const row = getRows(getPointsTable()).find(
      (item) =>
        within(item).getAllByRole('cell')[1]
          .textContent === '2'
    );

    const cells = within(row).getAllByRole('cell');

    expect(cells[0]).toHaveTextContent('Hipocalórica');
    expect(cells[2]).toHaveTextContent('1.25');
    expect(cells[3]).toHaveTextContent('78.5');
    expect(cells[4]).toHaveTextContent('4');
  });

  it.each([
    { coefficient: 0, interpretation: 'Nula' },
    { coefficient: 0.2, interpretation: 'Débil positiva' },
    { coefficient: -0.2, interpretation: 'Débil negativa' },
    { coefficient: 0.3, interpretation: 'Moderada positiva' },
    { coefficient: -0.3, interpretation: 'Moderada negativa' },
    { coefficient: 0.7, interpretation: 'Fuerte positiva' },
    { coefficient: -0.7, interpretation: 'Fuerte negativa' },
  ])('interpreta Pearson $coefficient', async ({
    coefficient,
    interpretation,
  }) => {

    const data = structuredClone(CORRELATIONS);

    data[0].coeficiente = coefficient;

    mockApi(data);

    renderReport();

    await waitForResults();

    expect(
      within(
        getDietRow('Alta en proteínas')
      ).getByText(interpretation)
    ).toBeInTheDocument();
  });
});

// ============================================================
// GRÁFICOS
// ============================================================

describe('Reporte 6.1 - Gráficos', () => {

  it('muestra los dos gráficos', async () => {
    renderReport();

    await waitForResults();

    expect(
      screen.getByTestId('level-chart')
    ).toBeInTheDocument();

    expect(
      screen.getByTestId('scatter-chart')
    ).toBeInTheDocument();
  });

  it('conserva los valores nulos del gráfico de puntuaciones', async () => {
    renderReport();

    await waitForResults();

    const diet = getChartData().find(
      (row) => row.dieta === 'Hipocalórica'
    );

    expect(diet).toEqual({
      dieta: 'Hipocalórica',
      bajo: 81.1,
      medio: null,
      alto: null,
    });
  });

  it('incluye las dietas cuyo Pearson no es calculable', async () => {
    renderReport();

    await waitForResults();

    expect(
      getChartData().map((row) => row.dieta)
    ).toContain('Diabética');
  });

  it('genera una serie de dispersión por dieta', async () => {
    renderReport();

    await waitForResults();

    expect(
      screen.getAllByTestId('scatter-series')
    ).toHaveLength(4);
  });

  it('representa los ocho menús valorados', async () => {
    renderReport();

    await waitForResults();

    const points = screen
      .getAllByTestId('scatter-series')
      .flatMap((series) =>
        JSON.parse(series.textContent)
      );

    expect(points).toHaveLength(8);
  });

  it('conserva los valores exactos de los puntos', async () => {
    renderReport();

    await waitForResults();

    const series = screen
      .getAllByTestId('scatter-series')
      .find((element) =>
        element.getAttribute('data-name') === 'Hipocalórica'
      );

    const points = JSON.parse(series.textContent);

    expect(points[1]).toMatchObject({
      menuId: 2,
      averageLevel: 1.25,
      averageScore: 78.5,
      valuations: 4,
    });
  });
});

// ============================================================
// CASOS LÍMITE
// ============================================================

describe('Reporte 6.1 - Casos límite', () => {

  it('maneja una respuesta sin dietas', async () => {
    mockApi([]);

    renderReport();

    expect(
      await screen.findByText(
        'No hay dietas con resultados de correlación disponibles.'
      )
    ).toBeInTheDocument();

    expect(
      screen.queryByRole('table')
    ).not.toBeInTheDocument();
  });

  it('deshabilita los gráficos cuando no existen datos', async () => {
    mockApi([
      {
        id_dieta: 1,
        nombre_dieta: 'Hipocalórica',
        menus: 0,
        valoraciones: 0,
        coeficiente: null,
        puntos: [],
        por_nivel_calorico: [],
      },
    ]);

    renderReport();

    await waitForResults();

    expect(
      getButton(
        'Exportar gráfico: Puntuación promedio por nivel calórico'
      )
    ).toBeDisabled();

    expect(
      getButton(
        'Exportar gráfico: Dispersión de nivel calórico y puntuación'
      )
    ).toBeDisabled();
  });

  it('deshabilita la exportación de una tabla sin menús valorados', async () => {
    mockApi([
      {
        id_dieta: 1,
        nombre_dieta: 'Hipocalórica',
        menus: 0,
        valoraciones: 0,
        coeficiente: null,
        puntos: [],
        por_nivel_calorico: [],
      },
    ]);

    renderReport();

    await waitForResults();

    expect(
      getButton(
        'Exportar tabla: Menús incluidos en la correlación'
      )
    ).toBeDisabled();
  });

  it('mantiene disponibles los gráficos con un único menú valorado', async () => {
    renderReport();

    await waitForResults();

    selectDiet('3');

    await waitForResults();

    expect(
      getSummaryValue('Correlaciones calculables')
    ).toBe('0/1');

    expect(
      getButton(
        'Exportar gráfico: Dispersión de nivel calórico y puntuación'
      )
    ).toBeEnabled();
  });
});

// ============================================================
// ORDENAMIENTO
// ============================================================

describe('Reporte 6.1 - Ordenamiento', () => {

  it('ordena las dietas alfabéticamente', async () => {
    renderReport();

    await waitForResults();

    const button = within(
      getGeneralTable()
    ).getByRole('button', {
      name: 'Dieta',
    });

    fireEvent.click(button);

    expect(getDietNames()).toEqual([
      'Alta en proteínas',
      'Diabética',
      'Hipocalórica',
      'Hiposódica',
    ]);

    fireEvent.click(button);

    expect(getDietNames()).toEqual([
      'Hiposódica',
      'Hipocalórica',
      'Diabética',
      'Alta en proteínas',
    ]);
  });

  it('ordena numéricamente la cantidad de menús', async () => {
    renderReport();

    await waitForResults();

    fireEvent.click(
      within(getGeneralTable()).getByRole(
        'button',
        { name: 'Menús valorados' }
      )
    );

    const values = getRows(getGeneralTable()).map(
      (row) =>
        Number(
          within(row).getAllByRole('cell')[1].textContent
        )
    );

    expect(values).toEqual([1, 2, 2, 3]);
  });

  it('mantiene los coeficientes no calculables al final', async () => {
    renderReport();

    await waitForResults();

    const button = within(
      getGeneralTable()
    ).getByRole('button', {
      name: 'Pearson (r)',
    });

    fireEvent.click(button);

    expect(getDietNames().slice(0, 2)).toEqual([
      'Alta en proteínas',
      'Hipocalórica',
    ]);

    fireEvent.click(button);

    expect(getDietNames().slice(0, 2)).toEqual([
      'Hipocalórica',
      'Alta en proteínas',
    ]);
  });

  it('ordena los identificadores de menú numéricamente', async () => {
    renderReport();

    await waitForResults();

    fireEvent.click(
      within(getPointsTable()).getByRole(
        'button',
        { name: 'Identificador del menú' }
      )
    );

    const ids = getRows(getPointsTable()).map(
      (row) =>
        Number(
          within(row).getAllByRole('cell')[1].textContent
        )
    );

    expect(ids).toEqual([
      1, 2, 3, 4, 5, 7, 9, 10,
    ]);
  });

  it('mantiene independiente el ordenamiento de las tablas', async () => {
    renderReport();

    await waitForResults();

    const originalNames = getDietNames();

    fireEvent.click(
      within(getPointsTable()).getByRole(
        'button',
        { name: 'Puntuación promedio' }
      )
    );

    expect(getDietNames()).toEqual(originalNames);
  });

  it('sincroniza el gráfico de puntuaciones con su tabla', async () => {
    renderReport();

    await waitForResults();

    const button = within(
      getGeneralTable()
    ).getByRole('button', {
      name: 'Dieta',
    });

    fireEvent.click(button);
    fireEvent.click(button);

    expect(
      getChartData().map((row) => row.dieta)
    ).toEqual(getDietNames());
  });
});

// ============================================================
// ERRORES Y RESPUESTAS ANTIGUAS
// ============================================================

describe('Reporte 6.1 - Carga y errores', () => {

  it('permite reintentar la carga de dietas', async () => {
    api.get.mockRejectedValueOnce(
      new Error('Network Error')
    );

    renderReport();

    await screen.findByRole('alert');

    fireEvent.click(getButton('Reintentar'));

    await waitForResults();

    expect(getDietNames()).toHaveLength(4);
  });

  it('muestra el estado de carga del reporte', async () => {
    api.get
      .mockResolvedValueOnce({ data: DIETS })
      .mockImplementationOnce(
        () => new Promise(() => {})
      );

    renderReport();

    expect(
      await screen.findByText('Cargando reporte...')
    ).toBeInTheDocument();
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

    expect(getDietNames()).toHaveLength(4);
  });

  it('ignora respuestas antiguas al cambiar la dieta', async () => {
    let resolveOldRequest;

    const oldRequest = new Promise((resolve) => {
      resolveOldRequest = resolve;
    });

    api.get.mockImplementation(
      async (url, config = {}) => {

        if (url === '/dietas') {
          return { data: DIETS };
        }

        const id = config.params?.id_dieta;

        if (id === 1) {
          return oldRequest;
        }

        return {
          data: buildResponse(id),
        };
      }
    );

    renderReport();

    await waitForResults();

    selectDiet('1');

    await waitFor(() => {
      expect(api.get).toHaveBeenLastCalledWith(
        '/reportes/correlacion-calorica',
        {
          params: {
            id_dieta: 1,
            min_consumos: 1,
          },
        }
      );
    });

    selectDiet('2');

    await waitForResults();

    expect(getDietNames()).toEqual(['Diabética']);

    await act(async () => {
      resolveOldRequest({
        data: buildResponse(1),
      });
    });

    expect(getDietNames()).toEqual(['Diabética']);
  });
});

// ============================================================
// EXPORTACIONES
// ============================================================

describe('Reporte 6.1 - Exportaciones a PDF', () => {

  it.each([
    {
      title: 'Correlación calórica por dieta',
      section: 'correlacion-calorica',
      count: 4,
    },
    {
      title: 'Menús incluidos en la correlación',
      section: 'menus-valorados',
      count: 8,
    },
  ])('exporta la tabla $title', async ({
    title,
    section,
    count,
  }) => {

    renderReport();

    await waitForResults();

    fireEvent.click(
      getButton(`Exportar tabla: ${title}`)
    );

    expect(exportTableToPdf).toHaveBeenCalledWith(
      expect.objectContaining({
        title: `Reporte 6.1: ${title}`,
        fileName: `reporte-6-1-${section}-todas`,
        rows: expect.any(Array),
        columns: expect.any(Array),
      })
    );

    expect(
      exportTableToPdf.mock.calls[0][0].rows
    ).toHaveLength(count);
  });

  it.each([
    {
      title: 'Puntuación promedio por nivel calórico',
      section: 'puntuaciones-por-nivel',
    },
    {
      title: 'Dispersión de nivel calórico y puntuación',
      section: 'dispersion',
    },
  ])('exporta el gráfico $title', async ({
    title,
    section,
  }) => {

    renderReport();

    await waitForResults();

    fireEvent.click(
      getButton(`Exportar gráfico: ${title}`)
    );

    expect(exportChartToPdf).toHaveBeenCalledWith(
      expect.objectContaining({
        title: `Reporte 6.1: ${title}`,
        fileName: `reporte-6-1-grafico-${section}-todas`,
        element: expect.any(HTMLElement),
      })
    );

    await waitFor(() => {
      expect(
        getButton(`Exportar gráfico: ${title}`)
      ).toBeEnabled();
    });
  });

  it('incluye la dieta seleccionada en el PDF', async () => {
    renderReport();

    await waitForResults();

    selectDiet('1');

    await waitForResults();

    fireEvent.click(
      getButton(
        'Exportar tabla: Correlación calórica por dieta'
      )
    );

    expect(exportTableToPdf).toHaveBeenCalledWith(
      expect.objectContaining({
        fileName: 'reporte-6-1-correlacion-calorica-1',
        subtitle: expect.stringContaining(
          'Dieta: Hipocalórica'
        ),
      })
    );
  });

  it('exporta las filas en el orden seleccionado', async () => {
    renderReport();

    await waitForResults();

    const button = within(
      getGeneralTable()
    ).getByRole('button', {
      name: 'Dieta',
    });

    fireEvent.click(button);
    fireEvent.click(button);

    fireEvent.click(
      getButton(
        'Exportar tabla: Correlación calórica por dieta'
      )
    );

    const rows = exportTableToPdf.mock.calls[0][0].rows;

    expect(
      rows.map((row) => row.dieta)
    ).toEqual(getDietNames());
  });

  it('bloquea filtros y exportaciones durante la captura de un gráfico', async () => {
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
        'Exportar gráfico: Puntuación promedio por nivel calórico'
      )
    );

    expect(
      screen.getByLabelText('Dieta')
    ).toBeDisabled();

    expect(
      getButton('Actualizar reporte')
    ).toBeDisabled();

    expect(
      getButton(
        'Exportar tabla: Correlación calórica por dieta'
      )
    ).toBeDisabled();

    expect(
      getButton(
        'Exportar gráfico: Dispersión de nivel calórico y puntuación'
      )
    ).toBeDisabled();

    await act(async () => {
      finishExport();
    });

    expect(
      screen.getByLabelText('Dieta')
    ).toBeEnabled();
  });

  it('muestra los errores de exportación de tablas', async () => {
    exportTableToPdf.mockImplementation(() => {
      throw new Error('Error de PDF');
    });

    renderReport();

    await waitForResults();

    fireEvent.click(
      getButton(
        'Exportar tabla: Correlación calórica por dieta'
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
        'Exportar gráfico: Dispersión de nivel calórico y puntuación'
      )
    );

    expect(
      await screen.findByText(
        'No se pudo exportar el gráfico a PDF.'
      )
    ).toBeInTheDocument();

    expect(
      screen.getByLabelText('Dieta')
    ).toBeEnabled();
  });
});

// ============================================================
// SESIÓN
// ============================================================

describe('Reporte 6.1 - Sesión del usuario', () => {

  it('reinicia los filtros cuando cambia el usuario', async () => {
    const view = renderReport();

    await waitForResults();

    selectDiet('1');

    await waitForResults();

    mockUser(4, 'nutricionista');

    view.rerender(reportElement());

    await waitForResults();

    expect(
      screen.getByLabelText('Dieta')
    ).toHaveValue('');

    expect(getDietNames()).toHaveLength(4);
  });
});
