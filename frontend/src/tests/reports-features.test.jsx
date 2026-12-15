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
} from '@testing-library/react';

import { MemoryRouter } from 'react-router-dom';

import { formatDate, formatParameters } from '../utils/reportFormatters';
import { AuthProvider } from '../hooks/useAuth';
import { AppRoutes } from '../routes/AppRoutes';

import {
  api,
  TOKEN_STORAGE_KEY,
  USER_STORAGE_KEY,
} from '../services/api';

import {
  getDietOptions,
  getReviewerOptions,
  getGeneratedMenusByDiet,
  getMenusValidatedByReviewer,
} from '../services/reportService';


// El servicio HTTP se simula para las pruebas unitarias.
// No se necesita levantar un backend real para estos tests.
vi.mock('../services/api', () => ({
  api: {
    get: vi.fn(),
    post: vi.fn(),
  },
  TOKEN_STORAGE_KEY: 'access_token',
  USER_STORAGE_KEY: 'usuario',
}));


beforeEach(() => {
  localStorage.clear();
  vi.clearAllMocks();

  api.get.mockResolvedValue({
    data: [],
  });
});


/// <summary>
/// Guarda sesión con el formato exacto que espera useAuth (JWT + usuario)
/// para pruebas de rutas protegidas sin pasar por el login.
/// </summary>
/// <param name="user">Objeto usuario con rol válido.</param>
function saveSession(user) {
  localStorage.setItem(
    TOKEN_STORAGE_KEY,
    'test-access-token'
  );

  localStorage.setItem(
    USER_STORAGE_KEY,
    JSON.stringify(user)
  );
}

/// <summary>
/// Pruebas de utilidades de reportes: formatDate y formatParameters con
/// fechas ISO/simples, parámetros legacy, parámetros del backend y valores
/// vacíos/nulos/primitivos.
/// </summary>
describe('Utilidades de Reportes y Seguridad de Formato', () => {

  it('formatDate formatea correctamente fechas ISO y fechas simples', () => {
    expect(formatDate('2026-09-14T10:30:00Z')).toBe('14/09/2026');
    expect(formatDate('2026-10-02')).toBe('02/10/2026');
    expect(formatDate(null)).toBe('-');
    expect(formatDate('fecha-invalida')).toBe('-');
  });

  it('formatParameters procesa parámetros antiguos de forma legible', () => {
    const params = {
      targetCalories: 1500,
      mealsPerDay: 4,
      excludedGroups: ['Lácteos'],
      proporcion_por_tipo: {
        entrante: 1,
      },
    };

    const result = formatParameters(params);

    expect(result).toContain('Calorías objetivo: 1500');
    expect(result).toContain('Comidas por día: 4');
    expect(result).toContain('Grupos excluidos: Lácteos');
    expect(result).toContain('entrante: 1');
  });

  it('formatParameters procesa los parámetros devueltos por el backend', () => {
    const params = {
      cantidad_total_alimentos: 8,
      proporciones: [
        {
          tipo_preparacion: 'plato_fuerte',
          proporcion: 50,
        },
      ],
      grupos_requeridos: [
        {
          id_grupo_nutricional: 2,
          nombre_grupo: 'Verduras',
        },
      ],
    };

    const result = formatParameters(params);

    expect(result).toContain('Cantidad total de alimentos: 8');
    expect(result).toContain('Proporciones por tipo de preparación');
    expect(result).toContain('Grupos nutricionales requeridos');
  });

  it('formatParameters maneja valores vacíos, nulos y primitivos', () => {
    expect(formatParameters(null)).toBe('Sin parámetros');
    expect(formatParameters({})).toBe('Sin parámetros');
    expect(formatParameters('texto plano')).toBe('texto plano');
  });
});

