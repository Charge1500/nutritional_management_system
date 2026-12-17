import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { AuthProvider, useAuth } from '../hooks/useAuth';
import { AppRoutes } from '../routes/AppRoutes';
import { ROLE_HOME } from '../data/roles';

import {
  api,
  TOKEN_STORAGE_KEY,
  USER_STORAGE_KEY,
} from '../services/api';

vi.mock('../services/api', () => ({
  api: {
    get: vi.fn(),
    post: vi.fn(),
  },
  TOKEN_STORAGE_KEY: 'access_token',
  USER_STORAGE_KEY: 'usuario',
}));

/// <summary>
/// Usuarios de prueba por rol que coinciden con los registros del backend
/// simulado. Se usan para inyectar una sesión válida en localStorage antes
/// de montar la app y probar rutas protegidas sin pasar por el login.
/// </summary>
const SESSION_USERS = {
  paciente: {
    id_usuario: 5,
    nombre: 'Carla Ruiz',
    email: 'carla.ruiz@menus.local',
    rol: 'paciente',
    estado_cuenta: 'activa',
  },

  nutricionista: {
    id_usuario: 1,
    nombre: 'Ana Pérez',
    email: 'ana.perez@menus.local',
    rol: 'nutricionista',
  },

  jefe: {
    id_usuario: 3,
    nombre: 'Lianet Trujillo',
    email: 'lianet.trujillo@menus.local',
    rol: 'jefe',
  },

  admin: {
    id_usuario: 4,
    nombre: 'Roberto Sánchez',
    email: 'roberto.sanchez@menus.local',
    rol: 'admin',
  },
};

/// <summary>
/// Componente sonda que expone la ruta actual (location.pathname) en el DOM.
/// Permite a las pruebas verificar redirecciones sin depender del contenido
/// visual de cada página, lo que hace los tests resilientes a cambios de UI.
/// </summary>
const RouteProbe = () => {
  const location = useLocation();

  return (
    <output data-testid="current-path">
      {location.pathname}
    </output>
  );
};

/// <summary>
/// Componente sonda que expone el rol del usuario autenticado desde useAuth.
/// Verifica que el contexto conserva exactamente el rol recibido del backend
/// y que no lo transforma durante el flujo de login.
/// </summary>
const AuthProbe = () => {
  const { user } = useAuth();

  return (
    <output data-testid="authenticated-role">
      {user?.rol ?? ''}
    </output>
  );
};

/// <summary>
/// Renderiza la app completa (AuthProvider + AppRoutes) en la ruta indicada,
/// junto con las sondas RouteProbe y AuthProbe. Envuelve todo en MemoryRouter
/// para controlar la navegación en memoria.
/// </summary>
/// <param name="path">Ruta inicial, p. ej. '/admin' o '/login'.</param>
/// <returns>Resultado de render de Testing Library.</returns>
const renderAt = (path) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider>
        <AppRoutes />
        <RouteProbe />
        <AuthProbe />
      </AuthProvider>
    </MemoryRouter>,
  );

/// <summary>
/// Inyecta una sesión válida en localStorage con las claves que useAuth lee
/// (JWT + usuario). Lanza si el rol no existe en SESSION_USERS para detectar
/// errores de tipeo en las pruebas.
/// </summary>
/// <param name="rol">Rol de sesión (paciente|nutricionista|jefe|admin).</param>
/// <returns>Objeto usuario que se guardó.</returns>
/// <exception cref="Error">Si el rol no está definido en SESSION_USERS.</exception>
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

  return sessionUser;
};

/// <summary>
/// Espera a que RouteProbe muestre la ruta esperada. Usa waitFor porque las
/// redirecciones ocurren tras efectos (Navigate) y son asíncronas.
/// </summary>
/// <param name="expectedPath">Pathname esperado.</param>
const expectPath = async (expectedPath) => {
  await waitFor(() => {
    expect(
      screen.getByTestId('current-path'),
    ).toHaveTextContent(expectedPath);
  });
};

/// <summary>
/// Espera a que AuthProbe muestre el rol esperado. Verifica que useAuth
/// mantiene el rol correcto tras la navegación.
/// </summary>
/// <param name="expectedRole">Rol esperado (string).</param>
const expectRole = async (expectedRole) => {
  await waitFor(() => {
    expect(
      screen.getByTestId('authenticated-role'),
    ).toHaveTextContent(expectedRole);
  });
};

