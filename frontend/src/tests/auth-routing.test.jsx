import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider } from '../hooks/useAuth';
import { AppRoutes } from '../routes/AppRoutes';
import { api, TOKEN_STORAGE_KEY, USER_STORAGE_KEY} from '../services/api';

vi.mock('../services/api', () => ({
  api: {
    get: vi.fn(),
    post: vi.fn(),
  },
  TOKEN_STORAGE_KEY: 'access_token',
  USER_STORAGE_KEY: 'usuario',
}));

const renderAt = (path) =>
  render(
    <AuthProvider>
      <MemoryRouter initialEntries={[path]}>
        <AppRoutes />
      </MemoryRouter>
    </AuthProvider>,
  );

// Simula una sesión ya iniciada, igual que la guardada por useAuth.
// Usuarios de prueba que coinciden con mockData.js.
// Se utilizan en las pruebas de rutas que todavía dependen de los datos simulados del frontend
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

    admin: {
        id_usuario: 4,
        nombre: 'Roberto',
        apellidos: 'Sánchez',
        correo: 'roberto.sanchez@medicare.com',
        email: 'roberto.sanchez@medicare.com',
        rol: 'admin',
    },
};

// Guarda una sesión válida usando las mismas claves que useAuth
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

// Comprueba que se muestra el panel del paciente y que su bienvenida corresponde al usuario de la sesión
const expectPatientHome = async (expectedUser) => {
    const patientHeading = await screen.findByRole(
        'heading',
        {
            name: /Bienvenido,/i,
        },
    );

    const expectedName = [
        expectedUser.nombre,
        expectedUser.apellidos,
    ]
        .filter(Boolean)
        .join(' ');

    expect(patientHeading).toHaveTextContent(expectedName);

    return patientHeading;
};

const loginScreen = () => screen.getByText('Inicia sesión en tu cuenta');

describe('Protección de rutas', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.resetAllMocks();
  });

  it('sin sesión, /admin redirige al login', () => {
    renderAt('/admin');
    expect(loginScreen()).toBeInTheDocument();
  });

  it('un paciente que escribe /admin termina en su propio dashboard', async () => {
      const patient = setSession('paciente');
      renderAt('/admin');
      await expectPatientHome(patient);  
  });

  it('un paciente no accede a /reportes y vuelve a su propio dashboard', async () => {
    const patient = setSession('paciente');
    renderAt('/reportes');
    await expectPatientHome(patient);
  });

  it('un admin sí accede a /admin/usuarios', async () => {
    setSession('admin');
    renderAt('/admin/usuarios');
    expect(
  await screen.findByRole('heading', {name: 'Usuarios',})).toBeInTheDocument();
  });

  it('la sesión guardada sobrevive a una recarga (sin pasar por el login)', async () => {
    setSession('nutricionista');
    renderAt('/nutricionista/menus');
     expect(await screen.findByRole('heading', { name: 'Menús', }),  ).toBeInTheDocument();
  });

  it.each([
    ['JSON corrupto', '{no-es-json'],
    ['rol inventado', JSON.stringify({ nombre: 'Usuario', rol: 'superadmin' })],
    ['rol heredado', JSON.stringify({ nombre: 'Usuario', rol: 'toString' })],
  ])('ignora una sesión inválida (%s)', (_label, rawUser) => {
    localStorage.setItem(TOKEN_STORAGE_KEY, 'jwt-de-prueba');
    localStorage.setItem(USER_STORAGE_KEY, rawUser);
    renderAt('/admin');
    expect(loginScreen()).toBeInTheDocument();
    expect(localStorage.getItem(TOKEN_STORAGE_KEY)).toBeNull();
    expect(localStorage.getItem(USER_STORAGE_KEY)).toBeNull();
  });

  it('una URL desconocida sin sesión va al login', () => {
    renderAt('/ruta/que/no/existe');
    expect(loginScreen()).toBeInTheDocument();
  });
});

