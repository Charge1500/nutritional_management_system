import { useEffect, useMemo, useState } from "react";

import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

import { useAuth } from "../../hooks/useAuth";
import { useApiError } from "../../hooks/useApiError";

import {
  obtenerValoracionesDePaciente,
} from "../../services/valoracionService";

import { Card } from "../../components/Card";
import { Button } from "../../components/Button";
import ApiError from "../../components/ApiError";

import { formatearFecha } from "../../utils/dateUtils";

// Etiquetas de los tipos de valoración.
const TIPOS_VALORACION = {
  ordinaria: "Ordinaria",
  revalorizacion: "Revalorización",
};

// Columnas disponibles para ordenar la tabla.
const COLUMNAS = [
  { clave: "fecha", titulo: "Fecha" },
  { clave: "nutricionista", titulo: "Nutricionista" },
  { clave: "menu", titulo: "Menú" },
  { clave: "dieta", titulo: "Dieta" },
  { clave: "puntuacion", titulo: "Puntuación" },
  { clave: "tipo", titulo: "Tipo" },
  { clave: "observaciones", titulo: "Observaciones" },
];

// Recupera el valor correspondiente a una columna.
const obtenerValorColumna = (valoracion, columna) => {
  switch (columna) {
    case "fecha":
      return new Date(valoracion.fecha).getTime();

    case "nutricionista":
      return valoracion.nutricionista?.nombre ?? "";

    case "menu":
      return valoracion.menu?.nombre_menu ?? "";

    case "dieta":
      return valoracion.dieta?.nombre_dieta ?? "";

    case "puntuacion":
      return Number(valoracion.puntuacion);

    case "tipo":
      return (
        TIPOS_VALORACION[valoracion.tipo] ??
        valoracion.tipo
      );

    case "observaciones":
      return valoracion.observaciones ?? "";

    default:
      return "";
  }
};

// Tarjeta reutilizable de estadísticas.
const ResumenCard = ({
  icono,
  titulo,
  valor,
  descripcion,
}) => (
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

      {descripcion && (
        <p className="mt-1 text-xs text-content-muted">
          {descripcion}
        </p>
      )}
    </div>
  </Card>
);

// Etiqueta visual del tipo de valoración.
const TipoValoracion = ({ tipo }) => {
  const esRevalorizacion = tipo === "revalorizacion";

  return (
    <span
      className={`inline-flex rounded-full px-3 py-1 text-xs font-medium ${
        esRevalorizacion
          ? "bg-purple-100 text-purple-700"
          : "bg-blue-100 text-blue-700"
      }`}
    >
      {TIPOS_VALORACION[tipo] ?? tipo}
    </span>
  );
};

// Información mostrada al seleccionar un punto del gráfico.
const TooltipValoracion = ({
  active,
  payload,
}) => {
  if (!active || !payload?.length) {
    return null;
  }

  const valoracion = payload[0].payload;

  return (
    <div className="space-y-2 rounded-lg border border-gray-200 bg-white p-4 shadow-sm">
      <p className="text-xs text-content-muted">
        {valoracion.fechaCompleta}
      </p>

      <p className="text-sm font-semibold text-content">
        {valoracion.menu}
      </p>

      <p className="text-xs text-content-muted">
        Dieta: {valoracion.dieta}
      </p>

      <p className="text-xs text-content-muted">
        Nutricionista: {valoracion.nutricionista}
      </p>

      <p className="text-sm font-semibold text-health-600">
        Puntuación: {valoracion.puntuacion}/100
      </p>

      <TipoValoracion tipo={valoracion.tipo} />
    </div>
  );
};

