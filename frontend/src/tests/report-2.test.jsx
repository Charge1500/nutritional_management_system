
import { describe, it, expect, beforeEach, vi } from 'vitest';

import {
  render,
  screen,
  within,
  waitFor,
  act,
} from '@testing-library/react';

import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';

import { ReportMostUsedFoods } from '../pages/Reports/ReportMostUsedFoods';
import { api } from '../services/api';
import { exportTableToPdf } from '../utils/exportToPdf';
import { exportChartToPdf } from '../utils/exportChartToPdf';

// Simulación del cliente HTTP.
vi.mock('../services/api', () => ({
  api: {
    get: vi.fn(),
  },
}));

// Evita generar archivos PDF reales durante las pruebas.
vi.mock('../utils/exportToPdf', () => ({
  exportTableToPdf: vi.fn(),
}));

vi.mock('../utils/exportChartToPdf', () => ({
  exportChartToPdf: vi.fn(),
}));

// Recharts necesita dimensiones reales del navegador.
// Se simula únicamente su representación gráfica.
vi.mock('recharts', () => ({
  ResponsiveContainer: ({ children }) => children,

  BarChart: ({ data }) => (
    <div data-testid="report-chart">
      {data.map((food) => (
        <span key={food.id}>
          {food.nombre_alimento}: {food.veces_en_menus}
        </span>
      ))}
    </div>
  ),

  Bar: () => null,
  XAxis: () => null,
  YAxis: () => null,
  CartesianGrid: () => null,
  Tooltip: () => null,
}));

// Datos de prueba con el formato real del backend.
const DIETS = [
  {
    id_dieta: 1,
    nombre_dieta: 'Hipocalórica',
  },
  {
    id_dieta: 2,
    nombre_dieta: 'Diabética',
  },
];

const GROUPS = [
  {
    id_grupo_nutricional: 1,
    nombre_grupo: 'Frutas',
  },
  {
    id_grupo_nutricional: 2,
    nombre_grupo: 'Verduras',
  },
];

const FOODS = [
  {
    id_alimento: 1,
    nombre_alimento: 'Guayaba',
    nivel_calorico: 'bajo',
    grupo: {
      id_grupo_nutricional: 1,
      nombre_grupo: 'Frutas',
    },
    veces_en_menus: 8,
  },
  {
    id_alimento: 2,
    nombre_alimento: 'Zanahoria',
    nivel_calorico: 'bajo',
    grupo: {
      id_grupo_nutricional: 2,
      nombre_grupo: 'Verduras',
    },
    veces_en_menus: 4,
  },
  {
    id_alimento: 3,
    nombre_alimento: 'Mango',
    nivel_calorico: 'medio',
    grupo: {
      id_grupo_nutricional: 1,
      nombre_grupo: 'Frutas',
    },
    veces_en_menus: 3,
  },
];

const REPORT_ENDPOINT =
  '/reportes/alimentos-mas-utilizados';

// Permite controlar cuándo termina una petición.
function createDeferred() {
  let resolve;

  const promise = new Promise((res) => {
    resolve = res;
  });

  return { promise, resolve };
}

// Simula los endpoints utilizados por la pantalla.
function mockApi({
  diets = DIETS,
  groups = GROUPS,
  foods = FOODS,
} = {}) {
  api.get.mockImplementation(async (url, config) => {
    if (url === '/dietas') {
      return { data: diets };
    }

    if (url === '/grupos') {
      return { data: groups };
    }

    if (url === REPORT_ENDPOINT) {
      const params = config?.params ?? {};

      let results = [...foods];

      if (params.nivel_calorico) {
        results = results.filter(
          (food) =>
            food.nivel_calorico === params.nivel_calorico
        );
      }

      if (params.id_grupo) {
        results = results.filter(
          (food) =>
            food.grupo?.id_grupo_nutricional === params.id_grupo
        );
      }

      return {
        data: results.slice(0, params.limite),
      };
    }

    throw new Error(`Endpoint inesperado: ${url}`);
  });
}

// Renderiza el componente real del Reporte 2.
function renderReport() {
  return render(
    <MemoryRouter>
      <ReportMostUsedFoods />
    </MemoryRouter>
  );
}

// Selecciona una dieta mediante la interfaz.
async function selectDiet(user, id = '1') {
  const selector = await screen.findByLabelText('Dieta');

  await user.selectOptions(selector, id);
}

