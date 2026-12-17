import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";

import { useAuth } from "../../hooks/useAuth";
import { useApiError } from "../../hooks/useApiError";

import {
  obtenerNutricionistas,
} from "../../services/userService";

import {
  obtenerSolicitudesRevalorizacion,
  crearSolicitudRevalorizacion,
} from "../../services/solicitudService";

import { Card } from "../../components/Card";
import { Button } from "../../components/Button";
import ApiError from "../../components/ApiError";
import FieldError from "../../components/FieldError";

import { formatearFecha } from "../../utils/dateUtils";

const MAX_DESCRIPCION = 2000;

// Etiquetas de los estados de una solicitud.
const ESTADOS_SOLICITUD = {
  pendiente: "Pendiente",
  atendida: "Atendida",
};

// Ordena las solicitudes de la más reciente a la más antigua.
const ordenarSolicitudes = (solicitudes) =>
  [...solicitudes].sort(
    (a, b) =>
      new Date(b.fecha_solicitud) -
        new Date(a.fecha_solicitud) ||
      Number(b.id_solicitud) -
        Number(a.id_solicitud)
  );

// Obtiene una descripción del rol del destinatario.
const obtenerDescripcionNutricionista = (nutricionista) => {
  if (nutricionista.rol === "jefe") {
    return "Jefe de nutrición";
  }

  return (
    nutricionista.especialidad ||
    "Nutricionista"
  );
};

// Etiqueta visual del estado de una solicitud.
const EstadoSolicitud = ({ estado }) => {
  const atendida = estado === "atendida";

  return (
    <span
      className={`inline-flex rounded-full px-3 py-1 text-xs font-medium ${
        atendida
          ? "bg-green-100 text-green-700"
          : "bg-yellow-100 text-yellow-700"
      }`}
    >
      {ESTADOS_SOLICITUD[estado] ?? estado}
    </span>
  );
};

