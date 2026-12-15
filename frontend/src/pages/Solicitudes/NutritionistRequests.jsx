import { useCallback, useEffect, useMemo, useState } from "react";

import { useAuth } from "../../hooks/useAuth"; 
import { obtenerSolicitudes,atenderSolicitud } from "../../services/solicitudService"; 

import { SolicitudCard } from "../../components/solicitudes/SolicitudCard";
import { Card } from "../../components/Card";

export const NutritionistRequests = () => {
 const { user } = useAuth();
  const userId  = user.id_usuario;
  console.log(userId)

  const [solicitudes, setSolicitudes] = useState([]);
  const [pestanaActiva, setPestanaActiva] = useState("recibidas");
  const [filtroEstado, setFiltroEstado] = useState("todos");

  const [cargando, setCargando] = useState(true);
  const [solicitudAtendiendo, setSolicitudAtendiendo] = useState(null);
  const [error, setError] = useState("");
  const [mensajeExito, setMensajeExito] = useState("");

 
   
  // Carga las solicitudes del usuario autenticado.
  const cargarSolicitudes = useCallback(async () => {
    try {
      setCargando(true);
      setError("");

      const datos = await obtenerSolicitudes();
     


      setSolicitudes(Array.isArray(datos) ? datos : []);
    } catch (error) {
      setError(
        error.response?.data?.mensaje ||
        error.response?.data?.detail ||
        "No se pudieron cargar las solicitudes."
      );
    } finally {
      setCargando(false);
    }
  }, []);
 

  useEffect(() => {
    let componenteActivo = true;

    const cargar = async () => {
      try {
        const datos = await obtenerSolicitudes();

        if (componenteActivo) {
          setSolicitudes(Array.isArray(datos) ? datos : []);
          setError("");
        }
      } catch (error) {
        if (componenteActivo) {
          setError(
            error.response?.data?.mensaje ||
            error.response?.data?.detail ||
            "No se pudieron cargar las solicitudes."
          );
        }
      } finally {
        if (componenteActivo) {
          setCargando(false);
        }
      }
    };

    cargar();

    return () => {
      componenteActivo = false;
    };
  }, []);

  // Separa las solicitudes recibidas y enviadas.
  const solicitudesFiltradas = useMemo(() => {
    if (!userId) return [];

    return solicitudes.filter((solicitud) => {
      const esRecibida =
        Number(solicitud.destinatario?.id_usuario) === Number(userId);

      const esEnviada =
        Number(solicitud.remitente?.id_usuario) === Number(userId);

      const coincidePestana =
        pestanaActiva === "recibidas"
          ? esRecibida
          : esEnviada;

      const coincideEstado =
        filtroEstado === "todos" ||
        solicitud.estado === filtroEstado;

      return coincidePestana && coincideEstado;
    });
  }, [solicitudes, userId, pestanaActiva, filtroEstado]);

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
        error.response?.data?.mensaje ||
        error.response?.data?.detail ||
        "No se pudo atender la solicitud."
      );
    } finally {
      setSolicitudAtendiendo(null);
    }
  };

  const solicitudesRecibidas = solicitudes.filter(
    (solicitud) =>
      Number(solicitud.destinatario?.id_usuario) === Number(userId)
  );


  const solicitudesEnviadas = solicitudes.filter(
    (solicitud) =>
      Number(solicitud.remitente?.id_usuario) === Number(userId)
  );
   

  const pendientes = solicitudesRecibidas.filter(
    (solicitud) => solicitud.estado === "pendiente"
  ).length;

  return (
    <div className="space-y-6">
      {/* Encabezado */}
      <div>
        <h1 className="text-2xl font-bold text-content">
          Solicitudes
        </h1>

        <p className="mt-1 text-sm text-gray-500">
          Gestiona las solicitudes recibidas y consulta las que has enviado.
        </p>
      </div>

      {/* Resumen */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card>
          <p className="text-sm text-gray-500">Recibidas</p>
          <p className="mt-1 text-2xl font-bold text-content">
            {solicitudesRecibidas.length}
          </p>
        </Card>

        <Card>
          <p className="text-sm text-gray-500">Pendientes de atención</p>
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
              onAtender={handleAtenderSolicitud}
              atendiendo={solicitudAtendiendo === solicitud.id_solicitud}
            />
          ))}
        </div>
      )}
    </div>
  );
};

export default NutritionistRequests;