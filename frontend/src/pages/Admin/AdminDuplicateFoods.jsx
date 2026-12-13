import { useEffect, useMemo, useState } from "react";

import {
  obtenerAlimentosDuplicados,
  obtenerAlimentoPorId,
} from "../../services/foodService";

import { Card } from "../../components/Card";
import { Button } from "../../components/Button";
import { Input } from "../../components/Input";
import { Select } from "../../components/Select";
import { Badge } from "../../components/Badge";

import { formatearFecha } from "../../utils/dateUtils";

const OPCIONES_SIMILITUD = [
  { value: "0", label: "Todas las coincidencias" },
  { value: "0.9", label: "90% o superior" },
  { value: "0.95", label: "95% o superior" },
  { value: "1", label: "100% de similitud" },
];

const OPCIONES_ORDEN = [
  { value: "desc", label: "Mayor similitud primero" },
  { value: "asc", label: "Menor similitud primero" },
];

const TIPOS_PREPARACION = {
  entrante: "Entrante",
  plato_fuerte: "Plato fuerte",
  bebida: "Bebida",
  postre: "Postre",
};

// Normaliza textos para facilitar las búsquedas.
const normalizarTexto = (valor) =>
  String(valor ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();

// Genera un identificador estable para cada pareja.
const obtenerClavePar = (par) =>
  par.alimentos
    .map((alimento) => alimento.id_alimento)
    .sort((a, b) => a - b)
    .join("-");

const obtenerPorcentaje = (similitud) =>
  `${(similitud * 100).toFixed(1)}%`;

// Muestra un dato dentro del detalle de un alimento.
const InfoItem = ({ label, value }) => (
  <div>
    <p className="text-xs text-content-muted">
      {label}
    </p>

    <p className="mt-1 break-words text-sm font-medium text-content">
      {value ?? "No disponible"}
    </p>
  </div>
);

// Información detallada de un alimento para la comparación.
const DetalleAlimento = ({ alimento }) => (
  <div className="space-y-4 rounded-xl border border-gray-200 bg-background p-4">
    <div className="flex flex-wrap items-start justify-between gap-2">
      <div>
        <p className="text-xs text-content-muted">
          Alimento #{alimento.id_alimento}
        </p>

        <h3 className="mt-1 text-lg font-semibold text-content">
          {alimento.nombre_alimento}
        </h3>
      </div>

      <Badge status={alimento.estado} />
    </div>

    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <InfoItem
        label="Tipo de alimento"
        value={
          alimento.tipo_alimento === "compuesto"
            ? "Compuesto"
            : "Simple"
        }
      />

      <InfoItem
        label="Preparación"
        value={
          TIPOS_PREPARACION[alimento.tipo_preparacion] ||
          alimento.tipo_preparacion
        }
      />

      <InfoItem
        label="Nivel calórico"
        value={alimento.nivel_calorico}
      />

      <InfoItem
        label="Grupo nutricional"
        value={alimento.grupo?.nombre_grupo}
      />

      <InfoItem
        label="Nutricionista creador"
        value={alimento.creador?.nombre}
      />

      <InfoItem
        label="Fecha de creación"
        value={formatearFecha(alimento.fecha_creacion)}
      />
    </div>

    {alimento.tipo_alimento === "compuesto" && (
      <div className="border-t border-gray-200 pt-3">
        <h4 className="text-sm font-semibold text-content">
          Ingredientes
        </h4>

        {alimento.ingredientes?.length > 0 ? (
          <ul className="mt-2 list-inside list-disc space-y-1 text-sm text-content-muted">
            {alimento.ingredientes.map((ingrediente) => (
              <li key={ingrediente.id_alimento}>
                {ingrediente.nombre_alimento}
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-sm text-content-muted">
            Sin ingredientes registrados.
          </p>
        )}
      </div>
    )}

    <div className="border-t border-gray-200 pt-3">
      <InfoItem
        label="Ficha nutricional"
        value={
          alimento.ficha
            ? "Disponible"
            : "No disponible"
        }
      />
    </div>
  </div>
);

// Tarjeta de un posible par de alimentos duplicados.
const DuplicatePairCard = ({ par }) => {
  const [expandido, setExpandido] = useState(false);
  const [detalles, setDetalles] = useState([]);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState("");

  const cargarDetalles = async () => {
    try {
      setCargando(true);
      setError("");

      const datos = await Promise.all(
        par.alimentos.map((alimento) =>
          obtenerAlimentoPorId(alimento.id_alimento)
        )
      );

      setDetalles(datos);
    } catch (error) {
      setError(
        error.response?.data?.mensaje ||
          "No se pudieron cargar los detalles."
      );
    } finally {
      setCargando(false);
    }
  };

  const alternarDetalles = () => {
    if (expandido) {
      setExpandido(false);
      return;
    }

    setExpandido(true);

    if (detalles.length === 0 && !cargando) {
      cargarDetalles();
    }
  };

  return (
    <Card className="space-y-5">
      {/* Encabezado del par */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-semibold text-content">
            Posible duplicado
          </h3>

          <p className="mt-1 text-xs text-content-muted">
            Coincidencia detectada por similitud de nombres
          </p>
        </div>

        <span className="rounded-full bg-amber-100 px-3 py-1 text-sm font-semibold text-status-pending">
          {obtenerPorcentaje(par.similitud)} de similitud
        </span>
      </div>

      {/* Indicador de similitud */}
      <div className="h-2 overflow-hidden rounded-full bg-gray-100">
        <div
          className="h-full rounded-full bg-amber-500"
          style={{
            width: `${par.similitud * 100}%`,
          }}
        />
      </div>

      {/* Alimentos detectados */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {par.alimentos.map((alimento) => (
          <div
            key={alimento.id_alimento}
            className="rounded-xl border border-gray-200 bg-background p-4"
          >
            <p className="text-xs text-content-muted">
              ID: {alimento.id_alimento}
            </p>

            <h4 className="mt-2 font-semibold text-content">
              {alimento.nombre_alimento}
            </h4>
          </div>
        ))}
      </div>

      <div className="flex justify-end">
        <Button
          variant="outline"
          onClick={alternarDetalles}
        >
          {expandido
            ? "Ocultar comparación"
            : "Comparar alimentos"}
        </Button>
      </div>

      {/* Comparación detallada */}
      {expandido && (
        <div className="space-y-4 border-t border-gray-200 pt-5">
          <h4 className="font-semibold text-content">
            Comparación detallada
          </h4>

          {cargando ? (
            <p className="py-6 text-center text-sm text-content-muted">
              Cargando información de los alimentos...
            </p>
          ) : error ? (
            <div className="space-y-3 text-center">
              <p className="text-sm text-red-600">
                {error}
              </p>

              <Button
                variant="outline"
                onClick={cargarDetalles}
              >
                Reintentar
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {detalles.map((alimento) => (
                <DetalleAlimento
                  key={alimento.id_alimento}
                  alimento={alimento}
                />
              ))}
            </div>
          )}
        </div>
      )}
    </Card>
  );
};

export const AdminDuplicateFoods = () => {
  const [duplicados, setDuplicados] = useState([]);

  const [busqueda, setBusqueda] = useState("");
  const [similitudMinima, setSimilitudMinima] =
    useState("0");
  const [orden, setOrden] = useState("desc");

  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const [intentoCarga, setIntentoCarga] = useState(0);

  // Obtiene los posibles duplicados del backend.
  useEffect(() => {
    let cancelado = false;

    const cargarDuplicados = async () => {
      try {
        setCargando(true);
        setError("");

        const datos = await obtenerAlimentosDuplicados();

        if (!cancelado) {
          setDuplicados(datos);
        }
      } catch (error) {
        if (!cancelado) {
          setError(
            error.response?.data?.mensaje ||
              "No se pudieron consultar los alimentos duplicados."
          );
        }
      } finally {
        if (!cancelado) {
          setCargando(false);
        }
      }
    };

    cargarDuplicados();

    return () => {
      cancelado = true;
    };
  }, [intentoCarga]);

  // Filtra y ordena los pares de alimentos.
  const duplicadosVisibles = useMemo(() => {
    const termino = normalizarTexto(busqueda);
    const minimo = Number(similitudMinima);

    return duplicados
      .filter((par) => {
        const coincideBusqueda =
          !termino ||
          par.alimentos.some((alimento) =>
            [
              alimento.nombre_alimento,
              alimento.id_alimento,
            ].some((valor) =>
              normalizarTexto(valor).includes(termino)
            )
          );

        const coincideSimilitud =
          par.similitud >= minimo;

        return coincideBusqueda && coincideSimilitud;
      })
      .sort((a, b) =>
        orden === "desc"
          ? b.similitud - a.similitud
          : a.similitud - b.similitud
      );
  }, [duplicados, busqueda, similitudMinima, orden]);

  // Cuenta alimentos diferentes, evitando repetir IDs.
  const alimentosImplicados = useMemo(() => {
    return new Set(
      duplicados.flatMap((par) =>
        par.alimentos.map(
          (alimento) => alimento.id_alimento
        )
      )
    ).size;
  }, [duplicados]);

  const limpiarFiltros = () => {
    setBusqueda("");
    setSimilitudMinima("0");
    setOrden("desc");
  };

  const actualizarListado = () => {
    setIntentoCarga((anterior) => anterior + 1);
  };

  return (
    <section className="space-y-6">
      {/* Encabezado */}
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-health-700">
            Duplicados de alimentos
          </h1>

          <p className="mt-1 text-sm text-content-muted">
            Identifica y revisa posibles duplicados
            en el banco de alimentos.
          </p>
        </div>

        <Button
          variant="outline"
          disabled={cargando}
          onClick={actualizarListado}
        >
          Actualizar listado
        </Button>
      </header>

      {/* Información de la detección */}
      <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
        <h2 className="text-sm font-semibold text-amber-800">
          Detección de posibles duplicados
        </h2>

        <p className="mt-1 text-sm text-amber-700">
          El sistema identifica alimentos con nombres
          similares. Una coincidencia no implica
          necesariamente que ambos alimentos sean iguales.
          Revisa sus características antes de determinar
          si existe un duplicado.
        </p>
      </div>

      {/* Estadísticas */}
      {!cargando && !error && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Card className="space-y-2">
            <p className="text-sm text-content-muted">
              Posibles duplicados
            </p>

            <p className="text-3xl font-bold text-health-700">
              {duplicados.length}
            </p>

            <p className="text-xs text-content-muted">
              Pares detectados por el sistema
            </p>
          </Card>

          <Card className="space-y-2">
            <p className="text-sm text-content-muted">
              Alimentos implicados
            </p>

            <p className="text-3xl font-bold text-health-700">
              {alimentosImplicados}
            </p>

            <p className="text-xs text-content-muted">
              Alimentos diferentes para revisar
            </p>
          </Card>

          <Card className="space-y-2">
            <p className="text-sm text-content-muted">
              Resultados encontrados
            </p>

            <p className="text-3xl font-bold text-health-700">
              {duplicadosVisibles.length}
            </p>

            <p className="text-xs text-content-muted">
              Coincidencias con los filtros actuales
            </p>
          </Card>
        </div>
      )}

      {/* Filtros */}
      <Card className="space-y-4">
        <h2 className="text-lg font-semibold text-content">
          Filtros de búsqueda
        </h2>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <Input
            id="buscar-alimento"
            label="Buscar alimento"
            placeholder="Nombre o identificador"
            value={busqueda}
            onChange={(event) =>
              setBusqueda(event.target.value)
            }
          />

          <Select
            id="similitud-minima"
            label="Similitud mínima"
            options={OPCIONES_SIMILITUD}
            value={similitudMinima}
            onChange={(event) =>
              setSimilitudMinima(event.target.value)
            }
          />

          <Select
            id="orden-similitud"
            label="Ordenamiento"
            options={OPCIONES_ORDEN}
            value={orden}
            onChange={(event) =>
              setOrden(event.target.value)
            }
          />
        </div>

        <div className="flex justify-end">
          <Button
            variant="outline"
            onClick={limpiarFiltros}
          >
            Limpiar filtros
          </Button>
        </div>
      </Card>

      {/* Listado de duplicados */}
      <div className="space-y-4">
        <h2 className="text-lg font-semibold text-content">
          Posibles alimentos duplicados
        </h2>

        {cargando ? (
          <Card className="p-8 text-center">
            <p className="text-content-muted">
              Analizando el banco de alimentos...
            </p>
          </Card>
        ) : error ? (
          <Card className="space-y-4 p-8 text-center">
            <p className="text-red-600">
              {error}
            </p>

            <Button
              variant="outline"
              onClick={actualizarListado}
            >
              Reintentar
            </Button>
          </Card>
        ) : duplicados.length === 0 ? (
          <Card className="space-y-3 p-10 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-green-100 text-2xl text-health-700">
              ✓
            </div>

            <h3 className="text-lg font-semibold text-content">
              No se detectaron posibles duplicados
            </h3>

            <p className="text-sm text-content-muted">
              El análisis actual no encontró alimentos
              con nombres suficientemente similares.
            </p>
          </Card>
        ) : duplicadosVisibles.length === 0 ? (
          <Card className="space-y-3 p-8 text-center">
            <h3 className="font-semibold text-content">
              No se encontraron coincidencias
            </h3>

            <p className="text-sm text-content-muted">
              Prueba modificando los filtros de búsqueda.
            </p>

            <Button
              variant="outline"
              onClick={limpiarFiltros}
            >
              Limpiar filtros
            </Button>
          </Card>
        ) : (
          <div className="space-y-4">
            {duplicadosVisibles.map((par) => (
              <DuplicatePairCard
                key={`${intentoCarga}-${obtenerClavePar(par)}`}
                par={par}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
};