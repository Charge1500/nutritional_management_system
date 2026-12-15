import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';

import { ReportTable } from '../../components/ReportTable';
import ApiError from '../../components/ApiError';

import { useSortableData } from '../../hooks/useSortableData';
import { useApiError } from '../../hooks/useApiError';

import {
  getDietOptions,
  getReportGroupOptions,
  getMostUsedFoodsByDiet,
  DEFAULT_MOST_USED_LIMIT,
} from '../../services/reportService';

import { exportTableToPdf } from '../../utils/exportToPdf';
import { exportChartToPdf } from '../../utils/exportChartToPdf';

// Etiquetas para los niveles calóricos.
const CALORIC_LABELS = {
  bajo: 'Bajo',
  medio: 'Medio',
  alto: 'Alto',
};

// Valores iniciales de los filtros.
const INITIAL_FILTERS = {
  dietId: '',
  caloricLevel: '',
  groupId: '',
  limit: DEFAULT_MOST_USED_LIMIT,
};

// Columnas ordenables y exportables.
const COLUMNS = [
  {
    key: 'nombre_alimento',
    label: 'Alimento',
    getText: (row) => row.nombre_alimento,
  },
{
  key: 'nivel_calorico',
  label: 'Nivel calórico',
  getText: (row) =>
    CALORIC_LABELS[row.nivel_calorico] ??
    row.nivel_calorico,
  sortValue: (row) =>
    ({ bajo: 1, medio: 2, alto: 3 })[row.nivel_calorico] ?? NaN,
},
  {
    key: 'grupo',
    label: 'Grupo nutricional',
    getText: (row) => row.grupo,
  },
  {
    key: 'veces_en_menus',
    label: 'Veces en menús',
    getText: (row) => String(row.veces_en_menus),
    sortValue: (row) => row.veces_en_menus,
  },
];

const SELECT_CLASS =
  'w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm focus:border-health-500 focus:outline-none focus:ring-1 focus:ring-health-500 disabled:opacity-50';

const BUTTON_CLASS =
  'rounded-lg bg-health-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-health-700 disabled:cursor-not-allowed disabled:opacity-50 transition-colors';

const SECONDARY_BUTTON_CLASS =
  'rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-content hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50 transition-colors';

// Tarjeta de resumen estadístico.
const SummaryCard = ({ title, value, description }) => (
  <div className="rounded-xl border border-gray-100 bg-surface p-5 shadow-soft">
    <p className="text-sm font-medium text-content-muted">
      {title}
    </p>

    <p className="mt-2 break-words text-2xl font-bold text-content">
      {value}
    </p>

    <p className="mt-1 text-xs text-content-muted">
      {description}
    </p>
  </div>
);