// Obtiene los nombres de los alimentos en el orden
// en que aparecen actualmente en la tabla.
function getTableFoodNames() {
  const table = screen.getByRole('table');

  return within(table)
    .getAllByRole('row')
    .slice(1)
    .map(
      (row) =>
        within(row).getAllByRole('cell')[0].textContent
    );
}

// Obtiene el valor de una tarjeta estadística.
function getSummaryValue(title) {
  return screen.getByText(title).nextElementSibling;
}

// Obtiene el botón de exportación de la tabla.
function getTableExportButton() {
  return screen.getByRole('button', {
    name: 'Exportar tabla a PDF',
  });
}

// Obtiene el botón de exportación del gráfico.
function getChartExportButton() {
  return screen.getByRole('button', {
    name: 'Exportar gráfico a PDF',
  });
}

beforeEach(() => {
  vi.resetAllMocks();

  mockApi();

  exportChartToPdf.mockResolvedValue(undefined);
});

// ============================================================
// CARGA Y RESULTADOS
// ============================================================

describe('Reporte 2 - Carga y resultados', () => {

  it('carga las dietas y los grupos nutricionales', async () => {
    renderReport();

    const dietSelector =
      await screen.findByLabelText('Dieta');

    expect(
      within(dietSelector).getByRole('option', {
        name: 'Hipocalórica',
      })
    ).toBeInTheDocument();

    expect(
      within(dietSelector).getByRole('option', {
        name: 'Diabética',
      })
    ).toBeInTheDocument();

    const groupSelector =
      screen.getByLabelText('Grupo nutricional');

    expect(
      within(groupSelector).getByRole('option', {
        name: 'Frutas',
      })
    ).toBeInTheDocument();

    expect(api.get).toHaveBeenCalledWith('/dietas', {
      params: {
        estado: 'guardado',
      },
    });

    expect(api.get).toHaveBeenCalledWith('/grupos');
  });

  it('no consulta el reporte hasta seleccionar una dieta', async () => {
    renderReport();

    await screen.findByLabelText('Dieta');

    expect(
      screen.getByText(
        /Selecciona una dieta para generar el reporte/
      )
    ).toBeInTheDocument();

    expect(
      api.get.mock.calls.some(
        ([url]) => url === REPORT_ENDPOINT
      )
    ).toBe(false);

    expect(getTableExportButton()).toBeDisabled();
    expect(getChartExportButton()).toBeDisabled();
  });

  it('consulta y muestra los alimentos de la dieta seleccionada', async () => {
    const user = userEvent.setup();

    renderReport();

    await selectDiet(user);

    await screen.findByRole('table');

    expect(api.get).toHaveBeenCalledWith(
      REPORT_ENDPOINT,
      {
        params: {
          id_dieta: 1,
          limite: 10,
        },
      }
    );

    expect(getTableFoodNames()).toEqual([
      'Guayaba',
      'Zanahoria',
      'Mango',
    ]);

    expect(getTableExportButton()).toBeEnabled();
    expect(getChartExportButton()).toBeEnabled();
  });

  it('calcula correctamente las estadísticas del reporte', async () => {
    const user = userEvent.setup();

    renderReport();

    await selectDiet(user);

    await screen.findByRole('table');

    expect(
      getSummaryValue('Alimentos encontrados')
    ).toHaveTextContent(/^3$/);

    expect(
      getSummaryValue('Total de apariciones')
    ).toHaveTextContent(/^15$/);

    expect(
      getSummaryValue('Alimento más utilizado')
    ).toHaveTextContent('Guayaba');

    expect(
      getSummaryValue('Promedio de apariciones')
    ).toHaveTextContent(/^5\.0$/);
  });

  it('representa los resultados en el gráfico', async () => {
    const user = userEvent.setup();

    renderReport();

    await selectDiet(user);

    const chart =
      await screen.findByTestId('report-chart');

    expect(chart).toHaveTextContent('Guayaba: 8');
    expect(chart).toHaveTextContent('Zanahoria: 4');
    expect(chart).toHaveTextContent('Mango: 3');
  });

  it('muestra un mensaje cuando no existen dietas disponibles', async () => {
    mockApi({ diets: [] });

    renderReport();

    expect(
      await screen.findByText(
        /No hay dietas disponibles para generar el reporte/
      )
    ).toBeInTheDocument();

    expect(getTableExportButton()).toBeDisabled();
  });

  it('maneja correctamente un reporte sin resultados', async () => {
    mockApi({ foods: [] });

    const user = userEvent.setup();

    renderReport();

    await selectDiet(user);

    expect(
      await screen.findByText(
        /No se encontraron alimentos que coincidan/
      )
    ).toBeInTheDocument();

    expect(
      getSummaryValue('Alimentos encontrados')
    ).toHaveTextContent(/^0$/);

    expect(
      getSummaryValue('Total de apariciones')
    ).toHaveTextContent(/^0$/);

    expect(getTableExportButton()).toBeDisabled();
    expect(getChartExportButton()).toBeDisabled();

    expect(
      screen.queryByTestId('report-chart')
    ).not.toBeInTheDocument();
  });
});

