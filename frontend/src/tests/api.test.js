
// @vitest-environment jsdom

import {describe,it,expect,beforeEach,afterEach,vi} from 'vitest';

import {api,TOKEN_STORAGE_KEY,USER_STORAGE_KEY,setRedirectToLogin} from '../services/api';

const originalAdapter = api.defaults.adapter;

/// <summary>
/// Crea un error HTTP con la forma que Axios entrega en error.response.
/// Se usa en pruebas para simular respuestas 401/403 del backend sin
/// levantar un servidor real.
/// </summary>
/// <param name="config">Configuración de la petición (error.config).</param>
/// <param name="status">Código HTTP.</param>
/// <param name="codigo">Código de negocio devuelto por FastAPI.</param>
/// <returns>Error con error.response compatible con Axios.</returns>
function createHttpError(config, status, codigo) {
    const error = new Error(`Error HTTP ${status}`);
    error.config = config;
    error.response = {
        data: {
            codigo,
            mensaje: 'Error de prueba',
            campos: null
        },
        status,
        statusText: 'Error',
        headers: {},
        config,
    };
    return error;
}

/// <summary>
/// Redirección por defecto que el interceptor de respuestas restaura
/// después de cada prueba. Coincide con el comportamiento real de api.js.
/// </summary>
const defaultRedirect = () => {
    if (window.location.pathname !== '/login') {
        window.location.replace('/login');
    }
};

/// <summary>
/// Suite de pruebas del cliente HTTP Axios.
/// Verifica: inyección del JWT en rutas protegidas, exclusión de /auth/login,
/// limpieza de sesión + redirección en 401 protegido, no-limpieza en 401 de
/// login (credenciales incorrectas) y no-limpieza en 403 (sin permiso).
/// POST /auth/login es la única ruta pública de autenticación; la activación es POST /pacientes/{id}/activar
/// </summary>
describe('Cliente HTTP Axios', () => {
    let redirectMock;
    beforeEach(() => {
        localStorage.clear();
        redirectMock = vi.fn();
        setRedirectToLogin(redirectMock);
    });

    afterEach(() => {
        // Restaurar el adaptador original de Axios
        api.defaults.adapter = originalAdapter;
        // Restaurar el comportamiento predeterminado
        setRedirectToLogin(defaultRedirect);
        vi.clearAllMocks();
    });

    it('añade automáticamente el token JWT a las peticiones protegidas', async () => {
        localStorage.setItem(
            TOKEN_STORAGE_KEY,
            'token-de-prueba'
        );
        let requestConfig;
        api.defaults.adapter = async (config) => {
            requestConfig = config;
            return {
                data: [],
                status: 200,
                statusText: 'OK',
                headers: {},
                config,
            };
        };

        await api.get('/dietas');
        const authorization = requestConfig.headers.get(
            'Authorization'
        );

        expect(authorization).toBe(
            'Bearer token-de-prueba'
        );
    });

    it('no añade el token a la petición pública de login', async () => {
        localStorage.setItem(
            TOKEN_STORAGE_KEY,
            'token-anterior'
        );
        let requestConfig;
        api.defaults.adapter = async (config) => {
            requestConfig = config;
            return {
                data: {},
                status: 200,
                statusText: 'OK',
                headers: {},
                config,
            };
        };

        await api.post('/auth/login', {
            identificador: 'usuario',
            contrasena: 'clave',
        });

        expect(
            requestConfig.headers.get('Authorization')
        ).toBeUndefined();
    });

    it('elimina la sesión y redirige ante un 401 protegido', async () => {
        localStorage.setItem(
            TOKEN_STORAGE_KEY,
            'token-invalido'
        );
        localStorage.setItem(
            USER_STORAGE_KEY,
            JSON.stringify({
                id_usuario: 3,
                rol: 'nutricionista',
            })
        );

        api.defaults.adapter = async (config) => {
            throw createHttpError(
                config,
                401,
                'TOKEN_INVALIDO'
            );
        };
        await expect(
            api.get('/menus')
        ).rejects.toMatchObject({

            response: {
                status: 401
            }
        });
        expect(
            localStorage.getItem(TOKEN_STORAGE_KEY)
        ).toBeNull();
        expect(
            localStorage.getItem(USER_STORAGE_KEY)
        ).toBeNull();
        expect(redirectMock).toHaveBeenCalledOnce();
    });

    it('no elimina la sesión cuando el login devuelve 401', async () => {
        localStorage.setItem(
            TOKEN_STORAGE_KEY,
            'token-anterior'
        );
        api.defaults.adapter = async (config) => {
            throw createHttpError(
                config,
                401,
                'CREDENCIALES_INVALIDAS'
            );
        };

        await expect(
            api.post('/auth/login', {
                identificador: 'usuario',
                contrasena: 'incorrecta',
            })
        ).rejects.toMatchObject({
            response: {
                status: 401
            }
        });
        expect(
            localStorage.getItem(TOKEN_STORAGE_KEY)
        ).toBe('token-anterior');
        expect(redirectMock).not.toHaveBeenCalled();
    });

    it('no elimina la sesión ante un error 403', async () => {
        localStorage.setItem(
            TOKEN_STORAGE_KEY,
            'token-valido'
        );
        api.defaults.adapter = async (config) => {
            throw createHttpError(
                config,
                403,
                'SIN_PERMISO'
            );
        };
        await expect(

            api.get('/admin/usuarios')
        ).rejects.toMatchObject({
            response: {
                status: 403
            }
        });
        expect(
            localStorage.getItem(TOKEN_STORAGE_KEY)
        ).toBe('token-valido');
        expect(redirectMock).not.toHaveBeenCalled();
    });
    it('envía el JWT al endpoint administrativo de activación', async () => {
    localStorage.setItem(
        TOKEN_STORAGE_KEY,
        'token-administrador',
    );

    let requestConfig;

    api.defaults.adapter = async (config) => {
        requestConfig = config;

        return {
            data: {
                id_usuario: 16,
                nombre: 'Karina Núñez',
                email: 'karina@menus.local',
                rol: 'paciente',
                estado_cuenta: 'activa',
            },
            status: 200,
            statusText: 'OK',
            headers: {},
            config,
        };
    };

    await api.post('/pacientes/16/activar', {
        contrasena: 'clave-inicial',
    });

    expect(
        requestConfig.headers.get('Authorization'),
    ).toBe('Bearer token-administrador');
});
});