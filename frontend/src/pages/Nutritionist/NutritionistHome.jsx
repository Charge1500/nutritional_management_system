
import { useEffect, useState } from "react";

import { obtenerDietasAutorizadas } from "../../services/dietService";

import { DietCard } from "../../components/nutritionist/DietCard";
import { Card } from "../../components/Card";
import { useAuth } from "../../hooks/useAuth";

export const NutritionistHome = () => {
  const { user } = useAuth();

  // Estado donde guardamos las dietas que devuelve el backend.
  const [dietasAutorizadas, setDietasAutorizadas] = useState([]);

  // Indica si estamos esperando la respuesta de la API.
  const [cargando, setCargando] = useState(true);

  // Guarda el mensaje de error si falla la petición.
  const [error, setError] = useState("");

  // Permite volver a ejecutar la petición cuando sea necesario.
  const [recargar, setRecargar] = useState(0);

  useEffect(() => {
    const cargarDietas = async () => {
      try {
        setCargando(true);
        setError("");

        const dietas = await obtenerDietasAutorizadas();

        setDietasAutorizadas(dietas);
      } catch (error) {
        console.error("Error al cargar las dietas autorizadas:", error);

        setError(
          error.response?.data?.detail ||
          "No fue posible cargar las dietas autorizadas."
        );
      } finally {
        setCargando(false);
      }
    };

    cargarDietas();
  }, [recargar]);

  // Vuelve a solicitar las dietas al backend.
  const volverACargar = () => {
    setRecargar((valor) => valor + 1);
  };

  return (
    <section className="mx-auto max-w-7xl space-y-8">

      {/* Cabecera de bienvenida. */}
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="mb-2 text-sm font-medium text-health-500">
            PANEL DE NUTRICIONISTA
          </p>

          <h1 className="text-2xl font-bold tracking-tight text-content sm:text-3xl">
            ¡Bienvenida, {user?.nombre || "nutricionista"}!
          </h1>

          {user?.especialidad && (
            <p className="mt-2 text-sm text-content-muted sm:text-base">
              Especialidad: {user.especialidad}
            </p>
          )}
        </div>
      </header>

      {/* Resumen de las dietas autorizadas. */}
      <section aria-label="Resumen de dietas">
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
              {cargando ? "..." : dietasAutorizadas.length}
            </p>

            <p className="text-sm text-content-muted">
              Dietas autorizadas
            </p>
          </div>
        </Card>
      </section>

      {/* Listado de dietas autorizadas. */}
      <section className="space-y-5">
        <header>
          <h2 className="text-xl font-bold text-content sm:text-2xl">
            Mis dietas autorizadas
          </h2>

          <p className="mt-1 text-sm text-content-muted">
            Consulta y revisa las dietas asociadas a tu perfil.
          </p>
        </header>

        {/* Estado de carga. */}
        {cargando ? (
          <Card className="py-10 text-center">
            <p className="text-sm text-content-muted">
              Cargando dietas autorizadas...
            </p>
          </Card>

        ) : error ? (
          // Estado de error.
          <Card className="space-y-4 py-10 text-center">
            <h3 className="font-semibold text-content">
              No se pudieron cargar las dietas
            </h3>

            <p className="text-sm text-content-muted">
              {error}
            </p>

            <button
              type="button"
              onClick={volverACargar}
              className="mx-auto rounded-lg bg-health-500 px-4 py-2 text-sm font-medium text-white"
            >
              Intentar nuevamente
            </button>
          </Card>

        ) : dietasAutorizadas.length === 0 ? (
          // Estado vacío.
          <Card className="py-10 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-health-500/10">
              <span
                className="text-2xl text-health-500"
                aria-hidden="true"
              >
                ≡
              </span>
            </div>

            <h3 className="mt-4 font-semibold text-content">
              Todavía no tienes dietas autorizadas
            </h3>

            <p className="mx-auto mt-2 max-w-md text-sm text-content-muted">
              Cuando tengas dietas autorizadas, aparecerán aquí para que
              puedas consultar su información.
            </p>
          </Card>

        ) : (
          // Mostramos una tarjeta por cada dieta recibida.
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
            {dietasAutorizadas.map((dieta) => (
              <DietCard
                key={dieta.id_dieta}
                diet={dieta}
              />
            ))}
          </div>
        )}
      </section>
    </section>
  );
};