// ============================================================
// FILTROS
// ============================================================

describe('Reporte 2 - Filtros', () => {

  it('filtra por nivel calórico', async () => {
    const user = userEvent.setup();

    renderReport();

    await selectDiet(user);

    await screen.findByRole('table');

    await user.selectOptions(
      screen.getByLabelText('Nivel calórico'),
      'medio'
    );

    await waitFor(() => {
      expect(getTableFoodNames()).toEqual(['Mango']);
    });

    expect(api.get).toHaveBeenLastCalledWith(
      REPORT_ENDPOINT,
      {
        params: {
          id_dieta: 1,
          limite: 10,
          nivel_calorico: 'medio',
        },
      }
    );
  });

  it('filtra por grupo nutricional', async () => {
    const user = userEvent.setup();

    renderReport();

    await selectDiet(user);

    await screen.findByRole('table');

    await user.selectOptions(
      screen.getByLabelText('Grupo nutricional'),
      '2'
    );

    await waitFor(() => {
      expect(getTableFoodNames()).toEqual(['Zanahoria']);
    });

    expect(api.get).toHaveBeenLastCalledWith(
      REPORT_ENDPOINT,
      {
        params: {
          id_dieta: 1,
          limite: 10,
          id_grupo: 2,
        },
      }
    );
  });

  it('envía el máximo de resultados seleccionado', async () => {
    const user = userEvent.setup();

    renderReport();

    await selectDiet(user);

    await screen.findByRole('table');

    await user.selectOptions(
      screen.getByLabelText('Máximo de resultados'),
      '20'
    );

    await waitFor(() => {
      expect(api.get).toHaveBeenLastCalledWith(
        REPORT_ENDPOINT,
        {
          params: {
            id_dieta: 1,
            limite: 20,
          },
        }
      );
    });

    await screen.findByRole('table');
  });

  it('combina los filtros de nivel, grupo y límite', async () => {
    const user = userEvent.setup();

    renderReport();

    await selectDiet(user);

    await screen.findByRole('table');

    await user.selectOptions(
      screen.getByLabelText('Nivel calórico'),
      'bajo'
    );

    await user.selectOptions(
      screen.getByLabelText('Grupo nutricional'),
      '1'
    );

    await user.selectOptions(
      screen.getByLabelText('Máximo de resultados'),
      '5'
    );

    await waitFor(() => {
      expect(api.get).toHaveBeenLastCalledWith(
        REPORT_ENDPOINT,
        {
          params: {
            id_dieta: 1,
            limite: 5,
            nivel_calorico: 'bajo',
            id_grupo: 1,
          },
        }
      );

      expect(getTableFoodNames()).toEqual(['Guayaba']);
    });
  });

  it('limpia los filtros conservando la dieta seleccionada', async () => {
    const user = userEvent.setup();

    renderReport();

    await selectDiet(user);

    await screen.findByRole('table');

    await user.selectOptions(
      screen.getByLabelText('Nivel calórico'),
      'medio'
    );

    await user.selectOptions(
      screen.getByLabelText('Grupo nutricional'),
      '1'
    );

    await user.selectOptions(
      screen.getByLabelText('Máximo de resultados'),
      '20'
    );

    await user.click(
      screen.getByRole('button', {
        name: 'Limpiar filtros',
      })
    );

    expect(
      screen.getByLabelText('Dieta')
    ).toHaveValue('1');

    expect(
      screen.getByLabelText('Nivel calórico')
    ).toHaveValue('');

    expect(
      screen.getByLabelText('Grupo nutricional')
    ).toHaveValue('');

    expect(
      screen.getByLabelText('Máximo de resultados')
    ).toHaveValue('10');

    await waitFor(() => {
      expect(getTableFoodNames()).toEqual([
        'Guayaba',
        'Zanahoria',
        'Mango',
      ]);
    });
  });

  it('actualiza el reporte sin modificar los filtros', async () => {
    const user = userEvent.setup();

    renderReport();

    await selectDiet(user);

    await screen.findByRole('table');

    api.get.mockClear();

    await user.click(
      screen.getByRole('button', {
        name: 'Actualizar reporte',
      })
    );

    await waitFor(() => {
      expect(api.get).toHaveBeenCalledTimes(1);

      expect(api.get).toHaveBeenCalledWith(
        REPORT_ENDPOINT,
        {
          params: {
            id_dieta: 1,
            limite: 10,
          },
        }
      );
    });

    await screen.findByRole('table');
  });
});

