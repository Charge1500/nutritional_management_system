
import axios from 'axios';

// Claves compartidas para almacenar la sesión
export const TOKEN_STORAGE_KEY = 'access_token';
export const USER_STORAGE_KEY = 'usuario';

// Cliente HTTP común para toda la aplicación
export const api = axios.create({

    baseURL: import.meta.env.VITE_API_URL,

    headers: {
        'Content-Type': 'application/json',
    },

});

// Redirección predeterminada al caducar la sesión
let redirectToLogin = () => {

    if (window.location.pathname !== '/login') {
        window.location.replace('/login');
    }

};

// Permite sustituir la redirección durante las pruebas
export function setRedirectToLogin(handler) {

    redirectToLogin = handler;

}

// Interceptor de peticiones
api.interceptors.request.use((config) => {

    const url = (config.url || '').split('?')[0];

    // Rutas públicas que no necesitan JWT
    const rutasPublicas = [
        '/auth/login',
        '/auth/activar',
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

// Interceptor de respuestas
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