/// <summary>
/// Pruebas de servicios de Reportes 1 y 3: mapeo de respuestas, validación
/// de identificadores numéricos antes de llamar a la API y filtro de jefes.
/// </summary>
describe('Servicios de integración de Reportes 1 y 3', () => {

  it('consulta las dietas guardadas para el selector', async () => {
    api.get.mockResolvedValueOnce({
      data: [
        {
          id_dieta: 1,
          nombre_dieta: 'Hipocalórica',
        },
      ],
    });

    const result = await getDietOptions();

    expect(api.get).toHaveBeenCalledWith('/dietas', {
      params: {
        estado: 'guardado',
      },
    });

    expect(result).toEqual([
      {
        id: '1',
        name: 'Hipocalórica',
      },
    ]);
  });

it('obtiene el jefe desde GET /nutricionistas y lo identifica como revisor', async () => {
  api.get.mockResolvedValueOnce({
    data: [
      {
        id_usuario: 3,
        nombre: 'Elena Torres',
        rol: 'nutricionista',
      },
      {
        id_usuario: 2,
        nombre: 'Alberto Cabrera',
        rol: 'jefe',
      },
    ],
  });

  const result = await getReviewerOptions();

  expect(api.get).toHaveBeenCalledWith('/nutricionistas');

  expect(result).toEqual([
    {
      id: '2',
      name: 'Alberto Cabrera',
    },
  ]);
});

  it('consulta el Reporte 1 enviando un identificador numérico', async () => {
    api.get.mockResolvedValueOnce({
      data: [
        {
          id_menu: 10,
          nombre_menu: 'Hipocalórico - Semana 1',
          creador: {
            id_usuario: 3,
            nombre: 'Elena Torres',
          },
          fecha_creacion: '2026-09-14T09:00:00',
          parametros: {
            cantidad_total_alimentos: 8,
            proporciones: [],
            grupos_requeridos: [],
          },
        },
      ],
    });

    const result = await getGeneratedMenusByDiet('1');

    expect(api.get).toHaveBeenCalledWith('/reportes/menus-automaticos', {
      params: {
        id_dieta: 1,
      },
    });

    expect(result[0]).toEqual({
      id: '10',
      name: 'Hipocalórico - Semana 1',
      creatorName: 'Elena Torres',
      createdAt: '2026-09-14T09:00:00',
      parameters: {
        cantidad_total_alimentos: 8,
        proporciones: [],
        grupos_requeridos: [],
      },
    });
  });

  it('consulta el Reporte 3 enviando el identificador numérico del revisor', async () => {
    api.get.mockResolvedValueOnce({
      data: [
        {
          id_menu: 4,
          nombre_menu: 'Diabética - Plan base',
          dieta: {
            id_dieta: 1,
            nombre_dieta: 'Diabética',
          },
          num_revision: 1,
          fecha_revision: '2026-09-17T11:00:00',
          resultado: 'aprobado',
          observaciones: 'Menú revisado correctamente.',
        },
      ],
    });

    const result = await getMenusValidatedByReviewer('2');

    expect(api.get).toHaveBeenCalledWith('/reportes/menus-validados', {
      params: {
        id_revisor: 2,
      },
    });

    expect(result[0]).toEqual({
      dietName: 'Diabética',
      id: '4',
      name: 'Diabética - Plan base',
      validatedAt: '2026-09-17T11:00:00',
      result: 'aprobado',
      revisionNumber: 1,
      observations: 'Menú revisado correctamente.',
    });
  });

  it('rechaza identificadores no válidos antes de consultar la API', async () => {
    await expect(
      getGeneratedMenusByDiet('abc')
    ).rejects.toThrow('Identificador de dieta inválido');

    await expect(
      getMenusValidatedByReviewer('0')
    ).rejects.toThrow('Identificador de revisor inválido');

    expect(api.get).not.toHaveBeenCalled();
  });
});

/// <summary>
/// Pruebas de control de acceso: paciente no entra a /reportes, nutricionista
/// y admin sí, jefe accede al Reporte 1.
/// </summary>
describe('Control de Acceso y Seguridad en Rutas de Reportes', () => {

  it('un paciente no puede acceder al Hub de Reportes', async () => {
    saveSession({
      id_usuario: 6,
      nombre: 'Ana Pérez',
      rol: 'paciente',
    });

    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/reportes']}>
          <AppRoutes />
        </MemoryRouter>
      </AuthProvider>
    );

    // El paciente debe ser redirigido a su pantalla principal.
    expect(
      await screen.findByRole('heading', {
        name: /Bienvenido,/i,
      })
    ).toBeInTheDocument();

    expect(
      screen.queryByRole('heading', {
        name: 'Reportes del Sistema',
      })
    ).not.toBeInTheDocument();
  });

  it('un nutricionista puede acceder al Hub de Reportes', async () => {
    saveSession({
      id_usuario: 3,
      nombre: 'Elena Torres',
      rol: 'nutricionista',
    });

    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/reportes']}>
          <AppRoutes />
        </MemoryRouter>
      </AuthProvider>
    );

    expect(
      await screen.findByRole('heading', {
        name: 'Reportes del Sistema',
      })
    ).toBeInTheDocument();
  });

  it('el jefe puede acceder al Reporte 1', async () => {
    saveSession({
      id_usuario: 2,
      nombre: 'Alberto Cabrera',
      rol: 'jefe',
    });

    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/reportes/menus-por-dieta']}>
          <AppRoutes />
        </MemoryRouter>
      </AuthProvider>
    );

    expect(
      await screen.findByRole('heading', {
        name: 'Reporte 1: Menús generados automáticamente',
      })
    ).toBeInTheDocument();
  });

  it('el administrador puede acceder al Hub de Reportes', async () => {
    saveSession({
      id_usuario: 1,
      nombre: 'Marta Quesada',
      rol: 'admin',
    });

    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/reportes']}>
          <AppRoutes />
        </MemoryRouter>
      </AuthProvider>
    );

    expect(
      await screen.findByRole('heading', {
        name: 'Reportes del Sistema',
      })
    ).toBeInTheDocument();
  });
});