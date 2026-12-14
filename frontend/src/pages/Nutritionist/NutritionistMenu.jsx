
import { useAuth } from "../../hooks/useAuth";

import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import { obtenerMenus } from "../../services/menuService";
import {
  obtenerTodasLasDietas,
  obtenerDietasAutorizadas,
} from "../../services/dietService";

import { MenuCard } from "../../components/nutritionist/MenuCard";
import { Button } from "../../components/Button";

export const NutritionistMenu = () => {
  const navigate = useNavigate();
  const { user } = useAuth();

  // Datos
  const [menus, setMenus] = useState([]);
  const [dietas, setDietas] = useState([]);

  // Filtros
  const [filtro, setFiltro] = useState("todos");
  const [estado, setEstado] = useState("");
  const [idDieta, setIdDieta] = useState("");

  // Estados de interfaz
  const [cargando, setCargando] = useState(true);
  const [cargandoDietas, setCargandoDietas] = useState(true);
  const [error, setError] = useState("");
  const [errorDietas, setErrorDietas] = useState("");

  const esJefe = user?.rol === "jefe";

  // ============================================================
  // CARGAR DIETAS DISPONIBLES
  // ============================================================

  useEffect(() => {
    if (!user) return;

    let componenteActivo = true;

    const cargarDietas = async () => {
      try {
        const respuesta = esJefe
          ? await obtenerTodasLasDietas()
          : await obtenerDietasAutorizadas();

        if (componenteActivo) {
          setDietas(respuesta);
        }
      } catch (err) {
        if (componenteActivo) {
          setErrorDietas(
            err.response?.data?.mensaje ||
            err.response?.data?.detail ||
            "No se pudieron cargar las dietas."
          );
        }
      } finally {
        if (componenteActivo) {
          setCargandoDietas(false);
        }
      }
    };

    cargarDietas();

    return () => {
      componenteActivo = false;
    };
  }, [user, esJefe]);

  // ============================================================
  // CARGAR MENÚS CON LOS FILTROS DEL BACKEND
  // ============================================================

  useEffect(() => {
    if (!user) return;

    let componenteActivo = true;

    const cargarMenus = async () => {
      const filtros = {};

      if (estado) {
        filtros.estado = estado;
      }

      if (idDieta) {
        filtros.id_dieta = Number(idDieta);
      }

      try {
        setCargando(true);
        setError("");

        const respuesta = await obtenerMenus(filtros);

        if (componenteActivo) {
          setMenus(respuesta);
        }
      } catch (err) {
        if (componenteActivo) {
          setError(
            err.response?.data?.mensaje ||
            err.response?.data?.detail ||
            "No se pudieron cargar los menús."
          );
        }
      } finally {
        if (componenteActivo) {
          setCargando(false);
        }
      }
    };

    cargarMenus();

    return () => {
      componenteActivo = false;
    };
  }, [user, estado, idDieta]);

  // ============================================================
  // FILTRO LOCAL POR CREADOR
  // ============================================================

  const menusFiltrados =
    filtro === "propios"
      ? menus.filter(
          (menu) =>
            Number(menu.id_creador) === Number(user?.id_usuario)
        )
      : menus;

  // ============================================================
  // ACCIONES
  // ============================================================

  const crearMenuManual = () => {
    if (!esJefe) return;
    navigate("/jefe/menus/nuevo/manual");
  };

  const crearMenuAutomatico = () => {
    navigate("/nutricionista/menus/nuevo");
  };

  const limpiarFiltros = () => {
    setEstado("");
    setIdDieta("");
    setFiltro("todos");
  };

  // ============================================================
  // INTERFAZ
  // ============================================================

  return (
    <section className="space-y-6">

      {/* Encabezado */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-health-700">
            Menús
          </h1>

          <p className="mt-1 text-sm text-content-muted">
            Consulta los menús disponibles y los que has creado.
          </p>
        </div>

        {/* Botones de creación */}
        <div className="flex flex-col sm:flex-row gap-3">
          {esJefe && (
            <Button
              variant="secondary"
              onClick={crearMenuManual}
            >
              + Generar menú manual
            </Button>
          )}

          <Button
            variant="food"
            onClick={crearMenuAutomatico}
          >
            + Generar menú automático
          </Button>
        </div>
      </div>

      {/* Resumen */}
      <div className="rounded-xl border border-gray-100 bg-surface p-4 shadow-soft">
        <p className="text-sm text-content-muted">
          {filtro === "propios"
            ? "Total de menús creados por ti"
            : "Total de menús disponibles"}
        </p>

        <p className="mt-1 text-2xl font-bold text-content">
          {menusFiltrados.length}
        </p>
      </div>

      {/* Filtros */}
      <div className="space-y-4">
        <h2 className="text-lg font-semibold text-content">
          Listado de menús
        </h2>

        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">

          {/* Todos / Mis menús */}
          <div className="flex gap-2 rounded-lg bg-background p-1">
            <button
              type="button"
              onClick={() => setFiltro("todos")}
              className={`rounded-md px-4 py-2 text-sm font-medium transition ${
                filtro === "todos"
                  ? "bg-surface text-health-700 shadow-sm"
                  : "text-content-muted hover:text-content"
              }`}
            >
              Todos
            </button>

            <button
              type="button"
              onClick={() => setFiltro("propios")}
              className={`rounded-md px-4 py-2 text-sm font-medium transition ${
                filtro === "propios"
                  ? "bg-surface text-health-700 shadow-sm"
                  : "text-content-muted hover:text-content"
              }`}
            >
              Mis menús
            </button>
          </div>

          {/* Selector de dieta */}
          <select
            value={idDieta}
            onChange={(e) => setIdDieta(e.target.value)}
            disabled={cargandoDietas}
            className="rounded-lg border border-gray-200 bg-surface px-3 py-2 text-sm text-content"
          >
            <option value="">
              Todas las dietas
            </option>

            {dietas.map((dieta) => (
              <option
                key={dieta.id_dieta}
                value={dieta.id_dieta}
              >
                {dieta.nombre_dieta}
              </option>
            ))}
          </select>

          {/* Selector de estado */}
          <select
            value={estado}
            onChange={(e) => setEstado(e.target.value)}
            className="rounded-lg border border-gray-200 bg-surface px-3 py-2 text-sm text-content"
          >
            <option value="">Todos los estados</option>
            <option value="borrador">Borrador</option>
            <option value="pendiente">Pendiente</option>
            <option value="aprobado">Aprobado</option>
            <option value="rechazado">Rechazado</option>
          </select>

          {/* Limpiar filtros */}
          <Button
            variant="secondary"
            onClick={limpiarFiltros}
          >
            Limpiar filtros
          </Button>
        </div>

        {errorDietas && (
          <p className="text-sm text-red-600">
            {errorDietas}
          </p>
        )}
      </div>

      {/* Listado */}
      {cargando ? (
        <div className="py-12 text-center text-content-muted">
          Cargando menús...
        </div>
      ) : error ? (
        <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-center">
          <p className="text-sm text-red-700">
            {error}
          </p>
        </div>
      ) : menusFiltrados.length > 0 ? (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
          {menusFiltrados.map((menu) => (
            <MenuCard
              key={menu.id_menu}
              menu={menu}
            />
          ))}
        </div>
      ) : (
        <div className="rounded-xl border border-dashed border-gray-300 bg-surface px-6 py-12 text-center">
          <h2 className="text-lg font-semibold text-content">
            {filtro === "propios"
              ? "Todavía no has creado menús"
              : "No hay menús disponibles"}
          </h2>

          <p className="mt-2 text-sm text-content-muted">
            No se encontraron menús con los filtros seleccionados.
          </p>
        </div>
      )}
    </section>
  );
};
