
import { useEffect, useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";

import {
  obtenerGruposNutricionales,
} from "../../../services/nutritionalGroupService";

import { useApiError } from "../../../hooks/useApiError";

import { GroupCard } from "../../../components/Head/GroupCard";
import { Button } from "../../../components/Button";
import { Card } from "../../../components/Card";
import ApiError from "../../../components/ApiError";

export const NutritionGroups = () => {
  const navigate = useNavigate();
  const location = useLocation();

  const [grupos, setGrupos] = useState([]);
  const [cargando, setCargando] = useState(true);

  // Permite volver a ejecutar la petición.
  const [intentoCarga, setIntentoCarga] = useState(0);

  const {
    error,
    manejarError,
    limpiarErrores,
  } = useApiError();

  useEffect(() => {
    let componenteActivo = true;

    const cargarGrupos = async () => {
      try {
        setCargando(true);
        limpiarErrores();

        const datos = await obtenerGruposNutricionales();

        if (componenteActivo) {
          setGrupos(datos);
        }
      } catch (err) {
        if (componenteActivo) {
          manejarError(err);
        }
      } finally {
        if (componenteActivo) {
          setCargando(false);
        }
      }
    };

    cargarGrupos();

    return () => {
      componenteActivo = false;
    };
  }, [
    location.key,
    intentoCarga,
    manejarError,
    limpiarErrores,
  ]);

  // Sumar la cantidad de alimentos de todos los grupos.
  const totalAlimentos = grupos.reduce(
    (total, grupo) =>
      total + Number(grupo.cantidad_alimentos ?? 0),
    0
  );

  return (
    <div className="space-y-6">
      {/* Encabezado */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-content">
            Grupos nutricionales
          </h1>

          <p className="mt-1 text-sm text-content-muted">
            Administra los grupos nutricionales y consulta los alimentos
            asociados a cada uno.
          </p>
        </div>

        <Button onClick={() => navigate("/jefe/grupos/nuevo")}>
          Crear grupo
        </Button>
      </div>

      {/* Resumen */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Card className="p-4">
          <p className="text-sm text-content-muted">
            Total de grupos
          </p>

          <p className="mt-1 text-2xl font-bold text-content">
            {grupos.length}
          </p>
        </Card>

        <Card className="p-4">
          <p className="text-sm text-content-muted">
            Alimentos asociados
          </p>

          <p className="mt-1 text-2xl font-bold text-content">
            {totalAlimentos}
          </p>
        </Card>
      </div>

      {/* Listado de grupos */}
      <section>
        <div className="mb-4">
          <h2 className="text-lg font-semibold text-content">
            Grupos registrados
          </h2>

          <p className="text-sm text-content-muted">
            Selecciona un grupo para consultar sus detalles.
          </p>
        </div>

        {cargando ? (
          <Card className="p-8 text-center">
            <p className="text-content-muted">
              Cargando grupos nutricionales...
            </p>
          </Card>
        ) : error ? (
          <Card className="space-y-4 p-8 text-center">
            <ApiError
              mensaje={error.mensaje}
              onRetry={() => setIntentoCarga((actual) => actual + 1)}
            />

            <Button
              type="button"
              variant="outline"
              onClick={() => navigate("/jefe/grupos")}
            >
              Volver a los grupos
            </Button>
          </Card>
        ) : grupos.length > 0 ? (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
            {grupos.map((grupo) => (
              <GroupCard
                key={grupo.id_grupo_nutricional}
                group={grupo}
                cantidadAlimentos={
                  grupo.cantidad_alimentos ??
                  grupo.cantidadAlimentos ??
                  0
                }
              />
            ))}
          </div>
        ) : (
          <Card className="p-8 text-center">
            <h3 className="font-semibold text-content">
              No hay grupos nutricionales registrados
            </h3>

            <p className="mt-2 text-sm text-content-muted">
              Puedes comenzar creando un nuevo grupo nutricional.
            </p>
          </Card>
        )}
      </section>
    </div>
  );
};
