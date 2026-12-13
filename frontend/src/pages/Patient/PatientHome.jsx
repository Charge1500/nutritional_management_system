import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../hooks/useAuth";

import {
  obtenerResumenPaciente,
} from "../../services/facades/patientFacade";

import { Card } from "../../components/Card";
import { Button } from "../../components/Button";
import { MenuCard } from "../../components/patient/MenuCard";
import { Table } from "../../components/Table";

import { formatearFecha } from "../../utils/dateUtils";

const RESUMEN_INICIAL = {
  dietas: [],
  asignaciones: [],
  valoraciones: [],
  menusEvaluados: 0,
  totalMenus: 0,
  totalDietas: 0,
};

// Tarjeta reutilizable para las estadísticas.
const ResumenCard = ({ icono, titulo, valor }) => (
  <Card className="flex items-center gap-4">
    <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-health-500/10">
      <span
        className="text-2xl text-health-500"
        aria-hidden="true"
      >
        {icono}
      </span>
    </div>

    <div>
      <p className="text-2xl font-bold text-content">
        {valor}
      </p>

      <p className="text-sm text-content-muted">
        {titulo}
      </p>
    </div>
  </Card>
);

// Mensaje reutilizable para secciones sin información.
const EstadoVacio = ({ mensaje }) => (
  <Card className="py-10 text-center">
    <p className="text-sm text-content-muted">
      {mensaje}
    </p>
  </Card>
);

