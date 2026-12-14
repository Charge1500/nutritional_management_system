import { useEffect, useMemo, useRef, useState } from "react";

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
import { useSortableData } from "../../hooks/useSortableData";
import { useApiError } from "../../hooks/useApiError";

import {
  obtenerValoracionesDePaciente,
} from "../../services/valoracionService";

import { Card } from "../../components/Card";
import { Button } from "../../components/Button";
import { ReportTable } from "../../components/ReportTable";
import ApiError from "../../components/ApiError";

import { formatearFecha } from "../../utils/dateUtils";
import { exportTableToPdf } from "../../utils/exportToPdf";
import { exportChartToPdf } from "../../utils/exportChartToPdf";

// Etiquetas de los tipos de valoración.
const TIPOS_VALORACION = {
  ordinaria: "Ordinaria",
  revalorizacion: "Revalorización",
};

// Normaliza el texto para facilitar las búsquedas.
const normalizarTexto = (texto) =>
  String(texto ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();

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
  const esRevalorizacion =
    tipo === "revalorizacion";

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

// Las mismas columnas se utilizan en la tabla
// y en la exportación a PDF.
const COLUMNAS = [
  {
    key: "fecha",
    label: "Fecha",

    getText: (valoracion) =>
      formatearFecha(valoracion.fecha),

    sortValue: (valoracion) =>
      new Date(valoracion.fecha).getTime(),
  },

  {
    key: "nutricionista",
    label: "Nutricionista",

    getText: (valoracion) =>
      valoracion.nutricionista?.nombre ?? "—",
  },

  {
    key: "menu",
    label: "Menú",

    getText: (valoracion) =>
      `${valoracion.menu?.nombre_menu ?? "—"} (Asignación #${valoracion.id_menu_asignado})`,

    sortValue: (valoracion) =>
      valoracion.menu?.nombre_menu,

    render: (valoracion) => (
      <>
        {valoracion.menu?.nombre_menu ?? "—"}

        <p className="mt-1 text-xs text-content-muted">
          Asignación #
          {valoracion.id_menu_asignado}
        </p>
      </>
    ),
  },

  {
    key: "dieta",
    label: "Dieta",

    getText: (valoracion) =>
      valoracion.dieta?.nombre_dieta ?? "—",
  },

  {
    key: "puntuacion",
    label: "Puntuación",

    getText: (valoracion) =>
      `${valoracion.puntuacion}/100`,

    sortValue: (valoracion) =>
      Number(valoracion.puntuacion),

    render: (valoracion) => (
      <span className="font-semibold text-health-600">
        {valoracion.puntuacion}/100
      </span>
    ),
  },

  {
    key: "tipo",
    label: "Tipo",

    getText: (valoracion) =>
      TIPOS_VALORACION[valoracion.tipo] ??
      valoracion.tipo,

    render: (valoracion) => (
      <TipoValoracion tipo={valoracion.tipo} />
    ),
  },

  {
    key: "observaciones",
    label: "Observaciones",

    getText: (valoracion) =>
      valoracion.observaciones ||
      "Sin observaciones",

    sortValue: (valoracion) =>
      valoracion.observaciones || null,
  },
];

// Información mostrada al seleccionar
// un punto del gráfico.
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

// Página principal de valoraciones del paciente.
export const MisValoraciones = () => {
  const { user } = useAuth();

  const idPaciente = user?.id_usuario;

  // Datos reales del backend.
  const [valoraciones, setValoraciones] =
    useState([]);

  const [cargando, setCargando] =
    useState(true);

  const [intentoCarga, setIntentoCarga] =
    useState(0);

  // Filtros de búsqueda.
  const [filtroDieta, setFiltroDieta] =
    useState("");

  const [filtroTipo, setFiltroTipo] =
    useState("");

  const [busqueda, setBusqueda] =
    useState("");

  // Referencia al elemento visual del gráfico.
  const graficoRef = useRef(null);

  // Previene exportaciones simultáneas.
  const exportacionEnCurso = useRef(false);

  const [exportando, setExportando] =
    useState(false);

  const [
    errorExportacion,
    setErrorExportacion,
  ] = useState("");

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
    if (exportacionEnCurso.current) return;

    setIntentoCarga(
      (anterior) => anterior + 1
    );
  };

  // Obtiene las dietas presentes en el historial.
  const dietasDisponibles = useMemo(() => {
    return Array.from(
      new Map(
        valoraciones
          .filter(
            (valoracion) => valoracion.dieta
          )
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

  // Aplica los filtros al historial.
  const valoracionesFiltradas = useMemo(() => {
    const termino = normalizarTexto(busqueda);

    return valoraciones.filter(
      (valoracion) => {
        const coincideDieta =
          !filtroDieta ||
          String(
            valoracion.dieta?.id_dieta
          ) === filtroDieta;

        const coincideTipo =
          !filtroTipo ||
          valoracion.tipo === filtroTipo;

        const textoBuscable =
          normalizarTexto(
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
      }
    );
  }, [
    valoraciones,
    filtroDieta,
    filtroTipo,
    busqueda,
  ]);

  // Orden cronológico independiente
  // del orden seleccionado en la tabla.
  const valoracionesCronologicas = useMemo(() => {
    return [...valoracionesFiltradas].sort(
      (a, b) =>
        new Date(a.fecha) -
          new Date(b.fecha) ||
        Number(a.id_valoracion) -
          Number(b.id_valoracion)
    );
  }, [valoracionesFiltradas]);

  // La tabla muestra inicialmente
  // las valoraciones más recientes primero.
  const filasTabla = useMemo(() => {
    return [...valoracionesCronologicas]
      .reverse()
      .map((valoracion) => ({
        ...valoracion,

        // Identificador utilizado por ReportTable.
        id: valoracion.id_valoracion,
      }));
  }, [valoracionesCronologicas]);

  // Hook compartido para cumplir RI-08.
  const {
    sortedRows,
    sortConfig,
    requestSort,
  } = useSortableData(
    filasTabla,
    COLUMNAS
  );

  // Restablece los filtros.
  const limpiarFiltros = () => {
    setFiltroDieta("");
    setFiltroTipo("");
    setBusqueda("");
  };

  // Calcula las estadísticas
  // de las valoraciones filtradas.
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
        puntuaciones[
          puntuaciones.length - 1
        ],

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

  // Determina si hay información disponible
  // para exportar a PDF.
  const puedeExportar =
    !cargando &&
    !error &&
    sortedRows.length > 0 &&
    !exportando;

  // Genera información sobre los filtros aplicados.
  const obtenerSubtituloPdf = () => {
    const dietaSeleccionada =
      dietasDisponibles.find(
        (dieta) =>
          String(dieta.id_dieta) ===
          filtroDieta
      );

    const partes = [
      `Valoraciones: ${sortedRows.length}`,
    ];

    if (dietaSeleccionada) {
      partes.push(
        `Dieta: ${dietaSeleccionada.nombre_dieta}`
      );
    }

    if (filtroTipo) {
      partes.push(
        `Tipo: ${TIPOS_VALORACION[filtroTipo]}`
      );
    }

    partes.push(
      `Generado el ${new Date().toLocaleDateString(
        "es-ES"
      )}`
    );

    return partes.join(" - ");
  };

  // Exporta la tabla o el gráfico a PDF.
  // Cumple el requisito informacional RI-07.
  const exportar = async (tipo) => {
    if (
      !puedeExportar ||
      exportacionEnCurso.current
    ) {
      return;
    }

    exportacionEnCurso.current = true;

    setExportando(true);
    setErrorExportacion("");

    try {
      const subtituloPdf =
        obtenerSubtituloPdf();

      if (tipo === "tabla") {
        exportTableToPdf({
          title:
            "Historial de valoraciones nutricionales",

          subtitle: subtituloPdf,

          columns: COLUMNAS,

          // Exporta las filas filtradas
          // y ordenadas actualmente.
          rows: sortedRows,

          fileName: "mis-valoraciones",
        });
      } else if (tipo === "grafico") {
        await exportChartToPdf({
          element: graficoRef.current,

          title:
            "Evolución de las puntuaciones",

          subtitle: subtituloPdf,

          fileName:
            "evolucion-valoraciones",
        });
      }
    } catch (err) {
      console.error(
        "Error al exportar el PDF:",
        err
      );

      setErrorExportacion(
        "No se pudo exportar el PDF. Inténtalo nuevamente."
      );
    } finally {
      exportacionEnCurso.current = false;

      setExportando(false);
    }
  };

  // Comprueba que existe un usuario autenticado.
  if (!idPaciente) {
    return (
      <Card>
        <p className="text-sm text-content-muted">
          No se encontró el usuario autenticado.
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
          disabled={cargando || exportando}
          onClick={actualizarValoraciones}
        >
          Actualizar historial
        </Button>
      </header>

      {/* Error durante la exportación */}
      {errorExportacion && (
        <ApiError
          mensaje={errorExportacion}
        />
      )}

      {/* Estado de exportación */}
      {exportando && (
        <div
          role="status"
          className="rounded-lg border border-blue-200 bg-blue-50 p-4"
        >
          <p className="text-sm text-blue-700">
            Generando documento PDF...
          </p>
        </div>
      )}

      {/* Estados de carga y error */}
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

          {/* Filtros de búsqueda */}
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
                  disabled={exportando}
                  onChange={(event) =>
                    setBusqueda(
                      event.target.value
                    )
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
                  disabled={exportando}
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
                  disabled={exportando}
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

            {/* Resultados y limpieza de filtros */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-content-muted">
                {valoracionesFiltradas.length} de{" "}
                {valoraciones.length} valoraciones
                encontradas.
              </p>

              <Button
                variant="outline"
                disabled={exportando}
                onClick={limpiarFiltros}
              >
                Limpiar filtros
              </Button>
            </div>
          </Card>

          {/* Resultados filtrados */}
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
                  valor={`${resumen.promedio.toFixed(
                    1
                  )}/100`}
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
                    Evaluaciones nutricionales
                    de revalorización.
                  </p>
                </Card>
              </section>

              {/* Gráfico de evolución */}
              <section className="space-y-4">

                {/* Cabecera del gráfico */}
                <header className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <h2 className="text-xl font-bold text-content sm:text-2xl">
                      Evolución de las puntuaciones
                    </h2>

                    <p className="mt-1 text-sm text-content-muted">
                      Puntuaciones de las valoraciones
                      seleccionadas en orden cronológico.
                    </p>
                  </div>

                  {/* Exportación del gráfico a PDF */}
                  <Button
                    type="button"
                    variant="outline"
                    disabled={!puedeExportar}
                    onClick={() =>
                      exportar("grafico")
                    }
                  >
                    Exportar gráfico a PDF
                  </Button>
                </header>

                <Card className="space-y-4 p-6">

                  {/* Elemento capturado para el PDF */}
                  <div
                    ref={graficoRef}
                    className="h-72 w-full bg-white"
                  >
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
                            datosGrafico[
                              numero - 1
                            ]?.fecha ?? ""
                          }
                        />

                        <YAxis
                          domain={[0, 100]}
                          ticks={[
                            0,
                            20,
                            40,
                            60,
                            80,
                            100,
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
                          isAnimationActive={false}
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

                {/* Cabecera de la tabla */}
                <header className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <h2 className="text-xl font-bold text-content sm:text-2xl">
                      Detalle de valoraciones
                    </h2>

                    <p className="mt-1 text-sm text-content-muted">
                      Pulsa sobre una columna para
                      ordenar sus resultados.
                    </p>
                  </div>

                  {/* Exportación de tabla a PDF */}
                  <Button
                    type="button"
                    variant="outline"
                    disabled={!puedeExportar}
                    onClick={() =>
                      exportar("tabla")
                    }
                  >
                    Exportar tabla a PDF
                  </Button>
                </header>

                {/* Tabla compartida con ordenamiento */}
                <ReportTable
                  columns={COLUMNAS}
                  rows={sortedRows}
                  sortConfig={sortConfig}
                  onSort={requestSort}
                  emptyMessage="No hay valoraciones para mostrar."
                />
              </section>
            </>
          )}
        </>
      )}
    </section>
  );
};