describe('Login mediante la API', () => {
    beforeEach(() => {
        localStorage.clear();
        vi.resetAllMocks();

        beforeEach(() => {
            localStorage.clear();
            vi.resetAllMocks();

            api.get.mockResolvedValue({
                data: [],
            });
            });
    });

  it('entra con ID, redirige según el rol y no guarda la contraseña', async () => {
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

                // Estos campos se incluyen para comprobar que useAuth no los almacena
                contrasena: 'no-debe-guardarse',
                contrasenna: 'no-debe-guardarse',
                password: 'no-debe-guardarse',
                },
            },
        });

    renderAt('/login');
    await user.type(screen.getByLabelText('ID de usuario o correo'), '4');
    await user.type(screen.getByLabelText('Contraseña'), 'Menus2026!');
    await user.click(screen.getByRole('button', { name: 'Ingresar' }));
   // El login es asíncrono: esperamos a que termine
    expect(await screen.findByRole('heading', { name: /Bienvenida/i }),).toBeInTheDocument();    
    expect(api.post).toHaveBeenCalledWith('/auth/login', {identificador: '4', contrasena: 'Menus2026!'  });
    expect(localStorage.getItem(TOKEN_STORAGE_KEY) ).toBe('jwt-test');

    const storedUser = JSON.parse( localStorage.getItem(USER_STORAGE_KEY));
    expect(storedUser.id_usuario).toBe(4);
    expect(storedUser.rol).toBe('nutricionista');
    expect(storedUser).not.toHaveProperty('contrasena');
    expect(storedUser).not.toHaveProperty('contrasenna');
    expect(storedUser).not.toHaveProperty('password');
  });

  it('también entra con el correo', async () => {
    const user = userEvent.setup();
    api.post.mockResolvedValueOnce({
        data: {
            access_token: 'jwt-admin',
            token_type: 'bearer',
            usuario: {
                id_usuario: 1,
                nombre: 'Marta Quesada',
                email: 'marta.quesada@menus.local',
                rol: 'admin',
            },
        },
    });
    renderAt('/login');
    await user.type(screen.getByLabelText('ID de usuario o correo'), 'marta.quesada@menus.local',);
    await user.type(screen.getByLabelText('Contraseña'), 'Menus2026!',);
    await user.click(screen.getByRole('button', { name: 'Ingresar' }),);
    expect(await screen.findByText('Marta Quesada')).toBeInTheDocument();
    expect(screen.getByText('Administrador')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Dashboard' })).toHaveAttribute('aria-current', 'page');
    });

  it('muestra el error devuelto por el backend cuando las credenciales son incorrectas', async () => {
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
    await user.type(screen.getByLabelText('ID de usuario o correo'), '4',);
    await user.type(screen.getByLabelText('Contraseña'), 'incorrecta',);
    await user.click(screen.getByRole('button', { name: 'Ingresar' }),);
    expect(await screen.findByRole('alert'),).toHaveTextContent(/credenciales incorrectas/i);
    expect(localStorage.getItem(TOKEN_STORAGE_KEY),).toBeNull();
    expect(localStorage.getItem(USER_STORAGE_KEY),).toBeNull();
  });

  it('muestra el mensaje CUENTA_PENDIENTE cuando el backend lo devuelve', async () => {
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
    await user.type(screen.getByLabelText('ID de usuario o correo'), '16',);
    await user.type(screen.getByLabelText('Contraseña'), 'cualquier-clave',);
    await user.click(screen.getByRole('button', { name: 'Ingresar' }),);
    expect(await screen.findByRole('alert')).toHaveTextContent(/pendiente/i);
    expect(localStorage.getItem(TOKEN_STORAGE_KEY),).toBeNull();
    expect(localStorage.getItem(USER_STORAGE_KEY),).toBeNull();
  });

  it('activa una cuenta pendiente y entra con su dashboard', async () => {
    const user = userEvent.setup();
    const activatedUser = {
            id_usuario: 16,
            nombre: 'Karina Núñez',
            email: 'nuevo@test.cu',
            rol: 'paciente',
            estado_cuenta: 'activa',
        };
    api.post.mockResolvedValueOnce({
        data: {
            access_token: 'jwt-paciente',
            token_type: 'bearer',
            usuario: activatedUser
        },
    });
    renderAt('/login');
    await user.click(screen.getByRole('button', { name: /Primer acceso/, }),);
    await user.type(screen.getByLabelText('ID de usuario provista'), '16',);
    await user.type(screen.getByLabelText('Nuevo correo electrónico'), 'nuevo@test.cu',);
    await user.type(screen.getByLabelText('Nueva contraseña'), 'secreta123',);
    await user.click(screen.getByRole('button', { name: 'Activar cuenta',}),);
    await expectPatientHome(activatedUser);
    expect(api.post).toHaveBeenCalledWith( '/auth/activar',{id_usuario: 16,email: 'nuevo@test.cu',contrasena: 'secreta123',},);
    expect(localStorage.getItem(TOKEN_STORAGE_KEY),).toBe('jwt-paciente');
    });

  it('muestra el error CUENTA_NO_PENDIENTE al intentar activar una cuenta ya configurada', async () => {
    const user = userEvent.setup();
    api.post.mockRejectedValueOnce({
        response: {
            status: 409,

            data: {
                codigo: 'CUENTA_NO_PENDIENTE',
                mensaje: 'La cuenta no está pendiente de activación.',
                campos: null,
            },
        },
    });
    renderAt('/login');
    await user.click(screen.getByRole('button', { name: /Primer acceso/,}),);
    await user.type(screen.getByLabelText('ID de usuario provista'), '4',);
    await user.type(screen.getByLabelText('Nuevo correo electrónico'), 'otro@test.cu',);
    await user.type(screen.getByLabelText('Nueva contraseña'), 'secreta123',);
    await user.click(screen.getByRole('button', { name: 'Activar cuenta',}),);
    expect(await screen.findByRole('alert')).toHaveTextContent(/ya está activada|no puede activarse/i);
    expect(localStorage.getItem(TOKEN_STORAGE_KEY),).toBeNull();
    expect(localStorage.getItem(USER_STORAGE_KEY),  ).toBeNull();
  });

  it('muestra el error EMAIL_EN_USO cuando el correo ya está registrado', async () => {
    const user = userEvent.setup();

    api.post.mockRejectedValueOnce({
        response: {
            status: 409,
            data: {
                codigo: 'EMAIL_EN_USO',
                mensaje: 'Ya existe un usuario con ese correo.',
                campos: null,
            },
        },
    });

    renderAt('/login');

    await user.click(screen.getByRole('button', {name: /Primer acceso/,}),);
    await user.type(screen.getByLabelText('ID de usuario provista'),'16',);
    await user.type(screen.getByLabelText('Nuevo correo electrónico'),'existente@test.cu', );
    await user.type( screen.getByLabelText('Nueva contraseña'),'secreta123', );
    await user.click(screen.getByRole('button', {name: 'Activar cuenta',}),);
    expect(await screen.findByRole('alert'),).toHaveTextContent(/correo/i);
    expect( localStorage.getItem(TOKEN_STORAGE_KEY),).toBeNull();
     expect( localStorage.getItem(USER_STORAGE_KEY), ).toBeNull();
  });

  it('cerrar sesión vuelve al login y borra la sesión', async () => {
    const user = userEvent.setup();
    setSession('jefe');
    renderAt('/jefe');
    await user.click(screen.getByRole('button', { name: 'Cerrar sesión',}),);
    expect(loginScreen()).toBeInTheDocument();
    expect(localStorage.getItem(TOKEN_STORAGE_KEY),).toBeNull();
    expect(localStorage.getItem(USER_STORAGE_KEY),).toBeNull();
  });

 it('con sesión activa, /login reenvía al dashboard del rol', async () => {
    setSession('nutricionista');
    renderAt('/login');
    expect(await screen.findByRole('heading', { name: /Bienvenida/i }),).toBeInTheDocument();
  });
});


describe('Sidebar por rol', () => {
    beforeEach(() => {
        localStorage.clear();
        vi.resetAllMocks();
    });

  it('un paciente ve solo sus enlaces', () => {
    setSession('paciente');
    renderAt('/paciente');
    const nav = screen.getByRole('navigation', { name: 'Navegación principal',});
    expect(nav).toHaveTextContent('Registrar consumo');
    expect(nav).not.toHaveTextContent('Usuarios');
    expect(nav).not.toHaveTextContent('Reportes');
  });
});