/// <summary>
/// Suite de protección y navegación por rol.
/// Verifica: sin sesión → login; paciente no entra a /admin ni /reportes;
/// admin entra a /admin/usuarios; nutricionista entra a sus menús;
/// sesiones corruptas, con rol inventado o rol heredado ("toString") se
/// descartan y limpian localStorage; URL desconocida sin sesión → login.
/// </summary>
describe('Protección y navegación por rol', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.resetAllMocks();

    api.get.mockResolvedValue({
      data: [],
    });
  });

  it('sin sesión redirige una ruta administrativa al login', async () => {
    renderAt('/admin');

    await expectPath('/login');

    expect(
      localStorage.getItem(TOKEN_STORAGE_KEY),
    ).toBeNull();
  });

  it('un paciente no puede acceder a una ruta administrativa', async () => {
    setSession('paciente');

    renderAt('/admin');

    await expectPath(ROLE_HOME.paciente);
    await expectRole('paciente');
  });

  it('un paciente no puede acceder a los reportes', async () => {
    setSession('paciente');

    renderAt('/reportes');

    await expectPath(ROLE_HOME.paciente);
    await expectRole('paciente');
  });

  it('un administrador conserva el acceso a la gestión de usuarios', async () => {
    setSession('admin');

    renderAt('/admin/usuarios');

    await expectPath('/admin/usuarios');
    await expectRole('admin');
  });

  it('un administrador puede consultar menús y dietas sin controles de edición', async () => {
    const user = userEvent.setup();
    setSession('admin');

    renderAt('/nutricionista/menus');

    expect(
      await screen.findByRole('heading', { name: 'Menús' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Dietas' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /generar menú/i }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Mis menús' }),
    ).not.toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: 'Dietas' }));

    expect(
      await screen.findByRole('heading', { name: 'Dietas nutricionales' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /crear dieta/i }),
    ).not.toBeInTheDocument();
  });

  it('un administrador no puede acceder a la creación de dietas o menús', async () => {
    setSession('admin');

    renderAt('/jefe/dietas/nueva');

    await expectPath(ROLE_HOME.admin);
    await expectRole('admin');
  });

  it('un nutricionista conserva el acceso a sus menús', async () => {
    setSession('nutricionista');

    renderAt('/nutricionista/menus');

    await expectPath('/nutricionista/menus');
    await expectRole('nutricionista');
  });

  it('el enlace antiguo de menús del jefe vuelve al listado compartido', async () => {
    setSession('jefe');

    renderAt('/jefe/menus');

    await expectPath('/nutricionista/menus');
    await expectRole('jefe');
  });

  it.each([
    ['JSON corrupto', '{no-es-json'],
    [
      'rol inventado',
      JSON.stringify({
        nombre: 'Usuario',
        rol: 'superadmin',
      }),
    ],
    [
      'rol heredado',
      JSON.stringify({
        nombre: 'Usuario',
        rol: 'toString',
      }),
    ],
  ])('descarta una sesión inválida (%s)', async (_label, rawUser) => {
    localStorage.setItem(
      TOKEN_STORAGE_KEY,
      'jwt-de-prueba',
    );

    localStorage.setItem(
      USER_STORAGE_KEY,
      rawUser,
    );

    renderAt('/admin');

    await expectPath('/login');

    expect(
      localStorage.getItem(TOKEN_STORAGE_KEY),
    ).toBeNull();

    expect(
      localStorage.getItem(USER_STORAGE_KEY),
    ).toBeNull();
  });

  it('sin sesión, una URL desconocida termina en el login', async () => {
    renderAt('/ruta/que/no/existe');

    await expectPath('/login');
  });
});

