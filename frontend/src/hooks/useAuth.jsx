import { createContext, useContext, useState, useCallback, useMemo } from 'react';
import { isValidRole, ROLES } from '../data/roles';
import { api, TOKEN_STORAGE_KEY, USER_STORAGE_KEY } from '../services/api';

const AuthContext = createContext(null);

const DEVELOPMENT_PASSWORD = 'Menus2026!';

// uentas de prueba utilizadas exclusivamente en desarrollo
const DEVELOPMENT_USERS_BY_ROLE = Object.freeze({
    [ROLES.PACIENTE]: 'ana.perez@menus.local',
    [ROLES.NUTRICIONISTA]: 'elena.torres@menus.local',
    [ROLES.JEFE]: 'alberto.cabrera@menus.local',
    [ROLES.ADMIN]: 'marta.quesada@menus.local',
});

// Elimina el token y el usuario guardados
const clearStoredSession = () => {
    try {
        localStorage.removeItem(TOKEN_STORAGE_KEY);
        localStorage.removeItem(USER_STORAGE_KEY);
    } catch {
        // El navegador puede impedir el acceso a localStorage
    }
};

// Devuelve una copia del usuario sin ningún campo de contraseña
const toSession = (rawUser) => {
    const session = { ...rawUser };

    delete session.contrasena;
    delete session.contrasenna;
    delete session.password;

    return session;
};

// Recupera la sesión almacenada.
// Solo se acepta si existen tanto el JWT como el usuario
// Lee la sesión guardada, devuelve null si no existe, está corrupta o tiene un rol inválido
const readSession = () => {
  try {
    const token = localStorage.getItem(TOKEN_STORAGE_KEY);
    const rawUser = localStorage.getItem(USER_STORAGE_KEY);

    if (!token || !rawUser) {
      clearStoredSession();
      return null;
    }

    const storedUser = JSON.parse(rawUser);

     const isValidUser = storedUser !== null && typeof storedUser === 'object' &&
          !Array.isArray(storedUser) &&   isValidRole(storedUser.rol);

      if (!isValidUser) {
              clearStoredSession();
              return null;
          }

      const session = toSession(storedUser);

       // También elimina posibles contraseñas de sesiones antiguas.
        localStorage.setItem(
            USER_STORAGE_KEY,
            JSON.stringify(session),
        );

        return session;
  } 
  catch {
    clearStoredSession();
    return null;
  }
};

// Convierte los errores de FastAPI al formato utilizado por Login.jsx
const getAuthError = (error) => {
    const data = error.response?.data;

    return {
        user: null,
        error: data?.codigo || 'ERROR_CONEXION',
        message: data?.mensaje || 'No se pudo completar la autenticación.',
        fields: data?.campos || null,
    };
};

export const AuthProvider = ({ children }) => {

  // Recupera la sesión existente al inicializar el proveedor
  const [user, setUser] = useState(readSession);
  
  // Inicia una sesión a partir de la respuesta de FastAPI
  // Mantiene el formato { user, error } de Login.jsx
  const startSession = useCallback((data) => {
    const accessToken = data?.access_token;
    const rawUser = data?.usuario;

        const isValidResponse =
            typeof accessToken === 'string' &&
            accessToken.trim() !== '' &&
            rawUser !== null &&
            typeof rawUser === 'object' &&
            !Array.isArray(rawUser) &&
            isValidRole(rawUser.rol);

        if (!isValidResponse) {
            clearStoredSession();

            return {
                user: null,
                error: 'RESPUESTA_AUTENTICACION_INVALIDA',
                message:
                    'El servidor devolvió una respuesta de autenticación inválida.',
            };
        }
        const session = toSession(rawUser);

        try {
            localStorage.setItem(
                TOKEN_STORAGE_KEY,
                accessToken
            );

            localStorage.setItem(
                USER_STORAGE_KEY,
                JSON.stringify(session)
            );
        } catch {
          clearStoredSession();
          
            return {
                user: null,
                error: 'ERROR_ALMACENAMIENTO',
                message: 'No se pudo guardar la sesión en este navegador.',
            };
          }

        setUser(session);

        return {
            user: session,
            error: null,
        };
  }, []);

  //  Inicio de sesión con POST /auth/login
  // El identificador puede ser un correo o un ID de usuario

  const login = useCallback(async (identifier, password) => {
      try {
            const response = await api.post(
                '/auth/login',
                {
                    identificador: String(identifier).trim(),
                    contrasena: password,
                },
            );

            return startSession(response.data);
        } catch (error) {
            return getAuthError(error);
        }
    }, [startSession]);

  // Activación de cuenta con POST /auth/activar
  // El backend devuelve también el token y el usuario de la sesión

  const firstTimeSetup = useCallback(async (id, newEmail, newPassword) => {
    try {
            const response = await api.post(
                '/auth/activar',
                {
                    id_usuario: Number(id),
                    email: String(newEmail).trim().toLowerCase(),
                    contrasena: newPassword,
                },
            );
            return startSession(response.data);
        } catch (error) {
            return getAuthError(error);
        }
    }, [startSession]);

  // acceso rápido por rol para desarrollo usando login del backend
  const loginAsRole = useCallback(async (rol) => {
      if (!import.meta.env.DEV) {
        return { user: null, error: 'ONLY_IN_DEVELOP', }; }

      const identifier = DEVELOPMENT_USERS_BY_ROLE[rol];

        if (!identifier) {
            return {
                user: null,
                error: 'ROL_NOT_FOUND',
            };
        }
        return login(identifier, DEVELOPMENT_PASSWORD);
    }, [login]);

  // Cierra la sesión tanto en el estado de React como en localStorage
  const logout = useCallback(() => {
        setUser(null);
        clearStoredSession();
    }, []);


  // Funciones compartidas con los componentes de la aplicación
  const value = useMemo(() => 
    ({ user, login, logout, firstTimeSetup, loginAsRole }),
    [user, login, logout, firstTimeSetup, loginAsRole],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth debe usarse dentro de <AuthProvider>');
  return context;
};
