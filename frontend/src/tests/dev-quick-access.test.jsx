import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider } from '../hooks/useAuth';
import { AppRoutes } from '../routes/AppRoutes';
import { api, TOKEN_STORAGE_KEY, USER_STORAGE_KEY, } from '../services/api';

const DEVELOPMENT_PASSWORD = 'Menus2026!';

// Cuentas de prueba del entorno de desarrollo
const DEVELOPMENT_USERS = {
    'ana.perez@menus.local': {
        id_usuario: 6,
        nombre: 'Ana Pérez',
        email: 'ana.perez@menus.local',
        rol: 'paciente',
    },
    'elena.torres@menus.local': {
        id_usuario: 3,
        nombre: 'Elena Torres',
        email: 'elena.torres@menus.local',
        rol: 'nutricionista',
    },
    'alberto.cabrera@menus.local': {
        id_usuario: 2,
        nombre: 'Alberto Cabrera',
        email: 'alberto.cabrera@menus.local',
        rol: 'jefe',
    },
    'marta.quesada@menus.local': {
        id_usuario: 1,
        nombre: 'Marta Quesada',
        email: 'marta.quesada@menus.local',
        rol: 'admin',
    },
};

vi.mock('../services/api', () => ({
  api: {
    get: vi.fn(),
    post: vi.fn(),
  },
  TOKEN_STORAGE_KEY: 'access_token',
  USER_STORAGE_KEY: 'usuario',
}));

const renderLogin = () =>
  render(
    <AuthProvider>
      <MemoryRouter initialEntries={['/login']}>
        <AppRoutes />
      </MemoryRouter>
    </AuthProvider>,
  );

describe('Acceso rápido de desarrollo con API simulada', () => {
  beforeEach(() => {
    localStorage.clear(); 
    vi.resetAllMocks();

    api.get.mockResolvedValue({
    data: [],
    });
     
    // Simula las respuestas de FastAPI. No consulta base de datos real
    api.post.mockImplementation(async (url, body) => {
        const usuario = DEVELOPMENT_USERS[body.identificador];

        if (url !== '/auth/login' ||
                body.contrasena !== DEVELOPMENT_PASSWORD || !usuario) {
            throw new Error('Petición de prueba no válida.',);
        }

        return {
            data: {
                access_token: `jwt-${usuario.rol}`,
                token_type: 'bearer',
                usuario,
              }
            };
        });
  });

it.each([
  [
    'Paciente',
    'ana.perez@menus.local',
    'paciente',
    'Ana Pérez',
    'Paciente',
  ],
  [
    'Nutricionista',
    'elena.torres@menus.local',
    'nutricionista',
    'Elena Torres',
    'Nutricionista',
  ],
  [
    'Jefe de nutrición',
    'alberto.cabrera@menus.local',
    'jefe',
    'Alberto Cabrera',
    'Jefe de nutrición',
  ],
  [
    'Administrador',
    'marta.quesada@menus.local',
    'admin',
    'Marta Quesada',
    'Administrador',
  ],
])(
  'el acceso rápido "%s" realiza el login correspondiente',
  async (buttonName, email, expectedRole, expectedName, roleLabel) => {
    const user = userEvent.setup();

    renderLogin();

    await user.click(
      screen.getByRole('button', { name: buttonName })
    );

    expect(
      await screen.findByText(expectedName)
    ).toBeInTheDocument();

    expect(
      screen.getByText(roleLabel)
    ).toBeInTheDocument();

    expect(api.post).toHaveBeenCalledWith(
      '/auth/login',
      {
        identificador: email,
        contrasena: DEVELOPMENT_PASSWORD,
      }
    );

    expect(
      localStorage.getItem(TOKEN_STORAGE_KEY)
    ).toBe(`jwt-${expectedRole}`);

    const storedUser = JSON.parse(
      localStorage.getItem(USER_STORAGE_KEY)
    );

    expect(storedUser.rol).toBe(expectedRole);
    expect(storedUser).not.toHaveProperty('contrasena');
    expect(storedUser).not.toHaveProperty('contrasenna');
    expect(storedUser).not.toHaveProperty('password');
  }
);
});