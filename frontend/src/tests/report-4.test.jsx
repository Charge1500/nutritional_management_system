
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
} from '@testing-library/react';

import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';

import {
  ReportPerformanceByCaloricLevel,
} from '../pages/Reports/ReportPerformanceByCaloricLevel';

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

// Simula la representación gráfica sin modificar los datos.
vi.mock('recharts', () => ({
  ResponsiveContainer: ({ children }) => children,

  BarChart: ({ data, layout }) => (
    <div
      data-testid={
        layout === 'vertical'
          ? 'food-chart'
          : 'level-chart'
      }
    >
      {data.map((row) => (
        <div key={row.id}>
          {row.label ?? row.name}
          {' | '}
          {row.acceptedConsumptions}
          {' | '}
          {row.rejectedConsumptions}
          {' | '}
          {row.acceptanceRate ?? 'Sin datos'}
        </div>
      ))}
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
    nombre_menu: 'Menú equilibrado',
    id_dieta: 2,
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

const OTHER_PATIENTS = [
  {
    id_usuario: 9,
    nombre: 'Paciente de otra dieta',
    sala: 'Sala C',
    estado_cuenta: 'activa',
  },
];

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

// Resultados particulares de Bruno.
const PATIENT_PERFORMANCE = {
  ...PERFORMANCE,
  id_paciente: 7,
  consumos: 4,
  tasa_aceptacion: 75,

  por_nivel_calorico: [
    {
      nivel_calorico: 'bajo',
      consumos: 2,
      aceptados: 2,
      rechazados: 0,
      tasa_aceptacion: 100,
    },
    {
      nivel_calorico: 'medio',
      consumos: 1,
      aceptados: 1,
      rechazados: 0,
      tasa_aceptacion: 100,
    },
    {
      nivel_calorico: 'alto',
      consumos: 1,
      aceptados: 0,
      rechazados: 1,
      tasa_aceptacion: 0,
    },
  ],

  por_alimento: [
    {
      ...PERFORMANCE.por_alimento[0],
      consumos: 2,
      aceptados: 2,
      tasa_aceptacion: 100,
    },
    {
      ...PERFORMANCE.por_alimento[1],
      consumos: 1,
      aceptados: 1,
      tasa_aceptacion: 100,
    },
    {
      ...PERFORMANCE.por_alimento[2],
      consumos: 1,
      aceptados: 0,
      tasa_aceptacion: 0,
    },
  ],
};

const NO_CONSUMPTIONS = {
  ...PERFORMANCE,
  consumos: 0,
  tasa_aceptacion: null,

  por_nivel_calorico:
    PERFORMANCE.por_nivel_calorico.map((level) => ({
      ...level,
      consumos: 0,
      aceptados: 0,
      rechazados: 0,
      tasa_aceptacion: null,
    })),

  por_alimento:
    PERFORMANCE.por_alimento.map((food) => ({
      ...food,
      consumos: 0,
      aceptados: 0,
      tasa_aceptacion: null,
    })),
};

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

const PERMISSION_ERROR = {
  response: {
    status: 403,
    data: {
      codigo: 'NUTRICIONISTA_NO_AUTORIZADO',
      mensaje: 'No atiende esta dieta.',
      campos: null,
    },
  },
};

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

function mockAuth(role = 'jefe') {
  useAuth.mockReturnValue({
    user: {
      id_usuario: 3,
      nombre: 'Usuario de pruebas',
      rol: role,
    },
  });
}

function mockApi({
  menus = MENUS,
  patients = PATIENTS,
  performance = PERFORMANCE,
  menuError = null,
  patientError = null,
  reportError = null,
} = {}) {

  api.get.mockImplementation(async (url, config) => {

    if (url === '/menus') {
      if (menuError) {
        throw menuError;
      }

      return { data: menus };
    }

    if (
      url === '/dietas/1/pacientes' ||
      url === '/pacientes'
    ) {
      if (patientError) {
        throw patientError;
      }

      return { data: patients };
    }

    if (url === '/dietas/2/pacientes') {
      if (patientError) {
        throw patientError;
      }

      return { data: OTHER_PATIENTS };
    }

    if (url === REPORT_ENDPOINT) {
      if (reportError) {
        throw reportError;
      }

      const params = config?.params ?? {};

      const selectedMenu = menus.find(
        (menu) => menu.id_menu === params.id_menu
      );

      const data =
        params.id_paciente === 7
          ? PATIENT_PERFORMANCE
          : performance;

      return {
        data: {
          ...data,
          id_menu: params.id_menu,
          nombre_menu:
            selectedMenu?.nombre_menu ??
            data.nombre_menu,
          id_paciente:
            params.id_paciente ?? null,
        },
      };
    }

    throw new Error(
      `Endpoint inesperado: ${url}`
    );
  });
}

function renderReport() {
  return render(
    <MemoryRouter>
      <ReportPerformanceByCaloricLevel />
    </MemoryRouter>
  );
}

async function selectMenu(user, id = '2') {
  const selector =
    await screen.findByLabelText('Menú');

  await user.selectOptions(selector, id);
}

async function selectPatient(user, id = '7') {
  const selector =
    await screen.findByLabelText('Paciente');

  await waitFor(() => {
    expect(selector).toBeEnabled();
  });

  await user.selectOptions(selector, id);
}

async function waitForResults() {
  await waitFor(() => {
    expect(
      screen.getAllByRole('table')
    ).toHaveLength(2);
  });
}

function getLevelTable() {
  return screen.getAllByRole('table')[0];
}

function getFoodTable() {
  return screen.getAllByRole('table')[1];
}

function getTableNames(table) {
  return within(table)
    .getAllByRole('row')
    .slice(1)
    .map(
      (row) =>
        within(row).getAllByRole('cell')[0]
          .textContent
    );
}

function getSummaryValue(title) {
  return screen.getByText(title, {
    selector: 'p',
    exact: true,
  }).nextElementSibling;
}

function getButton(name) {
  return screen.getByRole('button', {
    name,
    exact: true,
  });
}

beforeEach(() => {
  vi.resetAllMocks();

  mockAuth();
  mockApi();

  exportChartToPdf.mockResolvedValue(undefined);
});

// ============================================================
// CARGA INICIAL Y SELECTORES
// ============================================================

describe('Reporte 4 - Carga inicial y selectores', () => {

it('muestra el encabezado del reporte', async () => {
  renderReport();

  expect(
    screen.getByRole('heading', {
      name: 'Reporte 4: Desempeño por nivel calórico',
    })
  ).toBeInTheDocument();

  await screen.findByLabelText('Menú');
});

  it('carga los menús aprobados desde el backend', async () => {
    renderReport();

    const selector =
      await screen.findByLabelText('Menú');

    expect(
      within(selector).getByRole('option', {
        name: 'Hipocalórico - Semana 2 (#2)',
      })
    ).toBeInTheDocument();

    expect(
      within(selector).getByRole('option', {
        name: 'Menú equilibrado (#3)',
      })
    ).toBeInTheDocument();

    expect(api.get).toHaveBeenCalledWith('/menus', {
      params: {
        estado: 'aprobado',
      },
    });
  });

  it('no consulta resultados hasta seleccionar un menú', async () => {
    renderReport();

    await screen.findByLabelText('Menú');

    expect(
      screen.getByText(
        /Selecciona un menú para generar/
      )
    ).toBeInTheDocument();

    expect(
      api.get.mock.calls.some(
        ([url]) => url === REPORT_ENDPOINT
      )
    ).toBe(false);

    expect(
      screen.getByLabelText('Paciente')
    ).toBeDisabled();

    expect(
      getButton('Actualizar reporte')
    ).toBeDisabled();

    expect(
      screen.queryByRole('table')
    ).not.toBeInTheDocument();
  });

  it('muestra el estado de carga de los menús', async () => {
    const pending = createDeferred();

    api.get.mockReturnValueOnce(pending.promise);

    renderReport();

    expect(
      screen.getByText('Cargando menús...')
    ).toBeInTheDocument();

    await act(async () => {
      pending.resolve({ data: MENUS });
    });

    expect(
      await screen.findByLabelText('Menú')
    ).toBeInTheDocument();
  });

  it('maneja la ausencia de menús aprobados', async () => {
    mockApi({ menus: [] });

    renderReport();

    expect(
      await screen.findByText(
        /No hay menús aprobados disponibles/
      )
    ).toBeInTheDocument();

    expect(
      screen.getByLabelText('Menú')
    ).toBeDisabled();
  });

  it.each([
    'nutricionista',
    'jefe',
  ])('consulta los pacientes de la dieta para el rol %s', async (role) => {
    mockAuth(role);

    const user = userEvent.setup();

    renderReport();

    await selectMenu(user);

    expect(
      await screen.findByRole('option', {
        name: /Bruno Díaz/,
      })
    ).toBeInTheDocument();

    expect(api.get).toHaveBeenCalledWith(
      '/dietas/1/pacientes'
    );

    expect(
      api.get.mock.calls.some(
        ([url]) => url === '/pacientes'
      )
    ).toBe(false);
  });

  it('consulta pacientes activos para el administrador', async () => {
    mockAuth('admin');

    const user = userEvent.setup();

    renderReport();

    await selectMenu(user);

    expect(
      await screen.findByRole('option', {
        name: /Bruno Díaz/,
      })
    ).toBeInTheDocument();

    expect(api.get).toHaveBeenCalledWith(
      '/pacientes',
      {
        params: {
          estado_cuenta: 'activa',
        },
      }
    );
  });

  it('informa al administrador cuando no dispone de menús', async () => {
    mockAuth('admin');
    mockApi({ menus: [] });

    renderReport();

    expect(
      await screen.findByText(
        /comprueba que el administrador tenga/
      )
    ).toBeInTheDocument();
  });

  it('permite consultar el reporte general si no hay pacientes disponibles', async () => {
    mockApi({ patients: [] });

    const user = userEvent.setup();

    renderReport();

    await selectMenu(user);

    expect(
      await screen.findByText(
        /No hay pacientes disponibles/
      )
    ).toBeInTheDocument();

    await waitForResults();

    expect(
      screen.getByLabelText('Paciente')
    ).toBeDisabled();

    expect(
      getSummaryValue('Consumos totales')
    ).toHaveTextContent(/^20$/);
  });
});

// ============================================================
// CONSULTA Y FILTROS
// ============================================================

describe('Reporte 4 - Consulta y filtros', () => {

  it('consulta el desempeño general del menú seleccionado', async () => {
    const user = userEvent.setup();

    renderReport();

    await selectMenu(user);

    await waitForResults();

    expect(api.get).toHaveBeenCalledWith(
      REPORT_ENDPOINT,
      {
        params: {
          id_menu: 2,
        },
      }
    );

    expect(
      screen.getByText(
        'Desempeño general de todos los pacientes'
      )
    ).toBeInTheDocument();
  });

  it('filtra el desempeño por paciente', async () => {
    const user = userEvent.setup();

    renderReport();

    await selectMenu(user);

    await waitForResults();

    await selectPatient(user);

    await waitFor(() => {
      expect(
        getSummaryValue('Consumos totales')
      ).toHaveTextContent(/^4$/);
    });

    expect(api.get).toHaveBeenCalledWith(
      REPORT_ENDPOINT,
      {
        params: {
          id_menu: 2,
          id_paciente: 7,
        },
      }
    );

    expect(
      screen.getByText('Paciente: Bruno Díaz')
    ).toBeInTheDocument();

    expect(
      getSummaryValue('Consumos aceptados')
    ).toHaveTextContent(/^3$/);

    expect(
      getSummaryValue('Consumos rechazados')
    ).toHaveTextContent(/^1$/);
  });

  it('regresa al reporte general al quitar el filtro de paciente', async () => {
    const user = userEvent.setup();

    renderReport();

    await selectMenu(user);

    await selectPatient(user);

    await waitFor(() => {
      expect(
        getSummaryValue('Consumos totales')
      ).toHaveTextContent(/^4$/);
    });

    await selectPatient(user, '');

    await waitFor(() => {
      expect(
        getSummaryValue('Consumos totales')
      ).toHaveTextContent(/^20$/);
    });

    expect(api.get).toHaveBeenLastCalledWith(
      REPORT_ENDPOINT,
      {
        params: {
          id_menu: 2,
        },
      }
    );
  });

  it('limpia el paciente al seleccionar otro menú', async () => {
    const user = userEvent.setup();

    renderReport();

    await selectMenu(user);

    await selectPatient(user);

    await waitForResults();

    await selectMenu(user, '3');

    expect(
      await screen.findByRole('option', {
        name: /Paciente de otra dieta/,
      })
    ).toBeInTheDocument();

    expect(
      screen.getByLabelText('Paciente')
    ).toHaveValue('');

    expect(
      screen.queryByRole('option', {
        name: /Bruno Díaz/,
      })
    ).not.toBeInTheDocument();

    expect(api.get).toHaveBeenCalledWith(
      '/dietas/2/pacientes'
    );

    expect(api.get).toHaveBeenCalledWith(
      REPORT_ENDPOINT,
      {
        params: {
          id_menu: 3,
        },
      }
    );

    await waitForResults();
  });

  it('limpia ambos filtros y oculta los resultados', async () => {
    const user = userEvent.setup();

    renderReport();

    await selectMenu(user);

    await selectPatient(user);

    await waitForResults();

    await user.click(
      getButton('Limpiar filtros')
    );

    expect(
      screen.getByLabelText('Menú')
    ).toHaveValue('');

    expect(
      screen.getByLabelText('Paciente')
    ).toHaveValue('');

    expect(
      screen.getByLabelText('Paciente')
    ).toBeDisabled();

    expect(
      screen.queryByRole('table')
    ).not.toBeInTheDocument();
  });

  it('actualiza el reporte conservando el menú y el paciente', async () => {
    const user = userEvent.setup();

    renderReport();

    await selectMenu(user);

    await selectPatient(user);

    await waitForResults();

    api.get.mockClear();

    await user.click(
      getButton('Actualizar reporte')
    );

    await waitForResults();

    expect(api.get).toHaveBeenCalledTimes(1);

    expect(api.get).toHaveBeenCalledWith(
      REPORT_ENDPOINT,
      {
        params: {
          id_menu: 2,
          id_paciente: 7,
        },
      }
    );

    expect(
      screen.getByLabelText('Menú')
    ).toHaveValue('2');

    expect(
      screen.getByLabelText('Paciente')
    ).toHaveValue('7');
  });
});

// ============================================================
// ESTADÍSTICAS, TABLAS Y GRÁFICOS
// ============================================================

describe('Reporte 4 - Estadísticas y resultados', () => {

  it('muestra correctamente los cuatro indicadores generales', async () => {
    const user = userEvent.setup();

    renderReport();

    await selectMenu(user);

    await waitForResults();

    expect(
      getSummaryValue('Consumos totales')
    ).toHaveTextContent(/^20$/);

    expect(
      getSummaryValue('Consumos aceptados')
    ).toHaveTextContent(/^15$/);

    expect(
      getSummaryValue('Consumos rechazados')
    ).toHaveTextContent(/^5$/);

    expect(
      getSummaryValue('Tasa de aceptación general')
    ).toHaveTextContent('75.0 %');
  });

  it('muestra los tres niveles calóricos', async () => {
    const user = userEvent.setup();

    renderReport();

    await selectMenu(user);

    await waitForResults();

    expect(
      getTableNames(getLevelTable())
    ).toEqual([
      'Bajo',
      'Medio',
      'Alto',
    ]);
  });

  it('muestra el desempeño correcto de cada nivel', async () => {
    const user = userEvent.setup();

    renderReport();

    await selectMenu(user);

    await waitForResults();

    const row = within(
      getLevelTable()
    ).getByRole('row', {
      name: /^Bajo 10 8 2 80\.0 %$/,
    });

    expect(row).toBeInTheDocument();
  });

  it('muestra todos los alimentos del menú', async () => {
    const user = userEvent.setup();

    renderReport();

    await selectMenu(user);

    await waitForResults();

    expect(
      getTableNames(getFoodTable())
    ).toEqual([
      'Guayaba fresca',
      'Arroz',
      'Queso',
    ]);
  });

  it('muestra las calorías y los consumos por alimento', async () => {
    const user = userEvent.setup();

    renderReport();

    await selectMenu(user);

    await waitForResults();

    const row = within(
      getFoodTable()
    ).getByRole('row', {
      name: /^Guayaba fresca/,
    });

    const cells =
      within(row).getAllByRole('cell');

    expect(
      cells.map((cell) => cell.textContent)
    ).toEqual([
      'Guayaba fresca',
      'Bajo',
      '68.0',
      '10',
      '8',
      '2',
      '80.0 %',
    ]);
  });

  it('muestra los datos del gráfico por nivel calórico', async () => {
    const user = userEvent.setup();

    renderReport();

    await selectMenu(user);

    const chart =
      await screen.findByTestId('level-chart');

    expect(chart).toHaveTextContent(
      'Bajo | 8 | 2 | 80'
    );

    expect(chart).toHaveTextContent(
      'Medio | 6 | 0 | 100'
    );

    expect(chart).toHaveTextContent(
      'Alto | 1 | 3 | 25'
    );
  });

  it('muestra los datos del gráfico por alimento', async () => {
    const user = userEvent.setup();

    renderReport();

    await selectMenu(user);

    const chart =
      await screen.findByTestId('food-chart');

    expect(chart).toHaveTextContent(
      'Guayaba fresca | 8 | 2 | 80'
    );

    expect(chart).toHaveTextContent(
      'Arroz | 6 | 0 | 100'
    );

    expect(chart).toHaveTextContent(
      'Queso | 1 | 3 | 25'
    );
  });

  it('muestra un guion cuando faltan las calorías', async () => {
    mockApi({
      performance: {
        ...PERFORMANCE,

        por_alimento:
          PERFORMANCE.por_alimento.map(
            (food) => ({
              ...food,
              calorias_totales: null,
            })
          ),
      },
    });

    const user = userEvent.setup();

    renderReport();

    await selectMenu(user);

    await waitForResults();

    const rows = within(
      getFoodTable()
    ).getAllByRole('row').slice(1);

    rows.forEach((row) => {
      expect(
        within(row).getAllByRole('cell')[2]
      ).toHaveTextContent(/^—$/);
    });
  });

  it('muestra correctamente un valor calórico igual a cero', async () => {
    mockApi({
      performance: {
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

    const user = userEvent.setup();

    renderReport();

    await selectMenu(user);

    await waitForResults();

    const row = within(
      getFoodTable()
    ).getByRole('row', {
      name: /^Guayaba fresca/,
    });

    expect(
      within(row).getAllByRole('cell')[2]
    ).toHaveTextContent(/^0\.0$/);
  });
});

// ============================================================
// RESULTADOS VACÍOS Y CASOS LÍMITE
// ============================================================

describe('Reporte 4 - Casos límite', () => {

  it('informa cuando el menú no tiene consumos registrados', async () => {
    mockApi({
      performance: NO_CONSUMPTIONS,
    });

    const user = userEvent.setup();

    renderReport();

    await selectMenu(user);

    expect(
      await screen.findByText(
        /No hay consumos registrados para los filtros/
      )
    ).toBeInTheDocument();

    expect(
      getSummaryValue('Consumos totales')
    ).toHaveTextContent(/^0$/);

    expect(
      getSummaryValue('Consumos aceptados')
    ).toHaveTextContent(/^0$/);

    expect(
      getSummaryValue('Consumos rechazados')
    ).toHaveTextContent(/^0$/);
  });

  it('no representa una tasa desconocida como cero por ciento', async () => {
    mockApi({
      performance: NO_CONSUMPTIONS,
    });

    const user = userEvent.setup();

    renderReport();

    await selectMenu(user);

    await waitForResults();

    expect(
      getSummaryValue('Tasa de aceptación general')
    ).toHaveTextContent(/^—$/);

    expect(
      screen.queryByTestId('level-chart')
    ).not.toBeInTheDocument();

    expect(
      screen.queryByTestId('food-chart')
    ).not.toBeInTheDocument();
  });

  it('conserva una tasa de aceptación igual a cero por ciento', async () => {
    mockApi({
      performance: {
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

    const user = userEvent.setup();

    renderReport();

    await selectMenu(user);

    await waitForResults();

    expect(
      getSummaryValue('Tasa de aceptación general')
    ).toHaveTextContent('0.0 %');

    expect(
      screen.getByTestId('food-chart')
    ).toBeInTheDocument();
  });

  it('maneja resultados completamente vacíos', async () => {
    mockApi({
      performance: {
        ...NO_CONSUMPTIONS,
        por_nivel_calorico: [],
        por_alimento: [],
      },
    });

    const user = userEvent.setup();

    renderReport();

    await selectMenu(user);

    await waitForResults();

    expect(
      screen.getByText(
        'No hay niveles calóricos disponibles.'
      )
    ).toBeInTheDocument();

    expect(
      screen.getByText(
        'No hay alimentos disponibles en este menú.'
      )
    ).toBeInTheDocument();

    expect(
      getButton('Exportar tabla de niveles a PDF')
    ).toBeDisabled();

    expect(
      getButton('Exportar tabla de alimentos a PDF')
    ).toBeDisabled();
  });

  it('muestra un menú con un único nivel calórico', async () => {
    mockApi({
      performance: {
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

    const user = userEvent.setup();

    renderReport();

    await selectMenu(user);

    await waitForResults();

    expect(
      getTableNames(getLevelTable())
    ).toEqual(['Bajo']);

    expect(
      getTableNames(getFoodTable())
    ).toEqual(['Guayaba fresca']);

    expect(
      getSummaryValue('Consumos totales')
    ).toHaveTextContent(/^10$/);
  });
});

// ============================================================
// ESTADOS DE CARGA Y ERRORES
// ============================================================

describe('Reporte 4 - Carga y manejo de errores', () => {

  it('muestra el estado de carga del reporte', async () => {
    const user = userEvent.setup();
    const pending = createDeferred();

    renderReport();

    await screen.findByLabelText('Menú');

    const original = api.get.getMockImplementation();

    api.get.mockImplementation((url, config) => {
      if (url === REPORT_ENDPOINT) {
        return pending.promise;
      }

      return original(url, config);
    });

    await selectMenu(user);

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
        data: PERFORMANCE,
      });
    });

    await waitForResults();
  });

  it('permite reintentar la carga de menús', async () => {
    mockApi({ menuError: SERVER_ERROR });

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
      await screen.findByLabelText('Menú')
    ).toBeInTheDocument();
  });

  it('permite consultar el reporte general si falla la carga de pacientes', async () => {
    mockApi({
      patientError: PERMISSION_ERROR,
    });

    const user = userEvent.setup();

    renderReport();

    await selectMenu(user);

    expect(
      await screen.findByText(
        /Puedes consultar el desempeño general/
      )
    ).toBeInTheDocument();

    await waitForResults();

    expect(
      screen.getByLabelText('Paciente')
    ).toBeDisabled();

    expect(
      getSummaryValue('Consumos totales')
    ).toHaveTextContent(/^20$/);
  });

  it('permite reintentar la carga de pacientes', async () => {
    mockApi({
      patientError: SERVER_ERROR,
    });

    const user = userEvent.setup();

    renderReport();

    await selectMenu(user);

    await screen.findByText(
      /Puedes consultar el desempeño general/
    );

    mockApi();

    await user.click(
      screen.getByRole('button', {
        name: /Reintentar/i,
      })
    );

    expect(
      await screen.findByRole('option', {
        name: /Bruno Díaz/,
      })
    ).toBeInTheDocument();

    expect(
      screen.getByLabelText('Paciente')
    ).toBeEnabled();

    await waitForResults();
  });

  it('muestra el error del reporte y permite reintentar', async () => {
    mockApi({
      reportError: SERVER_ERROR,
    });

    const user = userEvent.setup();

    renderReport();

    await selectMenu(user);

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

  it('ignora respuestas antiguas al cambiar de menú', async () => {
    const user = userEvent.setup();
    const pending = createDeferred();

    renderReport();

    await screen.findByLabelText('Menú');

    const original = api.get.getMockImplementation();

    api.get.mockImplementation((url, config) => {
      if (
        url === REPORT_ENDPOINT &&
        config.params.id_menu === 2
      ) {
        return pending.promise;
      }

      return original(url, config);
    });

    await selectMenu(user, '2');

    expect(
      screen.getByText('Cargando reporte...')
    ).toBeInTheDocument();

    await selectMenu(user, '3');

    await waitForResults();

    await act(async () => {
      pending.resolve({
        data: {
          ...PERFORMANCE,
          nombre_menu: 'Resultado antiguo',
        },
      });
    });

    expect(
      screen.queryByText('Resultado antiguo')
    ).not.toBeInTheDocument();

    expect(
      screen.getByRole('heading', {
        name: 'Menú equilibrado',
      })
    ).toBeInTheDocument();

    expect(
      screen.getByLabelText('Menú')
    ).toHaveValue('3');
  });
});

// ============================================================
// ORDENAMIENTO
// ============================================================

describe('Reporte 4 - Ordenamiento', () => {

  it('ordena las categorías calóricas de menor a mayor y viceversa', async () => {
  const user = userEvent.setup();

  renderReport();

  await selectMenu(user);

  await waitForResults();

  const button = within(
    getLevelTable()
  ).getByRole('button', {
    name: 'Nivel calórico',
  });

  await user.click(button);

  expect(
    getTableNames(getLevelTable())
  ).toEqual([
    'Bajo',
    'Medio',
    'Alto',
  ]);

  await user.click(button);

  expect(
    getTableNames(getLevelTable())
  ).toEqual([
    'Alto',
    'Medio',
    'Bajo',
  ]);
});
 
it('ordena los alimentos según su nivel calórico', async () => {
  const user = userEvent.setup();

  renderReport();

  await selectMenu(user);

  await waitForResults();

  const table = getFoodTable();

  const button = within(table).getByRole('button', {
    name: 'Nivel calórico',
  });

  const getLevels = () =>
    within(table)
      .getAllByRole('row')
      .slice(1)
      .map((row) =>
        within(row).getAllByRole('cell')[1].textContent
      );

  await user.click(button);

  expect(getLevels()).toEqual([
    'Bajo',
    'Medio',
    'Alto',
  ]);

  await user.click(button);

  expect(getLevels()).toEqual([
    'Alto',
    'Medio',
    'Bajo',
  ]);
});

  it('ordena numéricamente los niveles calóricos', async () => {
    const user = userEvent.setup();

    renderReport();

    await selectMenu(user);

    await waitForResults();

    const button = within(
      getLevelTable()
    ).getByRole('button', {
      name: 'Consumos totales',
    });

    await user.click(button);

    expect(
      getTableNames(getLevelTable())
    ).toEqual([
      'Alto',
      'Medio',
      'Bajo',
    ]);

    await user.click(button);

    expect(
      getTableNames(getLevelTable())
    ).toEqual([
      'Bajo',
      'Medio',
      'Alto',
    ]);
  });

  it('ordena alfabéticamente los alimentos', async () => {
    const user = userEvent.setup();

    renderReport();

    await selectMenu(user);

    await waitForResults();

    const button = within(
      getFoodTable()
    ).getByRole('button', {
      name: 'Alimento',
    });

    await user.click(button);

    expect(
      getTableNames(getFoodTable())
    ).toEqual([
      'Arroz',
      'Guayaba fresca',
      'Queso',
    ]);

    await user.click(button);

    expect(
      getTableNames(getFoodTable())
    ).toEqual([
      'Queso',
      'Guayaba fresca',
      'Arroz',
    ]);
  });

  it('ordena las tasas de aceptación numéricamente', async () => {
    const user = userEvent.setup();

    renderReport();

    await selectMenu(user);

    await waitForResults();

    const button = within(
      getFoodTable()
    ).getByRole('button', {
      name: 'Tasa de aceptación',
    });

    await user.click(button);

    expect(
      getTableNames(getFoodTable())
    ).toEqual([
      'Queso',
      'Guayaba fresca',
      'Arroz',
    ]);
  });

  it('mantiene el ordenamiento independiente de cada tabla', async () => {
    const user = userEvent.setup();

    renderReport();

    await selectMenu(user);

    await waitForResults();

    await user.click(
      within(getLevelTable()).getByRole('button', {
        name: 'Consumos totales',
      })
    );

    expect(
      getTableNames(getLevelTable())
    ).toEqual([
      'Alto',
      'Medio',
      'Bajo',
    ]);

    expect(
      getTableNames(getFoodTable())
    ).toEqual([
      'Guayaba fresca',
      'Arroz',
      'Queso',
    ]);

    await user.click(
      within(getFoodTable()).getByRole('button', {
        name: 'Alimento',
      })
    );

    expect(
      getTableNames(getLevelTable())
    ).toEqual([
      'Alto',
      'Medio',
      'Bajo',
    ]);
  });

  it('mantiene las calorías desconocidas al final al ordenar', async () => {
    mockApi({
      performance: {
        ...PERFORMANCE,

        por_alimento: [
          {
            ...PERFORMANCE.por_alimento[0],
            calorias_totales: null,
          },
          ...PERFORMANCE.por_alimento.slice(1),
        ],
      },
    });

    const user = userEvent.setup();

    renderReport();

    await selectMenu(user);

    await waitForResults();

    const button = within(
      getFoodTable()
    ).getByRole('button', {
      name: 'Calorías (kcal)',
    });

    await user.click(button);

    expect(
      getTableNames(getFoodTable())
    ).toEqual([
      'Arroz',
      'Queso',
      'Guayaba fresca',
    ]);

    await user.click(button);

    expect(
      getTableNames(getFoodTable())
    ).toEqual([
      'Queso',
      'Arroz',
      'Guayaba fresca',
    ]);
  });
});

// ============================================================
// EXPORTACIÓN A PDF
// ============================================================

describe('Reporte 4 - Exportación a PDF', () => {

  it('exporta la tabla por nivel calórico', async () => {
    const user = userEvent.setup();

    renderReport();

    await selectMenu(user);

    await waitForResults();

    await user.click(
      getButton('Exportar tabla de niveles a PDF')
    );

    expect(exportTableToPdf).toHaveBeenCalledTimes(1);

    expect(exportTableToPdf).toHaveBeenCalledWith(
      expect.objectContaining({
        title:
          'Reporte 4: Desempeño por nivel calórico',
        fileName: 'reporte-4-niveles-2',
        subtitle: expect.stringContaining(
          'Paciente: Todos los pacientes'
        ),
        rows: expect.any(Array),
        columns: expect.any(Array),
      })
    );
  });

  it('exporta la tabla por alimento', async () => {
    const user = userEvent.setup();

    renderReport();

    await selectMenu(user);

    await waitForResults();

    await user.click(
      getButton('Exportar tabla de alimentos a PDF')
    );

    expect(exportTableToPdf).toHaveBeenCalledWith(
      expect.objectContaining({
        title:
          'Reporte 4: Desempeño por alimento',
        fileName: 'reporte-4-alimentos-2',
        rows: expect.any(Array),
      })
    );

    const options =
      exportTableToPdf.mock.calls[0][0];

    expect(options.rows).toHaveLength(3);
  });

  it('exporta la tabla respetando el orden seleccionado', async () => {
    const user = userEvent.setup();

    renderReport();

    await selectMenu(user);

    await waitForResults();

    await user.click(
      within(getFoodTable()).getByRole('button', {
        name: 'Alimento',
      })
    );

    await user.click(
      getButton('Exportar tabla de alimentos a PDF')
    );

    const options =
      exportTableToPdf.mock.calls[0][0];

    expect(
      options.rows.map((row) => row.name)
    ).toEqual([
      'Arroz',
      'Guayaba fresca',
      'Queso',
    ]);
  });

  it('incluye el paciente seleccionado en el PDF', async () => {
    const user = userEvent.setup();

    renderReport();

    await selectMenu(user);

    await selectPatient(user);

    await waitForResults();

    await user.click(
      getButton('Exportar tabla de niveles a PDF')
    );

    expect(exportTableToPdf).toHaveBeenCalledWith(
      expect.objectContaining({
        fileName:
          'reporte-4-niveles-2-paciente-7',
        subtitle: expect.stringContaining(
          'Paciente: Bruno Díaz'
        ),
      })
    );
  });

  it('exporta el gráfico de niveles calóricos', async () => {
    const user = userEvent.setup();

    renderReport();

    await selectMenu(user);

    await waitForResults();

    await user.click(
      getButton('Exportar gráfico de niveles a PDF')
    );

    expect(exportChartToPdf).toHaveBeenCalledTimes(1);

    expect(exportChartToPdf).toHaveBeenCalledWith(
      expect.objectContaining({
        element: expect.any(HTMLElement),
        title:
          'Reporte 4: Consumos por nivel calórico',
        fileName:
          'reporte-4-grafico-niveles-2',
      })
    );
  });

  it('exporta el gráfico de aceptación por alimento', async () => {
    const user = userEvent.setup();

    renderReport();

    await selectMenu(user);

    await waitForResults();

    await user.click(
      getButton('Exportar gráfico de alimentos a PDF')
    );

    expect(exportChartToPdf).toHaveBeenCalledWith(
      expect.objectContaining({
        element: expect.any(HTMLElement),
        title:
          'Reporte 4: Tasa de aceptación por alimento',
        fileName:
          'reporte-4-grafico-alimentos-2',
      })
    );
  });

  it('bloquea los filtros mientras exporta un gráfico', async () => {
    const user = userEvent.setup();
    const pending = createDeferred();

    exportChartToPdf.mockReturnValueOnce(
      pending.promise
    );

    renderReport();

    await selectMenu(user);

    await waitForResults();

    await waitFor(() => {
      expect(
        screen.getByLabelText('Paciente')
      ).toBeEnabled();
    });

    await user.click(
      getButton('Exportar gráfico de niveles a PDF')
    );

    expect(
      screen.getByLabelText('Menú')
    ).toBeDisabled();

    expect(
      screen.getByLabelText('Paciente')
    ).toBeDisabled();

    expect(
      getButton('Limpiar filtros')
    ).toBeDisabled();

    expect(
      getButton('Actualizar reporte')
    ).toBeDisabled();

    expect(
      getButton('Exportar tabla de alimentos a PDF')
    ).toBeDisabled();

    expect(
      getButton('Exportando gráfico...')
    ).toBeDisabled();

    await act(async () => {
      pending.resolve();
    });

    expect(
      screen.getByLabelText('Menú')
    ).toBeEnabled();

    expect(
      screen.getByLabelText('Paciente')
    ).toBeEnabled();
  });

  it('muestra un error cuando falla la exportación de una tabla', async () => {
    const user = userEvent.setup();

    exportTableToPdf.mockImplementationOnce(() => {
      throw new Error('Error de exportación');
    });

    renderReport();

    await selectMenu(user);

    await waitForResults();

    await user.click(
      getButton('Exportar tabla de niveles a PDF')
    );

    expect(
      await screen.findByText(
        'No se pudo exportar la tabla a PDF.'
      )
    ).toBeInTheDocument();
  });

  it('muestra un error cuando falla la exportación de un gráfico', async () => {
    const user = userEvent.setup();

    exportChartToPdf.mockRejectedValueOnce(
      new Error('Error de exportación')
    );

    renderReport();

    await selectMenu(user);

    await waitForResults();

    await user.click(
      getButton('Exportar gráfico de alimentos a PDF')
    );

    expect(
      await screen.findByText(
        'No se pudo exportar el gráfico a PDF.'
      )
    ).toBeInTheDocument();

    expect(
      getButton('Exportar gráfico de alimentos a PDF')
    ).toBeEnabled();
  });
});