export const PatientHome = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const idPaciente = user?.id_usuario;

  const [resumen, setResumen] = useState({
    ...RESUMEN_INICIAL,
  });

  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const [intentoCarga, setIntentoCarga] = useState(0);

  // Obtiene los datos reales del paciente autenticado.
  useEffect(() => {
    if (!idPaciente) return;

    let activo = true;

    const cargarResumen = async () => {
      try {
        setCargando(true);
        setError("");
        setResumen({ ...RESUMEN_INICIAL });

        const datos = await obtenerResumenPaciente(
          idPaciente
        );

        if (activo) {
          setResumen(datos);
        }
      } catch (error) {
        if (activo) {
          setError(
            error.response?.data?.mensaje ||
              "No se pudo cargar la información del paciente."
          );
        }
      } finally {
        if (activo) {
          setCargando(false);
        }
      }
    };

    cargarResumen();

    return () => {
      activo = false;
    };
  }, [idPaciente, intentoCarga]);

  const actualizarResumen = () => {
    setIntentoCarga((anterior) => anterior + 1);
  };

  // Comprueba que exista un usuario autenticado.
  if (!user) {
    return (
      <Card>
        <h1 className="text-lg font-semibold text-content">
          No se encontró el usuario
        </h1>

        <p className="mt-2 text-sm text-content-muted">
          No ha sido posible cargar la información
          del paciente.
        </p>
      </Card>
    );
  }

  const {
    dietas,
    asignaciones,
    valoraciones,
    menusEvaluados,
    totalMenus,
    totalDietas,
  } = resumen;

  const nombreCompleto = [
    user.nombre,
    user.apellidos,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <section className="mx-auto max-w-7xl space-y-8">
      {/* Cabecera */}
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="mb-2 text-sm font-medium text-health-500">
            PANEL DE PACIENTE
          </p>

          <h1 className="text-2xl font-bold tracking-tight text-content sm:text-3xl">
            ¡Bienvenido, {nombreCompleto}!
          </h1>

          <p className="mt-2 text-sm text-content-muted sm:text-base">
            {user.email}
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <Button
            variant="outline"
            disabled={cargando}
            onClick={actualizarResumen}
          >
            Actualizar
          </Button>

          <Button
            variant="health"
            onClick={() =>
              navigate("/paciente/revaloracion")
            }
          >
            Solicitar revalorización
          </Button>
        </div>
      </header>

      {/* Estado de carga */}
      {cargando ? (
        <Card className="py-12 text-center">
          <p className="text-sm text-content-muted">
            Cargando información del paciente...
          </p>
        </Card>
      ) : error ? (
        /* Estado de error */
        <Card className="space-y-4 py-10 text-center">
          <h2 className="font-semibold text-content">
            No se pudo cargar el dashboard
          </h2>

          <p role="alert" className="text-sm text-red-600">
            {error}
          </p>

          <Button
            variant="outline"
            onClick={actualizarResumen}
          >
            Reintentar
          </Button>
        </Card>
      ) : (
        <>
          {/* Resumen numérico */}
          <section
            aria-label="Resumen del paciente"
            className="grid grid-cols-1 gap-4 sm:grid-cols-3"
          >
            <ResumenCard
              icono="≡"
              titulo="Menús asignados"
              valor={totalMenus}
            />

            <ResumenCard
              icono="✓"
              titulo="Menús evaluados"
              valor={menusEvaluados}
            />

            <ResumenCard
              icono="◉"
              titulo="Dietas inscritas"
              valor={totalDietas}
            />
          </section>

          {/* Dietas inscritas */}
          <section className="space-y-5">
            <header>
              <h2 className="text-xl font-bold text-content sm:text-2xl">
                Mis dietas inscritas
              </h2>

              <p className="mt-1 text-sm text-content-muted">
                Dietas en las que estás inscrito actualmente.
              </p>
            </header>

            {dietas.length === 0 ? (
              <EstadoVacio
                mensaje="No estás inscrito en ninguna dieta."
              />
            ) : (
              <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
                {dietas.map((dieta) => (
                  <Card
                    key={dieta.id_dieta}
                    className="space-y-3"
                  >
                    <h3 className="text-lg font-semibold text-content">
                      {dieta.nombre_dieta}
                    </h3>

                    <p className="text-sm text-content">
                      Programa: {dieta.programa}
                    </p>

                    <p className="text-sm text-content-muted">
                      Estado: {dieta.estado}
                    </p>
                  </Card>
                ))}
              </div>
            )}
          </section>

          {/* Menús asignados */}
          <section className="space-y-5">
            <header className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-bold text-content sm:text-2xl">
                  Mis menús asignados
                </h2>

                <p className="mt-1 text-sm text-content-muted">
                  Consulta y registra el consumo
                  individual de tus alimentos.
                </p>
              </div>

              <Button
                variant="outline"
                onClick={() =>
                  navigate("/paciente/menus")
                }
              >
                Ver todos los menús
              </Button>
            </header>

            {asignaciones.length === 0 ? (
              <EstadoVacio
                mensaje="Todavía no tienes menús asignados."
              />
            ) : (
              <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
                {asignaciones
                  .slice(0, 3)
                  .map((asignacion) => (
                    <MenuCard
                      key={asignacion.id_menu_asignado}
                      asignacion={asignacion}
                      alimentos={asignacion.alimentos}
                      consumos={asignacion.consumos}
                    />
                  ))}
              </div>
            )}
          </section>

          {/* Valoraciones recientes */}
          <section className="space-y-5">
            <header className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-bold text-content sm:text-2xl">
                  Mis valoraciones recientes
                </h2>

                <p className="mt-1 text-sm text-content-muted">
                  Últimas diez valoraciones nutricionales
                  recibidas.
                </p>
              </div>

              <Button
                variant="outline"
                onClick={() =>
                  navigate("/paciente/valoraciones")
                }
              >
                Ver todas las valoraciones
              </Button>
            </header>

            {valoraciones.length === 0 ? (
              <EstadoVacio
                mensaje="Aún no tienes valoraciones registradas."
              />
            ) : (
              <Table
                headers={[
                  "Fecha",
                  "Nutricionista",
                  "Menú",
                  "Dieta",
                  "Puntuación",
                  "Tipo",
                  "Observaciones",
                ]}
              >
                {valoraciones.map((valoracion) => (
                  <tr
                    key={valoracion.id_valoracion}
                    className="hover:bg-gray-50"
                  >
                    <td className="whitespace-nowrap px-6 py-4 text-content">
                      {formatearFecha(valoracion.fecha)}
                    </td>

                    <td className="whitespace-nowrap px-6 py-4 text-content">
                      {valoracion.nutricionista?.nombre ??
                        "—"}
                    </td>

                    <td className="whitespace-nowrap px-6 py-4 text-content">
                      {valoracion.menu?.nombre_menu ??
                        "—"}
                    </td>

                    <td className="whitespace-nowrap px-6 py-4 text-content">
                      {valoracion.dieta?.nombre_dieta ??
                        "—"}
                    </td>

                    <td className="whitespace-nowrap px-6 py-4 font-semibold text-health-700">
                      {valoracion.puntuacion}/100
                    </td>

                    <td className="whitespace-nowrap px-6 py-4 text-content">
                      {valoracion.tipo ===
                      "revalorizacion"
                        ? "Revalorización"
                        : "Ordinaria"}
                    </td>

                    <td className="min-w-48 px-6 py-4 text-content-muted">
                      {valoracion.observaciones ||
                        "Sin observaciones"}
                    </td>
                  </tr>
                ))}
              </Table>
            )}
          </section>
        </>
      )}
    </section>
  );
};