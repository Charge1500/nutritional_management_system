import { createContext, useContext, useState, useCallback, useMemo } from 'react';
import { isValidRole } from '../data/roles';
import { api, TOKEN_STORAGE_KEY, USER_STORAGE_KEY } from '../services/api';

const AuthContext = createContext(null);

/// <summary>
/// Elimina el token y el usuario guardados en localStorage.
/// Se invoca al invalidar sesión: logout, JWT caducado, respuesta inválida
/// del backend o error de almacenamiento.
/// </summary>
const clearStoredSession = () => {
    try {
        localStorage.removeItem(TOKEN_STORAGE_KEY);
        localStorage.removeItem(USER_STORAGE_KEY);
    } catch {
        // El navegador puede impedir el acceso a localStorage
    }
};

/// <summary>
/// Devuelve una copia del usuario sin ningún campo relacionado con contraseña.
/// Se borran "contrasena", "contrasenna" y "password" porque el backend usa
/// "contrasena", los datos antiguos de mock usaban "contrasenna" y algunos
/// endpoints podrían devolver "password". La sesión nunca debe guardar secretos.
/// </summary>
/// <param name="rawUser">Usuario tal como viene del backend o de localStorage.</param>
/// <returns>Copia del usuario sin campos de contraseña.</returns>
const toSession = (rawUser) => {
    const session = { ...rawUser };

    delete session.contrasena;
    delete session.contrasenna;
    delete session.password;

    return session;
};

/// <summary>
/// Recupera la sesión guardada al inicializar el AuthProvider.
/// Solo se acepta si existen tanto el JWT como el usuario y si el rol es
/// válido. Cualquier otra situación (datos corruptos, rol desconocido,
/// contraseñas residuales de sesiones antiguas) limpia el almacenamiento y
/// devuelve null para forzar el login.
/// </summary>
/// <returns>Usuario de sesión saneado, o null si no hay sesión válida.</returns>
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

/// <summary>
/// Convierte un error de FastAPI (o de red) al formato que consumen los
/// componentes de login: { user, error, message, fields }.
/// "error" es el código de negocio (p. ej. CREDENCIALES_INVALIDAS) y
/// "message" es el texto mostrado al usuario. Si no hay código, se usa
/// ERROR_CONEXION para distinguir fallos de red de rechazos del backend.
/// </summary>
/// <param name="error">Error capturado de Axios.</param>
/// <returns>{ user: null, error, message, fields }.</returns>
const getAuthError = (error) => {
    const data = error.response?.data;

    return {
        user: null,
        error: data?.codigo || 'ERROR_CONEXION',
        message: data?.mensaje || 'No se pudo completar la autenticación.',
        fields: data?.campos || null,
    };
};

/// <summary>
/// Provee el contexto de autenticación a la aplicación.
/// Persiste la sesión en localStorage (JWT + usuario saneado) y expone
/// login, logout y loginAsRole como funciones estables.
/// </summary>
/// <param name="children">Árbol de componentes que consumen el contexto.</param>
export const AuthProvider = ({ children }) => {

  // Recupera la sesión existente al inicializar el proveedor
  const [user, setUser] = useState(readSession);
  
/// <summary>
/// Inicia sesión a partir de la respuesta de FastAPI.
/// Valida que la respuesta contenga un access_token no vacío y un usuario con
/// rol válido antes de persistir. Si la respuesta es inválida o localStorage
/// no está disponible, limpia el almacenamiento y devuelve { user: null, error }
/// para que el componente de login muestre el mensaje.
/// </summary>
/// <param name="data">Respuesta de POST /auth/login: { access_token, usuario }.</param>
/// <returns>{ user, error } o { user: null, error, message }.</returns>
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

/// <summary>
/// Inicia sesión mediante POST /auth/login con identificador (correo o id)
/// y contraseña. Devuelve el mismo formato { user, error, message } que
/// startSession para que el login pueda mostrar el error del backend.
/// </summary>
/// <param name="identifier">Correo electrónico o id_usuario.</param>
/// <param name="password">Contraseña en claro (se envía al backend por HTTPS).</param>
/// <returns>{ user, error, message, fields }.</returns>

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

/// <summary>
/// Cierra la sesión en el estado de React y en localStorage.
/// </summary>
  const logout = useCallback(() => {
        setUser(null);
        clearStoredSession();
    }, []);


  // Funciones compartidas con los componentes de la aplicación
  const value = useMemo(() => 
    ({ user, login, logout,  }),
    [user, login, logout, ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
/// <summary>
/// Hook de acceso al contexto de autenticación. Falla explícitamente si se
/// usa fuera de AuthProvider, para detectar errores de composición temprano.
/// </summary>
/// <returns>Contexto { user, login, logout, loginAsRole }.</returns>

// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth debe usarse dentro de <AuthProvider>');
  return context;
};
