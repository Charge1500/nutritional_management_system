
import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";

import { obtenerTodasLasDietas } from "../../services/dietService";
import { useApiError } from "../../hooks/useApiError";

import { DietCard } from "../../components/nutritionist/DietCard";
import { Button } from "../../components/Button";
import { Card } from "../../components/Card";
import ApiError from "../../components/ApiError";
import { useAuth } from "../../hooks/useAuth";
import { ROLES } from "../../data/roles";

export const Diets = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const esAdmin = user?.rol === ROLES.ADMIN;

  const [dietas, setDietas] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [intentoCarga, setIntentoCarga] = useState(0);

  const {
    error,
    manejarError,
    limpiarErrores,
  } = useApiError();

  // Cargar las dietas.
  useEffect(() => {
    let componenteActivo = true;

    const cargarDietas = async () => {
      try {
        setCargando(true);
        limpiarErrores();

        const respuesta = await obtenerTodasLasDietas();

        if (componenteActivo) {
          setDietas(respuesta);
        }
      } catch (err) {
        if (!componenteActivo) return;

        manejarError(err);
      } finally {
        if (componenteActivo) {
          setCargando(false);
        }
      }
    };

    cargarDietas();

    return () => {
      componenteActivo = false;
    };
  }, [
    location.key,
    intentoCarga,
    manejarError,
    limpiarErrores,
  ]);

  // Calcular estadísticas.
  const dietasGuardadas = dietas.filter(
    (dieta) => dieta.estado === "guardado"
  ).length;

  const dietasBorrador = dietas.filter(
    (dieta) => dieta.estado === "borrador"
  ).length;

  return (
    <div className="space-y-6">
      {/* Encabezado */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-content">
            Dietas nutricionales
          </h1>

          <p className="mt-1 text-sm text-content-muted">
            {esAdmin
              ? "Consulta las dietas y sus restricciones nutricionales."
              : "Gestiona las dietas y sus restricciones nutricionales."}
          </p>
        </div>

        {!esAdmin && (
          <Button
            variant="health"
            onClick={() => navigate("/jefe/dietas/nueva")}
          >
            + Crear dieta
          </Button>
        )}
      </div>

      {/* Resumen */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card className="p-4">
          <p className="text-sm text-content-muted">
            Total de dietas
          </p>

          <p className="mt-1 text-2xl font-bold text-content">
            {dietas.length}
          </p>
        </Card>

        <Card className="p-4">
          <p className="text-sm text-content-muted">
            Guardadas
          </p>

          <p className="mt-1 text-2xl font-bold text-content">
            {dietasGuardadas}
          </p>
        </Card>

        <Card className="p-4">
          <p className="text-sm text-content-muted">
            Borradores
          </p>

          <p className="mt-1 text-2xl font-bold text-content">
            {dietasBorrador}
          </p>
        </Card>
      </div>

      {/* Listado de dietas */}
      <section className="space-y-4">
        <h2 className="text-lg font-semibold text-content">
          Todas las dietas
        </h2>

        {cargando ? (
          <Card className="p-8 text-center">
            <p className="text-content-muted">
              Cargando dietas...
            </p>
          </Card>
        ) : error ? (
          <Card className="space-y-4 p-8 text-center">
            <ApiError
              mensaje={error.mensaje}
              onRetry={() =>
                setIntentoCarga((actual) => actual + 1)
              }
            />
          </Card>
        ) : dietas.length > 0 ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {dietas.map((dieta) => (
              <DietCard
                key={dieta.id_dieta}
                diet={dieta}
              />
            ))}
          </div>
        ) : (
          <Card className="p-8 text-center">
            <h3 className="font-semibold text-content">
              No hay dietas registradas
            </h3>

            {!esAdmin && (
              <p className="mt-2 text-sm text-content-muted">
                Puedes crear una nueva dieta para comenzar.
              </p>
            )}
          </Card>
        )}
      </section>
    </div>
  );
};