/// <summary>
/// Suite de login vía API simulada.
/// Verifica: identificador numérico y correo como identificadores; el rol
/// recibido del backend se conserva; contraseñas no se persisten; errores
/// CREDENCIALES_INVALIDAS y CUENTA_PENDIENTE se muestran sin crear sesión;
/// sesión activa en /login redirige al dashboard del rol.
/// </summary>
describe('Inicio de sesión mediante la API', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.resetAllMocks();

    api.get.mockResolvedValue({
      data: [],
    });
  });

  it('acepta un identificador numérico y conserva el rol recibido', async () => {
    const user = userEvent.setup();

    api.post.mockResolvedValueOnce({
      data: {
        access_token: 'jwt-test',
        token_type: 'bearer',
        usuario: {
          id_usuario: 4,
          nombre: 'Raimundo Peña',
          email: 'raimundo.pena@menus.local',
          rol: 'nutricionista',

          // No deben almacenarse estos campos.
          contrasena: 'no-debe-guardarse',
          contrasenna: 'no-debe-guardarse',
          password: 'no-debe-guardarse',
        },
      },
    });

    renderAt('/login');

    await user.type(
      screen.getByLabelText('ID de usuario o correo'),
      '4',
    );

    await user.type(
      screen.getByLabelText('Contraseña'),
      'Menus2026!',
    );

    await user.click(
      screen.getByRole('button', { name: 'Ingresar' }),
    );

    await expectPath(ROLE_HOME.nutricionista);
    await expectRole('nutricionista');

    expect(api.post).toHaveBeenCalledWith(
      '/auth/login',
      {
        identificador: '4',
        contrasena: 'Menus2026!',
      },
    );

    expect(
      localStorage.getItem(TOKEN_STORAGE_KEY),
    ).toBe('jwt-test');

    const storedUser = JSON.parse(
      localStorage.getItem(USER_STORAGE_KEY),
    );

    expect(storedUser.id_usuario).toBe(4);
    expect(storedUser.rol).toBe('nutricionista');

    expect(storedUser).not.toHaveProperty('contrasena');
    expect(storedUser).not.toHaveProperty('contrasenna');
    expect(storedUser).not.toHaveProperty('password');
  });

  it('acepta el correo electrónico como identificador', async () => {
    const user = userEvent.setup();

    api.post.mockResolvedValueOnce({
      data: {
        access_token: 'jwt-admin',
        token_type: 'bearer',
        usuario: SESSION_USERS.admin,
      },
    });

    renderAt('/login');

    await user.type(
      screen.getByLabelText('ID de usuario o correo'),
      'roberto.sanchez@menus.local',
    );

    await user.type(
      screen.getByLabelText('Contraseña'),
      'Menus2026!',
    );

    await user.click(
      screen.getByRole('button', { name: 'Ingresar' }),
    );

    await expectPath(ROLE_HOME.admin);
    await expectRole('admin');

    expect(api.post).toHaveBeenCalledWith(
      '/auth/login',
      {
        identificador: 'roberto.sanchez@menus.local',
        contrasena: 'Menus2026!',
      },
    );
  });

  it('procesa CREDENCIALES_INVALIDAS sin crear una sesión', async () => {
    const user = userEvent.setup();

    api.post.mockRejectedValueOnce({
      response: {
        status: 401,
        data: {
          codigo: 'CREDENCIALES_INVALIDAS',
          mensaje: 'Identificador o contraseña incorrectos.',
          campos: null,
        },
      },
    });

    renderAt('/login');

    await user.type(
      screen.getByLabelText('ID de usuario o correo'),
      '4',
    );

    await user.type(
      screen.getByLabelText('Contraseña'),
      'incorrecta',
    );

    await user.click(
      screen.getByRole('button', { name: 'Ingresar' }),
    );

    expect(
      await screen.findByRole('alert'),
    ).toHaveTextContent(/credenciales incorrectas/i);

    expect(
      localStorage.getItem(TOKEN_STORAGE_KEY),
    ).toBeNull();

    expect(
      localStorage.getItem(USER_STORAGE_KEY),
    ).toBeNull();
  });

  it('mantiene el tratamiento de CUENTA_PENDIENTE', async () => {
    const user = userEvent.setup();

    api.post.mockRejectedValueOnce({
      response: {
        status: 403,
        data: {
          codigo: 'CUENTA_PENDIENTE',
          mensaje: 'La cuenta aún no está activada.',
          campos: null,
        },
      },
    });

    renderAt('/login');

    await user.type(
      screen.getByLabelText('ID de usuario o correo'),
      '16',
    );

    await user.type(
      screen.getByLabelText('Contraseña'),
      'cualquier-clave',
    );

    await user.click(
      screen.getByRole('button', { name: 'Ingresar' }),
    );

    expect(
      await screen.findByRole('alert'),
    ).toHaveTextContent(/pendiente/i);

    expect(
      localStorage.getItem(TOKEN_STORAGE_KEY),
    ).toBeNull();

    expect(
      localStorage.getItem(USER_STORAGE_KEY),
    ).toBeNull();
  });

  it('redirige al dashboard del rol si la sesión ya está activa', async () => {
    setSession('nutricionista');

    renderAt('/login');

    await expectPath(ROLE_HOME.nutricionista);
    await expectRole('nutricionista');
  });
});