// ============================================================
// CARGA Y MANEJO DE ERRORES
// ============================================================

describe('Reporte 2 - Carga y manejo de errores', () => {

  it('muestra el estado de carga de las opciones', async () => {
    const pending = createDeferred();

    api.get.mockReturnValueOnce(pending.promise);

    renderReport();

    expect(
      screen.getByText('Cargando opciones de búsqueda...')
    ).toBeInTheDocument();

    await act(async () => {
      pending.resolve({ data: DIETS });
    });

    expect(
      await screen.findByLabelText('Dieta')
    ).toBeInTheDocument();
  });

  it('muestra el estado de carga del reporte', async () => {
    const user = userEvent.setup();
    const pending = createDeferred();

    renderReport();

    await screen.findByLabelText('Dieta');

    api.get.mockReturnValueOnce(pending.promise);

    await selectDiet(user);

    expect(
      screen.getByText('Cargando reporte...')
    ).toBeInTheDocument();

    expect(getTableExportButton()).toBeDisabled();
    expect(getChartExportButton()).toBeDisabled();

    await act(async () => {
      pending.resolve({ data: FOODS });
    });

    expect(
      await screen.findByRole('table')
    ).toBeInTheDocument();
  });

  it('permite reintentar cuando falla la carga de opciones', async () => {
    const user = userEvent.setup();

    api.get.mockRejectedValueOnce(
      new Error('Error al cargar opciones')
    );

    renderReport();

    expect(
      await screen.findByRole('alert')
    ).toBeInTheDocument();

    await user.click(
      screen.getByRole('button', {
        name: /Reintentar/i,
      })
    );

    expect(
      await screen.findByLabelText('Dieta')
    ).toBeInTheDocument();
  });

  it('muestra el error del reporte y permite reintentar', async () => {
    const user = userEvent.setup();

    renderReport();

    await screen.findByLabelText('Dieta');

    api.get.mockRejectedValueOnce({
      response: {
        status: 500,
        data: {
          codigo: 'ERROR_SERVIDOR',
          mensaje: 'Error interno del servidor',
          campos: null,
        },
      },
    });

    await selectDiet(user);

    expect(
      await screen.findByRole('alert')
    ).toBeInTheDocument();

    expect(getTableExportButton()).toBeDisabled();
    expect(getChartExportButton()).toBeDisabled();

    await user.click(
      screen.getByRole('button', {
        name: /Reintentar/i,
      })
    );

    expect(
      await screen.findByRole('table')
    ).toBeInTheDocument();

    expect(getTableExportButton()).toBeEnabled();
  });

  it('ignora resultados antiguos cuando cambia la dieta', async () => {
    const user = userEvent.setup();
    const pending = createDeferred();

    renderReport();

    await screen.findByLabelText('Dieta');

    api.get.mockReturnValueOnce(pending.promise);

    await selectDiet(user, '1');

    await user.selectOptions(
      screen.getByLabelText('Dieta'),
      '2'
    );

    await screen.findByRole('table');

    await act(async () => {
      pending.resolve({
        data: [
          {
            ...FOODS[0],
            id_alimento: 99,
            nombre_alimento: 'Resultado antiguo',
          },
        ],
      });
    });

    expect(
      screen.queryByText('Resultado antiguo')
    ).not.toBeInTheDocument();

    expect(getTableFoodNames()).toEqual([
      'Guayaba',
      'Zanahoria',
      'Mango',
    ]);

    expect(
      screen.getByLabelText('Dieta')
    ).toHaveValue('2');
  });
});

// ============================================================
// ORDENAMIENTO Y EXPORTACIÓN
// ============================================================

