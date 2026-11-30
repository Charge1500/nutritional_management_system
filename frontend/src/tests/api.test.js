
// @vitest-environment jsdom

import {describe,it,expect,beforeEach,afterEach,vi} from 'vitest';

import {api,TOKEN_STORAGE_KEY,USER_STORAGE_KEY,setRedirectToLogin} from '../services/api';

const originalAdapter = api.defaults.adapter;

// Crea un error HTTP compatible con la respuesta de Axios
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

// Redirección predeterminada para restaurar el interceptor después de cada prueba
const defaultRedirect = () => {
    if (window.location.pathname !== '/login') {
        window.location.replace('/login');
    }
};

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
});