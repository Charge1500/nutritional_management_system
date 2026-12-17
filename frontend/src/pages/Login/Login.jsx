import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';

import { useAuth } from '../../hooks/useAuth';
import { ROLE_HOME } from '../../data/roles';

/// <summary>
/// Mapa de códigos de error de negocio (devueltos por FastAPI) a mensajes
/// legibles en español. Se centraliza aquí para que los mensajes de UI no
/// dependan del texto que envíe el backend y se pueda cambiar el copy sin
/// tocar la lógica de autenticación.
/// </summary>
const ERROR_MESSAGES = {
  CREDENCIALES_INVALIDAS:
    'Credenciales incorrectas. Comprueba tu ID/correo y contraseña.',

  CUENTA_PENDIENTE:
    'Tu cuenta está pendiente de activación. Comunícate con el administrador para que la active.',

  DATOS_INVALIDOS:
    'Los datos introducidos no son válidos. Revisa los campos.',

  RESPUESTA_AUTENTICACION_INVALIDA:
    'El servidor devolvió una respuesta de autenticación inválida.',

  ERROR_ALMACENAMIENTO:
    'No se pudo guardar la sesión en este navegador.',

  ERROR_CONEXION:
    'No se pudo conectar con el servidor. Comprueba que FastAPI esté funcionando.',
};

/// <summary>
/// Estado inicial del formulario. Se usa como valor de reset y como
/// referencia para el useState inicial.
/// </summary>
const EMPTY_FORM = {
  identifier: '',
  password: '',
};

/// <summary>
/// Clases Tailwind compartidas por los inputs de identificador y contraseña.
/// Se extraen para mantener consistencia visual y evitar duplicar cadenas
/// largas en el JSX.
/// </summary>
const inputClass =
  'appearance-none block w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-health-500 focus:border-health-500 sm:text-sm';

/// <summary>
/// Pantalla de login de NutriVital.
/// Gestiona identificador (ID numérico o correo) y contraseña; muestra
/// errores traducidos desde códigos del backend; redirige al dashboard del
/// rol correspondiente (ROLE_HOME) tras login exitoso. Si ya hay sesión
/// activa, redirige inmediatamente al panel del usuario.
/// </summary>
export const Login = () => {
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [error, setError] = useState('');

  const { user, login } = useAuth();
  const navigate = useNavigate();

  // Si el usuario ya está autenticado, ir a su panel.
  if (user) {
    return (
      <Navigate
        to={ROLE_HOME[user.rol]}
        replace
      />
    );
  }

/// <summary>
/// Actualiza el campo del formulario correspondiente al input que disparó el
/// evento, usando el atributo name del input. Mantiene el resto del estado.
/// </summary>
/// <param name="event">Evento change del input.</param>
  const handleChange = (event) => {
    const { name, value } = event.target;

    setFormData((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

/// <summary>
/// Procesa el resultado de login (éxito o error) para decidir el mensaje de
/// error o la navegación. Para DATOS_INVALIDOS prefiere el mensaje del backend;
/// para el resto de códigos usa ERROR_MESSAGES. Si el backend envía campos de
/// validación, los concatena al mensaje para dar detalle al usuario.
/// </summary>
/// <param name="result">Objeto de useAuth.login: { user, error, message?, fields? }.</param>
  const handleAuthResult = ({
    user: loggedUser,
    error: authError,
    message,
    fields,
  }) => {
    if (authError) {
      const fieldMessages = fields
        ? Object.values(fields).filter(Boolean).join(' ')
        : '';

      const baseMessage =
        authError === 'DATOS_INVALIDOS'
          ? message || ERROR_MESSAGES.DATOS_INVALIDOS
          : ERROR_MESSAGES[authError] ||
            message ||
            'Se produjo un error.';

      setError(
        [baseMessage, fieldMessages]
          .filter(Boolean)
          .join(' '),
      );

      return;
    }

    if (loggedUser) {
      navigate(
        ROLE_HOME[loggedUser.rol],
        { replace: true },
      );
    }
  };

/// <summary>
/// Envía el formulario: limpia el error previo, delega en useAuth.login y
/// pasa el resultado a handleAuthResult para decidir mensaje o redirección.
/// </summary>
/// <param name="event">Evento submit del formulario.</param>
  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');

    const result = await login(
      formData.identifier,
      formData.password,
    );

    handleAuthResult(result);
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-50 px-4 py-12 sm:px-6 lg:px-8">
      <div className="w-full max-w-md space-y-8 rounded-xl border border-gray-100 bg-white p-8 shadow-soft">

        <div className="text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-health-50">
            <svg
              className="h-7 w-7 text-health-600"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2"
                d="M19.428 15.428a2 2 0 0 0-1.022-.547l-2.387-.477a6 6 0 0 0-3.86.517l-.318.158a6 6 0 0 1-3.86.517L6.05 15.21a2 2 0 0 0-1.806.547M8 4h8l-1 1v5.172a2 2 0 0 0 .586 1.414l5 5c1.26 1.26.367 3.414-1.415 3.414H4.828c-1.782 0-2.674-2.154-1.414-3.414l5-5A2 2 0 0 0 9 10.172V5L8 4z"
              />
            </svg>
          </div>

          <h2 className="text-3xl font-extrabold tracking-tight text-content">
            NutriVital
          </h2>

          <p className="mt-1 text-xs font-medium uppercase tracking-wider text-health-600">
            Sistema de Gestión Nutricional
          </p>

          <p className="mt-2 text-sm text-content-muted">
            Inicia sesión en tu cuenta
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="space-y-4"
        >
          <div>
            <label
              htmlFor="identifier"
              className="mb-1 block text-xs font-medium text-content-muted"
            >
              ID de usuario o correo
            </label>

            <input
              id="identifier"
              name="identifier"
              type="text"
              placeholder="Ejemplo: 1 o usuario@gmail.com"
              required
              autoComplete="username"
              value={formData.identifier}
              onChange={handleChange}
              className={inputClass}
            />
          </div>

          <div>
            <label
              htmlFor="password"
              className="mb-1 block text-xs font-medium text-content-muted"
            >
              Contraseña
            </label>

            <input
              id="password"
              name="password"
              type="password"
              placeholder="Contraseña"
              required
              autoComplete="current-password"
              value={formData.password}
              onChange={handleChange}
              className={inputClass}
            />
          </div>

          {error && (
            <div className="rounded-md bg-red-50 p-3">
              <p
                role="alert"
                className="text-center text-sm text-red-600"
              >
                {error}
              </p>
            </div>
          )}

          <button
            type="submit"
            className="flex w-full justify-center rounded-lg border border-transparent bg-health-600 px-4 py-2.5 text-sm font-medium text-white shadow-sm transition-colors hover:bg-health-700 focus:outline-none focus:ring-2 focus:ring-health-500 focus:ring-offset-2"
          >
            Ingresar
          </button>
        </form>
      </div>
    </div>
  );
};
