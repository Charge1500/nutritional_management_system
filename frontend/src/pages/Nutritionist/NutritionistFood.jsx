import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../hooks/useAuth";
import { obtenerAlimentos } from "../../services/foodService";
import { obtenerGruposNutricionales } from "../../services/nutritionalGroupService";

import { FoodCard } from "../../components/nutritionist/FoodCard";
import { FoodFilters } from "../../components/nutritionist/FoodFilters";
import { Button } from "../../components/Button";
import { useApiError } from "../../hooks/useApiError";
import ApiError from "../../components/ApiError";

export const NutritionistFood = () => {
  const navigate = useNavigate();
  const { user } = useAuth();

  const [vista, setVista] = useState("todos");

  const [alimentos, setAlimentos] = useState([]);
  const [grupos, setGrupos] = useState([]);

  const [cargando, setCargando] = useState(true);
  const [intentoCarga, setIntentoCarga] = useState(0);

  const {
    error,
    manejarError,
    limpiarErrores,
  } = useApiError();

  const alimentosVisibles =
    vista === "mios"
      ? alimentos.filter(
          (food) =>
            Number(food.id_creador) === Number(user?.id_usuario)
        )
      : alimentos;

  // Carga los alimentos aplicando los filtros recibidos.
  const cargarAlimentos = async (filtros = {}) => {
    try {
      setCargando(true);
      limpiarErrores();

      const datos = await obtenerAlimentos(filtros);

      setAlimentos(datos);
    } catch (err) {
      manejarError(err);
    } finally {
      setCargando(false);
    }
  };

  // Carga inicial de alimentos.
  useEffect(() => {
    let componenteActivo = true;

    const cargarInicial = async () => {
      try {
        setCargando(true);
        limpiarErrores();

        const datos = await obtenerAlimentos();

        if (componenteActivo) {
          setAlimentos(datos);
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

    cargarInicial();

    return () => {
      componenteActivo = false;
    };
  }, [intentoCarga, manejarError, limpiarErrores]);

  // Carga los grupos nutricionales para el selector.
  useEffect(() => {
    let componenteActivo = true;

    const cargarGrupos = async () => {
      try {
        const datos = await obtenerGruposNutricionales();

        if (componenteActivo) {
          setGrupos(datos);
        }
      } catch (err) {
        if (componenteActivo) {
          manejarError(err);
        }
      }
    };

    cargarGrupos();

    return () => {
      componenteActivo = false;
    };
  }, [manejarError]);

  // Navega al formulario para registrar un alimento.
  const registrarAlimento = () => {
    navigate("/nutricionista/alimentos/nuevo");
  };

  return (
    <section className="space-y-6">

      {/* Encabezado de la página */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-health-700">
            Alimentos
          </h1>

          <p className="mt-1 text-sm text-content-muted">
            Consulta los alimentos disponibles para crear menús nutricionales.
          </p>
        </div>

        <Button variant="food" onClick={registrarAlimento}>
          + Registrar alimento
        </Button>
      </div>

      {/* Selector de alimentos */}
      <div className="flex gap-3 border-b border-gray-200">
        <button
          type="button"
          onClick={() => setVista("todos")}
          className={`px-4 py-3 text-sm font-medium border-b-2 transition-colors ${
            vista === "todos"
              ? "border-health-600 text-health-700"
              : "border-transparent text-content-muted hover:text-content"
          }`}
        >
          Todos los alimentos
        </button>

        <button
          type="button"
          onClick={() => setVista("mios")}
          className={`px-4 py-3 text-sm font-medium border-b-2 transition-colors ${
            vista === "mios"
              ? "border-health-600 text-health-700"
              : "border-transparent text-content-muted hover:text-content"
          }`}
        >
          Mis alimentos
        </button>
      </div>

      {/* Filtros */}
      <FoodFilters
        grupos={grupos}
        onBuscar={cargarAlimentos}
        onLimpiar={() => cargarAlimentos({})}
      />

      {/* Resumen */}
      {!cargando && !error && (
        <div className="rounded-xl border border-gray-100 bg-surface p-4 shadow-soft">
          <p className="text-sm text-content-muted">
            Alimentos encontrados
          </p>

          <p className="mt-1 text-2xl font-bold text-content">
            {alimentosVisibles.length}
          </p>
        </div>
      )}

      {/* Listado */}
      <div>
        <h2 className="mb-4 text-lg font-semibold text-content">
          Listado de alimentos
        </h2>

        {cargando ? (
          <div className="py-12 text-center text-content-muted">
            Cargando alimentos...
          </div>
        ) : error ? (
          <div className="space-y-4">
            <ApiError
              mensaje={error.mensaje}
              onRetry={() => setIntentoCarga((actual) => actual + 1)}
            />
          </div>
        ) : alimentosVisibles.length > 0 ? (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
            {alimentosVisibles.map((food) => (
              <FoodCard
                key={food.id_alimento}
                food={food}
              />
            ))}
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-gray-300 bg-surface px-6 py-12 text-center">
            <h2 className="text-lg font-semibold text-content">
              No se encontraron alimentos
            </h2>

            <p className="mt-2 text-sm text-content-muted">
              Prueba modificando los criterios de búsqueda.
            </p>
          </div>
        )}
      </div>
    </section>
  );
};