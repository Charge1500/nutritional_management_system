
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import {
  obtenerResumenJefeNutricion,
} from "../../services/facades/nutritionistBossFecade";

import { useApiError } from "../../hooks/useApiError";

import { Card } from "../../components/Card";
import { Button } from "../../components/Button";
import { Badge } from "../../components/Badge";
import ApiError from "../../components/ApiError";

import { formatearFecha } from "../../utils/dateUtils";

export const NutritionistBossHome = () => {
  const navigate = useNavigate();

  const [resumen, setResumen] = useState({
    menus: [],
    dietas: [],
    grupos: [],
    alimentos: [],
    pendientes: [],
    aprobados: [],
    rechazados: [],
  });

  const [cargando, setCargando] = useState(true);
  const [intentoCarga, setIntentoCarga] = useState(0);

  const {
    error,
    manejarError,
    limpiarErrores,
  } = useApiError();

  // Obtener el resumen general del jefe de nutrición.
  useEffect(() => {
    let componenteActivo = true;

    const cargarResumen = async () => {
      try {
        setCargando(true);
        limpiarErrores();

        const datos = await obtenerResumenJefeNutricion();

        if (!componenteActivo) return;

        setResumen(datos);
      } catch (err) {
        if (!componenteActivo) return;

        manejarError(err);
      } finally {
        if (componenteActivo) {
          setCargando(false);
        }
      }
    };

    cargarResumen();

    return () => {
      componenteActivo = false;
    };
  }, [intentoCarga, manejarError, limpiarErrores]);

  const {
    menus,
    dietas,
    grupos,
    alimentos,
    pendientes,
    aprobados,
    rechazados,
  } = resumen;

  const estadisticas = [
    {
      titulo: "Total de menús",
      cantidad: menus.length,
      descripcion: "Menús registrados",
    },
    {
      titulo: "Pendientes",
      cantidad: pendientes.length,
      descripcion: "Requieren revisión",
    },
    {
      titulo: "Aprobados",
      cantidad: aprobados.length,
      descripcion: "Menús validados",
    },
    {
      titulo: "Rechazados",
      cantidad: rechazados.length,
      descripcion: "Necesitan correcciones",
    },
  ];

  // Estado de carga.
  if (cargando) {
    return (
      <Card className="p-8 text-center">
        <p className="text-content-muted">
          Cargando información del panel...
        </p>
      </Card>
    );
  }

  // Error al obtener el resumen.
  if (error) {
    return (
      <Card className="space-y-4 p-8">
        <div>
          <h2 className="text-lg font-semibold text-content">
            No se pudo cargar el panel
          </h2>

          <p className="mt-1 text-sm text-content-muted">
            Ocurrió un problema al obtener la información general.
          </p>
        </div>

        <ApiError
          mensaje={error.mensaje}
          onRetry={() =>
            setIntentoCarga((actual) => actual + 1)
          }
        />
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
          Gestiona los menús nutricionales y supervisa
          su proceso de validación.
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

      {/* Menús pendientes */}
    
<Card className="space-y-5">
  {/* Encabezado */}
  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
    <div>
      <h2 className="text-lg font-semibold text-health-700">
        Menús pendientes de aprobación
      </h2>
      <p className="mt-1 text-sm text-content-muted">
        Revisa y aprueba los menús enviados por los nutricionistas.
      </p>
    </div>

    <span className="inline-flex w-fit items-center gap-2 rounded-full bg-amber-50 px-3 py-1.5 text-sm font-medium text-amber-700">
      <span className="h-2 w-2 rounded-full bg-amber-500" />
      {pendientes.length} pendientes
    </span>
  </div>

  {/* Contenido */}
  {pendientes.length > 0 ? (
    <div className="space-y-3">
      {pendientes.map((menu) => (
        <div
          key={menu.id_menu}
          className="group flex flex-col gap-4 rounded-xl border border-gray-100 bg-surface p-4 transition-all hover:border-health-200 hover:shadow-sm sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex min-w-0 items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-health-50 text-health-700">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                className="h-5 w-5"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth="1.7"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"
                />
              </svg>
            </div>

            <div className="min-w-0">
              <h3 className="truncate font-semibold text-content">
                {menu.nombre_menu}
              </h3>

              <p className="mt-1 text-sm text-content-muted">
                {menu.creador?.nombre || "Nutricionista no especificado"}
              </p>

              <p className="mt-1 text-xs text-content-muted">
                Creado el{" "}
                {formatearFecha(menu.fecha_creacion) ||
                  "Fecha no disponible"}
              </p>
            </div>
             <Badge status={menu.estado_menu} />
          </div>

          <div className="flex shrink-0 items-center justify-between gap-3 sm:justify-end">
           

            <Button
              variant="health"
              onClick={() =>
                navigate(`/nutricionista/menus/${menu.id_menu}`)
              }
            >
              Revisar
            </Button>
          </div>
        </div>
      ))}
    </div>
  ) : (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-gray-200 py-10 text-center">
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-green-50 text-green-600">
        <span className="text-xl">✓</span>
      </div>

      <p className="font-medium text-content">
        No hay menús pendientes
      </p>
      <p className="mt-1 text-sm text-content-muted">
        Todos los menús enviados han sido revisados.
      </p>
    </div>
  )}
</Card>


      {/* Accesos rápidos */}
      <div>
        <h2 className="mb-4 text-lg font-semibold text-health-700">
          Gestión nutricional
        </h2>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">

          {/* Dietas */}
          <Card className="space-y-3">
            <h3 className="font-semibold text-content">
              Dietas
            </h3>

            <p className="text-sm text-content-muted">
              Consulta las dietas registradas y administra
              sus restricciones.
            </p>

            <p className="text-sm font-medium text-health-700">
              {dietas.length} dietas registradas
            </p>

            <Button
              variant="outline"
              onClick={() => navigate("/jefe/dietas")}
            >
              Gestionar dietas
            </Button>
          </Card>

          {/* Grupos nutricionales */}
          <Card className="space-y-3">
            <h3 className="font-semibold text-content">
              Grupos nutricionales
            </h3>

            <p className="text-sm text-content-muted">
              Organiza los grupos nutricionales utilizados
              en alimentos y dietas.
            </p>

            <p className="text-sm font-medium text-health-700">
              {grupos.length} grupos nutricionales registrados
            </p>

            <Button
              variant="outline"
              onClick={() => navigate("/jefe/grupos")}
            >
              Gestionar grupos
            </Button>
          </Card>

          {/* Alimentos */}
          <Card className="space-y-3">
            <h3 className="font-semibold text-content">
              Alimentos
            </h3>

            <p className="text-sm text-content-muted">
              Revisa los alimentos registrados.
            </p>

            <p className="text-sm font-medium text-health-700">
              {alimentos.length} alimentos registrados
            </p>

            <Button
              variant="outline"
              onClick={() =>
                navigate("/nutricionista/alimentos")
              }
            >
              Gestionar alimentos
            </Button>
          </Card>
        </div>
      </div>
    </section>
  );
};
