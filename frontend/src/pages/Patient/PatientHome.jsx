
import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../hooks/useAuth";

import {
  obtenerMenusAsignados,
  obtenerDietasInscritas,
  obtenerValoracionesDePaciente,
  obtenerAlimentosDeMenu,
  obtenerConsumosDePaciente,
} from "../../services/menuService";

import { Card } from "../../components/Card";
import { Button } from "../../components/Button";
import { MenuCard } from "../../components/patient/MenuCard";

export const PatientHome = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  // Estados para las dietas obtenidas desde el backend.
  const [dietas, setDietas] = useState([]);
  const [cargandoDietas, setCargandoDietas] = useState(true);
  const [errorDietas, setErrorDietas] = useState(null);

  const idPaciente = user?.id_usuario;

  // Cargamos las dietas inscritas del paciente desde FastAPI.
  useEffect(() => {
    if (!idPaciente) return;

    let activo = true;

    const cargarDietas = async () => {
      setCargandoDietas(true);
      setErrorDietas(null);
      setDietas([]);

      try {
        const datos = await obtenerDietasInscritas(idPaciente);

        if (activo) {
          setDietas(datos);
        }
      } catch (error) {
        if (activo) {
          setErrorDietas(
            "No se pudieron cargar las dietas inscritas."
          );
        }
      } finally {
        if (activo) {
          setCargandoDietas(false);
        }
      }
    };

    cargarDietas();

    return () => {
      activo = false;
    };
  }, [idPaciente]);

  // Si no hay usuario, mostramos un aviso.
  if (!user) {
    return (
      <Card>
        <h1 className="text-lg font-semibold text-content">
          No se encontró el usuario
        </h1>

        <p className="mt-2 text-sm text-content-muted">
          No ha sido posible cargar la información del paciente.
        </p>
      </Card>
    );
  }

  // Los menús, consumos y valoraciones mantienen temporalmente
  // los datos simulados.
  const menus = obtenerMenusAsignados(user.id_usuario);

  const valoraciones = obtenerValoracionesDePaciente(
    user.id_usuario
  );

  // Recuperamos los consumos individuales del paciente.
  const consumos = obtenerConsumosDePaciente(
    user.id_usuario
  );

  // Calculamos cuántos menús tienen todos sus alimentos evaluados.
  const menusEvaluados = menus.filter((asignacion) => {
    if (!asignacion.menu) return false;

    const alimentos = obtenerAlimentosDeMenu(
      asignacion.menu.id_menu
    );

    if (alimentos.length === 0) return false;

    const consumosAsignacion = consumos.filter(
      (consumo) =>
        Number(consumo.id_menu_asignado) ===
        Number(asignacion.id_asignacion)
    );

    return alimentos.every((alimento) =>
      consumosAsignacion.some(
        (consumo) =>
          Number(consumo.id_alimento) ===
            Number(alimento.id_alimento) &&
          ["aceptado", "rechazado"].includes(
            consumo.resultado
          )
      )
    );
  }).length;

  // Nombre completo del paciente.
  const nombreCompleto = [user.nombre, user.apellidos]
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

        <Button
          variant="health"
          onClick={() => navigate("/paciente/revaloracion")}
        >
          Solicitar revalorización
        </Button>
      </header>

      {/* Resumen numérico */}
      <section
        aria-label="Resumen del paciente"
        className="grid grid-cols-1 gap-4 sm:grid-cols-3"
      >
        <Card className="flex items-center gap-4">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-health-500/10">
            <span
              className="text-2xl text-health-500"
              aria-hidden="true"
            >
              ≡
            </span>
          </div>

          <div>
            <p className="text-2xl font-bold text-content">
              {menus.length}
            </p>

            <p className="text-sm text-content-muted">
              Menús asignados
            </p>
          </div>
        </Card>

        <Card className="flex items-center gap-4">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-health-500/10">
            <span
              className="text-2xl text-health-500"
              aria-hidden="true"
            >
              ✓
            </span>
          </div>

          <div>
            <p className="text-2xl font-bold text-content">
              {menusEvaluados}
            </p>

            <p className="text-sm text-content-muted">
              Menús evaluados
            </p>
          </div>
        </Card>

        <Card className="flex items-center gap-4">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-health-500/10">
            <span
              className="text-2xl text-health-500"
              aria-hidden="true"
            >
              ◉
            </span>
          </div>

          <div>
            <p className="text-2xl font-bold text-content">
              {cargandoDietas || errorDietas
                ? "—"
                : dietas.length}
            </p>

            <p className="text-sm text-content-muted">
              Dietas inscritas
            </p>
          </div>
        </Card>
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

        {cargandoDietas ? (
          <Card className="py-10 text-center">
            <p className="text-sm text-content-muted">
              Cargando dietas inscritas...
            </p>
          </Card>
        ) : errorDietas ? (
          <Card className="py-10 text-center">
            <p className="text-sm text-red-600">
              {errorDietas}
            </p>
          </Card>
        ) : dietas.length === 0 ? (
          <Card className="py-10 text-center">
            <p className="text-sm text-content-muted">
              No estás inscrito en ninguna dieta.
            </p>
          </Card>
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
        <header>
          <h2 className="text-xl font-bold text-content sm:text-2xl">
            Mis menús asignados
          </h2>

          <p className="mt-1 text-sm text-content-muted">
            Consulta y registra el consumo individual de tus alimentos.
          </p>
        </header>

        {menus.length === 0 ? (
          <Card className="py-10 text-center">
            <p className="text-sm text-content-muted">
              Todavía no tienes menús asignados.
            </p>
          </Card>
        ) : (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
            {menus.map((asignacion) => {
              const alimentos = asignacion.menu
                ? obtenerAlimentosDeMenu(
                    asignacion.menu.id_menu
                  )
                : [];

              const consumosAsignacion = consumos.filter(
                (consumo) =>
                  Number(consumo.id_menu_asignado) ===
                  Number(asignacion.id_asignacion)
              );

              return (
                <MenuCard
                  key={asignacion.id_asignacion}
                  asignacion={asignacion}
                  alimentos={alimentos}
                  consumos={consumosAsignacion}
                />
              );
            })}
          </div>
        )}
      </section>

      {/* Valoraciones recibidas */}
      <section className="space-y-5">
        <header>
          <h2 className="text-xl font-bold text-content sm:text-2xl">
            Mis valoraciones
          </h2>

          <p className="mt-1 text-sm text-content-muted">
            Historial de valoraciones nutricionales recibidas.
          </p>
        </header>

        {valoraciones.length === 0 ? (
          <Card className="py-10 text-center">
            <p className="text-sm text-content-muted">
              Aún no tienes valoraciones registradas.
            </p>
          </Card>
        ) : (
          <Card className="overflow-hidden p-0">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 text-left text-xs uppercase tracking-wider text-content-muted">
                <tr>
                  <th className="px-4 py-3">Fecha</th>
                  <th className="px-4 py-3">Nutricionista</th>
                  <th className="px-4 py-3">Peso</th>
                  <th className="px-4 py-3">Altura</th>
                  <th className="px-4 py-3">Observaciones</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-gray-100">
                {valoraciones.map((valoracion) => (
                  <tr key={valoracion.id_valoracion}>
                    <td className="px-4 py-3 text-content">
                      {valoracion.fecha_valoracion}
                    </td>

                    <td className="px-4 py-3 text-content-muted">
                      {valoracion.nutricionista
                        ? `${valoracion.nutricionista.nombre} ${valoracion.nutricionista.apellidos}`
                        : "—"}
                    </td>

                    <td className="px-4 py-3 text-content">
                      {valoracion.peso} kg
                    </td>

                    <td className="px-4 py-3 text-content">
                      {valoracion.altura} m
                    </td>

                    <td className="px-4 py-3 text-content-muted">
                      {valoracion.observaciones || "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        )}
      </section>

    </section>
  );
};
