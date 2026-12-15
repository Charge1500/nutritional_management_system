
import { useCallback, useEffect, useMemo, useState } from "react";

import { useAuth } from "../../hooks/useAuth";

import {
  obtenerSolicitudes,
  atenderSolicitud,
  crearSolicitudNutricionista,
} from "../../services/solicitudService";

import { obtenerNutricionistas } from "../../services/userService";

import { SolicitudCard } from "../../components/solicitudes/SolicitudCard";
import { SolicitudNutricionistaForm } from "../../components/solicitudes/SolicitudNutricionistaForm ";
import { Card } from "../../components/Card";

export const NutritionistRequests = () => {
  const { user } = useAuth();
  const userId = user?.id_usuario;

  // Datos.
  const [solicitudes, setSolicitudes] = useState([]);
  const [destinatarios, setDestinatarios] = useState([]);

  // Pestañas y filtros.
  const [pestanaActiva, setPestanaActiva] = useState("recibidas");
  const [filtroEstado, setFiltroEstado] = useState("todos");

  // Estados de carga.
  const [cargando, setCargando] = useState(true);
  const [cargandoDestinatarios, setCargandoDestinatarios] = useState(true);
  const [solicitudAtendiendo, setSolicitudAtendiendo] = useState(null);
  const [enviandoSolicitud, setEnviandoSolicitud] = useState(false);

  // Visibilidad del formulario.
  const [mostrarFormulario, setMostrarFormulario] = useState(false);

  // Mensajes.
  const [error, setError] = useState("");
  const [errorFormulario, setErrorFormulario] = useState("");
  const [mensajeExito, setMensajeExito] = useState("");

  // Obtiene el mensaje de error devuelto por el backend.
  const obtenerMensajeError = (
    error,
    mensajePredeterminado
  ) =>
    error.response?.data?.mensaje ||
    error.response?.data?.detail ||
    mensajePredeterminado;

  // Carga las solicitudes del usuario autenticado.
  const cargarSolicitudes = useCallback(async (estaActivo = () => true) => {
    try {
      if (estaActivo()) {
        setCargando(true);
        setError("");
      }

      const datos = await obtenerSolicitudes();

      if (estaActivo()) {
        setSolicitudes(Array.isArray(datos) ? datos : []);
      }
    } catch (error) {
      if (estaActivo()) {
        setError(
          obtenerMensajeError(
            error,
            "No se pudieron cargar las solicitudes."
          )
        );
      }
    } finally {
      if (estaActivo()) {
        setCargando(false);
      }
    }
  }, []);

  // Carga las solicitudes y los destinatarios disponibles.
  useEffect(() => {
    let componenteActivo = true;

    const cargarDatos = async () => {
      await cargarSolicitudes(() => componenteActivo);
    };

    const cargarDestinatarios = async () => {
      try {
        setCargandoDestinatarios(true);

        const datos = await obtenerNutricionistas();

        if (componenteActivo) {
          // Excluye al usuario autenticado de los destinatarios.
          const disponibles = Array.isArray(datos)
            ? datos.filter(
                (usuario) =>
                  Number(usuario.id_usuario) !== Number(userId)
              )
            : [];

          setDestinatarios(disponibles);
        }
      } catch (error) {
        if (componenteActivo) {
          setErrorFormulario(
            obtenerMensajeError(
              error,
              "No se pudieron cargar los destinatarios."
            )
          );
        }
      } finally {
        if (componenteActivo) {
          setCargandoDestinatarios(false);
        }
      }
    };

    cargarDatos();
    cargarDestinatarios();

    return () => {
      componenteActivo = false;
    };
  }, [cargarSolicitudes, userId]);

  // Separa las solicitudes recibidas y enviadas.
  const solicitudesRecibidas = useMemo(
    () =>
      solicitudes.filter(
        (solicitud) =>
          Number(solicitud.destinatario?.id_usuario) === Number(userId)
      ),
    [solicitudes, userId]
  );

  const solicitudesEnviadas = useMemo(
    () =>
      solicitudes.filter(
        (solicitud) =>
          Number(solicitud.remitente?.id_usuario) === Number(userId)
      ),
    [solicitudes, userId]
  );

  // Aplica los filtros de pestaña y estado.
  const solicitudesFiltradas = useMemo(() => {
    const base =
      pestanaActiva === "recibidas"
        ? solicitudesRecibidas
        : solicitudesEnviadas;

    return base.filter(
      (solicitud) =>
        filtroEstado === "todos" ||
        solicitud.estado === filtroEstado
    );
  }, [
    solicitudesRecibidas,
    solicitudesEnviadas,
    pestanaActiva,
    filtroEstado,
  ]);

  // Atiende una solicitud entre nutricionistas.
  const handleAtenderSolicitud = async (idSolicitud) => {
    try {
      setSolicitudAtendiendo(idSolicitud);
      setError("");
      setMensajeExito("");

      await atenderSolicitud(idSolicitud);

      setMensajeExito("La solicitud se atendió correctamente.");

      await cargarSolicitudes();
    } catch (error) {
      setError(
        obtenerMensajeError(
          error,
          "No se pudo atender la solicitud."
        )
      );
    } finally {
      setSolicitudAtendiendo(null);
    }
  };

  // Crea una solicitud de menú o alimento.
  const handleCrearSolicitud = async (datosSolicitud) => {
    try {
      setEnviandoSolicitud(true);
      setErrorFormulario("");
      setMensajeExito("");
      setError("");

      await crearSolicitudNutricionista(
        datosSolicitud.id_destinatario,
        datosSolicitud.tipo,
        datosSolicitud.descripcion
      );

      // Cierra el formulario y muestra las solicitudes enviadas.
      setMostrarFormulario(false);
      setPestanaActiva("enviadas");
      setFiltroEstado("todos");

      setMensajeExito("La solicitud se envió correctamente.");

      // Actualiza el listado.
      await cargarSolicitudes();
    } catch (error) {
      setErrorFormulario(
        obtenerMensajeError(
          error,
          "No se pudo enviar la solicitud."
        )
      );
    } finally {
      setEnviandoSolicitud(false);
    }
  };

  // Abre o cierra el formulario.
  const handleMostrarFormulario = () => {
    setMostrarFormulario((prev) => !prev);
    setErrorFormulario("");
    setMensajeExito("");
  };

  const pendientes = solicitudesRecibidas.filter(
    (solicitud) => solicitud.estado === "pendiente"
  ).length;

  return (
    <div className="space-y-6">
      {/* Encabezado */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-content">
            Solicitudes
          </h1>

          <p className="mt-1 text-sm text-gray-500">
            Gestiona las solicitudes recibidas y consulta las que has enviado.
          </p>
        </div>

        <button
          type="button"
          onClick={handleMostrarFormulario}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-health-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-health-700"
        >
          <span className="text-lg leading-none">
            {mostrarFormulario ? "−" : "+"}
          </span>
          {mostrarFormulario ? "Cerrar formulario" : "Nueva solicitud"}
        </button>
      </div>

      {/* Formulario de nueva solicitud */}
      {mostrarFormulario && (
        <SolicitudNutricionistaForm
          destinatarios={destinatarios}
          onSubmit={handleCrearSolicitud}
          onCancel={handleMostrarFormulario}
          cargando={enviandoSolicitud || cargandoDestinatarios}
          error={errorFormulario}
        />
      )}

      {/* Resumen */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card>
          <p className="text-sm text-gray-500">Recibidas</p>
          <p className="mt-1 text-2xl font-bold text-content">
            {solicitudesRecibidas.length}
          </p>
        </Card>

        <Card>
          <p className="text-sm text-gray-500">
            Pendientes de atención
          </p>
          <p className="mt-1 text-2xl font-bold text-amber-600">
            {pendientes}
          </p>
        </Card>

        <Card>
          <p className="text-sm text-gray-500">Enviadas</p>
          <p className="mt-1 text-2xl font-bold text-content">
            {solicitudesEnviadas.length}
          </p>
        </Card>
      </div>

      {/* Mensajes */}
      {error && (
        <div className="rounded-lg bg-red-50 p-3 text-sm text-red-600">
          {error}
        </div>
      )}

      {mensajeExito && (
        <div className="rounded-lg bg-green-50 p-3 text-sm text-green-700">
          {mensajeExito}
        </div>
      )}

      {/* Pestañas y filtros */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setPestanaActiva("recibidas")}
            className={`rounded-lg px-4 py-2 text-sm font-medium transition ${
              pestanaActiva === "recibidas"
                ? "bg-health-600 text-white"
                : "bg-surface text-gray-600 hover:bg-gray-100"
            }`}
          >
            Recibidas ({solicitudesRecibidas.length})
          </button>

          <button
            type="button"
            onClick={() => setPestanaActiva("enviadas")}
            className={`rounded-lg px-4 py-2 text-sm font-medium transition ${
              pestanaActiva === "enviadas"
                ? "bg-health-600 text-white"
                : "bg-surface text-gray-600 hover:bg-gray-100"
            }`}
          >
            Enviadas ({solicitudesEnviadas.length})
          </button>
        </div>

        <select
          value={filtroEstado}
          onChange={(e) => setFiltroEstado(e.target.value)}
          className="rounded-lg border border-gray-300 bg-surface px-3 py-2 text-sm text-content focus:border-health-500 focus:outline-none"
        >
          <option value="todos">Todos los estados</option>
          <option value="pendiente">Pendientes</option>
          <option value="atendida">Atendidas</option>
          <option value="rechazada">Rechazadas</option>
        </select>
      </div>

      {/* Listado */}
      {cargando ? (
        <div className="py-12 text-center text-sm text-gray-500">
          Cargando solicitudes...
        </div>
      ) : solicitudesFiltradas.length === 0 ? (
        <Card>
          <div className="py-8 text-center">
            <p className="font-medium text-content">
              No hay solicitudes para mostrar.
            </p>

            <p className="mt-1 text-sm text-gray-500">
              {pestanaActiva === "recibidas"
                ? "Cuando recibas solicitudes, aparecerán aquí."
                : "Las solicitudes que envíes aparecerán aquí."}
            </p>
          </div>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {solicitudesFiltradas.map((solicitud) => (
            <SolicitudCard
              key={solicitud.id_solicitud}
              solicitud={solicitud}
              usuarioId={userId}
              esRecibida={pestanaActiva === "recibidas"}
              onAtender={handleAtenderSolicitud}
              atendiendo={
                solicitudAtendiendo === solicitud.id_solicitud
              }
            />
          ))}
        </div>
      )}
    </div>
  );
};

export default NutritionistRequests;