export function ReportMostUsedFoods() {
  const [diets, setDiets] = useState([]);
  const [groups, setGroups] = useState([]);

  const [filters, setFilters] = useState({
    ...INITIAL_FILTERS,
  });

  const [rows, setRows] = useState([]);

  // Identifica los filtros correspondientes a los resultados.
  const [loadedKey, setLoadedKey] = useState(null);

  const [loadingOptions, setLoadingOptions] =
    useState(true);

  const [loading, setLoading] = useState(false);

  const [optionsAttempt, setOptionsAttempt] =
    useState(0);

  const [reportAttempt, setReportAttempt] =
    useState(0);

  const [exporting, setExporting] = useState(false);

  const [exportError, setExportError] = useState('');

  const chartRef = useRef(null);
  const exportLock = useRef(false);

  // Errores de los selectores.
  const {
    error: optionsError,
    manejarError: handleOptionsError,
    limpiarErrores: clearOptionsError,
  } = useApiError();

  // Errores de la consulta del reporte.
  const {
    error,
    manejarError,
    limpiarErrores,
  } = useApiError();

  const {
    dietId,
    caloricLevel,
    groupId,
    limit,
  } = filters;

  const queryKey = JSON.stringify([
    dietId,
    caloricLevel,
    groupId,
    limit,
    reportAttempt,
  ]);

  // Carga los selectores desde el backend.
  useEffect(() => {
    let active = true;

    const loadOptions = async () => {
      setLoadingOptions(true);
      clearOptionsError();

      try {
        const [dietData, groupData] =
          await Promise.all([
            getDietOptions(),
            getReportGroupOptions(),
          ]);

        if (!active) return;

        setDiets(dietData);
        setGroups(groupData);
      } catch (err) {
        if (active) {
          handleOptionsError(err);
        }
      } finally {
        if (active) {
          setLoadingOptions(false);
        }
      }
    };

    loadOptions();

    return () => {
      active = false;
    };
  }, [
    optionsAttempt,
    handleOptionsError,
    clearOptionsError,
  ]);

  // Consulta el reporte cada vez que cambian los filtros.
  useEffect(() => {
    let active = true;

    const loadReport = async () => {
      limpiarErrores();
      setRows([]);
      setLoadedKey(null);
      setExportError('');

      if (!dietId) {
        setLoading(false);
        return;
      }

      setLoading(true);

      try {
        const data = await getMostUsedFoodsByDiet(
          dietId,
          limit,
          {
            nivel_calorico: caloricLevel,
            id_grupo: groupId,
          }
        );

        if (!active) return;

        setRows(data);
        setLoadedKey(queryKey);
      } catch (err) {
        if (active) {
          manejarError(err);
          setLoadedKey(queryKey);
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    loadReport();

    return () => {
      active = false;
    };
  }, [
    dietId,
    caloricLevel,
    groupId,
    limit,
    queryKey,
    manejarError,
    limpiarErrores,
  ]);

  // Evita mostrar resultados correspondientes a filtros anteriores.
  const hasCurrentResults = loadedKey === queryKey;

  const isLoading =
    Boolean(dietId) &&
    (loading || !hasCurrentResults);

  const visibleRows =
    hasCurrentResults && !error ? rows : [];

  const {
    sortedRows,
    sortConfig,
    requestSort,
  } = useSortableData(visibleRows, COLUMNS);

  const selectedDiet = diets.find(
    (diet) => diet.id === dietId
  );

  const selectedGroup = groups.find(
    (group) => group.id === groupId
  );

  // Estadísticas calculadas sobre los resultados recibidos.
  const totalAppearances = visibleRows.reduce(
    (sum, food) => sum + food.veces_en_menus,
    0
  );

  const mostUsedFood = visibleRows.reduce(
    (best, food) =>
      !best ||
      food.veces_en_menus > best.veces_en_menus
        ? food
        : best,
    null
  );

  const averageAppearances =
    visibleRows.length > 0
      ? (
          totalAppearances / visibleRows.length
        ).toFixed(1)
      : '0';

  const canExport =
    !loadingOptions &&
    !optionsError &&
    !isLoading &&
    !error &&
    !exporting &&
    Boolean(selectedDiet) &&
    sortedRows.length > 0;

  const updateFilter = (key, value) => {
    setFilters((previous) => ({
      ...previous,
      [key]: value,
    }));
  };

  const clearFilters = () => {
    setFilters((previous) => ({
      ...INITIAL_FILTERS,
      dietId: previous.dietId,
    }));
  };

  const reloadReport = () => {
    setReportAttempt((previous) => previous + 1);
  };

  const reloadOptions = () => {
    setOptionsAttempt((previous) => previous + 1);
  };

  // Incluye los filtros aplicados en los documentos PDF.
  const getExportSubtitle = () => {
    const dietName = selectedDiet?.name ?? '—';

    const levelName = caloricLevel
      ? CALORIC_LABELS[caloricLevel]
      : 'Todos';

    const groupName = selectedGroup?.name ?? 'Todos';

    const date = new Date().toLocaleDateString(
      'es-ES'
    );

    return (
      `Dieta: ${dietName} | ` +
      `Nivel: ${levelName} | ` +
      `Grupo: ${groupName} | ` +
      `Límite: ${limit} | Fecha: ${date}`
    );
  };

  // Exporta la tabla respetando filtros y ordenamiento.
  const handleExportTable = () => {
    if (!canExport || exportLock.current) return;

    setExportError('');

    try {
      exportTableToPdf({
        title:
          'Reporte 2: Alimentos más utilizados',
        subtitle: getExportSubtitle(),
        columns: COLUMNS,
        rows: sortedRows,
        fileName:
          `reporte-2-alimentos-${dietId}`,
      });
    } catch {
      setExportError(
        'No se pudo exportar la tabla a PDF.'
      );
    }
  };

  // Exporta el gráfico visible.
  const handleExportChart = async () => {
    if (
      !canExport ||
      !chartRef.current ||
      exportLock.current
    ) {
      return;
    }

    exportLock.current = true;
    setExporting(true);
    setExportError('');

    try {
      await exportChartToPdf({
        element: chartRef.current,
        title:
          'Reporte 2: Apariciones por alimento',
        subtitle: getExportSubtitle(),
        fileName:
          `reporte-2-grafico-alimentos-${dietId}`,
      });
    } catch {
      setExportError(
        'No se pudo exportar el gráfico a PDF.'
      );
    } finally {
      exportLock.current = false;
      setExporting(false);
    }
  };

  return (
    <section className="space-y-6">
      <header>
        <Link
          to="/reportes"
          className="text-sm font-medium text-health-600 hover:text-health-700 transition-colors"
        >
          ← Volver a reportes
        </Link>

        <h1 className="mt-2 text-2xl font-bold text-content">
          Reporte 2: Alimentos más utilizados de una
          dieta
        </h1>

        <p className="mt-1 text-sm text-content-muted">
          Consulta los alimentos que aparecen con
          mayor frecuencia en los menús finales de
          una dieta, según su nivel calórico y grupo
          nutricional.
        </p>
      </header>

      {/* Filtros */}
      <div className="space-y-5 rounded-xl border border-gray-100 bg-surface p-6 shadow-soft">
        <h2 className="text-lg font-semibold text-content">
          Filtros del reporte
        </h2>

        {loadingOptions && (
          <p
            role="status"
            className="text-sm text-content-muted"
          >
            Cargando opciones de búsqueda...
          </p>
        )}

        {optionsError && !loadingOptions && (
          <ApiError
            mensaje={optionsError.mensaje}
            onRetry={reloadOptions}
          />
        )}

        {!loadingOptions && !optionsError && (
          <>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <div>
                <label
                  htmlFor="report-diet"
                  className="mb-1 block text-xs font-medium text-content-muted"
                >
                  Dieta
                </label>

                <select
                  id="report-diet"
                  value={dietId}
                  disabled={exporting}
                  onChange={(event) =>
                    updateFilter(
                      'dietId',
                      event.target.value
                    )
                  }
                  className={SELECT_CLASS}
                >
                  <option value="">
                    Selecciona una dieta...
                  </option>

                  {diets.map((diet) => (
                    <option
                      key={diet.id}
                      value={diet.id}
                    >
                      {diet.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="report-caloric-level"
                  className="mb-1 block text-xs font-medium text-content-muted"
                >
                  Nivel calórico
                </label>

                <select
                  id="report-caloric-level"
                  value={caloricLevel}
                  disabled={exporting}
                  onChange={(event) =>
                    updateFilter(
                      'caloricLevel',
                      event.target.value
                    )
                  }
                  className={SELECT_CLASS}
                >
                  <option value="">
                    Todos los niveles
                  </option>

                  <option value="bajo">Bajo</option>
                  <option value="medio">Medio</option>
                  <option value="alto">Alto</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="report-group"
                  className="mb-1 block text-xs font-medium text-content-muted"
                >
                  Grupo nutricional
                </label>

                <select
                  id="report-group"
                  value={groupId}
                  disabled={exporting}
                  onChange={(event) =>
                    updateFilter(
                      'groupId',
                      event.target.value
                    )
                  }
                  className={SELECT_CLASS}
                >
                  <option value="">
                    Todos los grupos
                  </option>

                  {groups.map((group) => (
                    <option
                      key={group.id}
                      value={group.id}
                    >
                      {group.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="report-limit"
                  className="mb-1 block text-xs font-medium text-content-muted"
                >
                  Máximo de resultados
                </label>

                <select
                  id="report-limit"
                  value={limit}
                  disabled={exporting}
                  onChange={(event) =>
                    updateFilter(
                      'limit',
                      Number(event.target.value)
                    )
                  }
                  className={SELECT_CLASS}
                >
                  {[5, 10, 15, 20, 50, 100].map(
                    (value) => (
                      <option
                        key={value}
                        value={value}
                      >
                        Top {value}
                      </option>
                    )
                  )}
                </select>
              </div>
            </div>

            {diets.length === 0 && (
              <p className="text-sm text-content-muted">
                No hay dietas disponibles para
                generar el reporte.
              </p>
            )}

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={clearFilters}
                disabled={exporting}
                className={SECONDARY_BUTTON_CLASS}
              >
                Limpiar filtros
              </button>

              <button
                type="button"
                onClick={reloadReport}
                disabled={
                  !dietId || isLoading || exporting
                }
                className={SECONDARY_BUTTON_CLASS}
              >
                Actualizar reporte
              </button>

              <button
                type="button"
                onClick={handleExportTable}
                disabled={!canExport}
                className={BUTTON_CLASS}
              >
                Exportar tabla a PDF
              </button>

              <button
                type="button"
                onClick={handleExportChart}
                disabled={!canExport}
                className={BUTTON_CLASS}
              >
                {exporting
                  ? 'Exportando gráfico...'
                  : 'Exportar gráfico a PDF'}
              </button>
            </div>
          </>
        )}
      </div>

      {/* Errores de exportación */}
      {exportError && (
        <p
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
        >
          {exportError}
        </p>
      )}

      {/* Estado inicial */}
      {!dietId &&
        !loadingOptions &&
        !optionsError && (
          <div className="rounded-xl border border-gray-100 bg-surface p-10 text-center shadow-soft">
            <p className="text-sm text-content-muted">
              Selecciona una dieta para generar el
              reporte de alimentos más utilizados.
            </p>
          </div>
        )}

      {/* Estado de carga */}
      {isLoading && !optionsError && (
        <div className="rounded-xl border border-gray-100 bg-surface p-10 text-center shadow-soft">
          <p
            role="status"
            className="text-sm text-content-muted"
          >
            Cargando reporte...
          </p>
        </div>
      )}

      {/* Error del reporte */}
      {dietId &&
        !isLoading &&
        error &&
        !optionsError && (
          <ApiError
            mensaje={error.mensaje}
            onRetry={reloadReport}
          />
        )}

      {/* Resultados */}
      {dietId &&
        !loadingOptions &&
        !optionsError &&
        !isLoading &&
        !error && (
          <>
            {/* Indicadores estadísticos */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <SummaryCard
                title="Alimentos encontrados"
                value={visibleRows.length}
                description="Resultados de la consulta"
              />

              <SummaryCard
                title="Total de apariciones"
                value={totalAppearances}
                description="Suma de los resultados mostrados"
              />

              <SummaryCard
                title="Alimento más utilizado"
                value={
                  mostUsedFood?.nombre_alimento ??
                  '—'
                }
                description={
                  mostUsedFood
                    ? `${mostUsedFood.veces_en_menus} apariciones`
                    : 'Sin resultados'
                }
              />

              <SummaryCard
                title="Promedio de apariciones"
                value={averageAppearances}
                description="Por alimento encontrado"
              />
            </div>

            {/* Tabla */}
            <div className="space-y-3">
              <div>
                <h2 className="text-lg font-semibold text-content">
                  Alimentos más utilizados
                </h2>

                <p className="text-sm text-content-muted">
                  {selectedDiet?.name}
                  {' · '}
                  {visibleRows.length} resultados
                </p>
              </div>

              <ReportTable
                columns={COLUMNS}
                rows={sortedRows}
                sortConfig={sortConfig}
                onSort={
                  exporting
                    ? () => {}
                    : requestSort
                }
                emptyMessage="No se encontraron alimentos que coincidan con los filtros seleccionados."
              />
            </div>

            {/* Gráfico */}
            {sortedRows.length > 0 && (
              <div className="rounded-xl border border-gray-100 bg-surface p-6 shadow-soft">
                <div ref={chartRef}>
                  <h2 className="mb-1 text-lg font-semibold text-content">
                    Apariciones por alimento
                  </h2>

                  <p className="mb-4 text-sm text-content-muted">
                    {selectedDiet?.name}
                    {' · '}
                    Top {sortedRows.length}
                  </p>

                  <ResponsiveContainer
                    width="100%"
                    height={Math.max(
                      280,
                      sortedRows.length * 34
                    )}
                  >
                    <BarChart
                      data={sortedRows}
                      layout="vertical"
                      margin={{
                        left: 8,
                        right: 32,
                        top: 8,
                        bottom: 8,
                      }}
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                      />

                      <XAxis
                        type="number"
                        allowDecimals={false}
                      />

                      <YAxis
                        type="category"
                        dataKey="nombre_alimento"
                        width={160}
                        interval={0}
                        tick={{ fontSize: 12 }}
                      />

                      <Tooltip
                        formatter={(value) => [
                          value,
                          'Apariciones',
                        ]}
                      />

                      <Bar
                        dataKey="veces_en_menus"
                        name="Veces en menús"
                        fill="#059669"
                        radius={[0, 4, 4, 0]}
                        isAnimationActive={false}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}
          </>
        )}
    </section>
  );
}