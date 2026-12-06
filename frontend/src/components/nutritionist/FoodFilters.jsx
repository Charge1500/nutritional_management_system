
import { useState } from "react";
import { Button } from "../Button";

// Opciones de los filtros.
// Los valores deben coincidir con los admitidos por el backend.
const ESTADOS = [
  { value: "guardado", label: "Guardado" },
  { value: "borrador", label: "Borrador" },
];

const TIPOS_PREPARACION = [
  { value: "entrante", label: "Entrante" },
  { value: "plato_fuerte", label: "Plato fuerte" },
  { value: "bebida", label: "Bebida" },
  { value: "postre", label: "Postre" },
];

const NIVELES_CALORICOS = [
  { value: "bajo", label: "Bajo" },
  { value: "medio", label: "Medio" },
  { value: "alto", label: "Alto" },
];

// Componente para configurar los criterios de búsqueda de alimentos.
export const FoodFilters = ({
  grupos = [],
  onBuscar,
  onLimpiar,
}) => {
  // Almacena los criterios seleccionados.
  const [filtros, setFiltros] = useState({
    estado: "",
    id_grupo: "",
    tipo_preparacion: "",
    nivel_calorico: "",
  });

  // Actualiza un filtro sin modificar los demás.
  const actualizarFiltro = (campo, valor) => {
    setFiltros((previos) => ({
      ...previos,
      [campo]: valor,
    }));
  };

  // Envía los filtros seleccionados al componente padre.
  const buscar = () => {
    onBuscar(filtros);
  };

  // Restablece todos los criterios.
  const limpiar = () => {
    const filtrosIniciales = {
      estado: "",
      id_grupo: "",
      tipo_preparacion: "",
      nivel_calorico: "",
    };

    setFiltros(filtrosIniciales);
    onLimpiar();
  };

  return (
    <section className="rounded-xl border border-gray-100 bg-surface p-5 shadow-soft space-y-4">

      {/* Encabezado */}
      <div>
        <h2 className="text-lg font-semibold text-content">
          Buscar alimentos
        </h2>

        <p className="mt-1 text-sm text-content-muted">
          Selecciona los criterios que deseas utilizar para filtrar los alimentos.
        </p>
      </div>

      {/* Selectores */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">

        {/* Estado */}
        <div>
          <label
            htmlFor="estado"
            className="mb-2 block text-sm font-medium text-content"
          >
            Estado
          </label>

          <select
            id="estado"
            value={filtros.estado}
            onChange={(e) =>
              actualizarFiltro("estado", e.target.value)
            }
            className="w-full rounded-lg border border-gray-200 bg-surface px-3 py-2.5 text-sm text-content focus:border-health-500 focus:outline-none"
          >
            <option value="">Todos los estados</option>

            {ESTADOS.map((estado) => (
              <option key={estado.value} value={estado.value}>
                {estado.label}
              </option>
            ))}
          </select>
        </div>

        {/* Grupo nutricional */}
        <div>
          <label
            htmlFor="id_grupo"
            className="mb-2 block text-sm font-medium text-content"
          >
            Grupo nutricional
          </label>

          <select
            id="id_grupo"
            value={filtros.id_grupo}
            onChange={(e) =>
              actualizarFiltro("id_grupo", e.target.value)
            }
            className="w-full rounded-lg border border-gray-200 bg-surface px-3 py-2.5 text-sm text-content focus:border-health-500 focus:outline-none"
          >
            <option value="">Todos los grupos</option>

            {grupos.map((grupo) => (
              <option
                key={grupo.id_grupo_nutricional}
                value={grupo.id_grupo_nutricional}
              >
                {grupo.nombre_grupo}
              </option>
            ))}
          </select>
        </div>

        {/* Tipo de preparación */}
        <div>
          <label
            htmlFor="tipo_preparacion"
            className="mb-2 block text-sm font-medium text-content"
          >
            Tipo de preparación
          </label>

          <select
            id="tipo_preparacion"
            value={filtros.tipo_preparacion}
            onChange={(e) =>
              actualizarFiltro("tipo_preparacion", e.target.value)
            }
            className="w-full rounded-lg border border-gray-200 bg-surface px-3 py-2.5 text-sm text-content focus:border-health-500 focus:outline-none"
          >
            <option value="">Todas las preparaciones</option>

            {TIPOS_PREPARACION.map((tipo) => (
              <option key={tipo.value} value={tipo.value}>
                {tipo.label}
              </option>
            ))}
          </select>
        </div>

        {/* Nivel calórico */}
        <div>
          <label
            htmlFor="nivel_calorico"
            className="mb-2 block text-sm font-medium text-content"
          >
            Nivel calórico
          </label>

          <select
            id="nivel_calorico"
            value={filtros.nivel_calorico}
            onChange={(e) =>
              actualizarFiltro("nivel_calorico", e.target.value)
            }
            className="w-full rounded-lg border border-gray-200 bg-surface px-3 py-2.5 text-sm text-content focus:border-health-500 focus:outline-none"
          >
            <option value="">Todos los niveles</option>

            {NIVELES_CALORICOS.map((nivel) => (
              <option key={nivel.value} value={nivel.value}>
                {nivel.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Acciones */}
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button
          variant="food"
          onClick={limpiar}
        >
          Limpiar filtros
        </Button>

        <Button
          variant="secunday"
          onClick={buscar}
        >
          <span className="flex items-center justify-center gap-2">
            Buscar alimentos
          </span>
        </Button>
      </div>
    </section>
  );
};
