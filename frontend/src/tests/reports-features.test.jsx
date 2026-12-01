import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { formatDate, formatParameters } from '../utils/reportFormatters';
import { AuthProvider } from '../hooks/useAuth';
import { AppRoutes } from '../routes/AppRoutes';
import {api,TOKEN_STORAGE_KEY,USER_STORAGE_KEY,} from '../services/api';

vi.mock('../services/api', () => ({
    api: {
        get: vi.fn(),
        post: vi.fn(),
    },
    TOKEN_STORAGE_KEY: 'access_token',
    USER_STORAGE_KEY: 'usuario',
}));

// Usuarios que coinciden con los datos actuales de mockData.js.
// Se usan para que las páginas que todavía dependen de mockData puedan recuperar correctamente los usuarios durante las pruebas
const SESSION_USERS = {
    paciente: {
        id_usuario: 5,
        nombre: 'Carla',
        apellidos: 'Ruiz',
        correo: 'carla.ruiz@medicare.com',
        email: 'carla.ruiz@medicare.com',
        rol: 'paciente',
    },
    nutricionista: {
        id_usuario: 1,
        nombre: 'Ana',
        apellidos: 'Pérez',
        correo: 'ana.perez@medicare.com',
        email: 'ana.perez@medicare.com',
        rol: 'nutricionista',
    },
    jefe: {
        id_usuario: 3,
        nombre: 'Lianet',
        apellidos: 'Trujillo',
        correo: 'lianet.trujillo@medicare.com',
        email: 'lianet.trujillo@medicare.com',
        rol: 'jefe',
    },
};

// Simula una sesión válida con el formato que ahora utiliza useAuth.
const setSession = (rol) => {
    const sessionUser = SESSION_USERS[rol];
    if (!sessionUser) {
        throw new Error(`Rol de prueba no definido: ${rol}`);
    }
    localStorage.setItem(
        TOKEN_STORAGE_KEY,
        'jwt-de-prueba',
    );
    localStorage.setItem(
        USER_STORAGE_KEY,
        JSON.stringify(sessionUser),
    );
};

const renderAt = (path) =>
    render(
        <AuthProvider>
            <MemoryRouter initialEntries={[path]}>
                <AppRoutes />
            </MemoryRouter>
        </AuthProvider>,
    );

describe('Utilidades de Reportes y Seguridad de Formato', () => {
  it('formatDate formatea correctamente fechas ISO y de tipo string a formato español sin desfases', () => {
    expect(formatDate('2026-09-14T10:30:00Z')).toBe('14/09/2026');
    expect(formatDate('2026-10-02')).toBe('02/10/2026');
    expect(formatDate(null)).toBe('-');
    expect(formatDate('fecha-invalida')).toBe('-');
  });

  it('formatParameters procesa objetos de parámetros de forma segura y legible', () => {
    const params = { targetCalories: 1500, mealsPerDay: 4, excludedGroups: ['Lácteos'], proporcion_por_tipo: { entrante: 1 } };
    const result = formatParameters(params);
    expect(result).toContain('Calorías objetivo: 1500');
    expect(result).toContain('Comidas por día: 4');
    expect(result).toContain('Grupos excluidos: Lácteos');
    expect(result).toContain('entrante: 1');
  });

  it('formatParameters maneja valores vacíos, nulos o primitivos sin romper la interfaz', () => {
    expect(formatParameters(null)).toBe('Sin parámetros');
    expect(formatParameters({})).toBe('Sin parámetros');
    expect(formatParameters('texto plano')).toBe('texto plano');
  });
});

describe('Control de Acceso y Seguridad en Rutas de Reportes', () => {
  beforeEach(() => localStorage.clear());
  localStorage.clear();
  vi.resetAllMocks();

  // El selector del Reporte 1 ya consulta GET /dietas.
  // Simula la respuesta de la API para no depender de FastAPI ni de PostgreSQL durante la ejecución de Vitest
  api.get.mockResolvedValue({
      data: [
          {
              id_dieta: 1,
              nombre_dieta: 'Balanceada',
              programa: 'Control de peso',
              estado: 'guardado',
              fecha_creacion: '2026-09-20',
          },
      ],
  });
});

  it('un usuario con rol de paciente NO puede acceder al Hub de Reportes (/reportes)', async () => {
    setSession('paciente');
    renderAt('/reportes');
    // El paciente debe terminar en su página de inicio
    expect(await screen.findByRole('heading', {name: /Bienvenido,\s*Carla Ruiz/i,}),).toBeInTheDocument();
  });

  it('un usuario con rol de nutricionista SÍ puede acceder al Hub de Reportes y visualizar el menú', async () => {
      setSession('nutricionista');
      renderAt('/reportes');
      expect(await screen.findByRole('heading', {name: 'Reportes del Sistema', }),).toBeInTheDocument();
  });

  it('un usuario con rol de jefe de nutrición SÍ puede acceder a sub-rutas de reportes (/reportes/menus-por-dieta)', async () => {
    setSession('jefe');
    renderAt('/reportes/menus-por-dieta');
    expect(await screen.findByRole('heading', {name: 'Reporte 1: Menús generados automáticamente', }),).toBeInTheDocument();
    // Verifica que el selector de dietas utiliza el endpoint que ya está conectado en reportService.js
    expect(api.get).toHaveBeenCalledWith('/dietas',{params: {estado: 'guardado',},},);
});