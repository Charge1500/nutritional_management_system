
import {
  describe,
  it,
  expect,
  beforeEach,
  vi,
} from 'vitest';

import {
  render,
  screen,
  within,
  waitFor,
  act,
  fireEvent,
} from '@testing-library/react';

import userEvent from '@testing-library/user-event';

import { MemoryRouter } from 'react-router-dom';

import {
  ReportDietComparison,
} from '../pages/Reports/ReportDietComparison';

import { api } from '../services/api';
import { useAuth } from '../hooks/useAuth';
import { exportTableToPdf } from '../utils/exportToPdf';
import { exportChartToPdf } from '../utils/exportChartToPdf';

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

  ResponsiveContainer: ({ children }) => children,

  BarChart: ({ data }) => (
    <div data-testid="comparison-chart">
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
  {
    id_dieta: 3,
    nombre_dieta: 'Hipocalórica',
  },
  {
    id_dieta: 4,
    nombre_dieta: 'Hiposódica',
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
  {
    id_dieta: 3,
    nombre_dieta: 'Hipocalórica',
    menus_analizados: 3,

    distribucion_por_grupo: [
      { grupo: 'Verduras', alimentos: 10 },
      { grupo: 'Frutas', alimentos: 5 },
    ],

    distribucion_por_nivel: [
      { nivel_calorico: 'bajo', alimentos: 15 },
    ],

    kcal_promedio_por_menu: 1200,

    macronutrientes_pct: {
      proteinas: 30,
      carbohidratos: 45,
      grasas: 25,
    },

    ide: 3,
    cumple_equilibrio: true,
  },
  {
    id_dieta: 4,
    nombre_dieta: 'Hiposódica',
    menus_analizados: 0,

    distribucion_por_grupo: [],
    distribucion_por_nivel: [],

    kcal_promedio_por_menu: null,
    macronutrientes_pct: null,
    ide: null,
    cumple_equilibrio: null,
  },
];

const SERVER_ERROR = {
  response: {
    status: 500,
    data: {
      codigo: 'ERROR_SERVIDOR',
      mensaje: 'Error interno del servidor',
      campos: null,
    },
  },
};

const WITHOUT_NUTRITIONAL_DATA =
  COMPARISON.map((diet) => ({
    ...diet,
    kcal_promedio_por_menu: null,
    macronutrientes_pct: null,
  }));

// ============================================================
// FUNCIONES AUXILIARES
// ============================================================

function createDeferred() {
  let resolve;

  const promise = new Promise((res) => {
    resolve = res;
  });

  return { promise, resolve };
}

function mockAuth(role = 'jefe', id = 3) {
  useAuth.mockReturnValue({
    user: {
      id_usuario: id,
      nombre: 'Usuario de pruebas',
      rol: role,
    },
  });
}

function mockApi({
  diets = DIETS,
  comparison = COMPARISON,
  optionsError = null,
  reportError = null,
} = {}) {

  api.get.mockImplementation(
    async (url, config) => {

      if (url === '/dietas') {

        if (optionsError) {
          throw optionsError;
        }

        return { data: diets };
      }

      if (url === ENDPOINT) {

        if (reportError) {
          throw reportError;
        }

        const ids =
          config.params.ids_dieta
            .split(',')
            .map(Number);

        const tolerance =
          config.params.tolerancia;

        const data = ids
          .map((id) =>
            comparison.find(
              (diet) => diet.id_dieta === id
            )
          )
          .filter(Boolean)
          .map((diet) => ({
            ...diet,

            cumple_equilibrio:
              diet.id_dieta === 1
                ? tolerance >= 7.5
                : diet.cumple_equilibrio,
          }));

        return { data };
      }

      throw new Error(
        `Endpoint inesperado: ${url}`
      );
    }
  );
}

function renderReport() {
  return render(
    <MemoryRouter>
      <ReportDietComparison />
    </MemoryRouter>
  );
}

async function selectDiet(user, name) {
  const checkbox =
    await screen.findByRole('checkbox', {
      name,
      exact: true,
    });

  await user.click(checkbox);
}

async function selectTwoDiets(user) {
  await selectDiet(
    user,
    'Alta en proteínas'
  );

  await selectDiet(user, 'Diabética');
}

async function waitForResults() {
  await screen.findByRole('heading', {
    name: 'Resultados de la comparación',
  });

  await waitFor(() => {
    expect(
      screen.getAllByRole('table').length
    ).toBeGreaterThanOrEqual(3);
  });
}

function getSummaryValue(title) {
  return screen.getByText(title, {
    selector: 'p',
    exact: true,
  }).nextElementSibling;
}

function getTableBySection(title) {

  const heading = screen.getAllByRole(
    'heading',
    {
      name: title,
      exact: true,
    }
  )[0];

  const panel =
    heading.parentElement.parentElement.parentElement;

  return within(panel).getByRole('table');
}

function getGeneralTable() {
  return getTableBySection(
    'Comparación general'
  );
}

function getLevelTable() {
  return getTableBySection(
    'Distribución por nivel calórico'
  );
}

function getGroupTable() {
  return getTableBySection(
    'Distribución por grupo nutricional'
  );
}

function getMacroTable() {
  return getTableBySection(
    'Distribución de macronutrientes'
  );
}

function getDietNames(table) {
  return within(table)
    .getAllByRole('row')
    .slice(1)
    .map(
      (row) =>
        within(row).getAllByRole('cell')[0]
          .textContent
    );
}

function getDietRow(table, name) {
  return within(table).getByRole('row', {
    name: new RegExp(`^${name}`),
  });
}

function getToleranceInput() {
  return screen.getByLabelText(
    'Tolerancia de equilibrio (p.p.)'
  );
}

function getButton(name) {
  return screen.getByRole('button', {
    name,
    exact: true,
  });
}

function getReportCalls() {
  return api.get.mock.calls.filter(
    ([url]) => url === ENDPOINT
  );
}

function getChartData(index) {
  const chart =
    screen.getAllByTestId(
      'comparison-chart'
    )[index];

  return JSON.parse(chart.textContent);
}

beforeEach(() => {
  vi.resetAllMocks();

  mockAuth();
  mockApi();

  exportChartToPdf.mockResolvedValue(
    undefined
  );
});

// ============================================================
// CARGA INICIAL
// ============================================================

describe('Reporte 5 - Carga inicial', () => {

  it('muestra el encabezado del reporte', async () => {
    renderReport();

    expect(
      screen.getByRole('heading', {
        name:
          'Reporte 5: Comparación de menús entre dietas',
      })
    ).toBeInTheDocument();

    await screen.findByRole('checkbox', {
      name: 'Alta en proteínas',
    });
  });

  it('carga las cuatro dietas disponibles', async () => {
    renderReport();

    await screen.findByRole('checkbox', {
      name: 'Alta en proteínas',
    });

    expect(
      screen.getAllByRole('checkbox')
    ).toHaveLength(4);

    expect(api.get).toHaveBeenCalledWith(
      '/dietas',
      {
        params: {
          estado: 'guardado',
        },
      }
    );
  });

  it('inicia con tolerancia igual a cinco', async () => {
    renderReport();

    await screen.findByRole('checkbox', {
      name: 'Alta en proteínas',
    });

    expect(
      getToleranceInput()
    ).toHaveValue(5);
  });

  it('no consulta el reporte sin dietas seleccionadas', async () => {
    renderReport();

    await screen.findByRole('checkbox', {
      name: 'Alta en proteínas',
    });

    expect(
      getReportCalls()
    ).toHaveLength(0);

    expect(
      screen.getByText(
        /Selecciona al menos 2 dietas/
      )
    ).toBeInTheDocument();

    expect(
      getButton('Actualizar reporte')
    ).toBeDisabled();
  });

  it('muestra el estado de carga de las dietas', async () => {
    const pending = createDeferred();

    api.get.mockReturnValueOnce(
      pending.promise
    );

    renderReport();

    expect(
      screen.getByText('Cargando dietas...')
    ).toBeInTheDocument();

    await act(async () => {
      pending.resolve({ data: DIETS });
    });

    expect(
      await screen.findByRole('checkbox', {
        name: 'Alta en proteínas',
      })
    ).toBeInTheDocument();
  });

  it('maneja la ausencia de dietas guardadas', async () => {
    mockApi({ diets: [] });

    renderReport();

    expect(
      await screen.findByText(
        'No hay dietas guardadas disponibles.'
      )
    ).toBeInTheDocument();

    expect(
      getButton('Seleccionar todas')
    ).toBeDisabled();

    expect(
      screen.queryByRole('table')
    ).not.toBeInTheDocument();
  });
});

// ============================================================
// SELECCIÓN Y FILTROS
// ============================================================

describe('Reporte 5 - Selección y filtros', () => {

  it('no consulta resultados al seleccionar una sola dieta', async () => {
    const user = userEvent.setup();

    renderReport();

    await selectDiet(
      user,
      'Alta en proteínas'
    );

    expect(
      getReportCalls()
    ).toHaveLength(0);

    expect(
      screen.getByText(
        '1 de 4 dietas seleccionadas'
      )
    ).toBeInTheDocument();
  });

  it('consulta resultados al seleccionar dos dietas', async () => {
    const user = userEvent.setup();

    renderReport();

    await selectTwoDiets(user);

    await waitForResults();

    expect(api.get).toHaveBeenCalledWith(
      ENDPOINT,
      {
        params: {
          ids_dieta: '1,2',
          tolerancia: 5,
        },
      }
    );

    expect(
      getSummaryValue('Dietas analizadas')
    ).toHaveTextContent(/^2$/);
  });

  it('añade una tercera dieta a la comparación', async () => {
    const user = userEvent.setup();

    renderReport();

    await selectTwoDiets(user);

    await waitForResults();

    await selectDiet(
      user,
      'Hipocalórica'
    );

    await waitForResults();

    expect(api.get).toHaveBeenLastCalledWith(
      ENDPOINT,
      {
        params: {
          ids_dieta: '1,2,3',
          tolerancia: 5,
        },
      }
    );

    expect(
      getSummaryValue('Dietas analizadas')
    ).toHaveTextContent(/^3$/);
  });

  it('permite seleccionar todas las dietas', async () => {
    const user = userEvent.setup();

    renderReport();

    await screen.findByRole('checkbox', {
      name: 'Alta en proteínas',
    });

    await user.click(
      getButton('Seleccionar todas')
    );

    await waitForResults();

    expect(api.get).toHaveBeenLastCalledWith(
      ENDPOINT,
      {
        params: {
          ids_dieta: '1,2,3,4',
          tolerancia: 5,
        },
      }
    );

    expect(
      getSummaryValue('Dietas analizadas')
    ).toHaveTextContent(/^4$/);

    expect(
      getButton('Seleccionar todas')
    ).toBeDisabled();
  });

  it('oculta los resultados si queda una sola dieta', async () => {
    const user = userEvent.setup();

    renderReport();

    await selectTwoDiets(user);

    await waitForResults();

    await selectDiet(
      user,
      'Diabética'
    );

    expect(
      screen.queryByRole('table')
    ).not.toBeInTheDocument();

    expect(
      screen.getByText(
        /Selecciona al menos 2 dietas/
      )
    ).toBeInTheDocument();
  });

  it('actualiza el reporte al cambiar la tolerancia', async () => {
    const user = userEvent.setup();

    renderReport();

    await selectTwoDiets(user);

    await waitForResults();

    fireEvent.change(
      getToleranceInput(),
      {
        target: { value: '10' },
      }
    );

    await waitForResults();

    expect(api.get).toHaveBeenLastCalledWith(
      ENDPOINT,
      {
        params: {
          ids_dieta: '1,2',
          tolerancia: 10,
        },
      }
    );

    expect(
      getSummaryValue(
        'Dietas que cumplen equilibrio'
      )
    ).toHaveTextContent(/^1\/2$/);
  });

  it.each(['-1', '101', ''])(
    'impide consultar con tolerancia inválida: %s',
    async (value) => {

      const user = userEvent.setup();

      renderReport();

      await selectTwoDiets(user);

      await waitForResults();

      api.get.mockClear();

      fireEvent.change(
        getToleranceInput(),
        {
          target: { value },
        }
      );

      expect(
        screen.getByText(
          'La tolerancia debe ser un número entre 0 y 100.'
        )
      ).toBeInTheDocument();

      expect(
        getButton('Actualizar reporte')
      ).toBeDisabled();

      expect(
        screen.queryByRole('table')
      ).not.toBeInTheDocument();

      expect(
        getReportCalls()
      ).toHaveLength(0);
    }
  );

  it.each([0, 100, 7.5])(
    'acepta una tolerancia válida: %s',
    async (value) => {

      const user = userEvent.setup();

      renderReport();

      await selectTwoDiets(user);

      await waitForResults();

      fireEvent.change(
        getToleranceInput(),
        {
          target: {
            value: String(value),
          },
        }
      );

      await waitForResults();

      expect(api.get).toHaveBeenLastCalledWith(
        ENDPOINT,
        {
          params: {
            ids_dieta: '1,2',
            tolerancia: value,
          },
        }
      );
    }
  );

  it('limpia las dietas y restaura la tolerancia', async () => {
    const user = userEvent.setup();

    renderReport();

    await selectTwoDiets(user);

    await waitForResults();

    fireEvent.change(
      getToleranceInput(),
      {
        target: { value: '10' },
      }
    );

    await waitForResults();

    await user.click(
      getButton('Limpiar filtros')
    );

    screen.getAllByRole('checkbox')
      .forEach((checkbox) => {
        expect(checkbox).not.toBeChecked();
      });

    expect(
      getToleranceInput()
    ).toHaveValue(5);

    expect(
      screen.queryByRole('table')
    ).not.toBeInTheDocument();
  });

  it('actualiza manualmente conservando los filtros', async () => {
    const user = userEvent.setup();

    renderReport();

    await selectTwoDiets(user);

    await waitForResults();

    api.get.mockClear();

    await user.click(
      getButton('Actualizar reporte')
    );

    await waitForResults();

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
});

// ============================================================
// ESTADÍSTICAS Y TABLAS
// ============================================================

describe('Reporte 5 - Estadísticas y tablas', () => {

  it('muestra los cuatro indicadores generales', async () => {
    const user = userEvent.setup();

    renderReport();

    await selectTwoDiets(user);

    await waitForResults();

    expect(
      getSummaryValue('Dietas analizadas')
    ).toHaveTextContent(/^2$/);

    expect(
      getSummaryValue('Menús analizados')
    ).toHaveTextContent(/^4$/);

    expect(
      getSummaryValue(
        'Apariciones de alimentos'
      )
    ).toHaveTextContent(/^30$/);

    expect(
      getSummaryValue(
        'Dietas que cumplen equilibrio'
      )
    ).toHaveTextContent(/^0\/2$/);
  });

  it('muestra las cuatro tablas comparativas', async () => {
    const user = userEvent.setup();

    renderReport();

    await selectTwoDiets(user);

    await waitForResults();

    expect(
      screen.getAllByRole('table')
    ).toHaveLength(4);
  });

  it('muestra los valores de la comparación general', async () => {
    const user = userEvent.setup();

    renderReport();

    await selectTwoDiets(user);

    await waitForResults();

    const row = getDietRow(
      getGeneralTable(),
      'Alta en proteínas'
    );

    expect(
      within(row)
        .getAllByRole('cell')
        .map((cell) => cell.textContent)
    ).toEqual([
      'Alta en proteínas',
      '2',
      '14',
      '1850.0',
      '7.50',
      'No cumple',
    ]);
  });

  it('calcula los porcentajes por nivel calórico', async () => {
    const user = userEvent.setup();

    renderReport();

    await selectTwoDiets(user);

    await waitForResults();

    const row = getDietRow(
      getLevelTable(),
      'Alta en proteínas'
    );

    expect(
      within(row)
        .getAllByRole('cell')
        .map((cell) => cell.textContent)
    ).toEqual([
      'Alta en proteínas',
      '8',
      '57.1 %',
      '4',
      '28.6 %',
      '2',
      '14.3 %',
      '14',
    ]);
  });

  it('muestra cero cuando un nivel calórico no está representado', async () => {
    const user = userEvent.setup();

    renderReport();

    await selectTwoDiets(user);

    await waitForResults();

    const row = getDietRow(
      getLevelTable(),
      'Diabética'
    );

    const cells =
      within(row).getAllByRole('cell');

    expect(cells[5]).toHaveTextContent(/^0$/);

    expect(cells[6]).toHaveTextContent(
      /^0\.0 %$/
    );
  });

  it('genera las columnas de grupos dinámicamente', async () => {
    const user = userEvent.setup();

    renderReport();

    await selectTwoDiets(user);

    await waitForResults();

    const table = getGroupTable();

    [
      'Bebidas',
      'Carnes',
      'Frutas',
      'Grasas',
      'Lácteos',
      'Legumbres',
      'Verduras',
    ].forEach((name) => {

      expect(
        within(table).getByRole('button', {
          name,
          exact: true,
        })
      ).toBeInTheDocument();
    });
  });

  it('muestra cero para los grupos ausentes en una dieta', async () => {
    const user = userEvent.setup();

    renderReport();

    await selectTwoDiets(user);

    await waitForResults();

    const row = getDietRow(
      getGroupTable(),
      'Alta en proteínas'
    );

    expect(
      within(row)
        .getAllByRole('cell')
        .map((cell) => cell.textContent)
    ).toEqual([
      'Alta en proteínas',
      '0',
      '7',
      '0',
      '1',
      '4',
      '2',
      '0',
    ]);
  });

  it('muestra los porcentajes reales de macronutrientes', async () => {
    const user = userEvent.setup();

    renderReport();

    await selectTwoDiets(user);

    await waitForResults();

    const row = getDietRow(
      getMacroTable(),
      'Alta en proteínas'
    );

    expect(
      within(row)
        .getAllByRole('cell')
        .map((cell) => cell.textContent)
    ).toEqual([
      'Alta en proteínas',
      '35.0 %',
      '40.0 %',
      '25.0 %',
    ]);
  });

  it('diferencia los tres estados de equilibrio', async () => {
    const user = userEvent.setup();

    renderReport();

    await screen.findByRole('checkbox', {
      name: 'Alta en proteínas',
    });

    await user.click(
      getButton('Seleccionar todas')
    );

    await waitForResults();

    expect(
      getDietRow(
        getGeneralTable(),
        'Hipocalórica'
      )
    ).toHaveTextContent('Cumple');

    expect(
      getDietRow(
        getGeneralTable(),
        'Diabética'
      )
    ).toHaveTextContent('No cumple');

    expect(
      getDietRow(
        getGeneralTable(),
        'Hiposódica'
      )
    ).toHaveTextContent('No evaluable');

    expect(
      getSummaryValue(
        'Dietas que cumplen equilibrio'
      )
    ).toHaveTextContent(/^1\/3$/);
  });
});

// ============================================================
// GRÁFICOS
// ============================================================

describe('Reporte 5 - Gráficos', () => {

  it('representa los cinco gráficos con datos completos', async () => {
    const user = userEvent.setup();

    renderReport();

    await selectTwoDiets(user);

    await waitForResults();

    expect(
      screen.getAllByTestId(
        'comparison-chart'
      )
    ).toHaveLength(5);
  });

  it('representa correctamente el aporte calórico', async () => {
    const user = userEvent.setup();

    renderReport();

    await selectTwoDiets(user);

    await waitForResults();

    expect(
      getChartData(0).map(
        (row) => row.averageCalories
      )
    ).toEqual([1850, 1600]);
  });

  it('representa los valores del IDE', async () => {
    const user = userEvent.setup();

    renderReport();

    await selectTwoDiets(user);

    await waitForResults();

    expect(
      getChartData(1).map(
        (row) => row.ide
      )
    ).toEqual([7.5, 2.5]);
  });

  it('representa los niveles calóricos', async () => {
    const user = userEvent.setup();

    renderReport();

    await selectTwoDiets(user);

    await waitForResults();

    expect(
      getChartData(2)
    ).toEqual([
      {
        id: '1',
        dietName: 'Alta en proteínas',
        bajo: 8,
        medio: 4,
        alto: 2,
      },
      {
        id: '2',
        dietName: 'Diabética',
        bajo: 14,
        medio: 2,
        alto: 0,
      },
    ]);
  });

  it('representa los macronutrientes sin modificar sus porcentajes', async () => {
    const user = userEvent.setup();

    renderReport();

    await selectTwoDiets(user);

    await waitForResults();

    expect(
      getChartData(4)[0]
    ).toEqual({
      id: '1',
      dietName: 'Alta en proteínas',
      proteins: 35,
      carbohydrates: 40,
      fats: 25,
    });
  });
});

// ============================================================
// DATOS NULOS Y RESULTADOS VACÍOS
// ============================================================

describe('Reporte 5 - Casos límite', () => {

  it('muestra guiones para las calorías desconocidas', async () => {
    mockApi({
      comparison: WITHOUT_NUTRITIONAL_DATA,
    });

    const user = userEvent.setup();

    renderReport();

    await selectTwoDiets(user);

    await waitForResults();

    const row = getDietRow(
      getGeneralTable(),
      'Alta en proteínas'
    );

    expect(
      within(row).getAllByRole('cell')[3]
    ).toHaveTextContent(/^—$/);
  });

  it('muestra guiones para los macronutrientes desconocidos', async () => {
    mockApi({
      comparison: WITHOUT_NUTRITIONAL_DATA,
    });

    const user = userEvent.setup();

    renderReport();

    await selectTwoDiets(user);

    await waitForResults();

    const row = getDietRow(
      getMacroTable(),
      'Alta en proteínas'
    );

    expect(
      within(row)
        .getAllByRole('cell')
        .map((cell) => cell.textContent)
    ).toEqual([
      'Alta en proteínas',
      '—',
      '—',
      '—',
    ]);
  });

  it('deshabilita los gráficos sin información nutricional', async () => {
    mockApi({
      comparison: WITHOUT_NUTRITIONAL_DATA,
    });

    const user = userEvent.setup();

    renderReport();

    await selectTwoDiets(user);

    await waitForResults();

    expect(
      screen.getByText(
        'No hay menús con información calórica completa.'
      )
    ).toBeInTheDocument();

    expect(
      screen.getByText(
        'No hay información nutricional suficiente para representar los macronutrientes.'
      )
    ).toBeInTheDocument();

    expect(
      getButton(
        'Exportar gráfico: Aporte calórico promedio por menú'
      )
    ).toBeDisabled();

    expect(
      getButton(
        'Exportar gráfico: Distribución de macronutrientes'
      )
    ).toBeDisabled();

    expect(
      screen.getAllByTestId(
        'comparison-chart'
      )
    ).toHaveLength(3);
  });

  it('maneja una dieta sin menús aprobados', async () => {
    const user = userEvent.setup();

    renderReport();

    await selectDiet(
      user,
      'Alta en proteínas'
    );

    await selectDiet(
      user,
      'Hiposódica'
    );

    await waitForResults();

    const row = getDietRow(
      getLevelTable(),
      'Hiposódica'
    );

    expect(
      within(row)
        .getAllByRole('cell')
        .map((cell) => cell.textContent)
    ).toEqual([
      'Hiposódica',
      '0',
      '—',
      '0',
      '—',
      '0',
      '—',
      '0',
    ]);
  });

  it('maneja una respuesta sin resultados', async () => {
    mockApi({ comparison: [] });

    const user = userEvent.setup();

    renderReport();

    await selectTwoDiets(user);

    expect(
      await screen.findByText(
        'No hay datos para comparar las dietas seleccionadas.'
      )
    ).toBeInTheDocument();

    expect(
      screen.queryByRole('table')
    ).not.toBeInTheDocument();
  });

  it('maneja dietas sin grupos representados', async () => {
    mockApi({
      comparison: COMPARISON.map((diet) => ({
        ...diet,
        distribucion_por_grupo: [],
      })),
    });

    const user = userEvent.setup();

    renderReport();

    await selectTwoDiets(user);

    await waitForResults();

    expect(
      screen.getByText(
        'No hay grupos nutricionales representados en los menús analizados.'
      )
    ).toBeInTheDocument();

    expect(
      screen.getAllByRole('table')
    ).toHaveLength(3);

    expect(
      getButton(
        'Exportar gráfico: Distribución por grupo nutricional'
      )
    ).toBeDisabled();
  });
});

// ============================================================
// CARGA, ERRORES Y RESPUESTAS DESACTUALIZADAS
// ============================================================

describe('Reporte 5 - Carga y errores', () => {

  it('permite reintentar la carga de dietas', async () => {
    mockApi({
      optionsError: SERVER_ERROR,
    });

    const user = userEvent.setup();

    renderReport();

    expect(
      await screen.findByRole('alert')
    ).toBeInTheDocument();

    mockApi();

    await user.click(
      screen.getByRole('button', {
        name: /Reintentar/i,
      })
    );

    expect(
      await screen.findByRole('checkbox', {
        name: 'Alta en proteínas',
      })
    ).toBeInTheDocument();
  });

  it('muestra el estado de carga del reporte', async () => {
    const user = userEvent.setup();
    const pending = createDeferred();

    renderReport();

    await screen.findByRole('checkbox', {
      name: 'Alta en proteínas',
    });

    const original =
      api.get.getMockImplementation();

    api.get.mockImplementation(
      (url, config) => {

        if (url === ENDPOINT) {
          return pending.promise;
        }

        return original(url, config);
      }
    );

    await selectTwoDiets(user);

    expect(
      screen.getByText('Cargando reporte...')
    ).toBeInTheDocument();

    expect(
      getButton('Actualizar reporte')
    ).toBeDisabled();

    expect(
      screen.queryByRole('table')
    ).not.toBeInTheDocument();

    await act(async () => {
      pending.resolve({
        data: COMPARISON.slice(0, 2),
      });
    });

    await waitForResults();
  });

  it('muestra el error del reporte y permite reintentar', async () => {
    mockApi({
      reportError: SERVER_ERROR,
    });

    const user = userEvent.setup();

    renderReport();

    await selectTwoDiets(user);

    expect(
      await screen.findByRole('alert')
    ).toBeInTheDocument();

    expect(
      screen.queryByRole('table')
    ).not.toBeInTheDocument();

    mockApi();

    await user.click(
      screen.getByRole('button', {
        name: /Reintentar/i,
      })
    );

    await waitForResults();
  });

  it('ignora respuestas antiguas al cambiar la selección', async () => {
    const user = userEvent.setup();
    const pending = createDeferred();

    renderReport();

    await screen.findByRole('checkbox', {
      name: 'Alta en proteínas',
    });

    const original =
      api.get.getMockImplementation();

    api.get.mockImplementation(
      (url, config) => {

        if (
          url === ENDPOINT &&
          config.params.ids_dieta === '1,2'
        ) {
          return pending.promise;
        }

        return original(url, config);
      }
    );

    await selectTwoDiets(user);

    expect(
      screen.getByText('Cargando reporte...')
    ).toBeInTheDocument();

    await selectDiet(
      user,
      'Hipocalórica'
    );

    await waitForResults();

    await act(async () => {

      pending.resolve({
        data: [
          {
            ...COMPARISON[0],
            nombre_dieta: 'Resultado antiguo',
          },
          COMPARISON[1],
        ],
      });
    });

    expect(
      screen.queryByText('Resultado antiguo')
    ).not.toBeInTheDocument();

    expect(
      getSummaryValue('Dietas analizadas')
    ).toHaveTextContent(/^3$/);
  });

  it('ignora respuestas antiguas al cambiar la tolerancia', async () => {
    const user = userEvent.setup();
    const pending = createDeferred();

    renderReport();

    await screen.findByRole('checkbox', {
      name: 'Alta en proteínas',
    });

    const original =
      api.get.getMockImplementation();

    api.get.mockImplementation(
      (url, config) => {

        if (
          url === ENDPOINT &&
          config.params.tolerancia === 5
        ) {
          return pending.promise;
        }

        return original(url, config);
      }
    );

    await selectTwoDiets(user);

    fireEvent.change(
      getToleranceInput(),
      {
        target: { value: '10' },
      }
    );

    await waitForResults();

    await act(async () => {
      pending.resolve({
        data: COMPARISON.slice(0, 2),
      });
    });

    expect(
      getSummaryValue(
        'Dietas que cumplen equilibrio'
      )
    ).toHaveTextContent(/^1\/2$/);
  });
});

// ============================================================
// ORDENAMIENTO
// ============================================================

describe('Reporte 5 - Ordenamiento', () => {

  it('ordena alfabéticamente las dietas', async () => {
    const user = userEvent.setup();

    renderReport();

    await selectTwoDiets(user);

    await waitForResults();

    const button = within(
      getGeneralTable()
    ).getByRole('button', {
      name: 'Dieta',
    });

    await user.click(button);

    expect(
      getDietNames(getGeneralTable())
    ).toEqual([
      'Alta en proteínas',
      'Diabética',
    ]);

    await user.click(button);

    expect(
      getDietNames(getGeneralTable())
    ).toEqual([
      'Diabética',
      'Alta en proteínas',
    ]);
  });

  it('ordena numéricamente por aporte calórico', async () => {
    const user = userEvent.setup();

    renderReport();

    await selectTwoDiets(user);

    await waitForResults();

    const button = within(
      getGeneralTable()
    ).getByRole('button', {
      name: 'kcal promedio por menú',
    });

    await user.click(button);

    expect(
      getDietNames(getGeneralTable())
    ).toEqual([
      'Diabética',
      'Alta en proteínas',
    ]);
  });

  it('ordena numéricamente por IDE', async () => {
    const user = userEvent.setup();

    renderReport();

    await selectTwoDiets(user);

    await waitForResults();

    await user.click(
      within(getGeneralTable())
        .getByRole('button', {
          name: 'IDE (p.p.)',
        })
    );

    expect(
      getDietNames(getGeneralTable())
    ).toEqual([
      'Diabética',
      'Alta en proteínas',
    ]);
  });

  it('ordena las cantidades de los grupos nutricionales', async () => {
    const user = userEvent.setup();

    renderReport();

    await selectTwoDiets(user);

    await waitForResults();

    await user.click(
      within(getGroupTable())
        .getByRole('button', {
          name: 'Carnes',
        })
    );

    expect(
      getDietNames(getGroupTable())
    ).toEqual([
      'Diabética',
      'Alta en proteínas',
    ]);
  });

  it('ordena los porcentajes de macronutrientes', async () => {
    const user = userEvent.setup();

    renderReport();

    await selectTwoDiets(user);

    await waitForResults();

    await user.click(
      within(getMacroTable())
        .getByRole('button', {
          name: 'Proteínas (%)',
        })
    );

    expect(
      getDietNames(getMacroTable())
    ).toEqual([
      'Diabética',
      'Alta en proteínas',
    ]);
  });

  it('mantiene el ordenamiento independiente entre tablas', async () => {
    const user = userEvent.setup();

    renderReport();

    await selectTwoDiets(user);

    await waitForResults();

    await user.click(
      within(getGeneralTable())
        .getByRole('button', {
          name: 'IDE (p.p.)',
        })
    );

    expect(
      getDietNames(getGeneralTable())
    ).toEqual([
      'Diabética',
      'Alta en proteínas',
    ]);

    expect(
      getDietNames(getLevelTable())
    ).toEqual([
      'Alta en proteínas',
      'Diabética',
    ]);

    expect(
      getDietNames(getGroupTable())
    ).toEqual([
      'Alta en proteínas',
      'Diabética',
    ]);
  });

  it('sincroniza el orden del gráfico con la tabla correspondiente', async () => {
    const user = userEvent.setup();

    renderReport();

    await selectTwoDiets(user);

    await waitForResults();

    await user.click(
      within(getGroupTable())
        .getByRole('button', {
          name: 'Carnes',
        })
    );

    expect(
      getChartData(3).map(
        (row) => row.dietName
      )
    ).toEqual([
      'Diabética',
      'Alta en proteínas',
    ]);
  });
});

// ============================================================
// EXPORTACIONES A PDF
// ============================================================

describe('Reporte 5 - Exportaciones a PDF', () => {

  it.each([
    [
      'Comparación general',
      'comparacion-general',
    ],
    [
      'Distribución por nivel calórico',
      'niveles-caloricos',
    ],
    [
      'Distribución por grupo nutricional',
      'grupos-nutricionales',
    ],
    [
      'Distribución de macronutrientes',
      'macronutrientes',
    ],
  ])(
    'exporta correctamente la tabla: %s',
    async (title, section) => {

      const user = userEvent.setup();

      renderReport();

      await selectTwoDiets(user);

      await waitForResults();

      await user.click(
        getButton(`Exportar tabla: ${title}`)
      );

      expect(
        exportTableToPdf
      ).toHaveBeenCalledTimes(1);

      expect(
        exportTableToPdf
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          fileName:
            `reporte-5-${section}-1-2`,

          subtitle: expect.stringContaining(
            'Tolerancia: 5 p.p.'
          ),

          columns: expect.any(Array),
          rows: expect.any(Array),
        })
      );
    }
  );

  it.each([
    [
      'Aporte calórico promedio por menú',
      'aporte-calorico',
    ],
    [
      'Índice de Desviación de Equilibrio',
      'ide',
    ],
    [
      'Distribución por nivel calórico',
      'niveles-caloricos',
    ],
    [
      'Distribución por grupo nutricional',
      'grupos-nutricionales',
    ],
    [
      'Distribución de macronutrientes',
      'macronutrientes',
    ],
  ])(
    'exporta correctamente el gráfico: %s',
    async (title, section) => {

      const user = userEvent.setup();

      renderReport();

      await selectTwoDiets(user);

      await waitForResults();

      await user.click(
        getButton(`Exportar gráfico: ${title}`)
      );

      expect(
        exportChartToPdf
      ).toHaveBeenCalledTimes(1);

      expect(
        exportChartToPdf
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          element: expect.any(HTMLElement),

          title: `Reporte 5: ${title}`,

          fileName:
            `reporte-5-grafico-${section}-1-2`,
        })
      );
    }
  );

  it('exporta las filas respetando el orden seleccionado', async () => {
    const user = userEvent.setup();

    renderReport();

    await selectTwoDiets(user);

    await waitForResults();

    await user.click(
      within(getGeneralTable())
        .getByRole('button', {
          name: 'IDE (p.p.)',
        })
    );

    await user.click(
      getButton(
        'Exportar tabla: Comparación general'
      )
    );

    const options =
      exportTableToPdf.mock.calls[0][0];

    expect(
      options.rows.map(
        (row) => row.dietName
      )
    ).toEqual([
      'Diabética',
      'Alta en proteínas',
    ]);
  });

  it('incluye la tolerancia actual en el PDF', async () => {
    const user = userEvent.setup();

    renderReport();

    await selectTwoDiets(user);

    await waitForResults();

    fireEvent.change(
      getToleranceInput(),
      {
        target: { value: '10' },
      }
    );

    await waitForResults();

    await user.click(
      getButton(
        'Exportar tabla: Comparación general'
      )
    );

    expect(
      exportTableToPdf
    ).toHaveBeenCalledWith(
      expect.objectContaining({
        subtitle: expect.stringContaining(
          'Tolerancia: 10 p.p.'
        ),
      })
    );
  });

  it('bloquea los filtros durante la exportación de gráficos', async () => {
    const user = userEvent.setup();
    const pending = createDeferred();

    exportChartToPdf.mockReturnValueOnce(
      pending.promise
    );

    renderReport();

    await selectTwoDiets(user);

    await waitForResults();

    await user.click(
      getButton(
        'Exportar gráfico: Índice de Desviación de Equilibrio'
      )
    );

    screen.getAllByRole('checkbox')
      .forEach((checkbox) => {
        expect(checkbox).toBeDisabled();
      });

    expect(
      getToleranceInput()
    ).toBeDisabled();

    expect(
      getButton('Limpiar filtros')
    ).toBeDisabled();

    expect(
      getButton('Actualizar reporte')
    ).toBeDisabled();

    expect(
      getButton(
        'Exportar tabla: Comparación general'
      )
    ).toBeDisabled();

    expect(
      screen.getByText(
        'Exportando gráfico...'
      )
    ).toBeInTheDocument();

    await act(async () => {
      pending.resolve();
    });

    expect(
      getToleranceInput()
    ).toBeEnabled();

    expect(
      getButton('Limpiar filtros')
    ).toBeEnabled();
  });

  it('maneja errores al exportar una tabla', async () => {
    const user = userEvent.setup();

    exportTableToPdf.mockImplementationOnce(
      () => {
        throw new Error(
          'Error de exportación'
        );
      }
    );

    renderReport();

    await selectTwoDiets(user);

    await waitForResults();

    await user.click(
      getButton(
        'Exportar tabla: Comparación general'
      )
    );

    expect(
      await screen.findByText(
        'No se pudo exportar la tabla a PDF.'
      )
    ).toBeInTheDocument();
  });

  it('maneja errores al exportar un gráfico', async () => {
    const user = userEvent.setup();

    exportChartToPdf.mockRejectedValueOnce(
      new Error('Error de exportación')
    );

    renderReport();

    await selectTwoDiets(user);

    await waitForResults();

    await user.click(
      getButton(
        'Exportar gráfico: Índice de Desviación de Equilibrio'
      )
    );

    expect(
      await screen.findByText(
        'No se pudo exportar el gráfico a PDF.'
      )
    ).toBeInTheDocument();

    expect(
      getToleranceInput()
    ).toBeEnabled();
  });
});

// ============================================================
// CAMBIOS DE SESIÓN
// ============================================================

describe('Reporte 5 - Sesión del usuario', () => {

  it('reinicia los resultados cuando cambia el usuario', async () => {
    const user = userEvent.setup();

    const { rerender } = renderReport();

    await selectTwoDiets(user);

    await waitForResults();

    mockAuth('admin', 15);

    rerender(
      <MemoryRouter>
        <ReportDietComparison />
      </MemoryRouter>
    );

    await screen.findByRole('checkbox', {
      name: 'Alta en proteínas',
    });

    expect(
      screen.queryByRole('table')
    ).not.toBeInTheDocument();

    screen.getAllByRole('checkbox')
      .forEach((checkbox) => {
        expect(checkbox).not.toBeChecked();
      });

    expect(
      getToleranceInput()
    ).toHaveValue(5);
  });
});