describe('Reporte 2 - Ordenamiento y exportación', () => {

  it('ordena los alimentos alfabéticamente en ambos sentidos', async () => {
    const user = userEvent.setup();

    renderReport();

    await selectDiet(user);

    const table = await screen.findByRole('table');

    // Se selecciona el botón que ejecuta el ordenamiento,
    // no el encabezado de la columna.
    const sortButton = within(table).getByRole('button', {
      name: 'Alimento',
    });

    await user.click(sortButton);

    expect(getTableFoodNames()).toEqual([
      'Guayaba',
      'Mango',
      'Zanahoria',
    ]);

    await user.click(sortButton);

    expect(getTableFoodNames()).toEqual([
      'Zanahoria',
      'Mango',
      'Guayaba',
    ]);
  });
  it('ordena los niveles calóricos según su valor nutricional', async () => {
  const user = userEvent.setup();

  renderReport();

  await selectDiet(user);

  const table = await screen.findByRole('table');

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

  const levelOrder = {
    Bajo: 1,
    Medio: 2,
    Alto: 3,
  };

  const initialLevels = getLevels();

  expect(new Set(initialLevels).size).toBeGreaterThan(1);

  await user.click(button);

  expect(getLevels()).toEqual(
    [...initialLevels].sort(
      (a, b) => levelOrder[a] - levelOrder[b]
    )
  );

  await user.click(button);

  expect(getLevels()).toEqual(
    [...initialLevels].sort(
      (a, b) => levelOrder[b] - levelOrder[a]
    )
  );
});

  it('ordena numéricamente las apariciones', async () => {
    const user = userEvent.setup();

    renderReport();

    await selectDiet(user);

    const table = await screen.findByRole('table');

    const sortButton = within(table).getByRole('button', {
      name: 'Veces en menús',
    });

    await user.click(sortButton);

    expect(getTableFoodNames()).toEqual([
      'Mango',
      'Zanahoria',
      'Guayaba',
    ]);

    await user.click(sortButton);

    expect(getTableFoodNames()).toEqual([
      'Guayaba',
      'Zanahoria',
      'Mango',
    ]);
  });

  it('exporta la tabla respetando el orden seleccionado', async () => {
    const user = userEvent.setup();

    renderReport();

    await selectDiet(user);

    const table = await screen.findByRole('table');

    await user.click(
      within(table).getByRole('button', {
        name: 'Alimento',
      })
    );

    await user.click(getTableExportButton());

    expect(exportTableToPdf).toHaveBeenCalledTimes(1);

    const options =
      exportTableToPdf.mock.calls[0][0];

    expect(options.fileName).toBe(
      'reporte-2-alimentos-1'
    );

    expect(options.subtitle).toContain(
      'Dieta: Hipocalórica'
    );

    expect(
      options.rows.map(
        (food) => food.nombre_alimento
      )
    ).toEqual([
      'Guayaba',
      'Mango',
      'Zanahoria',
    ]);
  });

  it('exporta el gráfico a PDF', async () => {
    const user = userEvent.setup();

    renderReport();

    await selectDiet(user);

    await screen.findByRole('table');

    await user.click(getChartExportButton());

    expect(exportChartToPdf).toHaveBeenCalledTimes(1);

    expect(exportChartToPdf).toHaveBeenCalledWith(
      expect.objectContaining({
        element: expect.any(HTMLElement),
        title: 'Reporte 2: Apariciones por alimento',
        fileName: 'reporte-2-grafico-alimentos-1',
        subtitle: expect.stringContaining(
          'Dieta: Hipocalórica'
        ),
      })
    );

    await waitFor(() => {
      expect(getChartExportButton()).toBeEnabled();
    });
  });

  it('muestra un error cuando falla la exportación de la tabla', async () => {
    const user = userEvent.setup();

    exportTableToPdf.mockImplementationOnce(() => {
      throw new Error('Error de exportación');
    });

    renderReport();

    await selectDiet(user);

    await screen.findByRole('table');

    await user.click(getTableExportButton());

    expect(
      await screen.findByText(
        'No se pudo exportar la tabla a PDF.'
      )
    ).toBeInTheDocument();
  });

  it('muestra un error cuando falla la exportación del gráfico', async () => {
    const user = userEvent.setup();

    exportChartToPdf.mockRejectedValueOnce(
      new Error('Error de exportación')
    );

    renderReport();

    await selectDiet(user);

    await screen.findByRole('table');

    await user.click(getChartExportButton());

    expect(
      await screen.findByText(
        'No se pudo exportar el gráfico a PDF.'
      )
    ).toBeInTheDocument();

    expect(getChartExportButton()).toBeEnabled();
  });
});