export const MisValoraciones = () => {
  const { user } = useAuth();

  const idPaciente = user?.id_usuario;

  // Datos reales del backend.
  const [valoraciones, setValoraciones] =
    useState([]);

  const [cargando, setCargando] = useState(true);

  const [intentoCarga, setIntentoCarga] =
    useState(0);

  // Filtros de búsqueda.
  const [filtroDieta, setFiltroDieta] =
    useState("");

  const [filtroTipo, setFiltroTipo] =
    useState("");

  const [busqueda, setBusqueda] =
    useState("");

  // Ordenamiento de la tabla.
  const [orden, setOrden] = useState({
    columna: "fecha",
    direccion: "desc",
  });

  // Manejo centralizado de errores.
  const {
    error,
    manejarError,
    limpiarErrores,
  } = useApiError();

  // Carga el historial completo del paciente.
  useEffect(() => {
    if (!idPaciente) return;

    let activo = true;

    const cargarValoraciones = async () => {
      try {
        setCargando(true);
        limpiarErrores();
        setValoraciones([]);

        const datos =
          await obtenerValoracionesDePaciente(
            idPaciente
          );

        if (activo) {
          setValoraciones(datos);
        }
      } catch (err) {
        if (activo) {
          manejarError(err);
        }
      } finally {
        if (activo) {
          setCargando(false);
        }
      }
    };

    cargarValoraciones();

    return () => {
      activo = false;
    };
  }, [
    idPaciente,
    intentoCarga,
    manejarError,
    limpiarErrores,
  ]);

  // Actualiza el historial o reintenta la petición.
  const actualizarValoraciones = () => {
    setIntentoCarga(
      (anterior) => anterior + 1
    );
  };

  // Obtiene las dietas presentes en el historial.
  const dietasDisponibles = useMemo(() => {
    return Array.from(
      new Map(
        valoraciones
          .filter((valoracion) => valoracion.dieta)
          .map((valoracion) => [
            valoracion.dieta.id_dieta,
            valoracion.dieta,
          ])
      ).values()
    ).sort((a, b) =>
      a.nombre_dieta.localeCompare(
        b.nombre_dieta,
        "es"
      )
    );
  }, [valoraciones]);

  // Normaliza el texto para facilitar las búsquedas.
  const normalizarTexto = (texto) =>
    String(texto ?? "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .trim();

  // Aplica los filtros al historial.
  const valoracionesFiltradas = useMemo(() => {
    const termino = normalizarTexto(busqueda);

    return valoraciones.filter((valoracion) => {
      const coincideDieta =
        !filtroDieta ||
        String(valoracion.dieta?.id_dieta) ===
          filtroDieta;

      const coincideTipo =
        !filtroTipo ||
        valoracion.tipo === filtroTipo;

      const textoBuscable = normalizarTexto(
        [
          valoracion.nutricionista?.nombre,
          valoracion.menu?.nombre_menu,
          valoracion.dieta?.nombre_dieta,
          valoracion.observaciones,
          TIPOS_VALORACION[valoracion.tipo],
        ].join(" ")
      );

      const coincideBusqueda =
        !termino ||
        textoBuscable.includes(termino);

      return (
        coincideDieta &&
        coincideTipo &&
        coincideBusqueda
      );
    });
  }, [
    valoraciones,
    filtroDieta,
    filtroTipo,
    busqueda,
  ]);

  // Orden cronológico independiente de la tabla.
  const valoracionesCronologicas = useMemo(() => {
    return [...valoracionesFiltradas].sort(
      (a, b) =>
        new Date(a.fecha) - new Date(b.fecha) ||
        Number(a.id_valoracion) -
          Number(b.id_valoracion)
    );
  }, [valoracionesFiltradas]);

  // Ordenamiento de la tabla por cualquier columna.
  const valoracionesOrdenadas = useMemo(() => {
    return [...valoracionesFiltradas].sort(
      (a, b) => {
        const valorA = obtenerValorColumna(
          a,
          orden.columna
        );

        const valorB = obtenerValorColumna(
          b,
          orden.columna
        );

        let comparacion;

        if (
          typeof valorA === "number" &&
          typeof valorB === "number"
        ) {
          comparacion = valorA - valorB;
        } else {
          comparacion = String(
            valorA
          ).localeCompare(
            String(valorB),
            "es",
            {
              sensitivity: "base",
              numeric: true,
            }
          );
        }

        if (comparacion === 0) {
          comparacion =
            Number(a.id_valoracion) -
            Number(b.id_valoracion);
        }

        return orden.direccion === "asc"
          ? comparacion
          : -comparacion;
      }
    );
  }, [
    valoracionesFiltradas,
    orden,
  ]);

  // Cambia la columna o la dirección de ordenamiento.
  const cambiarOrden = (columna) => {
    setOrden((actual) => ({
      columna,
      direccion:
        actual.columna === columna &&
        actual.direccion === "asc"
          ? "desc"
          : "asc",
    }));
  };

  // Restablece los filtros.
  const limpiarFiltros = () => {
    setFiltroDieta("");
    setFiltroTipo("");
    setBusqueda("");
  };

  // Calcula las estadísticas de las valoraciones filtradas.
  const resumen = useMemo(() => {
    const total =
      valoracionesCronologicas.length;

    if (total === 0) {
      return {
        total: 0,
        promedio: null,
        ultimaPuntuacion: null,
        mejorPuntuacion: null,
        ordinarias: 0,
        revalorizaciones: 0,
      };
    }

    const puntuaciones =
      valoracionesCronologicas.map(
        (valoracion) =>
          Number(valoracion.puntuacion)
      );

    const suma = puntuaciones.reduce(
      (acumulado, puntuacion) =>
        acumulado + puntuacion,
      0
    );

    return {
      total,
      promedio: suma / total,

      ultimaPuntuacion:
        puntuaciones[puntuaciones.length - 1],

      mejorPuntuacion:
        Math.max(...puntuaciones),

      ordinarias:
        valoracionesCronologicas.filter(
          (valoracion) =>
            valoracion.tipo === "ordinaria"
        ).length,

      revalorizaciones:
        valoracionesCronologicas.filter(
          (valoracion) =>
            valoracion.tipo === "revalorizacion"
        ).length,
    };
  }, [valoracionesCronologicas]);

  // Datos del gráfico, siempre en orden cronológico.
  const datosGrafico = useMemo(() => {
    return valoracionesCronologicas.map(
      (valoracion, index) => ({
        numero: index + 1,

        fecha: valoracion.fecha
          ?.slice(0, 10)
          .split("-")
          .reverse()
          .join("/"),

        fechaCompleta:
          formatearFecha(valoracion.fecha),

        puntuacion:
          Number(valoracion.puntuacion),

        tipo: valoracion.tipo,

        menu:
          valoracion.menu?.nombre_menu ?? "—",

        dieta:
          valoracion.dieta?.nombre_dieta ?? "—",

        nutricionista:
          valoracion.nutricionista?.nombre ?? "—",
      })
    );
  }, [valoracionesCronologicas]);

  if (!user) {
    return (
      <Card>
        <p className="text-sm text-content-muted">
          No se encontró el usuario.
        </p>
      </Card>
    );
  }

  return (
    <section className="mx-auto max-w-7xl space-y-8">

      {/* Cabecera */}
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-content">
            Mis valoraciones
          </h1>

          <p className="mt-1 text-sm text-content-muted">
            Historial de valoraciones nutricionales
            recibidas.
          </p>
        </div>

        <Button
          variant="outline"
          disabled={cargando}
          onClick={actualizarValoraciones}
        >
          Actualizar historial
        </Button>
      </header>

      {/* Estado de carga */}
      {cargando ? (
        <Card className="py-10 text-center">
          <p className="text-sm text-content-muted">
            Cargando valoraciones nutricionales...
          </p>
        </Card>
      ) : error ? (
        <ApiError
          mensaje={error.mensaje}
          onRetry={actualizarValoraciones}
        />
      ) : valoraciones.length === 0 ? (
        <Card className="py-10 text-center">
          <p className="text-sm text-content-muted">
            Aún no tienes valoraciones registradas.
          </p>
        </Card>
      ) : (
        <>

          {/* Filtros */}
          <Card className="space-y-4">
            <h2 className="font-semibold text-content">
              Filtros de búsqueda
            </h2>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">

              {/* Búsqueda por texto */}
              <div className="space-y-1">
                <label
                  htmlFor="buscar-valoracion"
                  className="block text-sm font-medium text-content"
                >
                  Buscar
                </label>

                <input
                  id="buscar-valoracion"
                  type="search"
                  value={busqueda}
                  onChange={(event) =>
                    setBusqueda(event.target.value)
                  }
                  placeholder="Menú, nutricionista..."
                  className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-content focus:border-health-500 focus:outline-none"
                />
              </div>

              {/* Filtro por dieta */}
              <div className="space-y-1">
                <label
                  htmlFor="filtro-dieta"
                  className="block text-sm font-medium text-content"
                >
                  Dieta
                </label>

                <select
                  id="filtro-dieta"
                  value={filtroDieta}
                  onChange={(event) =>
                    setFiltroDieta(
                      event.target.value
                    )
                  }
                  className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-content focus:border-health-500 focus:outline-none"
                >
                  <option value="">
                    Todas las dietas
                  </option>

                  {dietasDisponibles.map(
                    (dieta) => (
                      <option
                        key={dieta.id_dieta}
                        value={String(
                          dieta.id_dieta
                        )}
                      >
                        {dieta.nombre_dieta}
                      </option>
                    )
                  )}
                </select>
              </div>

              {/* Filtro por tipo */}
              <div className="space-y-1">
                <label
                  htmlFor="filtro-tipo"
                  className="block text-sm font-medium text-content"
                >
                  Tipo de valoración
                </label>

                <select
                  id="filtro-tipo"
                  value={filtroTipo}
                  onChange={(event) =>
                    setFiltroTipo(
                      event.target.value
                    )
                  }
                  className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-content focus:border-health-500 focus:outline-none"
                >
                  <option value="">
                    Todos los tipos
                  </option>

                  <option value="ordinaria">
                    Ordinarias
                  </option>

                  <option value="revalorizacion">
                    Revalorizaciones
                  </option>
                </select>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-content-muted">
                {valoracionesFiltradas.length} de{" "}
                {valoraciones.length} valoraciones
                encontradas.
              </p>

              <Button
                variant="outline"
                onClick={limpiarFiltros}
              >
                Limpiar filtros
              </Button>
            </div>
          </Card>

          {valoracionesFiltradas.length === 0 ? (
            <Card className="py-10 text-center">
              <p className="text-sm text-content-muted">
                No se encontraron valoraciones
                para los filtros seleccionados.
              </p>
            </Card>
          ) : (
            <>

              {/* Resumen estadístico */}
              <section
                aria-label="Resumen de valoraciones"
                className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
              >
                <ResumenCard
                  icono="≡"
                  titulo="Valoraciones recibidas"
                  valor={resumen.total}
                />

                <ResumenCard
                  icono="Ø"
                  titulo="Puntuación promedio"
                  valor={`${resumen.promedio.toFixed(1)}/100`}
                />

                <ResumenCard
                  icono="★"
                  titulo="Mejor puntuación"
                  valor={`${resumen.mejorPuntuacion}/100`}
                />

                <ResumenCard
                  icono="◷"
                  titulo="Última puntuación"
                  valor={`${resumen.ultimaPuntuacion}/100`}
                />
              </section>

              {/* Distribución por tipo */}
              <section className="grid grid-cols-1 gap-4 sm:grid-cols-2">

                <Card className="space-y-2">
                  <p className="text-sm text-content-muted">
                    Valoraciones ordinarias
                  </p>

                  <p className="text-3xl font-bold text-blue-600">
                    {resumen.ordinarias}
                  </p>

                  <p className="text-xs text-content-muted">
                    Evaluaciones realizadas por
                    tus nutricionistas.
                  </p>
                </Card>

                <Card className="space-y-2">
                  <p className="text-sm text-content-muted">
                    Revalorizaciones
                  </p>

                  <p className="text-3xl font-bold text-purple-600">
                    {resumen.revalorizaciones}
                  </p>

                  <p className="text-xs text-content-muted">
                    Evaluaciones resultantes de
                    solicitudes atendidas.
                  </p>
                </Card>
              </section>

              {/* Gráfico de evolución */}
              <section className="space-y-4">
                <header>
                  <h2 className="text-xl font-bold text-content sm:text-2xl">
                    Evolución de las puntuaciones
                  </h2>

                  <p className="mt-1 text-sm text-content-muted">
                    Puntuaciones de las valoraciones
                    seleccionadas en orden cronológico.
                  </p>
                </header>

                <Card className="space-y-4 p-6">
                  <div className="h-72 w-full">
                    <ResponsiveContainer
                      width="100%"
                      height="100%"
                    >
                      <LineChart
                        data={datosGrafico}
                        margin={{
                          top: 10,
                          right: 20,
                          left: 0,
                          bottom: 10,
                        }}
                      >
                        <CartesianGrid
                          strokeDasharray="3 3"
                          stroke="#e5e7eb"
                        />

                        <XAxis
                          dataKey="numero"
                          tick={{
                            fontSize: 12,
                          }}
                          tickFormatter={(numero) =>
                            datosGrafico[numero - 1]
                              ?.fecha ?? ""
                          }
                        />

                        <YAxis
                          domain={[0, 100]}
                          ticks={[
                            0, 20, 40,
                            60, 80, 100,
                          ]}
                          tick={{
                            fontSize: 12,
                          }}
                        />

                        <Tooltip
                          content={
                            <TooltipValoracion />
                          }
                        />

                        <Line
                          type="linear"
                          dataKey="puntuacion"
                          name="Puntuación"
                          stroke="#059669"
                          strokeWidth={2}
                          dot={{
                            fill: "#059669",
                            r: 4,
                          }}
                          activeDot={{
                            r: 6,
                          }}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>

                  <p className="text-center text-xs text-content-muted">
                    Las puntuaciones se expresan
                    en una escala de 1 a 100.
                    Cada punto representa una
                    valoración recibida.
                  </p>
                </Card>
              </section>

              {/* Tabla detallada */}
              <section className="space-y-4">
                <header>
                  <h2 className="text-xl font-bold text-content sm:text-2xl">
                    Detalle de valoraciones
                  </h2>

                  <p className="mt-1 text-sm text-content-muted">
                    Pulsa sobre una columna para
                    ordenar sus resultados.
                  </p>
                </header>

                <Card className="overflow-hidden p-0">
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">

                      <thead className="bg-gray-50 text-left text-xs uppercase tracking-wider text-content-muted">
                        <tr>
                          {COLUMNAS.map(
                            (columna) => (
                              <th
                                key={columna.clave}
                                scope="col"
                                aria-sort={
                                  orden.columna ===
                                  columna.clave
                                    ? orden.direccion === "asc"
                                      ? "ascending"
                                      : "descending"
                                    : "none"
                                }
                                className="whitespace-nowrap px-4 py-3"
                              >
                                <button
                                  type="button"
                                  onClick={() =>
                                    cambiarOrden(
                                      columna.clave
                                    )
                                  }
                                  className="flex items-center gap-2 text-left font-medium uppercase transition-colors hover:text-health-600"
                                >
                                  {columna.titulo}

                                  <span
                                    aria-hidden="true"
                                  >
                                    {orden.columna ===
                                    columna.clave
                                      ? orden.direccion === "asc"
                                        ? "▲"
                                        : "▼"
                                      : "↕"}
                                  </span>
                                </button>
                              </th>
                            )
                          )}
                        </tr>
                      </thead>

                      <tbody className="divide-y divide-gray-100">
                        {valoracionesOrdenadas.map(
                          (valoracion) => (
                            <tr
                              key={
                                valoracion.id_valoracion
                              }
                              className="transition-colors hover:bg-gray-50"
                            >
                              <td className="whitespace-nowrap px-4 py-3 text-content">
                                {formatearFecha(
                                  valoracion.fecha
                                )}
                              </td>

                              <td className="whitespace-nowrap px-4 py-3 text-content">
                                {valoracion
                                  .nutricionista
                                  ?.nombre ?? "—"}
                              </td>

                              <td className="whitespace-nowrap px-4 py-3 text-content">
                                {valoracion.menu
                                  ?.nombre_menu ?? "—"}

                                <p className="mt-1 text-xs text-content-muted">
                                  Asignación #
                                  {valoracion.id_menu_asignado}
                                </p>
                              </td>

                              <td className="whitespace-nowrap px-4 py-3 text-content">
                                {valoracion.dieta
                                  ?.nombre_dieta ?? "—"}
                              </td>

                              <td className="whitespace-nowrap px-4 py-3 font-semibold text-health-600">
                                {valoracion.puntuacion}/100
                              </td>

                              <td className="whitespace-nowrap px-4 py-3">
                                <TipoValoracion
                                  tipo={
                                    valoracion.tipo
                                  }
                                />
                              </td>

                              <td className="min-w-56 px-4 py-3 text-content-muted">
                                {valoracion.observaciones ||
                                  "Sin observaciones"}
                              </td>
                            </tr>
                          )
                        )}
                      </tbody>
                    </table>
                  </div>
                </Card>
              </section>
            </>
          )}
        </>
      )}
    </section>
  );
};