import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import { obtenerResumenAdmin } from "../../services/facades/adminFacade";

import { Card } from "../../components/Card";
import { Button } from "../../components/Button";
import { Badge } from "../../components/Badge";

export const AdminHome = () => {
  const navigate = useNavigate();

  const [resumen, setResumen] = useState({
    usuarios: [],
    pacientes: [],
    nutricionistas: [],
    administradores: [],
    jefes: [],
    pacientesActivos: [],
    pacientesPendientes: [],
    alimentos: [],
    duplicados: [],
  });

  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const cargarResumen = async () => {
      try {
        setCargando(true);
        setError("");

        const datos = await obtenerResumenAdmin();

        setResumen(datos);
      } catch (error) {
        setError(
          error.response?.data?.mensaje ||
            "No se pudo cargar el panel del administrador."
        );
      } finally {
        setCargando(false);
      }
    };

    cargarResumen();
  }, []);

  const {
    usuarios,
    pacientes,
    nutricionistas,
    administradores,
    jefes,
    pacientesActivos,
    pacientesPendientes,
    alimentos,
    duplicados,
  } = resumen;

  const estadisticas = [
    {
      titulo: "Total de usuarios",
      cantidad: usuarios.length,
      descripcion: "Usuarios registrados en el sistema",
    },
    {
      titulo: "Pacientes activos",
      cantidad: pacientesActivos.length,
      descripcion: "Cuentas habilitadas",
    },
    {
      titulo: "Cuentas pendientes",
      cantidad: pacientesPendientes.length,
      descripcion: "Requieren activación",
    },
    {
      titulo: "Posibles duplicados",
      cantidad: duplicados.length,
      descripcion: "Pares de alimentos para revisar",
    },
  ];

  const distribucionUsuarios = [
    {
      titulo: "Pacientes",
      cantidad: pacientes.length,
    },
    {
      titulo: "Nutricionistas",
      cantidad: nutricionistas.length,
    },
    {
      titulo: "Administradores",
      cantidad: administradores.length,
    },
    {
      titulo: "Jefes de nutrición",
      cantidad: jefes.length,
    },
  ];

  const accesosRapidos = [
    {
      titulo: "Usuarios",
      descripcion:
        "Consulta y gestiona las cuentas registradas en el sistema.",
      informacion: `${usuarios.length} usuarios registrados`,
      boton: "Gestionar usuarios",
      ruta: "/admin/usuarios",
    },
    {
      titulo: "Duplicados de alimentos",
      descripcion:
        "Identifica posibles duplicados en el banco de alimentos.",
      informacion: `${alimentos.length} alimentos registrados`,
      boton: "Revisar duplicados",
      ruta: "/admin/alimentos",
    },
    {
      titulo: "Solicitudes",
      descripcion:
        "Consulta los pacientes pendientes de activación.",
      informacion: `${pacientesPendientes.length} cuentas pendientes`,
      boton: "Gestionar solicitudes",
      ruta: "/admin/solicitudes",
    },
    {
      titulo: "Reportes",
      descripcion:
        "Consulta los informes y estadísticas del sistema nutricional.",
      informacion: "Consultas nutricionales",
      boton: "Ver reportes",
      ruta: "/reportes",
    },
  ];

  if (cargando) {
    return (
      <Card className="p-8 text-center">
        <p className="text-content-muted">
          Cargando información del panel...
        </p>
      </Card>
    );
  }

  if (error) {
    return (
      <Card className="p-8 text-center">
        <p className="text-red-500">{error}</p>
      </Card>
    );
  }

  return (
    <section className="space-y-8">
      {/* Encabezado */}
      <header>
        <p className="text-xs font-medium uppercase tracking-wider text-content-muted">
          Panel de administración
        </p>

        <h1 className="mt-2 text-2xl font-bold text-health-700 sm:text-3xl">
          Inicio
        </h1>

        <p className="mt-2 text-sm text-content-muted">
          Gestiona las cuentas de usuario y supervisa
          la integridad del sistema nutricional.
        </p>
      </header>

      {/* Resumen general */}
      <div>
        <h2 className="mb-4 text-lg font-semibold text-health-700">
          Resumen general
        </h2>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {estadisticas.map((estadistica) => (
            <Card
              key={estadistica.titulo}
              className="space-y-3"
            >
              <p className="text-sm text-content-muted">
                {estadistica.titulo}
              </p>

              <p className="text-3xl font-bold text-health-700">
                {estadistica.cantidad}
              </p>

              <p className="text-xs text-content-muted">
                {estadistica.descripcion}
              </p>
            </Card>
          ))}
        </div>
      </div>

      {/* Distribución de usuarios */}
      <Card className="space-y-4">
        <h2 className="text-lg font-semibold text-health-700">
          Distribución de usuarios
        </h2>

        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {distribucionUsuarios.map((grupo) => (
            <div
              key={grupo.titulo}
              className="rounded-lg bg-background p-4 text-center"
            >
              <p className="text-2xl font-bold text-health-700">
                {grupo.cantidad}
              </p>

              <p className="mt-1 text-sm text-content-muted">
                {grupo.titulo}
              </p>
            </div>
          ))}
        </div>
      </Card>

      {/* Pacientes pendientes */}
      <Card className="space-y-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-semibold text-health-700">
              Pacientes pendientes de activación
            </h2>

            <p className="mt-1 text-sm text-content-muted">
              Consulta las cuentas que requieren atención.
            </p>
          </div>

          <Badge status="pendiente" />
        </div>

        {pacientesPendientes.length > 0 ? (
          <div className="divide-y divide-gray-100 border-t border-gray-100">
            {pacientesPendientes.slice(0, 5).map((paciente) => (
              <div
                key={paciente.id_usuario}
                className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <h3 className="font-medium text-content">
                    {paciente.nombre}
                  </h3>

                  <p className="mt-1 break-all text-sm text-content-muted">
                    {paciente.email || "Sin correo registrado"}
                  </p>

                  <p className="mt-1 text-xs text-content-muted">
                    Sala: {paciente.sala || "Sin asignar"}
                  </p>
                </div>

                <Badge status="pendiente" />
              </div>
            ))}
          </div>
        ) : (
          <div className="rounded-lg bg-background p-6 text-center">
            <p className="font-medium text-content">
              No hay cuentas pendientes
            </p>

            <p className="mt-1 text-sm text-content-muted">
              Todos los pacientes registrados tienen
              sus cuentas activadas.
            </p>
          </div>
        )}

        <div className="border-t border-gray-100 pt-4">
          <Button
            variant="health"
            onClick={() => navigate("/admin/solicitudes")}
          >
            Ver solicitudes
          </Button>
        </div>
      </Card>

      {/* Accesos rápidos */}
      <div>
        <h2 className="mb-4 text-lg font-semibold text-health-700">
          Gestión administrativa
        </h2>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {accesosRapidos.map((acceso) => (
            <Card
              key={acceso.ruta}
              className="space-y-3"
            >
              <h3 className="font-semibold text-content">
                {acceso.titulo}
              </h3>

              <p className="text-sm text-content-muted">
                {acceso.descripcion}
              </p>

              <p className="text-sm font-medium text-health-700">
                {acceso.informacion}
              </p>

              <Button
                variant="outline"
                onClick={() => navigate(acceso.ruta)}
              >
                {acceso.boton}
              </Button>
            </Card>
          ))}
        </div>
      </div>
    </section>
  );
};