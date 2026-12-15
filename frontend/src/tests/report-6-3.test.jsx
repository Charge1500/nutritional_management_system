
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
  ReportRevaluationVsRoom,
} from '../pages/Reports/ReportRevaluationVsRoom';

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
    <div data-testid="room-chart">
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

const PATIENTS = [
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
    id_paciente: 9,
    nombre: 'Daniel Ruiz',
    sala: 'Sala B',

    dietas: [
      {
        id_dieta: 2,
        nombre_dieta: 'Diabética',
      },
    ],

    aceptacion: {
      paciente: 78.1,
      sala: 77.3,
      diferencia: 0.8,
      pacientes_sala: 2,
    },

    valoracion: {
      paciente: 90.5,
      sala: 86.2,
      diferencia: 4.2,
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
];

const EMPTY_METRIC = {
  paciente: null,
  sala: null,
  diferencia: null,
  pacientes_sala: 0,
};

const ACCEPTANCE_TABLE =
  'Aceptación del paciente vs. promedio de sala';

const VALUATION_TABLE =
  'Valoración del paciente vs. promedio de sala';

const ACCEPTANCE_CHART =
  'Comparativa de aceptación';

const VALUATION_CHART =
  'Comparativa de valoraciones';

// ============================================================
// FUNCIONES AUXILIARES
// ============================================================

function buildResponse(
  dietId,
  patients = PATIENTS
) {
  return {
    id_dieta: dietId ?? null,

    por_dieta: [],
    top_rechazados: [],

    revalorizaciones: patients.filter(
      (patient) =>
        dietId == null ||
        patient.dietas.some(
          (diet) =>
            diet.id_dieta === Number(dietId)
        )
    ),
  };
}

function mockApi(patients = PATIENTS) {

  api.get.mockImplementation(
    async (url, config = {}) => {

      if (url === '/dietas') {
        return { data: DIETS };
      }

      if (url === '/reportes/correlacion-calorica') {
        return {
          data: buildResponse(
            config.params?.id_dieta,
            patients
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
      <ReportRevaluationVsRoom />
    </MemoryRouter>
  );
}

function renderReport() {
  return render(reportElement());
}

async function waitForResults() {
  await screen.findByRole('heading', {
    name: ACCEPTANCE_TABLE,
  });

  await waitFor(() => {
    expect(
      screen.getAllByRole('table')
    ).toHaveLength(2);
  });
}

function getTable(metric = 'acceptance') {
  return screen.getAllByRole('table')[
    metric === 'acceptance' ? 0 : 1
  ];
}

function getRows(metric = 'acceptance') {
  return within(
    getTable(metric)
  ).getAllByRole('row').slice(1);
}

function getPatientRow(
  name,
  metric = 'acceptance'
) {
  return getRows(metric).find(
    (row) =>
      within(row).getAllByRole('cell')[0]
        .textContent === name
  );
}

function getPatientNames(metric = 'acceptance') {
  return getRows(metric).map(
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

function getChartData(metric = 'acceptance') {

  const title =
    metric === 'acceptance'
      ? ACCEPTANCE_CHART
      : VALUATION_CHART;

  const heading = screen.getByRole('heading', {
    name: title,
    exact: true,
  });

  const panel =
    heading.parentElement
      .parentElement
      .parentElement;

  return JSON.parse(
    within(panel)
      .getByTestId('room-chart')
      .textContent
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

describe('Reporte 6.3 - Carga inicial', () => {

  it('muestra el encabezado del reporte', async () => {
    renderReport();

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: /Reporte 6.3/,
      })
    ).toBeInTheDocument();

    await waitForResults();
  });

  it('carga las dietas disponibles', async () => {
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

  it('consulta automáticamente las revalorizaciones', async () => {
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
});

// ============================================================
// FILTROS
// ============================================================

describe('Reporte 6.3 - Filtros', () => {

  it('filtra los pacientes por dieta', async () => {
    renderReport();

    await waitForResults();

    selectDiet('1');

    await waitForResults();

    expect(getPatientNames()).toEqual([
      'Ana Lopez',
    ]);

    expect(
      getPatientNames('valuation')
    ).toEqual(['Ana Lopez']);
  });

  it('envía correctamente el identificador de dieta', async () => {
    renderReport();

    await waitForResults();

    selectDiet('4');

    await waitForResults();

    expect(api.get).toHaveBeenLastCalledWith(
      '/reportes/correlacion-calorica',
      {
        params: {
          id_dieta: 4,
          min_consumos: 1,
        },
      }
    );
  });

  it('actualiza los indicadores al filtrar', async () => {
    renderReport();

    await waitForResults();

    selectDiet('2');

    await waitForResults();

    expect(
      getSummaryValue('Pacientes analizados')
    ).toBe('1');

    expect(
      getSummaryValue('Salas representadas')
    ).toBe('1');

    expect(
      getSummaryValue('Comparaciones de aceptación')
    ).toBe('1/1');

    expect(
      getSummaryValue('Comparaciones de valoración')
    ).toBe('1/1');
  });

  it('maneja una dieta sin pacientes en revalorización', async () => {
    renderReport();

    await waitForResults();

    selectDiet('3');

    expect(
      await screen.findByText(
        'No hay pacientes con revalorizaciones que correspondan a los filtros seleccionados.'
      )
    ).toBeInTheDocument();

    expect(
      screen.queryByRole('table')
    ).not.toBeInTheDocument();
  });

  it('restaura todos los pacientes al limpiar filtros', async () => {
    renderReport();

    await waitForResults();

    selectDiet('4');

    await waitForResults();

    fireEvent.click(getButton('Limpiar filtros'));

    await waitForResults();

    expect(
      screen.getByLabelText('Dieta')
    ).toHaveValue('');

    expect(getPatientNames()).toHaveLength(3);
  });

  it('actualiza el reporte conservando la dieta', async () => {
    renderReport();

    await waitForResults();

    selectDiet('2');

    await waitForResults();

    const previousCalls = getReportCalls().length;

    fireEvent.click(getButton('Actualizar reporte'));

    await waitForResults();

    expect(getReportCalls()).toHaveLength(
      previousCalls + 1
    );

    expect(
      screen.getByLabelText('Dieta')
    ).toHaveValue('2');

    expect(getPatientNames()).toEqual([
      'Daniel Ruiz',
    ]);
  });
});

// ============================================================
// ESTADÍSTICAS Y TABLAS
// ============================================================

describe('Reporte 6.3 - Estadísticas y tablas', () => {

  it('muestra los cuatro indicadores generales', async () => {
    renderReport();

    await waitForResults();

    expect(
      getSummaryValue('Pacientes analizados')
    ).toBe('3');

    expect(
      getSummaryValue('Salas representadas')
    ).toBe('3');

    expect(
      getSummaryValue('Comparaciones de aceptación')
    ).toBe('3/3');

    expect(
      getSummaryValue('Comparaciones de valoración')
    ).toBe('3/3');
  });

  it('muestra una fila por paciente en ambas tablas', async () => {
    renderReport();

    await waitForResults();

    expect(getRows('acceptance')).toHaveLength(3);
    expect(getRows('valuation')).toHaveLength(3);
  });

  it('muestra correctamente la aceptación del paciente', async () => {
    renderReport();

    await waitForResults();

    const cells = within(
      getPatientRow('Ana Lopez')
    ).getAllByRole('cell');

    expect(cells.map((cell) => cell.textContent)).toEqual([
      'Ana Lopez',
      'Sala A',
      'Hipocalórica',
      '78.9 %',
      '74.4 %',
      '+4.5',
      '2',
    ]);
  });

  it('muestra correctamente la valoración del paciente', async () => {
    renderReport();

    await waitForResults();

    const cells = within(
      getPatientRow('Daniel Ruiz', 'valuation')
    ).getAllByRole('cell');

    expect(cells.map((cell) => cell.textContent)).toEqual([
      'Daniel Ruiz',
      'Sala B',
      'Diabética',
      '90.5',
      '86.2',
      '+4.2',
      '2',
    ]);
  });

  it('muestra una diferencia negativa', async () => {
    renderReport();

    await waitForResults();

    expect(
      within(
        getPatientRow('Héctor Varela', 'valuation')
      ).getByText('-16.5')
    ).toBeInTheDocument();
  });

  it('conserva la diferencia redondeada por el backend', async () => {
    renderReport();

    await waitForResults();

    expect(
      within(
        getPatientRow('Ana Lopez', 'valuation')
      ).getByText('+6.6')
    ).toBeInTheDocument();
  });

  it('muestra correctamente una diferencia igual a cero', async () => {
    const data = structuredClone(PATIENTS);

    data[0].aceptacion.sala = 78.9;
    data[0].aceptacion.diferencia = 0;

    mockApi(data);

    renderReport();

    await waitForResults();

    const cells = within(
      getPatientRow('Ana Lopez')
    ).getAllByRole('cell');

    expect(cells[5]).toHaveTextContent(/^0\.0$/);
  });

  it('muestra todas las dietas de un paciente', async () => {
    const data = structuredClone(PATIENTS);

    data[0].dietas.push({
      id_dieta: 2,
      nombre_dieta: 'Diabética',
    });

    mockApi(data);

    renderReport();

    await waitForResults();

    const cells = within(
      getPatientRow('Ana Lopez')
    ).getAllByRole('cell');

    expect(cells[2]).toHaveTextContent(
      'Hipocalórica, Diabética'
    );
  });

  it('cuenta las salas distintas sin duplicarlas', async () => {
    const data = structuredClone(PATIENTS);

    data[1].sala = 'Sala A';

    mockApi(data);

    renderReport();

    await waitForResults();

    expect(
      getSummaryValue('Pacientes analizados')
    ).toBe('3');

    expect(
      getSummaryValue('Salas representadas')
    ).toBe('2');
  });

  it('mantiene independientes los pacientes de referencia', async () => {
    const data = structuredClone(PATIENTS);

    data[0].aceptacion.pacientes_sala = 5;
    data[0].valoracion.pacientes_sala = 2;

    mockApi(data);

    renderReport();

    await waitForResults();

    const acceptanceCells = within(
      getPatientRow('Ana Lopez')
    ).getAllByRole('cell');

    const valuationCells = within(
      getPatientRow('Ana Lopez', 'valuation')
    ).getAllByRole('cell');

    expect(acceptanceCells[6]).toHaveTextContent('5');
    expect(valuationCells[6]).toHaveTextContent('2');
  });
});

// ============================================================
// GRÁFICOS
// ============================================================

describe('Reporte 6.3 - Gráficos', () => {

  it('representa ambos gráficos comparativos', async () => {
    renderReport();

    await waitForResults();

    expect(
      screen.getAllByTestId('room-chart')
    ).toHaveLength(2);
  });

  it('representa correctamente los datos de aceptación', async () => {
    renderReport();

    await waitForResults();

    expect(
      getChartData('acceptance')[0]
    ).toMatchObject({
      patientName: 'Ana Lopez',
      roomName: 'Sala A',
      patient: 78.9,
      room: 74.4,
      difference: 4.5,
      roomPatients: 2,
    });
  });

  it('representa correctamente los datos de valoración', async () => {
    renderReport();

    await waitForResults();

    expect(
      getChartData('valuation')[2]
    ).toMatchObject({
      patientName: 'Héctor Varela',
      patient: 70,
      room: 86.5,
      difference: -16.5,
    });
  });

  it('distingue los pacientes mediante su identificador', async () => {
    renderReport();

    await waitForResults();

    expect(
      getChartData('acceptance')[0].chartLabel
    ).toBe('Ana Lopez (#6)');
  });

  it('actualiza ambos gráficos al filtrar por dieta', async () => {
    renderReport();

    await waitForResults();

    selectDiet('4');

    await waitForResults();

    expect(
      getChartData('acceptance')
    ).toHaveLength(1);

    expect(
      getChartData('valuation')
    ).toHaveLength(1);

    expect(
      getChartData('valuation')[0].patientName
    ).toBe('Héctor Varela');
  });
});

// ============================================================
// CASOS LÍMITE
// ============================================================

describe('Reporte 6.3 - Casos límite', () => {

  it('maneja una respuesta sin pacientes', async () => {
    mockApi([]);

    renderReport();

    expect(
      await screen.findByText(
        'No hay pacientes con revalorizaciones que correspondan a los filtros seleccionados.'
      )
    ).toBeInTheDocument();
  });

  it('representa mediante guiones una aceptación desconocida', async () => {
    const data = structuredClone(PATIENTS);

    data[0].aceptacion = {
      ...EMPTY_METRIC,
    };

    mockApi(data);

    renderReport();

    await waitForResults();

    const cells = within(
      getPatientRow('Ana Lopez')
    ).getAllByRole('cell');

    expect(cells[3]).toHaveTextContent('—');
    expect(cells[4]).toHaveTextContent('—');
    expect(cells[5]).toHaveTextContent('—');
    expect(cells[6]).toHaveTextContent('0');
  });

  it('conserva el valor individual aunque no exista promedio de sala', async () => {
    const data = structuredClone(PATIENTS);

    data[0].valoracion = {
      paciente: 86.2,
      sala: null,
      diferencia: null,
      pacientes_sala: 0,
    };

    mockApi(data);

    renderReport();

    await waitForResults();

    const cells = within(
      getPatientRow('Ana Lopez', 'valuation')
    ).getAllByRole('cell');

    expect(cells[3]).toHaveTextContent('86.2');
    expect(cells[4]).toHaveTextContent('—');
    expect(cells[5]).toHaveTextContent('—');
  });

  it('excluye del gráfico las comparaciones incompletas', async () => {
    const data = structuredClone(PATIENTS);

    data[0].aceptacion = {
      ...EMPTY_METRIC,
    };

    mockApi(data);

    renderReport();

    await waitForResults();

    expect(getRows('acceptance')).toHaveLength(3);

    expect(
      getChartData('acceptance').map(
        (row) => row.patientName
      )
    ).toEqual([
      'Daniel Ruiz',
      'Héctor Varela',
    ]);
  });

  it('no excluye a un paciente con aceptación igual a cero', async () => {
    const data = structuredClone(PATIENTS);

    data[0].aceptacion.paciente = 0;
    data[0].aceptacion.diferencia = -74.4;

    mockApi(data);

    renderReport();

    await waitForResults();

    expect(
      getChartData('acceptance')
    ).toHaveLength(3);

    expect(
      getChartData('acceptance')[0].patient
    ).toBe(0);
  });

  it('mantiene independientes las comparaciones disponibles', async () => {
    const data = structuredClone(PATIENTS);

    data[0].aceptacion = {
      ...EMPTY_METRIC,
    };

    mockApi(data);

    renderReport();

    await waitForResults();

    expect(
      getSummaryValue('Comparaciones de aceptación')
    ).toBe('2/3');

    expect(
      getSummaryValue('Comparaciones de valoración')
    ).toBe('3/3');
  });

  it('deshabilita solamente el gráfico sin comparaciones disponibles', async () => {
    const data = structuredClone(PATIENTS);

    data.forEach((patient) => {
      patient.aceptacion = {
        ...EMPTY_METRIC,
      };
    });

    mockApi(data);

    renderReport();

    await waitForResults();

    expect(
      getButton(`Exportar gráfico: ${ACCEPTANCE_CHART}`)
    ).toBeDisabled();

    expect(
      getButton(`Exportar gráfico: ${VALUATION_CHART}`)
    ).toBeEnabled();
  });

  it('permite exportar tablas con datos parciales', async () => {
    const data = structuredClone(PATIENTS);

    data.forEach((patient) => {
      patient.aceptacion = {
        ...EMPTY_METRIC,
      };
    });

    mockApi(data);

    renderReport();

    await waitForResults();

    expect(
      getButton(`Exportar tabla: ${ACCEPTANCE_TABLE}`)
    ).toBeEnabled();
  });
});

// ============================================================
// ORDENAMIENTO
// ============================================================

describe('Reporte 6.3 - Ordenamiento', () => {

  it('ordena los pacientes alfabéticamente', async () => {
    renderReport();

    await waitForResults();

    const button = within(
      getTable()
    ).getByRole('button', {
      name: 'Paciente',
    });

    fireEvent.click(button);
    fireEvent.click(button);

    expect(getPatientNames()).toEqual([
      'Héctor Varela',
      'Daniel Ruiz',
      'Ana Lopez',
    ]);
  });

  it('ordena numéricamente los porcentajes de aceptación', async () => {
    renderReport();

    await waitForResults();

    fireEvent.click(
      within(getTable()).getByRole('button', {
        name: 'Aceptación del paciente (%)',
      })
    );

    expect(getPatientNames()).toEqual([
      'Héctor Varela',
      'Daniel Ruiz',
      'Ana Lopez',
    ]);
  });

  it('ordena numéricamente las puntuaciones', async () => {
    renderReport();

    await waitForResults();

    fireEvent.click(
      within(
        getTable('valuation')
      ).getByRole('button', {
        name: 'Puntuación del paciente',
      })
    );

    expect(
      getPatientNames('valuation')
    ).toEqual([
      'Héctor Varela',
      'Ana Lopez',
      'Daniel Ruiz',
    ]);
  });

  it('ordena correctamente diferencias positivas y negativas', async () => {
    renderReport();

    await waitForResults();

    fireEvent.click(
      within(
        getTable('valuation')
      ).getByRole('button', {
        name: 'Diferencia (puntos)',
      })
    );

    expect(
      getPatientNames('valuation')
    ).toEqual([
      'Héctor Varela',
      'Daniel Ruiz',
      'Ana Lopez',
    ]);
  });

  it('mantiene los valores desconocidos al final', async () => {
    const data = structuredClone(PATIENTS);

    data[0].valoracion = {
      ...EMPTY_METRIC,
    };

    mockApi(data);

    renderReport();

    await waitForResults();

    const button = within(
      getTable('valuation')
    ).getByRole('button', {
      name: 'Puntuación del paciente',
    });

    fireEvent.click(button);

    expect(
      getPatientNames('valuation')
    ).toEqual([
      'Héctor Varela',
      'Daniel Ruiz',
      'Ana Lopez',
    ]);

    fireEvent.click(button);

    expect(
      getPatientNames('valuation')
    ).toEqual([
      'Daniel Ruiz',
      'Héctor Varela',
      'Ana Lopez',
    ]);
  });

  it('mantiene el ordenamiento independiente entre tablas', async () => {
    renderReport();

    await waitForResults();

    const initialOrder =
      getPatientNames('valuation');

    fireEvent.click(
      within(getTable()).getByRole('button', {
        name: 'Aceptación del paciente (%)',
      })
    );

    expect(
      getPatientNames('valuation')
    ).toEqual(initialOrder);
  });

  it('sincroniza el gráfico de aceptación con su tabla', async () => {
    renderReport();

    await waitForResults();

    fireEvent.click(
      within(getTable()).getByRole('button', {
        name: 'Aceptación del paciente (%)',
      })
    );

    expect(
      getChartData('acceptance').map(
        (row) => row.patientName
      )
    ).toEqual(getPatientNames());
  });

  it('sincroniza el gráfico de valoraciones con su tabla', async () => {
    renderReport();

    await waitForResults();

    fireEvent.click(
      within(
        getTable('valuation')
      ).getByRole('button', {
        name: 'Diferencia (puntos)',
      })
    );

    expect(
      getChartData('valuation').map(
        (row) => row.patientName
      )
    ).toEqual(
      getPatientNames('valuation')
    );
  });
});

// ============================================================
// ERRORES Y RESPUESTAS ANTIGUAS
// ============================================================

describe('Reporte 6.3 - Carga y errores', () => {

  it('permite reintentar la carga de dietas', async () => {
    api.get.mockRejectedValueOnce(
      new Error('Network Error')
    );

    renderReport();

    await screen.findByRole('alert');

    fireEvent.click(getButton('Reintentar'));

    await waitForResults();

    expect(getPatientNames()).toHaveLength(3);
  });

  it('permite reintentar la consulta del reporte', async () => {
    api.get
      .mockResolvedValueOnce({ data: DIETS })
      .mockRejectedValueOnce(
        new Error('Network Error')
      );

    renderReport();

    await screen.findByRole('alert');

    fireEvent.click(getButton('Reintentar'));

    await waitForResults();

    expect(getPatientNames()).toHaveLength(3);
  });

  it('ignora respuestas antiguas de otra dieta', async () => {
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

    selectDiet('4');

    await waitForResults();

    expect(getPatientNames()).toEqual([
      'Héctor Varela',
    ]);

    await act(async () => {
      resolveOldRequest({
        data: buildResponse(1),
      });
    });

    expect(getPatientNames()).toEqual([
      'Héctor Varela',
    ]);
  });
});

// ============================================================
// EXPORTACIONES
// ============================================================

describe('Reporte 6.3 - Exportaciones a PDF', () => {

  it.each([
    {
      title: ACCEPTANCE_TABLE,
      section: 'comparacion-aceptacion',
    },
    {
      title: VALUATION_TABLE,
      section: 'comparacion-valoracion',
    },
  ])('exporta la tabla $title', async ({
    title,
    section,
  }) => {

    renderReport();

    await waitForResults();

    fireEvent.click(
      getButton(`Exportar tabla: ${title}`)
    );

    expect(exportTableToPdf).toHaveBeenCalledWith(
      expect.objectContaining({
        title: `Reporte 6.3: ${title}`,
        fileName: `reporte-6-3-${section}-todas`,
        rows: expect.any(Array),
        columns: expect.any(Array),
      })
    );

    expect(
      exportTableToPdf.mock.calls[0][0].rows
    ).toHaveLength(3);
  });

  it.each([
    {
      title: ACCEPTANCE_CHART,
      section: 'aceptacion',
    },
    {
      title: VALUATION_CHART,
      section: 'valoraciones',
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
        title: `Reporte 6.3: ${title}`,
        fileName: `reporte-6-3-grafico-${section}-todas`,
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

    selectDiet('4');

    await waitForResults();

    fireEvent.click(
      getButton(`Exportar tabla: ${VALUATION_TABLE}`)
    );

    expect(exportTableToPdf).toHaveBeenCalledWith(
      expect.objectContaining({
        fileName: 'reporte-6-3-comparacion-valoracion-4',
        subtitle: expect.stringContaining(
          'Dieta: Alta en proteínas'
        ),
        rows: [
          expect.objectContaining({
            patientName: 'Héctor Varela',
          }),
        ],
      })
    );
  });

  it('exporta la tabla respetando el orden seleccionado', async () => {
    renderReport();

    await waitForResults();

    fireEvent.click(
      within(
        getTable('valuation')
      ).getByRole('button', {
        name: 'Diferencia (puntos)',
      })
    );

    fireEvent.click(
      getButton(`Exportar tabla: ${VALUATION_TABLE}`)
    );

    const rows = exportTableToPdf.mock.calls[0][0].rows;

    expect(
      rows.map((row) => row.patientName)
    ).toEqual(
      getPatientNames('valuation')
    );
  });

  it('exporta las diferencias negativas correctamente', async () => {
    renderReport();

    await waitForResults();

    fireEvent.click(
      getButton(`Exportar tabla: ${VALUATION_TABLE}`)
    );

    const exported = exportTableToPdf.mock.calls[0][0];

    const column = exported.columns.find(
      (item) =>
        item.key === 'valuation-difference'
    );

    const patient = exported.rows.find(
      (row) =>
        row.patientId === 13
    );

    expect(column.getText(patient)).toBe('-16.5');
  });

  it('bloquea los filtros y las otras exportaciones durante la captura', async () => {
    let finishExport;

    exportChartToPdf.mockImplementation(
      () => new Promise((resolve) => {
        finishExport = resolve;
      })
    );

    renderReport();

    await waitForResults();

    fireEvent.click(
      getButton(`Exportar gráfico: ${ACCEPTANCE_CHART}`)
    );

    expect(
      screen.getByLabelText('Dieta')
    ).toBeDisabled();

    expect(
      getButton('Actualizar reporte')
    ).toBeDisabled();

    expect(
      getButton(`Exportar tabla: ${ACCEPTANCE_TABLE}`)
    ).toBeDisabled();

    expect(
      getButton(`Exportar tabla: ${VALUATION_TABLE}`)
    ).toBeDisabled();

    expect(
      getButton(`Exportar gráfico: ${VALUATION_CHART}`)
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
      getButton(`Exportar tabla: ${ACCEPTANCE_TABLE}`)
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
      getButton(`Exportar gráfico: ${VALUATION_CHART}`)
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
// SESIÓN DEL USUARIO
// ============================================================

describe('Reporte 6.3 - Sesión del usuario', () => {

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

    expect(getPatientNames()).toHaveLength(3);
  });
});
