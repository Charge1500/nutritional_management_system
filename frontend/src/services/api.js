
import axios from 'axios';

/// <summary>Clave de localStorage para el JWT de acceso.</summary>
export const TOKEN_STORAGE_KEY = 'access_token';

/// <summary>Clave de localStorage para el usuario de sesión (sin contraseña).</summary>
export const USER_STORAGE_KEY = 'usuario';

/// <summary>
/// Cliente Axios compartido por toda la aplicación.
/// baseURL desde VITE_API_URL; Content-Type application/json.
/// Los interceptores añaden el JWT a rutas protegidas y gestionan 401 en
/// rutas no-login.
/// </summary>
export const api = axios.create({

    baseURL: import.meta.env.VITE_API_URL,

    headers: {
        'Content-Type': 'application/json',
    },

});

/// <summary>
/// Redirección usada ante un 401 en ruta protegida. Es reemplazable vía
/// setRedirectToLogin para que las pruebas verifiquen la redirección sin
/// navegar realmente.
/// </summary>
let redirectToLogin = () => {

    if (window.location.pathname !== '/login') {
        window.location.replace('/login');
    }

};

/// <summary>
/// Sustituye la función de redirección ante 401. Uso previsto: pruebas.
/// </summary>
/// <param name="handler">Nueva función de redirección.</param>
export function setRedirectToLogin(handler) {

    redirectToLogin = handler;

}

/// <summary>
/// Interceptor de peticiones: añade Authorization: Bearer &lt;token&gt; a toda
/// ruta no pública. /auth/login es la única ruta pública porque no debe llevar
/// un token antiguo que confunda al backend.
/// </summary>
api.interceptors.request.use((config) => {

    const url = (config.url || '').split('?')[0];

    // Rutas públicas que no necesitan JWT
    const rutasPublicas = [
        '/auth/login',
    ];

    const esRutaPublica = rutasPublicas.some(
        (ruta) => url.endsWith(ruta)
    );

    const token = localStorage.getItem(TOKEN_STORAGE_KEY);

    // Añadir JWT a las peticiones protegidas
    if (token && !esRutaPublica) {

        config.headers.Authorization = `Bearer ${token}`;

    }

    return config;

});

/// <summary>
/// Interceptor de respuestas: ante 401 en ruta protegida (distinta de
/// /auth/login), limpia token y usuario y redirige al login. Los 401 en
/// /auth/login se propagan sin limpiar la sesión (credenciales incorrectas).
/// Los 403 se propagan sin tocar la sesión (falta de permisos, no token
/// inválido). El error se re-lanza para que el servicio o componente lo maneje.
/// </summary>
api.interceptors.response.use(

    (response) => response,

    (error) => {

        const status = error.response?.status;

        const url = (error.config?.url || '').split('?')[0];

        const esLogin = url.endsWith('/auth/login');

        // Un 401 en cualquier ruta (excepto el login) significa que el token no es válido o caducó
        if (status === 401 && !esLogin) {

            try {

                localStorage.removeItem(TOKEN_STORAGE_KEY);

                localStorage.removeItem(USER_STORAGE_KEY);

            } catch {

                // No hay nada más que limpiar

            }

            redirectToLogin();

        }

        // El error llega al servicio o componente que hizo la petición para que pueda manejarlo
        return Promise.reject(error);

    }

);