// Contenido de la pantalla para el paciente autenticado.
const PanelRevalorizacion = ({ idUsuario }) => {
  const navigate = useNavigate();

  // Campos del formulario.
  const [idNutricionista, setIdNutricionista] =
    useState("");

  const [descripcion, setDescripcion] =
    useState("");

  const [erroresLocales, setErroresLocales] =
    useState({});

  // Nutricionistas disponibles.
  const [nutricionistas, setNutricionistas] =
    useState([]);

  const [
    cargandoNutricionistas,
    setCargandoNutricionistas,
  ] = useState(true);

  const [
    intentoNutricionistas,
    setIntentoNutricionistas,
  ] = useState(0);

  // Historial de solicitudes.
  const [solicitudes, setSolicitudes] =
    useState([]);

  const [
    cargandoSolicitudes,
    setCargandoSolicitudes,
  ] = useState(true);

  const [
    intentoSolicitudes,
    setIntentoSolicitudes,
  ] = useState(0);

  // Filtros del historial.
  const [filtroEstado, setFiltroEstado] =
    useState("");

  const [filtroNutricionista, setFiltroNutricionista] =
    useState("");

  const [solicitudExpandida, setSolicitudExpandida] =
    useState(null);

  // Estado del envío.
  const [enviando, setEnviando] =
    useState(false);

  const [mensaje, setMensaje] =
    useState("");

  const [aviso, setAviso] =
    useState("");

  // Obliga a consultar el historial si no se puede
  // confirmar el resultado de una petición.
  const [
    requiereVerificacion,
    setRequiereVerificacion,
  ] = useState(false);

  // Prevención de envíos simultáneos.
  const envioEnCurso = useRef(false);

  const montado = useRef(true);

  // Manejo independiente de errores de nutricionistas.
  const {
    error: errorNutricionistas,
    manejarError: manejarErrorNutricionistas,
    limpiarErrores: limpiarErroresNutricionistas,
  } = useApiError();

  // Manejo independiente de errores del historial.
  const {
    error: errorSolicitudes,
    manejarError: manejarErrorSolicitudes,
    limpiarErrores: limpiarErroresSolicitudes,
  } = useApiError();

  // Manejo independiente de errores del formulario.
  const {
    error: errorEnvio,
    erroresCampos,
    manejarError: manejarErrorEnvio,
    limpiarErrores: limpiarErroresEnvio,
    limpiarErrorCampo,
  } = useApiError();

  useEffect(() => {
    montado.current = true;

    return () => {
      montado.current = false;
    };
  }, []);

  // Carga los nutricionistas y el jefe desde el backend.
  useEffect(() => {
    let activo = true;

    const cargarNutricionistas = async () => {
      try {
        setCargandoNutricionistas(true);
        limpiarErroresNutricionistas();

        const datos = await obtenerNutricionistas();

        const disponibles = datos
          .filter((usuario) =>
            ["nutricionista", "jefe"].includes(
              usuario.rol
            )
          )
          .sort((a, b) =>
            a.nombre.localeCompare(
              b.nombre,
              "es"
            )
          );

        if (activo) {
          setNutricionistas(disponibles);
        }
      } catch (err) {
        if (activo) {
          manejarErrorNutricionistas(err);
        }
      } finally {
        if (activo) {
          setCargandoNutricionistas(false);
        }
      }
    };

    cargarNutricionistas();

    return () => {
      activo = false;
    };
  }, [
    idUsuario,
    intentoNutricionistas,
    manejarErrorNutricionistas,
    limpiarErroresNutricionistas,
  ]);

  // Carga el historial real de solicitudes enviadas.
  useEffect(() => {
    let activo = true;

    const cargarSolicitudes = async () => {
      try {
        setCargandoSolicitudes(true);
        limpiarErroresSolicitudes();

        const datos =
          await obtenerSolicitudesRevalorizacion();

        // Conserva únicamente las solicitudes enviadas
        // por el paciente autenticado.
        const solicitudesPropias = datos.filter(
          (solicitud) =>
            Number(
              solicitud.remitente?.id_usuario
            ) === Number(idUsuario)
        );

        if (activo) {
          setSolicitudes(
            ordenarSolicitudes(solicitudesPropias)
          );

          setRequiereVerificacion(false);
        }
      } catch (err) {
        if (activo) {
          manejarErrorSolicitudes(err);
        }
      } finally {
        if (activo) {
          setCargandoSolicitudes(false);
        }
      }
    };

    cargarSolicitudes();

    return () => {
      activo = false;
    };
  }, [
    idUsuario,
    intentoSolicitudes,
    manejarErrorSolicitudes,
    limpiarErroresSolicitudes,
  ]);

  // Identifica los destinatarios con solicitudes pendientes.
  const destinatariosPendientes = new Set(
    solicitudes
      .filter(
        (solicitud) =>
          solicitud.estado === "pendiente"
      )
      .map((solicitud) =>
        Number(
          solicitud.destinatario?.id_usuario
        )
      )
  );

  const totalPendientes = solicitudes.filter(
    (solicitud) =>
      solicitud.estado === "pendiente"
  ).length;

  const totalAtendidas = solicitudes.filter(
    (solicitud) =>
      solicitud.estado === "atendida"
  ).length;

  const destinatarioSeleccionado =
    nutricionistas.find(
      (nutricionista) =>
        Number(nutricionista.id_usuario) ===
        Number(idNutricionista)
    );

  const tieneSolicitudPendiente =
    !!idNutricionista &&
    destinatariosPendientes.has(
      Number(idNutricionista)
    );

  const hayDestinatariosDisponibles =
    nutricionistas.some(
      (nutricionista) =>
        !destinatariosPendientes.has(
          Number(nutricionista.id_usuario)
        )
    );

  // Destinatarios presentes en el historial.
  const destinatariosHistorial = Array.from(
    new Map(
      solicitudes
        .filter(
          (solicitud) =>
            solicitud.destinatario
        )
        .map((solicitud) => [
          solicitud.destinatario.id_usuario,
          solicitud.destinatario,
        ])
    ).values()
  ).sort((a, b) =>
    a.nombre.localeCompare(b.nombre, "es")
  );

  // Aplica los filtros del historial.
  const solicitudesFiltradas = solicitudes.filter(
    (solicitud) => {
      const coincideEstado =
        !filtroEstado ||
        solicitud.estado === filtroEstado;

      const coincideNutricionista =
        !filtroNutricionista ||
        String(
          solicitud.destinatario?.id_usuario
        ) === filtroNutricionista;

      return (
        coincideEstado &&
        coincideNutricionista
      );
    }
  );

  // Recarga el listado de nutricionistas.
  const actualizarNutricionistas = () => {
    if (envioEnCurso.current) return;

    setCargandoNutricionistas(true);

    setIntentoNutricionistas(
      (anterior) => anterior + 1
    );
  };

  // Recarga el historial.
  const actualizarSolicitudes = () => {
    if (envioEnCurso.current) return;

    setCargandoSolicitudes(true);

    setIntentoSolicitudes(
      (anterior) => anterior + 1
    );
  };

  // Limpia un error local de formulario.
  const limpiarErrorLocal = (campo) => {
    setErroresLocales((actuales) => {
      const nuevos = { ...actuales };

      delete nuevos[campo];

      return nuevos;
    });
  };

  // Gestiona los cambios del destinatario.
  const cambiarNutricionista = (event) => {
    setIdNutricionista(event.target.value);

    limpiarErrorLocal("id_destinatario");
    limpiarErrorCampo("id_destinatario");

    setMensaje("");

    if (!requiereVerificacion) {
      setAviso("");
    }
  };

  // Gestiona los cambios de la descripción.
  const cambiarDescripcion = (event) => {
    setDescripcion(event.target.value);

    limpiarErrorLocal("descripcion");
    limpiarErrorCampo("descripcion");

    setMensaje("");
  };

  // Valida el formulario antes de enviarlo.
  const validarFormulario = () => {
    const nuevosErrores = {};

    if (!idNutricionista) {
      nuevosErrores.id_destinatario =
        "Debes seleccionar un nutricionista.";
    } else if (!destinatarioSeleccionado) {
      nuevosErrores.id_destinatario =
        "El destinatario seleccionado no es válido.";
    } else if (tieneSolicitudPendiente) {
      nuevosErrores.id_destinatario =
        "Ya tienes una solicitud pendiente para este destinatario.";
    }

    if (!descripcion.trim()) {
      nuevosErrores.descripcion =
        "Debes escribir el motivo de la solicitud.";
    } else if (
      descripcion.trim().length >
      MAX_DESCRIPCION
    ) {
      nuevosErrores.descripcion =
        `El motivo no puede superar los ${MAX_DESCRIPCION} caracteres.`;
    }

    setErroresLocales(nuevosErrores);

    return (
      Object.keys(nuevosErrores).length === 0
    );
  };

  // Envía una solicitud real de revalorización.
  const handleSubmit = async (event) => {
    event.preventDefault();

    if (
      envioEnCurso.current ||
      cargandoNutricionistas ||
      cargandoSolicitudes ||
      errorNutricionistas ||
      errorSolicitudes ||
      requiereVerificacion
    ) {
      return;
    }

    setMensaje("");
    setAviso("");
    limpiarErroresEnvio();

    if (!validarFormulario()) {
      return;
    }

    envioEnCurso.current = true;
    setEnviando(true);

    try {
      const nuevaSolicitud =
        await crearSolicitudRevalorizacion(
          Number(idNutricionista),
          descripcion.trim()
        );

      if (!montado.current) return;

      // Añade al historial la solicitud confirmada
      // por el servidor.
      setSolicitudes((actuales) =>
        ordenarSolicitudes([
          nuevaSolicitud,
          ...actuales.filter(
            (solicitud) =>
              solicitud.id_solicitud !==
              nuevaSolicitud.id_solicitud
          ),
        ])
      );

      // Limpia el formulario.
      setIdNutricionista("");
      setDescripcion("");
      setErroresLocales({});

      // Restablece los filtros para mostrar
      // la solicitud que acaba de enviarse.
      setFiltroEstado("");
      setFiltroNutricionista("");

      setSolicitudExpandida(
        nuevaSolicitud.id_solicitud
      );

      setMensaje(
        "Solicitud de revalorización enviada correctamente."
      );
    } catch (err) {
      if (!montado.current) return;

      const errorNormalizado =
        manejarErrorEnvio(err);

      // El backend conserva la autoridad sobre
      // las solicitudes pendientes duplicadas.
      if (
        errorNormalizado.codigo ===
        "REVALORIZACION_DUPLICADA"
      ) {
        setRequiereVerificacion(true);

        setAviso(
          "Ya existe una solicitud pendiente para este destinatario. Actualiza el historial para consultar su estado."
        );
      }

      // Una pérdida de conexión puede ocurrir
      // después de que el servidor haya guardado
      // correctamente la solicitud.
      if (
        errorNormalizado.tipo === "red" ||
        errorNormalizado.tipo === "cancelacion" ||
        errorNormalizado.tipo === "inesperado" ||
        errorNormalizado.status >= 500
      ) {
        setRequiereVerificacion(true);

        setAviso(
          "No se pudo confirmar el resultado del envío. Actualiza el historial antes de intentar enviar nuevamente la solicitud."
        );
      }
    } finally {
      envioEnCurso.current = false;

      if (montado.current) {
        setEnviando(false);
      }
    }
  };

  const formularioBloqueado =
    enviando ||
    cargandoNutricionistas ||
    cargandoSolicitudes ||
    !!errorNutricionistas ||
    !!errorSolicitudes ||
    requiereVerificacion;

  const errorDestinatario =
    erroresLocales.id_destinatario ||
    erroresCampos.id_destinatario;

  const errorDescripcion =
    erroresLocales.descripcion ||
    erroresCampos.descripcion;

  return (
    <section className="mx-auto max-w-7xl space-y-8">

      {/* Cabecera */}
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-content">
            Solicitar revalorización
          </h1>

          <p className="mt-1 text-sm text-content-muted">
            Envía solicitudes de revalorización
            y consulta su estado.
          </p>
        </div>

        <Button
          variant="outline"
          disabled={enviando}
          onClick={() => navigate("/paciente")}
        >
          Volver al panel
        </Button>
      </header>

      {/* Resumen de solicitudes */}
      {!cargandoSolicitudes &&
        !errorSolicitudes && (
          <section
            aria-label="Resumen de solicitudes"
            className="grid grid-cols-1 gap-4 sm:grid-cols-3"
          >
            <Card className="space-y-2">
              <p className="text-sm text-content-muted">
                Solicitudes enviadas
              </p>

              <p className="text-3xl font-bold text-content">
                {solicitudes.length}
              </p>

              <p className="text-xs text-content-muted">
                Total de solicitudes de revalorización
              </p>
            </Card>

            <Card className="space-y-2">
              <p className="text-sm text-content-muted">
                Solicitudes pendientes
              </p>

              <p className="text-3xl font-bold text-yellow-600">
                {totalPendientes}
              </p>

              <p className="text-xs text-content-muted">
                Esperando respuesta del destinatario
              </p>
            </Card>

            <Card className="space-y-2">
              <p className="text-sm text-content-muted">
                Solicitudes atendidas
              </p>

              <p className="text-3xl font-bold text-green-600">
                {totalAtendidas}
              </p>

              <p className="text-xs text-content-muted">
                Procesadas por tus nutricionistas
              </p>
            </Card>
          </section>
        )}

      {/* Formulario de nueva solicitud */}
      <section className="space-y-4">
        <header>
          <h2 className="text-xl font-bold text-content">
            Nueva solicitud
          </h2>

          <p className="mt-1 text-sm text-content-muted">
            Selecciona un destinatario y explica
            por qué necesitas una revalorización.
          </p>
        </header>

        <Card className="space-y-5">

          {/* Información sobre el procedimiento */}
          <div className="rounded-lg border border-blue-200 bg-blue-50 p-4">
            <p className="text-sm font-medium text-blue-800">
              ¿Cómo funciona la revalorización?
            </p>

            <p className="mt-2 text-sm text-blue-700">
              El nutricionista revisará tu solicitud
              y seleccionará la asignación que
              corresponda revalorar. Una vez atendida,
              podrás consultar la nueva puntuación
              en Mis valoraciones.
            </p>
          </div>

          {/* Error al cargar nutricionistas */}
          {errorNutricionistas && (
            <ApiError
              mensaje={
                errorNutricionistas.mensaje
              }
              onRetry={
                actualizarNutricionistas
              }
            />
          )}

          {/* Error al comprobar solicitudes previas */}
          {errorSolicitudes && (
            <div className="space-y-2">
              <ApiError
                mensaje={
                  errorSolicitudes.mensaje
                }
                onRetry={actualizarSolicitudes}
              />

              <p className="text-xs text-content-muted">
                Debemos consultar tus solicitudes
                anteriores antes de permitir
                un nuevo envío.
              </p>
            </div>
          )}

          <form
            onSubmit={handleSubmit}
            noValidate
            className="space-y-5"
          >

            {/* Selector de destinatario */}
            <div className="space-y-2">
              <label
                htmlFor="id-destinatario"
                className="block text-sm font-medium text-content"
              >
                Nutricionista destinatario
              </label>

              <select
                id="id-destinatario"
                name="id_destinatario"
                value={idNutricionista}
                onChange={cambiarNutricionista}
                disabled={
                  formularioBloqueado ||
                  nutricionistas.length === 0
                }
                aria-invalid={
                  !!errorDestinatario
                }
                aria-required="true"
                className={`w-full rounded-lg border bg-white px-3 py-2 text-sm text-content focus:outline-none focus:ring-1 ${
                  errorDestinatario
                    ? "border-red-500 focus:ring-red-500"
                    : "border-gray-300 focus:border-health-500 focus:ring-health-500"
                }`}
              >
                <option value="">
                  {cargandoNutricionistas
                    ? "Cargando nutricionistas..."
                    : errorNutricionistas
                      ? "Error al cargar nutricionistas"
                      : nutricionistas.length === 0
                        ? "No hay nutricionistas disponibles"
                        : "Selecciona un nutricionista"}
                </option>

                {nutricionistas.map(
                  (nutricionista) => {
                    const pendiente =
                      destinatariosPendientes.has(
                        Number(
                          nutricionista.id_usuario
                        )
                      );

                    return (
                      <option
                        key={
                          nutricionista.id_usuario
                        }
                        value={String(
                          nutricionista.id_usuario
                        )}
                        disabled={pendiente}
                      >
                        {nutricionista.nombre}
                        {" — "}
                        {obtenerDescripcionNutricionista(
                          nutricionista
                        )}

                        {pendiente
                          ? " (Solicitud pendiente)"
                          : ""}
                      </option>
                    );
                  }
                )}
              </select>

              <FieldError
                mensaje={errorDestinatario}
              />

              {tieneSolicitudPendiente && (
                <p
                  role="alert"
                  className="text-sm text-yellow-700"
                >
                  Ya tienes una solicitud pendiente
                  para este destinatario.
                </p>
              )}

              {!cargandoNutricionistas &&
                !cargandoSolicitudes &&
                !errorNutricionistas &&
                !errorSolicitudes &&
                nutricionistas.length > 0 &&
                !hayDestinatariosDisponibles && (
                  <p className="text-sm text-yellow-700">
                    Todos los destinatarios disponibles
                    tienen una solicitud tuya pendiente.
                    Debes esperar a que alguna sea
                    atendida.
                  </p>
                )}

              <p className="text-xs text-content-muted">
                No puedes enviar otra solicitud al
                mismo destinatario mientras tenga
                una tuya pendiente.
              </p>
            </div>

            {/* Información del destinatario */}
            {destinatarioSeleccionado && (
              <div className="space-y-1 rounded-lg border border-gray-200 bg-gray-50 p-4">
                <p className="text-xs font-medium uppercase tracking-wider text-content-muted">
                  Destinatario seleccionado
                </p>

                <p className="font-semibold text-content">
                  {destinatarioSeleccionado.nombre}
                </p>

                <p className="text-sm text-content-muted">
                  {obtenerDescripcionNutricionista(
                    destinatarioSeleccionado
                  )}
                </p>
              </div>
            )}

            {/* Motivo de la solicitud */}
            <div className="space-y-2">
              <label
                htmlFor="descripcion"
                className="block text-sm font-medium text-content"
              >
                Motivo de la solicitud
              </label>

              <textarea
                id="descripcion"
                name="descripcion"
                value={descripcion}
                onChange={cambiarDescripcion}
                rows={6}
                maxLength={MAX_DESCRIPCION}
                disabled={enviando}
                aria-required="true"
                aria-invalid={!!errorDescripcion}
                placeholder="Explica el motivo de tu solicitud. Si corresponde, indica el menú y la fecha de la valoración que deseas revisar."
                className={`w-full resize-y rounded-lg border bg-white px-3 py-2 text-sm text-content focus:outline-none focus:ring-1 ${
                  errorDescripcion
                    ? "border-red-500 focus:ring-red-500"
                    : "border-gray-300 focus:border-health-500 focus:ring-health-500"
                }`}
              />

              <div className="flex flex-wrap items-start justify-between gap-2">
                <p className="text-xs text-content-muted">
                  Describe claramente el motivo.
                </p>

                <span
                  className={`text-xs ${
                    descripcion.length >=
                    MAX_DESCRIPCION
                      ? "text-red-600"
                      : "text-content-muted"
                  }`}
                >
                  {descripcion.length}/
                  {MAX_DESCRIPCION} caracteres
                </span>
              </div>

              <FieldError
                mensaje={errorDescripcion}
              />
            </div>

            {/* Errores generales del envío */}
            {errorEnvio && (
              <ApiError
                mensaje={errorEnvio.mensaje}
              />
            )}

            {/* Otros errores de validación */}
            {Object.entries(erroresCampos)
              .filter(
                ([campo]) =>
                  ![
                    "id_destinatario",
                    "descripcion",
                  ].includes(campo)
              )
              .map(([campo, texto]) => (
                <FieldError
                  key={campo}
                  mensaje={texto}
                />
              ))}

            {/* Avisos que requieren comprobación */}
            {aviso && (
              <div
                role="alert"
                className="space-y-3 rounded-lg border border-yellow-200 bg-yellow-50 p-4"
              >
                <p className="text-sm text-yellow-800">
                  {aviso}
                </p>

                {requiereVerificacion && (
                  <Button
                    type="button"
                    variant="outline"
                    disabled={
                      enviando ||
                      cargandoSolicitudes
                    }
                    onClick={
                      actualizarSolicitudes
                    }
                  >
                    Comprobar historial
                  </Button>
                )}
              </div>
            )}

            {/* Confirmación de envío */}
            {mensaje && (
              <div
                role="status"
                className="rounded-lg border border-green-200 bg-green-50 p-4"
              >
                <p className="text-sm font-medium text-green-700">
                  {mensaje}
                </p>

                <p className="mt-1 text-xs text-green-700">
                  Puedes consultar su estado
                  en el historial de solicitudes.
                </p>
              </div>
            )}

            {/* Botones del formulario */}
            <div className="flex flex-wrap gap-3 border-t border-gray-100 pt-4">
              <Button
                type="submit"
                variant="health"
                disabled={
                  formularioBloqueado ||
                  !hayDestinatariosDisponibles ||
                  tieneSolicitudPendiente
                }
              >
                {enviando
                  ? "Enviando solicitud..."
                  : "Enviar solicitud"}
              </Button>

              <Button
                type="button"
                variant="outline"
                disabled={
                  enviando ||
                  requiereVerificacion
                }
                onClick={() => {
                  setIdNutricionista("");
                  setDescripcion("");
                  setErroresLocales({});
                  setMensaje("");
                  setAviso("");
                  limpiarErroresEnvio();
                }}
              >
                Limpiar formulario
              </Button>
            </div>
          </form>
        </Card>
      </section>

      {/* Historial de solicitudes */}
      <section className="space-y-5">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold text-content">
              Historial de solicitudes
            </h2>

            <p className="mt-1 text-sm text-content-muted">
              Consulta las solicitudes de
              revalorización que has enviado.
            </p>
          </div>

          <Button
            variant="outline"
            disabled={
              cargandoSolicitudes ||
              enviando
            }
            onClick={actualizarSolicitudes}
          >
            Actualizar historial
          </Button>
        </header>

        {cargandoSolicitudes ? (
          <Card className="py-10 text-center">
            <p className="text-sm text-content-muted">
              Cargando solicitudes de revalorización...
            </p>
          </Card>
        ) : errorSolicitudes ? (
          <ApiError
            mensaje={errorSolicitudes.mensaje}
            onRetry={actualizarSolicitudes}
          />
        ) : solicitudes.length === 0 ? (
          <Card className="py-10 text-center">
            <p className="text-sm text-content-muted">
              Todavía no has enviado solicitudes
              de revalorización.
            </p>
          </Card>
        ) : (
          <>

            {/* Filtros del historial */}
            <Card className="space-y-4">
              <h3 className="font-semibold text-content">
                Filtros del historial
              </h3>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">

                {/* Filtro por estado */}
                <div className="space-y-1">
                  <label
                    htmlFor="filtro-estado"
                    className="block text-sm font-medium text-content"
                  >
                    Estado
                  </label>

                  <select
                    id="filtro-estado"
                    value={filtroEstado}
                    onChange={(event) =>
                      setFiltroEstado(
                        event.target.value
                      )
                    }
                    className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-content"
                  >
                    <option value="">
                      Todos los estados
                    </option>

                    <option value="pendiente">
                      Pendientes
                    </option>

                    <option value="atendida">
                      Atendidas
                    </option>
                  </select>
                </div>

                {/* Filtro por destinatario */}
                <div className="space-y-1">
                  <label
                    htmlFor="filtro-nutricionista"
                    className="block text-sm font-medium text-content"
                  >
                    Destinatario
                  </label>

                  <select
                    id="filtro-nutricionista"
                    value={filtroNutricionista}
                    onChange={(event) =>
                      setFiltroNutricionista(
                        event.target.value
                      )
                    }
                    className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-content"
                  >
                    <option value="">
                      Todos los destinatarios
                    </option>

                    {destinatariosHistorial.map(
                      (destinatario) => (
                        <option
                          key={
                            destinatario.id_usuario
                          }
                          value={String(
                            destinatario.id_usuario
                          )}
                        >
                          {destinatario.nombre}
                        </option>
                      )
                    )}
                  </select>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-content-muted">
                  {solicitudesFiltradas.length} de{" "}
                  {solicitudes.length} solicitudes
                  encontradas.
                </p>

                <Button
                  variant="outline"
                  onClick={() => {
                    setFiltroEstado("");
                    setFiltroNutricionista("");
                  }}
                >
                  Limpiar filtros
                </Button>
              </div>
            </Card>

            {/* Listado de solicitudes */}
            {solicitudesFiltradas.length === 0 ? (
              <Card className="py-10 text-center">
                <p className="text-sm text-content-muted">
                  No se encontraron solicitudes
                  para los filtros seleccionados.
                </p>
              </Card>
            ) : (
              <div className="space-y-4">
                {solicitudesFiltradas.map(
                  (solicitud) => {
                    const expandida =
                      solicitudExpandida ===
                      solicitud.id_solicitud;

                    const atendida =
                      solicitud.estado ===
                      "atendida";

                    return (
                      <Card
                        key={solicitud.id_solicitud}
                        className="space-y-4"
                      >

                        {/* Cabecera de solicitud */}
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <h3 className="text-lg font-semibold text-content">
                              Solicitud de revalorización
                              #{solicitud.id_solicitud}
                            </h3>

                            <p className="mt-1 text-sm text-content-muted">
                              Destinatario:{" "}
                              {solicitud.destinatario
                                ?.nombre ?? "—"}
                            </p>

                            <p className="mt-1 text-sm text-content-muted">
                              Enviada el{" "}
                              {formatearFecha(
                                solicitud.fecha_solicitud
                              )}
                            </p>
                          </div>

                          <EstadoSolicitud
                            estado={solicitud.estado}
                          />
                        </div>

                        {/* Información del estado */}
                        {atendida ? (
                          <p className="text-sm text-green-700">
                            Esta solicitud ya fue
                            atendida por el
                            destinatario.
                          </p>
                        ) : (
                          <p className="text-sm text-yellow-700">
                            Esperando respuesta del
                            destinatario.
                          </p>
                        )}

                        {/* Acciones */}
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <button
                            type="button"
                            aria-expanded={expandida}
                            onClick={() =>
                              setSolicitudExpandida(
                                (actual) =>
                                  actual ===
                                  solicitud.id_solicitud
                                    ? null
                                    : solicitud.id_solicitud
                              )
                            }
                            className="text-sm font-medium text-health-600 hover:text-health-700"
                          >
                            {expandida
                              ? "Ocultar detalle ▲"
                              : "Ver detalle ▼"}
                          </button>

                          {atendida &&
                            solicitud.id_valoracion != null && (
                              <Button
                                variant="outline"
                                onClick={() =>
                                  navigate(
                                    "/paciente/valoraciones"
                                  )
                                }
                              >
                                Consultar valoraciones
                              </Button>
                            )}
                        </div>

                        {/* Detalle de solicitud */}
                        {expandida && (
                          <div className="space-y-4 border-t border-gray-100 pt-4">

                            <div>
                              <p className="text-xs font-medium uppercase tracking-wider text-content-muted">
                                Motivo de la solicitud
                              </p>

                              <p className="mt-2 whitespace-pre-wrap break-words rounded-lg bg-gray-50 p-4 text-sm text-content">
                                {solicitud.descripcion ||
                                  "Sin descripción"}
                              </p>
                            </div>

                            {atendida &&
                              solicitud.id_valoracion != null && (
                                <div className="space-y-1">
                                  <p className="text-xs font-medium uppercase tracking-wider text-content-muted">
                                    Valoración resultante
                                  </p>

                                  <p className="text-sm font-medium text-health-600">
                                    Valoración #
                                    {solicitud.id_valoracion}
                                  </p>

                                  <p className="text-xs text-content-muted">
                                    Puedes consultar
                                    su puntuación y
                                    observaciones en
                                    Mis valoraciones.
                                  </p>
                                </div>
                              )}
                          </div>
                        )}
                      </Card>
                    );
                  }
                )}
              </div>
            )}
          </>
        )}
      </section>
    </section>
  );
};

// Página principal.
export const SolicitarRevalorizacion = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  if (!user?.id_usuario) {
    return (
      <Card>
        <p className="text-sm text-content-muted">
          No se encontró el usuario autenticado.
        </p>

        <Button
          className="mt-4"
          onClick={() => navigate("/paciente")}
        >
          Volver al panel
        </Button>
      </Card>
    );
  }

  return (
    <PanelRevalorizacion
      key={user.id_usuario}
      idUsuario={user.id_usuario}
    />
  );
};