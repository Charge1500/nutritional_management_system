
import {
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import { Link } from 'react-router-dom';

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';

import { ReportTable } from '../../components/ReportTable';
import ApiError from '../../components/ApiError';

import { useAuth } from '../../hooks/useAuth';
import { useApiError } from '../../hooks/useApiError';
import { useSortableData } from '../../hooks/useSortableData';

import {
  getDietComparison,
  getDietOptions,
} from '../../services/reportService';

import { exportTableToPdf } from '../../utils/exportToPdf';
import { exportChartToPdf } from '../../utils/exportChartToPdf';

// ============================================================
// CONSTANTES
// ============================================================

const DEFAULT_TOLERANCE = '5';

const EMPTY_ROWS = [];

const LEVELS = [
  {
    key: 'bajo',
    label: 'Bajo',
    color: '#22c55e',
  },
  {
    key: 'medio',
    label: 'Medio',
    color: '#f59e0b',
  },
  {
    key: 'alto',
    label: 'Alto',
    color: '#ef4444',
  },
];

const MACRONUTRIENTS = [
  {
    key: 'proteins',
    label: 'Proteínas',
    color: '#3b82f6',
  },
  {
    key: 'carbohydrates',
    label: 'Carbohidratos',
    color: '#059669',
  },
  {
    key: 'fats',
    label: 'Grasas',
    color: '#f59e0b',
  },
];

const GROUP_COLORS = [
  '#059669',
  '#f59e0b',
  '#3b82f6',
  '#ef4444',
  '#8b5cf6',
  '#ec4899',
  '#14b8a6',
  '#f97316',
];

const PANEL_CLASS =
  'bg-surface p-6 rounded-xl shadow-soft border border-gray-100';

const PRIMARY_BUTTON =
  'rounded-lg bg-health-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-health-700 disabled:cursor-not-allowed disabled:opacity-50 transition-colors';

const SECONDARY_BUTTON =
  'rounded-lg border border-gray-200 bg-surface px-4 py-2 text-sm font-medium text-content hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50 transition-colors';

// ============================================================
// FORMATEADORES
// ============================================================

function formatNumber(value, decimals = 1) {
  if (
    value == null ||
    !Number.isFinite(Number(value))
  ) {
    return '—';
  }

  return Number(value).toFixed(decimals);
}

function formatPercentage(value) {
  if (
    value == null ||
    !Number.isFinite(Number(value))
  ) {
    return '—';
  }

  return `${Number(value).toFixed(1)} %`;
}

function formatBalance(value) {
  if (value === true) {
    return 'Cumple';
  }

  if (value === false) {
    return 'No cumple';
  }

  return 'No evaluable';
}

function isValidTolerance(value) {
  if (String(value).trim() === '') {
    return false;
  }

  const number = Number(value);

  return (
    Number.isFinite(number) &&
    number >= 0 &&
    number <= 100
  );
}

function getLevelCount(row, level) {
  return (
    row.byLevel.find(
      (item) => item.level === level
    )?.foodCount ?? 0
  );
}

function getGroupCount(row, group) {
  return (
    row.byGroup.find(
      (item) => item.group === group
    )?.foodCount ?? 0
  );
}

function getLevelPercentage(row, level) {
  if (row.totalFoodAppearances === 0) {
    return null;
  }

  return (
    getLevelCount(row, level) /
    row.totalFoodAppearances
  ) * 100;
}

// ============================================================
// COLUMNAS DE LA TABLA GENERAL
// ============================================================

const GENERAL_COLUMNS = [
  {
    key: 'dietName',
    label: 'Dieta',
    getText: (row) => row.dietName,
  },
  {
    key: 'analyzedMenus',
    label: 'Menús analizados',
    getText: (row) =>
      String(row.analyzedMenus),
    sortValue: (row) =>
      row.analyzedMenus,
  },
  {
    key: 'totalFoodAppearances',
    label: 'Apariciones de alimentos',
    getText: (row) =>
      String(row.totalFoodAppearances),
    sortValue: (row) =>
      row.totalFoodAppearances,
  },
  {
    key: 'averageCalories',
    label: 'kcal promedio por menú',
    getText: (row) =>
      formatNumber(row.averageCalories),
    sortValue: (row) =>
      row.averageCalories,
  },
  {
    key: 'ide',
    label: 'IDE (p.p.)',
    getText: (row) =>
      formatNumber(row.ide, 2),
    sortValue: (row) =>
      row.ide,
  },
  {
    key: 'meetsBalance',
    label: 'Equilibrio',
    getText: (row) =>
      formatBalance(row.meetsBalance),

    sortValue: (row) => {
      if (row.meetsBalance == null) {
        return null;
      }

      return row.meetsBalance ? 1 : 0;
    },

    render: (row) => {
      const color =
        row.meetsBalance === true
          ? 'bg-green-100 text-green-700'
          : row.meetsBalance === false
            ? 'bg-red-100 text-red-700'
            : 'bg-gray-100 text-gray-600';

      return (
        <span
          className={`inline-flex rounded-full px-3 py-1 text-xs font-medium ${color}`}
        >
          {formatBalance(row.meetsBalance)}
        </span>
      );
    },
  },
];

// ============================================================
// COLUMNAS POR NIVEL CALÓRICO
// ============================================================

const LEVEL_COLUMNS = [
  {
    key: 'dietName',
    label: 'Dieta',
    getText: (row) => row.dietName,
  },

  ...LEVELS.flatMap((level) => [
    {
      key: `${level.key}-count`,
      label: level.label,

      getText: (row) =>
        String(
          getLevelCount(row, level.key)
        ),

      sortValue: (row) =>
        getLevelCount(row, level.key),
    },
    {
      key: `${level.key}-percentage`,
      label: `${level.label} (%)`,

      getText: (row) =>
        formatPercentage(
          getLevelPercentage(row, level.key)
        ),

      sortValue: (row) =>
        getLevelPercentage(row, level.key),
    },
  ]),

  {
    key: 'totalFoodAppearances',
    label: 'Total de apariciones',

    getText: (row) =>
      String(row.totalFoodAppearances),

    sortValue: (row) =>
      row.totalFoodAppearances,
  },
];

// ============================================================
// COLUMNAS DE MACRONUTRIENTES
// ============================================================

const MACRO_COLUMNS = [
  {
    key: 'dietName',
    label: 'Dieta',
    getText: (row) => row.dietName,
  },

  ...MACRONUTRIENTS.map((macro) => ({
    key: macro.key,
    label: `${macro.label} (%)`,

    getText: (row) =>
      formatPercentage(
        row.macronutrients?.[macro.key]
      ),

    sortValue: (row) =>
      row.macronutrients?.[macro.key] ?? null,
  })),
];

// ============================================================
// COMPONENTE DE INDICADOR
// ============================================================

function SummaryCard({
  title,
  value,
  description,
}) {
  return (
    <div className={PANEL_CLASS}>
      <p className="text-sm font-medium text-content-muted">
        {title}
      </p>

      <p className="mt-2 text-3xl font-bold text-content">
        {value}
      </p>

      <p className="mt-1 text-xs text-content-muted">
        {description}
      </p>
    </div>
  );
}

// ============================================================
// COMPONENTE DE TABLA EXPORTABLE
// ============================================================

function ComparisonTable({
  title,
  description,
  columns,
  rows,
  sortConfig,
  onSort,
  onExport,
  disabled,
  emptyMessage,
}) {
  return (
    <div className={PANEL_CLASS}>

      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">

        <div>
          <h2 className="text-lg font-semibold text-content">
            {title}
          </h2>

          {description && (
            <p className="mt-1 text-sm text-content-muted">
              {description}
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={onExport}
          disabled={disabled || rows.length === 0}
          className={PRIMARY_BUTTON}
          aria-label={`Exportar tabla: ${title}`}
        >
          Exportar tabla a PDF
        </button>

      </div>

      <div className="overflow-x-auto">
        <ReportTable
          columns={columns}
          rows={rows}
          sortConfig={sortConfig}
          onSort={disabled ? () => {} : onSort}
          emptyMessage={emptyMessage}
        />
      </div>

    </div>
  );
}

// ============================================================
// COMPONENTE DE GRÁFICO EXPORTABLE
// ============================================================

function ComparisonChart({
  title,
  description,
  chartId,
  data,
  series,
  exportingChart,
  onExport,
  hasData = true,
  percentage = false,
  integerValues = false,
  stacked = false,
  emptyMessage = 'No hay datos suficientes para representar este gráfico.',
}) {
  const chartRef = useRef(null);

  const exporting =
    exportingChart === chartId;

  const disabled =
    Boolean(exportingChart) || !hasData;

  return (
    <div className={PANEL_CLASS}>

      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">

        <div>
          <h2 className="text-lg font-semibold text-content">
            {title}
          </h2>

          {description && (
            <p className="mt-1 text-sm text-content-muted">
              {description}
            </p>
          )}
        </div>

        <button
          type="button"
          disabled={disabled}
          className={PRIMARY_BUTTON}
          aria-label={`Exportar gráfico: ${title}`}
          onClick={() =>
            onExport(
              chartId,
              chartRef.current,
              title
            )
          }
        >
          {exporting
            ? 'Exportando gráfico...'
            : 'Exportar gráfico a PDF'}
        </button>

      </div>

      {hasData ? (
        <div className="overflow-x-auto">

          <div
            ref={chartRef}
            className="bg-white p-3"
            style={{
              minWidth: Math.max(
                320,
                data.length * 140
              ),
            }}
          >
            <ResponsiveContainer
              width="100%"
              height={340}
            >
              <BarChart
                data={data}
                margin={{
                  top: 10,
                  right: 24,
                  left: 10,
                  bottom: 10,
                }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                />

                <XAxis
                  dataKey="dietName"
                  interval={0}
                  tick={{ fontSize: 12 }}
                />

                <YAxis
                  allowDecimals={!integerValues}
                  domain={
                    percentage
                      ? [0, 100]
                      : [0, 'auto']
                  }
                  tickFormatter={
                    percentage
                      ? (value) => `${value}%`
                      : undefined
                  }
                />

                <Tooltip
                  formatter={(value) => {
                    if (percentage) {
                      return formatPercentage(value);
                    }

                    return formatNumber(
                      value,
                      integerValues ? 0 : 2
                    );
                  }}
                />

                <Legend />

                {series.map((item) => (
                  <Bar
                    key={item.key}
                    dataKey={item.key}
                    name={item.label}
                    fill={item.color}
                    stackId={
                      stacked
                        ? 'comparison'
                        : undefined
                    }
                    isAnimationActive={false}
                  />
                ))}

              </BarChart>
            </ResponsiveContainer>
          </div>

        </div>
      ) : (
        <p className="py-8 text-center text-sm text-content-muted">
          {emptyMessage}
        </p>
      )}

    </div>
  );
}

// ============================================================
// COMPONENTE PRINCIPAL
// ============================================================

function DietComparisonContent() {

  // ----------------------------------------------------------
  // ESTADOS DE LOS FILTROS
  // ----------------------------------------------------------

  const [diets, setDiets] = useState([]);

  const [selectedIds, setSelectedIds] =
    useState([]);

  const [tolerance, setTolerance] =
    useState(DEFAULT_TOLERANCE);

  // ----------------------------------------------------------
  // ESTADOS DE CARGA
  // ----------------------------------------------------------

  const [loadingOptions, setLoadingOptions] =
    useState(true);

  const [loadingReport, setLoadingReport] =
    useState(false);

  const [rows, setRows] =
    useState([]);

  const [loadedReportKey, setLoadedReportKey] =
    useState(null);

  const [optionsAttempt, setOptionsAttempt] =
    useState(0);

  const [reportAttempt, setReportAttempt] =
    useState(0);

  // ----------------------------------------------------------
  // ESTADOS DE EXPORTACIÓN
  // ----------------------------------------------------------

  const [exportingChart, setExportingChart] =
    useState(null);

  const [exportError, setExportError] =
    useState('');

  const exportLock = useRef(false);

  // ----------------------------------------------------------
  // MANEJO DE ERRORES
  // ----------------------------------------------------------

  const {
    error: optionsError,
    manejarError: handleOptionsError,
    limpiarErrores: clearOptionsError,
  } = useApiError();

  const {
    error: reportError,
    manejarError: handleReportError,
    limpiarErrores: clearReportError,
  } = useApiError();

  // ----------------------------------------------------------
  // ESTADOS DERIVADOS
  // ----------------------------------------------------------

  const validTolerance =
    isValidTolerance(tolerance);

  const numericTolerance =
    validTolerance
      ? Number(tolerance)
      : null;

  const canQuery =
    !loadingOptions &&
    !optionsError &&
    selectedIds.length >= 2 &&
    validTolerance;

  const reportKey = JSON.stringify([
    selectedIds,
    numericTolerance,
    reportAttempt,
  ]);

  const isReportLoading =
    canQuery &&
    (
      loadingReport ||
      loadedReportKey !== reportKey
    );

  const visibleRows =
    canQuery &&
    !isReportLoading &&
    !reportError &&
    loadedReportKey === reportKey
      ? rows
      : EMPTY_ROWS;

  const hasResults =
    visibleRows.length > 0;

  const isExporting =
    Boolean(exportingChart);

  // ==========================================================
  // CARGAR DIETAS
  // ==========================================================

  useEffect(() => {
    let active = true;

    const loadOptions = async () => {

      setLoadingOptions(true);
      setDiets([]);
      setSelectedIds([]);

      clearOptionsError();

      try {
        const data =
          await getDietOptions();

        if (!active) return;

        setDiets(data);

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
    clearOptionsError,
    handleOptionsError,
  ]);

  // ==========================================================
  // CARGAR COMPARACIÓN
  // ==========================================================

  useEffect(() => {
    let active = true;

    const loadComparison = async () => {

      setRows([]);
      setLoadedReportKey(null);
      setExportError('');

      clearReportError();

      if (!canQuery) {
        setLoadingReport(false);
        return;
      }

      setLoadingReport(true);

      try {

        const result =
          await getDietComparison(
            selectedIds,
            numericTolerance
          );

        if (!active) return;

        setRows(result);

        setLoadedReportKey(reportKey);

      } catch (err) {

        if (active) {
          handleReportError(err);

          setLoadedReportKey(reportKey);
        }

      } finally {

        if (active) {
          setLoadingReport(false);
        }

      }
    };

    loadComparison();

    return () => {
      active = false;
    };

  }, [
    canQuery,
    selectedIds,
    numericTolerance,
    reportKey,
    clearReportError,
    handleReportError,
  ]);

  // ==========================================================
  // GRUPOS NUTRICIONALES DISPONIBLES
  // ==========================================================

  const allGroups = useMemo(() => {

    const groups = new Set();

    visibleRows.forEach((row) => {
      row.byGroup.forEach((item) => {
        groups.add(item.group);
      });
    });

    return Array.from(groups).sort(
      (a, b) => a.localeCompare(b, 'es')
    );

  }, [visibleRows]);

  // Las columnas de grupos se generan dinámicamente
  // a partir de los resultados reales del backend.

  const groupColumns = useMemo(() => [

    {
      key: 'dietName',
      label: 'Dieta',
      getText: (row) => row.dietName,
    },

    ...allGroups.map((group, index) => ({
      key: `group-${index}`,
      label: group,

      getText: (row) =>
        String(getGroupCount(row, group)),

      sortValue: (row) =>
        getGroupCount(row, group),
    })),

  ], [allGroups]);

  // ==========================================================
  // ORDENAMIENTO INDEPENDIENTE DE LAS TABLAS
  // ==========================================================

  const generalSorting =
    useSortableData(
      visibleRows,
      GENERAL_COLUMNS
    );

  const levelSorting =
    useSortableData(
      visibleRows,
      LEVEL_COLUMNS
    );

  const groupSorting =
    useSortableData(
      visibleRows,
      groupColumns
    );

  const macroSorting =
    useSortableData(
      visibleRows,
      MACRO_COLUMNS
    );

  // ==========================================================
  // ESTADÍSTICAS GENERALES
  // ==========================================================

  const statistics = useMemo(() => {

    const totalMenus = visibleRows.reduce(
      (total, row) =>
        total + row.analyzedMenus,
      0
    );

    const totalFoods = visibleRows.reduce(
      (total, row) =>
        total + row.totalFoodAppearances,
      0
    );

    const balancedDiets =
      visibleRows.filter(
        (row) => row.meetsBalance === true
      ).length;

    const evaluatedDiets =
      visibleRows.filter(
        (row) => row.meetsBalance != null
      ).length;

    return {
      totalMenus,
      totalFoods,
      balancedDiets,
      evaluatedDiets,
    };

  }, [visibleRows]);

  // ==========================================================
  // DATOS PARA LOS GRÁFICOS
  // ==========================================================

  const generalChartData =
    generalSorting.sortedRows.map((row) => ({
      id: row.id,
      dietName: row.dietName,
      averageCalories: row.averageCalories,
      ide: row.ide,
    }));

  const levelChartData =
    levelSorting.sortedRows.map((row) => ({
      id: row.id,
      dietName: row.dietName,

      bajo: getLevelCount(row, 'bajo'),
      medio: getLevelCount(row, 'medio'),
      alto: getLevelCount(row, 'alto'),
    }));

  const groupSeries = allGroups.map(
    (group, index) => ({
      key: `group_${index}`,
      label: group,
      color:
        GROUP_COLORS[
          index % GROUP_COLORS.length
        ],
    })
  );

  const groupChartData =
    groupSorting.sortedRows.map((row) => {

      const entry = {
        id: row.id,
        dietName: row.dietName,
      };

      allGroups.forEach((group, index) => {

        entry[`group_${index}`] =
          getGroupCount(row, group);

      });

      return entry;
    });

  const macroChartData =
    macroSorting.sortedRows.map((row) => ({
      id: row.id,
      dietName: row.dietName,

      proteins:
        row.macronutrients?.proteins ?? null,

      carbohydrates:
        row.macronutrients?.carbohydrates ?? null,

      fats:
        row.macronutrients?.fats ?? null,
    }));

  const hasCalorieData =
    visibleRows.some(
      (row) => row.averageCalories != null
    );

  const hasIdeData =
    visibleRows.some(
      (row) => row.ide != null
    );

  const hasLevelData =
    visibleRows.some(
      (row) => row.totalFoodAppearances > 0
    );

  const hasGroupData =
    allGroups.length > 0 &&
    visibleRows.some((row) =>
      row.byGroup.some(
        (group) => group.foodCount > 0
      )
    );

  const hasMacroData =
    visibleRows.some(
      (row) => row.macronutrients != null
    );

  // ==========================================================
  // CONTROLADORES DE FILTROS
  // ==========================================================

  const toggleDiet = (dietId) => {

    if (exportLock.current) return;

    setSelectedIds((current) =>
      current.includes(dietId)
        ? current.filter(
            (id) => id !== dietId
          )
        : [...current, dietId]
    );
  };

  const selectAllDiets = () => {

    if (exportLock.current) return;

    setSelectedIds(
      diets.map((diet) => diet.id)
    );
  };

  const handleToleranceChange = (event) => {

    if (exportLock.current) return;

    setTolerance(event.target.value);
  };

  const clearFilters = () => {

    if (exportLock.current) return;

    setSelectedIds([]);

    setTolerance(DEFAULT_TOLERANCE);

    setExportError('');
  };

  const reloadOptions = () => {

    if (exportLock.current) return;

    setOptionsAttempt(
      (current) => current + 1
    );
  };

  const reloadReport = () => {

    if (
      exportLock.current ||
      !canQuery
    ) {
      return;
    }

    setReportAttempt(
      (current) => current + 1
    );
  };

  // ==========================================================
  // EXPORTACIÓN A PDF
  // ==========================================================

  const buildSubtitle = () => {

    const names = visibleRows
      .map((row) => row.dietName)
      .join(', ');

    return (
      `Dietas: ${names}` +
      ` | Tolerancia: ${numericTolerance} p.p.` +
      ` | Fecha: ${new Date().toLocaleDateString('es-ES')}`
    );
  };

  const buildFileName = (section) => {

    return (
      `reporte-5-${section}-` +
      selectedIds.join('-')
    );
  };

  const handleExportTable = (
    title,
    section,
    columns,
    tableRows
  ) => {

    if (
      exportLock.current ||
      isReportLoading ||
      !hasResults ||
      tableRows.length === 0
    ) {
      return;
    }

    setExportError('');

    try {

      exportTableToPdf({
        title: `Reporte 5: ${title}`,
        subtitle: buildSubtitle(),
        columns,
        rows: tableRows,
        fileName: buildFileName(section),
      });

    } catch {

      setExportError(
        'No se pudo exportar la tabla a PDF.'
      );

    }
  };

  const handleExportChart = async (
    chartId,
    element,
    title
  ) => {

    if (
      exportLock.current ||
      isReportLoading ||
      !hasResults ||
      !element
    ) {
      return;
    }

    exportLock.current = true;

    setExportingChart(chartId);

    setExportError('');

    try {

      await exportChartToPdf({
        element,
        title: `Reporte 5: ${title}`,
        subtitle: buildSubtitle(),
        fileName: buildFileName(
          `grafico-${chartId}`
        ),
      });

    } catch {

      setExportError(
        'No se pudo exportar el gráfico a PDF.'
      );

    } finally {

      exportLock.current = false;

      setExportingChart(null);

    }
  };

  // ==========================================================
  // INTERFAZ
  // ==========================================================

  return (
    <section className="space-y-6">

      {/* ENCABEZADO */}

      <header>

        <Link
          to="/reportes"
          className="text-sm font-medium text-health-600 hover:text-health-700 transition-colors"
        >
          ← Volver a reportes
        </Link>

        <h1 className="mt-2 text-2xl font-bold text-content">
          Reporte 5: Comparación de menús entre dietas
        </h1>

        <p className="mt-1 text-sm text-content-muted">
          Compara los menús aprobados de distintas dietas,
          su distribución nutricional, aporte calórico
          y cumplimiento de los criterios de equilibrio.
        </p>

      </header>

      {/* FILTROS */}

      <div className={PANEL_CLASS}>

        <h2 className="mb-4 text-lg font-semibold text-content">
          Filtros de comparación
        </h2>

        {loadingOptions && (
          <p
            role="status"
            className="text-sm text-content-muted"
          >
            Cargando dietas...
          </p>
        )}

        {!loadingOptions && optionsError && (
          <ApiError
            mensaje={optionsError.mensaje}
            onRetry={reloadOptions}
          />
        )}

        {!loadingOptions && !optionsError && (

          <div className="space-y-5">

            {/* SELECTOR MÚLTIPLE */}

            <fieldset disabled={isExporting}>

              <legend className="mb-3 text-sm font-medium text-content">
                Dietas a comparar (mínimo 2)
              </legend>

              {diets.length === 0 ? (

                <p className="text-sm text-content-muted">
                  No hay dietas guardadas disponibles.
                </p>

              ) : (

                <div className="flex flex-wrap gap-2">

                  {diets.map((diet) => {

                    const checked =
                      selectedIds.includes(
                        diet.id
                      );

                    return (
                      <label
                        key={diet.id}
                        className={`inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm transition-colors ${
                          checked
                            ? 'border-health-500 bg-health-50 text-health-700'
                            : 'border-gray-200 bg-surface text-content'
                        } ${
                          isExporting
                            ? 'cursor-not-allowed opacity-60'
                            : 'cursor-pointer'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          disabled={isExporting}
                          onChange={() =>
                            toggleDiet(diet.id)
                          }
                          className="accent-health-600"
                        />

                        {diet.name}
                      </label>
                    );

                  })}

                </div>
              )}

              <div className="mt-3 flex flex-wrap items-center gap-3">

                <p className="text-xs text-content-muted">
                  {selectedIds.length} de {diets.length} dietas seleccionadas
                </p>

                <button
                  type="button"
                  disabled={
                    isExporting ||
                    diets.length === 0 ||
                    selectedIds.length === diets.length
                  }
                  onClick={selectAllDiets}
                  className="text-sm font-medium text-health-600 hover:text-health-700 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Seleccionar todas
                </button>

              </div>

            </fieldset>

            {/* TOLERANCIA */}

            <div>

              <label
                htmlFor="comparison-tolerance"
                className="mb-2 block text-sm font-medium text-content"
              >
                Tolerancia de equilibrio (p.p.)
              </label>

              <input
                id="comparison-tolerance"
                type="number"
                min="0"
                max="100"
                step="0.1"
                value={tolerance}
                disabled={isExporting}
                onChange={handleToleranceChange}
                aria-invalid={!validTolerance}
                aria-describedby="tolerance-description"
                className={`w-full max-w-xs rounded-lg border bg-surface px-3 py-2 text-sm text-content outline-none focus:border-health-500 focus:ring-2 focus:ring-health-100 disabled:opacity-60 ${
                  !validTolerance
                    ? 'border-red-500'
                    : 'border-gray-200'
                }`}
              />

              <p
                id="tolerance-description"
                className="mt-2 text-xs text-content-muted"
              >
                Desviación máxima permitida para evaluar
                el equilibrio de los menús automáticos.
                El valor debe estar entre 0 y 100.
              </p>

              {!validTolerance && (

                <p
                  role="alert"
                  className="mt-1 text-sm text-red-600"
                >
                  La tolerancia debe ser un número entre 0 y 100.
                </p>

              )}

            </div>

            {/* ACCIONES */}

            <div className="flex flex-wrap items-center gap-3">

              <button
                type="button"
                onClick={clearFilters}
                disabled={
                  isExporting ||
                  (
                    selectedIds.length === 0 &&
                    tolerance === DEFAULT_TOLERANCE
                  )
                }
                className={SECONDARY_BUTTON}
              >
                Limpiar filtros
              </button>

              <button
                type="button"
                onClick={reloadReport}
                disabled={
                  !canQuery ||
                  isReportLoading ||
                  isExporting
                }
                className={PRIMARY_BUTTON}
              >
                Actualizar reporte
              </button>

            </div>

          </div>

        )}

      </div>

      {/* ESTADO INICIAL */}

      {!loadingOptions &&
        !optionsError &&
        diets.length > 0 &&
        selectedIds.length < 2 && (

          <div className={PANEL_CLASS}>
            <p className="text-sm text-content-muted">
              Selecciona al menos 2 dietas para generar
              el reporte de comparación.
            </p>
          </div>

        )}

      {/* CARGA DEL REPORTE */}

      {isReportLoading && (

        <div className={PANEL_CLASS}>

          <p
            role="status"
            className="text-sm text-content-muted"
          >
            Cargando reporte...
          </p>

        </div>

      )}

      {/* ERROR DEL REPORTE */}

      {canQuery &&
        !isReportLoading &&
        reportError && (

          <ApiError
            mensaje={reportError.mensaje}
            onRetry={reloadReport}
          />

        )}

      {/* RESULTADOS VACÍOS */}

      {canQuery &&
        !isReportLoading &&
        !reportError &&
        loadedReportKey === reportKey &&
        !hasResults && (

          <div className={PANEL_CLASS}>

            <p className="text-sm text-content-muted">
              No hay datos para comparar las dietas seleccionadas.
            </p>

          </div>

        )}

      {/* ERROR DE EXPORTACIÓN */}

      {exportError && (

        <ApiError mensaje={exportError} />

      )}

      {/* RESULTADOS */}

      {hasResults && (

        <>

          {/* RESUMEN */}

          <div>

            <h2 className="text-xl font-semibold text-content">
              Resultados de la comparación
            </h2>

            <p className="mt-1 text-sm text-content-muted">
              Tolerancia aplicada: {numericTolerance} puntos porcentuales.
            </p>

          </div>

          {/* INDICADORES */}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">

            <SummaryCard
              title="Dietas analizadas"
              value={visibleRows.length}
              description="Dietas incluidas en la comparación"
            />

            <SummaryCard
              title="Menús analizados"
              value={statistics.totalMenus}
              description="Total de menús aprobados"
            />

            <SummaryCard
              title="Apariciones de alimentos"
              value={statistics.totalFoods}
              description="Alimentos contabilizados en los menús"
            />

            <SummaryCard
              title="Dietas que cumplen equilibrio"
              value={
                statistics.evaluatedDiets === 0
                  ? '—'
                  : `${statistics.balancedDiets}/${statistics.evaluatedDiets}`
              }
              description={
                statistics.evaluatedDiets === 0
                  ? 'No hay dietas evaluables'
                  : 'Respecto a las dietas evaluables'
              }
            />

          </div>

          {/* COMPARACIÓN GENERAL */}

          <ComparisonTable
            title="Comparación general"
            description="Aporte calórico, cantidad de menús e indicadores de equilibrio."
            columns={GENERAL_COLUMNS}
            rows={generalSorting.sortedRows}
            sortConfig={generalSorting.sortConfig}
            onSort={generalSorting.requestSort}
            disabled={isExporting}
            emptyMessage="No hay dietas disponibles para comparar."
            onExport={() =>
              handleExportTable(
                'Comparación general de dietas',
                'comparacion-general',
                GENERAL_COLUMNS,
                generalSorting.sortedRows
              )
            }
          />

          {/* GRÁFICOS GENERALES */}

          <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">

            <ComparisonChart
              title="Aporte calórico promedio por menú"
              description="Promedio en kcal de los menús con información nutricional completa."
              chartId="aporte-calorico"
              data={generalChartData}
              series={[
                {
                  key: 'averageCalories',
                  label: 'kcal promedio',
                  color: '#059669',
                },
              ]}
              exportingChart={exportingChart}
              onExport={handleExportChart}
              hasData={hasCalorieData}
              emptyMessage="No hay menús con información calórica completa."
            />

            <ComparisonChart
              title="Índice de Desviación de Equilibrio"
              description={`Desviación en puntos porcentuales. Tolerancia aplicada: ${numericTolerance} p.p.`}
              chartId="ide"
              data={generalChartData}
              series={[
                {
                  key: 'ide',
                  label: 'IDE',
                  color: '#3b82f6',
                },
              ]}
              exportingChart={exportingChart}
              onExport={handleExportChart}
              hasData={hasIdeData}
              emptyMessage="No hay información suficiente para calcular el IDE."
            />

          </div>

          {/* DISTRIBUCIÓN POR NIVEL CALÓRICO */}

          <ComparisonTable
            title="Distribución por nivel calórico"
            description="Cantidad y porcentaje de apariciones de alimentos de cada nivel calórico."
            columns={LEVEL_COLUMNS}
            rows={levelSorting.sortedRows}
            sortConfig={levelSorting.sortConfig}
            onSort={levelSorting.requestSort}
            disabled={isExporting}
            emptyMessage="No hay niveles calóricos disponibles."
            onExport={() =>
              handleExportTable(
                'Distribución por nivel calórico',
                'niveles-caloricos',
                LEVEL_COLUMNS,
                levelSorting.sortedRows
              )
            }
          />

          <ComparisonChart
            title="Distribución por nivel calórico"
            description="Comparación de las apariciones de alimentos de nivel bajo, medio y alto."
            chartId="niveles-caloricos"
            data={levelChartData}
            series={LEVELS}
            exportingChart={exportingChart}
            onExport={handleExportChart}
            integerValues
            hasData={hasLevelData}
            emptyMessage="No hay apariciones de alimentos por nivel calórico."
          />

          {/* DISTRIBUCIÓN POR GRUPO NUTRICIONAL */}

          {allGroups.length > 0 ? (

            <ComparisonTable
              title="Distribución por grupo nutricional"
              description="Cantidad de apariciones de alimentos pertenecientes a cada grupo nutricional."
              columns={groupColumns}
              rows={groupSorting.sortedRows}
              sortConfig={groupSorting.sortConfig}
              onSort={groupSorting.requestSort}
              disabled={isExporting}
              emptyMessage="No hay grupos nutricionales disponibles."
              onExport={() =>
                handleExportTable(
                  'Distribución por grupo nutricional',
                  'grupos-nutricionales',
                  groupColumns,
                  groupSorting.sortedRows
                )
              }
            />

          ) : (

            <div className={PANEL_CLASS}>

              <h2 className="text-lg font-semibold text-content">
                Distribución por grupo nutricional
              </h2>

              <p className="mt-2 text-sm text-content-muted">
                No hay grupos nutricionales representados en los menús analizados.
              </p>

            </div>

          )}

          <ComparisonChart
            title="Distribución por grupo nutricional"
            description="Comparación de los grupos nutricionales presentes en los menús de cada dieta."
            chartId="grupos-nutricionales"
            data={groupChartData}
            series={groupSeries}
            exportingChart={exportingChart}
            onExport={handleExportChart}
            integerValues
            hasData={hasGroupData}
            emptyMessage="No hay apariciones de alimentos por grupo nutricional."
          />

          {/* MACRONUTRIENTES */}

          <ComparisonTable
            title="Distribución de macronutrientes"
            description="Porcentaje del aporte energético correspondiente a proteínas, carbohidratos y grasas."
            columns={MACRO_COLUMNS}
            rows={macroSorting.sortedRows}
            sortConfig={macroSorting.sortConfig}
            onSort={macroSorting.requestSort}
            disabled={isExporting}
            emptyMessage="No hay información de macronutrientes."
            onExport={() =>
              handleExportTable(
                'Distribución de macronutrientes',
                'macronutrientes',
                MACRO_COLUMNS,
                macroSorting.sortedRows
              )
            }
          />

          <ComparisonChart
            title="Distribución de macronutrientes"
            description="Comparación porcentual de la composición energética de las dietas."
            chartId="macronutrientes"
            data={macroChartData}
            series={MACRONUTRIENTS}
            exportingChart={exportingChart}
            onExport={handleExportChart}
            percentage
            stacked
            hasData={hasMacroData}
            emptyMessage="No hay información nutricional suficiente para representar los macronutrientes."
          />

          {/* NOTAS METODOLÓGICAS */}

          <div className={PANEL_CLASS}>

            <h2 className="mb-3 text-lg font-semibold text-content">
              Interpretación del reporte
            </h2>

            <div className="space-y-3 text-sm text-content-muted">

              <p>
                <strong className="text-content">
                  Apariciones de alimentos:
                </strong>
                {' '}
                un alimento se contabiliza cada vez que aparece
                en un menú analizado. No representa la cantidad
                de alimentos diferentes.
              </p>

            <p>
               <strong className="text-content">
                 Grupos nutricionales:
                </strong>
                 {' '}
                cada alimento se contabiliza dentro del grupo
                nutricional al que pertenece. La distribución permite
                comparar la presencia de los diferentes grupos
                nutricionales en los menús analizados.
                </p>


              <p>
                <strong className="text-content">
                  Aporte calórico promedio:
                </strong>
                {' '}
                se calcula utilizando los menús cuyos alimentos
                disponen de información calórica completa.
              </p>

              <p>
                <strong className="text-content">
                  Macronutrientes:
                </strong>
                {' '}
                representan el porcentaje del aporte energético
                de proteínas, carbohidratos y grasas, según
                la información nutricional disponible.
              </p>

              <p>
                <strong className="text-content">
                  Índice de Desviación de Equilibrio (IDE):
                </strong>
                {' '}
                mide la desviación promedio entre las proporciones
                reales y las proporciones establecidas en los
                parámetros de generación de los menús automáticos.
                Un valor menor indica una menor desviación.
              </p>

              <p>
                <strong className="text-content">
                  Cumplimiento del equilibrio:
                </strong>
                {' '}
                una dieta cumple cuando su IDE no supera
                la tolerancia indicada y sus menús automáticos
                contienen todos los grupos nutricionales requeridos.
              </p>

              <p>
                <strong className="text-content">
                  Datos no disponibles:
                </strong>
                {' '}
                el símbolo — indica que no existe información
                suficiente para calcular el indicador.
                No equivale a un valor de cero.
              </p>

            </div>

          </div>

        </>

      )}

    </section>
  );
}

// ============================================================
// COMPONENTE EXPORTADO
// ============================================================

// Reinicia los estados y resultados si cambia la sesión
// o el rol del usuario autenticado.

export function ReportDietComparison() {

  const { user } = useAuth();

  const sessionKey = JSON.stringify([
    user?.id_usuario ?? null,
    user?.rol ?? null,
  ]);

  return (
    <DietComparisonContent key={sessionKey} />
  );
}
