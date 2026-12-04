import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../hooks/useAuth";
import { obtenerAlimentos } from "../../services/foodService";
import { obtenerGruposNutricionales } from "../../services/nutritionalGroupService";

import { FoodCard } from "../../components/nutritionist/FoodCard";
import { FoodFilters } from "../../components/nutritionist/FoodFilters";
import { Button } from "../../components/Button";

export const NutritionistFood = () => {
  const navigate = useNavigate();
  const { user } = useAuth();

const [vista, setVista] = useState("todos");

  // Almacena los alimentos obtenidos del backend.
  const [alimentos, setAlimentos] = useState([]);
  const alimentosVisibles =
  vista === "mios"
    ? alimentos.filter(
        (food) =>
          Number(food.id_creador) === Number(user?.id_usuario)
      )
    : alimentos;

  // Almacena los grupos nutricionales para el selector.
  const [grupos, setGrupos] = useState([]);

  // Controla la carga y los errores.
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(null);

  // Carga los alimentos aplicando los filtros recibidos.
  const cargarAlimentos = async (filtros = {}) => {
    try {
      setCargando(true);
      setError(null);

      const datos = await obtenerAlimentos(filtros);

      setAlimentos(datos);
    } catch (error) {
      console.error("Error al cargar los alimentos:", error);
      setError("No se pudieron cargar los alimentos.");
    } finally {
      setCargando(false);
    }
  };

  // Carga inicial de alimentos y grupos nutricionales.
  useEffect(() => {
  let cancelado = false;

  const cargarInicial = async () => {
    try {
      const datos = await obtenerAlimentos();

      if (!cancelado) {
        setAlimentos(datos);
      }
    } catch (error) {
      console.error("Error al cargar los alimentos:", error);

      if (!cancelado) {
        setError("No se pudieron cargar los alimentos.");
      }
    } finally {
      if (!cancelado) {
        setCargando(false);
      }
    }
  };

  cargarInicial();

  return () => {
    cancelado = true;
  };
}, []);
  
useEffect(() => {
  let cancelado = false;

  const cargarGrupos = async () => {
    try {
      const datos = await obtenerGruposNutricionales();

      if (!cancelado) {
        setGrupos(datos);
      }
    } catch (error) {
      console.error("Error al cargar los grupos nutricionales:", error);
    }
  };

  cargarGrupos();

  return () => {
    cancelado = true;
  };
}, []);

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
          <div className="rounded-xl border border-red-200 bg-surface px-6 py-12 text-center">
            <p className="text-content">{error}</p>
          </div>
        ) : alimentos.length > 0 ? (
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