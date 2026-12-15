
import { useEffect, useRef, useState } from 'react';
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
  getPerformanceMenuOptions,
  getPerformancePatientOptions,
  getPerformanceByCaloricLevel,
} from '../../services/reportService';

import { exportTableToPdf } from '../../utils/exportToPdf';
import { exportChartToPdf } from '../../utils/exportChartToPdf';

// ============================================================
// CONSTANTES Y FORMATO DE DATOS
// ============================================================

const CALORIC_LABELS = {
  bajo: 'Bajo',
  medio: 'Medio',
  alto: 'Alto',
};

const EMPTY_ROWS = [];

const SELECT_CLASS =
  'w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm focus:border-health-500 focus:outline-none focus:ring-1 focus:ring-health-500 disabled:opacity-50';

const BUTTON_CLASS =
  'rounded-lg bg-health-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-health-700 disabled:cursor-not-allowed disabled:opacity-50 transition-colors';

const SECONDARY_BUTTON_CLASS =
  'rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-content hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50 transition-colors';

const CARD_CLASS =
  'rounded-xl border border-gray-100 bg-surface p-6 shadow-soft';

// Diferencia entre una tasa de 0 % y la ausencia de datos.
const formatPercentage = (value) =>
  value == null
    ? '—'
    : `${Number(value).toFixed(1)} %`;

const formatCalories = (value) =>
  value == null
    ? '—'
    : Number(value).toFixed(1);

const formatLevel = (level) =>
  CALORIC_LABELS[level] ?? level;

// Columnas comunes a ambas tablas.
const CONSUMPTION_COLUMNS = [
  {
    key: 'totalConsumptions',
    label: 'Consumos totales',
    getText: (row) => String(row.totalConsumptions),
    sortValue: (row) => row.totalConsumptions,
  },
  {
    key: 'acceptedConsumptions',
    label: 'Aceptados',
    getText: (row) => String(row.acceptedConsumptions),
    sortValue: (row) => row.acceptedConsumptions,
  },
  {
    key: 'rejectedConsumptions',
    label: 'Rechazados',
    getText: (row) => String(row.rejectedConsumptions),
    sortValue: (row) => row.rejectedConsumptions,
  },
  {
    key: 'acceptanceRate',
    label: 'Tasa de aceptación',
    getText: (row) =>
      formatPercentage(row.acceptanceRate),
    sortValue: (row) => row.acceptanceRate,
  },
];

// Tabla de desempeño por nivel calórico.
const LEVEL_COLUMNS = [
  {
    key: 'level',
    label: 'Nivel calórico',
    getText: (row) => formatLevel(row.level),
    sortValue: (row) =>
      ({ bajo: 1, medio: 2, alto: 3 })[row.level] ?? NaN,
  },
  ...CONSUMPTION_COLUMNS,
];
// Tabla de desempeño individual por alimento.
const FOOD_COLUMNS = [
  {
    key: 'name',
    label: 'Alimento',
    getText: (row) => row.name,
  },
  {
  key: 'level',
  label: 'Nivel calórico',
  getText: (row) => formatLevel(row.level),
  sortValue: (row) =>
    ({ bajo: 1, medio: 2, alto: 3 })[row.level] ?? NaN,
},
  {
    key: 'calories',
    label: 'Calorías (kcal)',
    getText: (row) => formatCalories(row.calories),
    sortValue: (row) => row.calories,
  },
  ...CONSUMPTION_COLUMNS,
];

// ============================================================
// COMPONENTES AUXILIARES
// ============================================================

function SummaryCard({ title, value, description }) {
  return (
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
}

// ============================================================
// COMPONENTE PRINCIPAL
// ============================================================

export function ReportPerformanceByCaloricLevel() {

  const { user } = useAuth();

  const role = user?.rol;
  const userId = user?.id_usuario;

  // Opciones de los selectores.
  const [menus, setMenus] = useState([]);
  const [patients, setPatients] = useState([]);

  // Filtros seleccionados.
  const [menuId, setMenuId] = useState('');
  const [patientId, setPatientId] = useState('');

  // Resultados del reporte.
  const [report, setReport] = useState(null);

  // Identificadores para impedir resultados desactualizados.
  const [loadedReportKey, setLoadedReportKey] =
    useState(null);

  const [loadedPatientKey, setLoadedPatientKey] =
    useState(null);

  const [loadedSessionKey, setLoadedSessionKey] =
    useState(null);

  // Estados de carga independientes.
  const [loadingMenus, setLoadingMenus] =
    useState(true);

  const [loadingPatients, setLoadingPatients] =
    useState(false);

  const [loadingReport, setLoadingReport] =
    useState(false);

  // Contadores para reintentar peticiones.
  const [menusAttempt, setMenusAttempt] =
    useState(0);

  const [patientsAttempt, setPatientsAttempt] =
    useState(0);

  const [reportAttempt, setReportAttempt] =
    useState(0);

  // Exportaciones.
  const [exporting, setExporting] = useState('');
  const [exportError, setExportError] = useState('');

  const exportLock = useRef(false);

  const levelChartRef = useRef(null);
  const foodChartRef = useRef(null);

  // Errores independientes de cada consulta.
  const {
    error: menusError,
    manejarError: handleMenusError,
    limpiarErrores: clearMenusError,
  } = useApiError();

  const {
    error: patientsError,
    manejarError: handlePatientsError,
    limpiarErrores: clearPatientsError,
  } = useApiError();

  const {
    error: reportError,
    manejarError: handleReportError,
    limpiarErrores: clearReportError,
  } = useApiError();

  const sessionKey = JSON.stringify([userId, role]);

  const currentMenus =
    loadedSessionKey === sessionKey
      ? menus
      : EMPTY_ROWS;

  const selectedMenu = currentMenus.find(
    (menu) => menu.id === menuId
  );

  const selectedDietId = selectedMenu?.dietId ?? '';

  const activeMenuId = selectedMenu?.id ?? '';

  const patientKey = JSON.stringify([
    sessionKey,
    activeMenuId,
    selectedDietId,
    patientsAttempt,
  ]);

  const currentPatients =
    loadedPatientKey === patientKey &&
    !patientsError
      ? patients
      : EMPTY_ROWS;

  const selectedPatient = currentPatients.find(
    (patient) => patient.id === patientId
  );

  const activePatientId = selectedPatient?.id ?? '';

  const reportKey = JSON.stringify([
    sessionKey,
    activeMenuId,
    activePatientId,
    reportAttempt,
  ]);

  // ==========================================================
  // CARGAR MENÚS
  // ==========================================================

  useEffect(() => {
    let active = true;

    const loadMenus = async () => {
      setLoadingMenus(true);

      setMenus([]);
      setMenuId('');
      setPatientId('');

      setLoadedSessionKey(null);

      clearMenusError();

      try {
        const data =
          await getPerformanceMenuOptions();

        if (!active) return;

        setMenus(data);
        setLoadedSessionKey(sessionKey);

      } catch (err) {
        if (active) {
          handleMenusError(err);
        }

      } finally {
        if (active) {
          setLoadingMenus(false);
        }
      }
    };

    loadMenus();

    return () => {
      active = false;
    };

  }, [
    sessionKey,
    menusAttempt,
    clearMenusError,
    handleMenusError,
  ]);

  // ==========================================================
  // CARGAR PACIENTES
  // ==========================================================

  useEffect(() => {
    let active = true;

    const loadPatients = async () => {

      setPatients([]);
      setPatientId('');
      setLoadedPatientKey(null);

      clearPatientsError();

      if (!activeMenuId) {
        setLoadingPatients(false);
        return;
      }

      setLoadingPatients(true);

      try {
        const data =
          await getPerformancePatientOptions(
            selectedDietId,
            role
          );

        if (!active) return;

        setPatients(data);
        setLoadedPatientKey(patientKey);

      } catch (err) {
        if (active) {
          handlePatientsError(err);
          setLoadedPatientKey(patientKey);
        }

      } finally {
        if (active) {
          setLoadingPatients(false);
        }
      }
    };

    loadPatients();

    return () => {
      active = false;
    };

  }, [
    activeMenuId,
    selectedDietId,
    role,
    patientKey,
    clearPatientsError,
    handlePatientsError,
  ]);

  // ==========================================================
  // CARGAR REPORTE
  // ==========================================================

  useEffect(() => {
    let active = true;

    const loadReport = async () => {

      setReport(null);
      setLoadedReportKey(null);
      setExportError('');

      clearReportError();

      if (!activeMenuId) {
        setLoadingReport(false);
        return;
      }

      setLoadingReport(true);

      try {
        const data =
          await getPerformanceByCaloricLevel(
            activeMenuId,
            activePatientId
          );

        if (!active) return;

        setReport(data);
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

    loadReport();

    return () => {
      active = false;
    };

  }, [
    activeMenuId,
    activePatientId,
    reportKey,
    clearReportError,
    handleReportError,
  ]);

  // ==========================================================
  // RESULTADOS Y ORDENAMIENTO
  // ==========================================================

  const hasCurrentReport =
    loadedReportKey === reportKey;

  const isReportLoading =
    Boolean(activeMenuId) &&
    (loadingReport || !hasCurrentReport);

  const isPatientLoading =
    Boolean(activeMenuId) &&
    (
      loadingPatients ||
      loadedPatientKey !== patientKey
    );

  const visibleReport =
    hasCurrentReport && !reportError
      ? report
      : null;

  const levelRows =
    visibleReport?.byLevel ?? EMPTY_ROWS;

  const foodRows =
    visibleReport?.byFood ?? EMPTY_ROWS;

  // Cada tabla mantiene su ordenamiento independiente.
  const {
    sortedRows: sortedLevelRows,
    sortConfig: levelSortConfig,
    requestSort: requestLevelSort,
  } = useSortableData(
    levelRows,
    LEVEL_COLUMNS
  );

  const {
    sortedRows: sortedFoodRows,
    sortConfig: foodSortConfig,
    requestSort: requestFoodSort,
  } = useSortableData(
    foodRows,
    FOOD_COLUMNS
  );

  // Los gráficos respetan el orden de sus tablas.
  const levelChartData = sortedLevelRows.map(
    (row) => ({
      ...row,
      label: formatLevel(row.level),
    })
  );

  // No representamos valores desconocidos como 0 %.
  const foodChartData = sortedFoodRows.filter(
    (row) => row.acceptanceRate != null
  );

  const isExporting = Boolean(exporting);

  const canExport =
    Boolean(visibleReport) &&
    !isReportLoading &&
    !loadingMenus &&
    !menusError &&
    !reportError &&
    !isExporting;

  // ==========================================================
  // MANEJO DE FILTROS
  // ==========================================================

  const handleMenuChange = (event) => {
    setMenuId(event.target.value);
    setPatientId('');
    setExportError('');
  };

  const handlePatientChange = (event) => {
    setPatientId(event.target.value);
    setExportError('');
  };

  const clearFilters = () => {
    setMenuId('');
    setPatientId('');
    setExportError('');
  };

  const reloadMenus = () => {
    setMenusAttempt((previous) => previous + 1);
  };

  const reloadPatients = () => {
    setPatientId('');
    setPatientsAttempt((previous) => previous + 1);
  };

  const reloadReport = () => {
    setReportAttempt((previous) => previous + 1);
  };

  // ==========================================================
  // EXPORTACIÓN A PDF
  // ==========================================================

  const getExportSubtitle = () => {
    const menuName =
      selectedMenu?.name ?? '—';

    const patientName =
      selectedPatient?.name ?? 'Todos los pacientes';

    const date =
      new Date().toLocaleDateString('es-ES');

    return (
      `Menú: ${menuName} | ` +
      `Paciente: ${patientName} | ` +
      `Fecha: ${date}`
    );
  };

  const handleExportTable = (
    title,
    columns,
    rows,
    fileName
  ) => {
    if (
      !canExport ||
      exportLock.current ||
      rows.length === 0
    ) {
      return;
    }

    setExportError('');

    try {
      exportTableToPdf({
        title,
        subtitle: getExportSubtitle(),
        columns,
        rows,
        fileName,
      });

    } catch {
      setExportError(
        'No se pudo exportar la tabla a PDF.'
      );
    }
  };

  const handleExportChart = async (
    key,
    element,
    title,
    fileName
  ) => {

    if (
      !canExport ||
      exportLock.current ||
      !element
    ) {
      return;
    }

    exportLock.current = true;

    setExporting(key);
    setExportError('');

    try {
      await exportChartToPdf({
        element,
        title,
        subtitle: getExportSubtitle(),
        fileName,
      });

    } catch {
      setExportError(
        'No se pudo exportar el gráfico a PDF.'
      );

    } finally {
      exportLock.current = false;
      setExporting('');
    }
  };

  const exportSuffix =
    `${activeMenuId}` +
    (
      activePatientId
        ? `-paciente-${activePatientId}`
        : ''
    );

  // ==========================================================
  // INTERFAZ
  // ==========================================================

  return (
    <section className="space-y-6">

      {/* Encabezado */}
      <header>

        <Link
          to="/reportes"
          className="text-sm font-medium text-health-600 hover:text-health-700 transition-colors"
        >
          ← Volver a reportes
        </Link>

        <h1 className="mt-2 text-2xl font-bold text-content">
          Reporte 4: Desempeño por nivel calórico
        </h1>

        <p className="mt-1 text-sm text-content-muted">
          Analiza los consumos registrados y las tasas
          de aceptación de los alimentos de un menú,
          agrupados por nivel calórico.
        </p>

      </header>

      {/* Filtros */}
      <div className={`${CARD_CLASS} space-y-5`}>

        <h2 className="text-lg font-semibold text-content">
          Filtros del reporte
        </h2>

        {loadingMenus && (
          <p
            role="status"
            className="text-sm text-content-muted"
          >
            Cargando menús...
          </p>
        )}

        {!loadingMenus && menusError && (
          <ApiError
            mensaje={menusError.mensaje}
            onRetry={reloadMenus}
          />
        )}

        {!loadingMenus && !menusError && (
          <>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">

              {/* Selector de menú */}
              <div>

                <label
                  htmlFor="performance-menu"
                  className="mb-1 block text-xs font-medium text-content-muted"
                >
                  Menú
                </label>

                <select
                  id="performance-menu"
                  value={activeMenuId}
                  onChange={handleMenuChange}
                  disabled={
                    isExporting ||
                    currentMenus.length === 0
                  }
                  className={SELECT_CLASS}
                >

                  <option value="">
                    Selecciona un menú...
                  </option>

                  {currentMenus.map((menu) => (
                    <option
                      key={menu.id}
                      value={menu.id}
                    >
                      {menu.name} (#{menu.id})
                    </option>
                  ))}

                </select>

              </div>

              {/* Selector de paciente */}
              <div>

                <label
                  htmlFor="performance-patient"
                  className="mb-1 block text-xs font-medium text-content-muted"
                >
                  Paciente
                </label>

                <select
                  id="performance-patient"
                  value={activePatientId}
                  onChange={handlePatientChange}
                  disabled={
                    !activeMenuId ||
                    isPatientLoading ||
                    Boolean(patientsError) ||
                    isExporting ||
                    currentPatients.length === 0
                  }
                  className={SELECT_CLASS}
                >

                  <option value="">
                    Todos los pacientes
                  </option>

                  {currentPatients.map((patient) => (
                    <option
                      key={patient.id}
                      value={patient.id}
                    >
                      {patient.name}
                      {patient.room
                        ? ` — Sala: ${patient.room}`
                        : ''}
                      {` (#${patient.id})`}
                    </option>
                  ))}

                </select>

                {isPatientLoading && (
                  <p
                    role="status"
                    className="mt-2 text-xs text-content-muted"
                  >
                    Cargando pacientes...
                  </p>
                )}

                {!isPatientLoading &&
                  activeMenuId &&
                  !patientsError &&
                  currentPatients.length === 0 && (
                    <p className="mt-2 text-xs text-content-muted">
                      No hay pacientes disponibles
                      para este filtro.
                    </p>
                  )}

              </div>

            </div>

            {/* Error de pacientes: no bloquea el reporte general */}
            {activeMenuId &&
              !isPatientLoading &&
              patientsError && (
                <div className="space-y-2">

                  <ApiError
                    mensaje={patientsError.mensaje}
                    onRetry={
                      isExporting
                        ? undefined
                        : reloadPatients
                    }
                  />

                  <p className="text-sm text-content-muted">
                    Puedes consultar el desempeño general
                    del menú sin seleccionar un paciente.
                  </p>

                </div>
              )}

            {/* Ausencia de menús */}
            {currentMenus.length === 0 && (
              <p className="text-sm text-content-muted">
                No hay menús aprobados disponibles
                para generar el reporte.
              </p>
            )}

            {role === 'admin' &&
              currentMenus.length === 0 && (
                <p className="text-sm text-content-muted">
                  Si existen menús aprobados en el sistema,
                  comprueba que el administrador tenga
                  habilitado el acceso de consulta.
                </p>
              )}

            {/* Acciones */}
            <div className="flex flex-wrap gap-3">

              <button
                type="button"
                onClick={clearFilters}
                disabled={isExporting || !activeMenuId}
                className={SECONDARY_BUTTON_CLASS}
              >
                Limpiar filtros
              </button>

              <button
                type="button"
                onClick={reloadReport}
                disabled={
                  !activeMenuId ||
                  isReportLoading ||
                  isExporting
                }
                className={SECONDARY_BUTTON_CLASS}
              >
                Actualizar reporte
              </button>

            </div>

          </>
        )}

      </div>

      {/* Error de exportación */}
      {exportError && (
        <p
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
        >
          {exportError}
        </p>
      )}

      {/* Estado inicial */}
      {!activeMenuId &&
        !loadingMenus &&
        !menusError && (
          <div className={`${CARD_CLASS} text-center`}>

            <p className="text-sm text-content-muted">
              Selecciona un menú para generar
              el reporte de desempeño nutricional.
            </p>

          </div>
        )}

      {/* Estado de carga */}
      {isReportLoading && (
        <div className={`${CARD_CLASS} text-center`}>

          <p
            role="status"
            className="text-sm text-content-muted"
          >
            Cargando reporte...
          </p>

        </div>
      )}

      {/* Error de consulta */}
      {activeMenuId &&
        !isReportLoading &&
        reportError && (
          <ApiError
            mensaje={reportError.mensaje}
            onRetry={reloadReport}
          />
        )}

      {/* ====================================================
          RESULTADOS
          ==================================================== */}

      {visibleReport &&
        !isReportLoading &&
        !reportError &&
        !loadingMenus &&
        !menusError && (
          <>

            {/* Información del menú */}
            <div className={CARD_CLASS}>

              <h2 className="text-lg font-semibold text-content">
                {visibleReport.menuName}
              </h2>

              <p className="mt-1 text-sm text-content-muted">
                {selectedPatient
                  ? `Paciente: ${selectedPatient.name}`
                  : 'Desempeño general de todos los pacientes'}
              </p>

            </div>

            {/* Indicadores estadísticos */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">

              <SummaryCard
                title="Consumos totales"
                value={visibleReport.totalConsumptions}
                description="Registros individuales de consumo"
              />

              <SummaryCard
                title="Consumos aceptados"
                value={visibleReport.acceptedConsumptions}
                description="Registros con resultado aceptado"
              />

              <SummaryCard
                title="Consumos rechazados"
                value={visibleReport.rejectedConsumptions}
                description="Registros con resultado rechazado"
              />

              <SummaryCard
                title="Tasa de aceptación general"
                value={formatPercentage(
                  visibleReport.acceptanceRate
                )}
                description={
                  visibleReport.totalConsumptions > 0
                    ? 'Aceptados respecto al total'
                    : 'Sin consumos registrados'
                }
              />

            </div>

            {visibleReport.totalConsumptions === 0 && (
              <div className="rounded-lg border border-gray-200 bg-gray-50 p-4">

                <p className="text-sm text-content-muted">
                  No hay consumos registrados para los
                  filtros seleccionados. Las tasas de
                  aceptación no pueden calcularse.
                </p>

              </div>
            )}

            {/* =================================================
                TABLA POR NIVEL CALÓRICO
                ================================================= */}

            <div className="space-y-3">

              <div className="flex flex-wrap items-center justify-between gap-3">

                <div>

                  <h2 className="text-lg font-semibold text-content">
                    Desempeño por nivel calórico
                  </h2>

                  <p className="text-sm text-content-muted">
                    Consumos y aceptación agrupados
                    por el nivel calórico de los alimentos.
                  </p>

                </div>

                <button
                  type="button"
                  disabled={
                    !canExport ||
                    sortedLevelRows.length === 0
                  }
                  onClick={() =>
                    handleExportTable(
                      'Reporte 4: Desempeño por nivel calórico',
                      LEVEL_COLUMNS,
                      sortedLevelRows,
                      `reporte-4-niveles-${exportSuffix}`
                    )
                  }
                  className={BUTTON_CLASS}
                >
                  Exportar tabla de niveles a PDF
                </button>

              </div>

              <ReportTable
                columns={LEVEL_COLUMNS}
                rows={sortedLevelRows}
                sortConfig={levelSortConfig}
                onSort={
                  isExporting
                    ? () => {}
                    : requestLevelSort
                }
                emptyMessage="No hay niveles calóricos disponibles."
              />

            </div>

            {/* =================================================
                GRÁFICO POR NIVEL CALÓRICO
                ================================================= */}

            {levelChartData.length > 0 &&
              visibleReport.totalConsumptions > 0 && (
                <div className={`${CARD_CLASS} space-y-4`}>

                  <div className="flex flex-wrap justify-end gap-3">

                    <button
                      type="button"
                      disabled={!canExport}
                      onClick={() =>
                        handleExportChart(
                          'levels',
                          levelChartRef.current,
                          'Reporte 4: Consumos por nivel calórico',
                          `reporte-4-grafico-niveles-${exportSuffix}`
                        )
                      }
                      className={BUTTON_CLASS}
                    >
                      {exporting === 'levels'
                        ? 'Exportando gráfico...'
                        : 'Exportar gráfico de niveles a PDF'}
                    </button>

                  </div>

                  <div ref={levelChartRef}>

                    <h2 className="text-lg font-semibold text-content">
                      Consumos por nivel calórico
                    </h2>

                    <p className="mb-4 text-sm text-content-muted">
                      Comparación entre consumos aceptados
                      y rechazados.
                    </p>

                    <ResponsiveContainer
                      width="100%"
                      height={320}
                    >

                      <BarChart
                        data={levelChartData}
                        margin={{
                          top: 10,
                          right: 20,
                          left: 0,
                          bottom: 10,
                        }}
                      >

                        <CartesianGrid strokeDasharray="3 3" />

                        <XAxis dataKey="label" />

                        <YAxis allowDecimals={false} />

                        <Tooltip />

                        <Legend />

                        <Bar
                          dataKey="acceptedConsumptions"
                          name="Aceptados"
                          fill="#059669"
                          radius={[4, 4, 0, 0]}
                          isAnimationActive={false}
                        />

                        <Bar
                          dataKey="rejectedConsumptions"
                          name="Rechazados"
                          fill="#dc2626"
                          radius={[4, 4, 0, 0]}
                          isAnimationActive={false}
                        />

                      </BarChart>

                    </ResponsiveContainer>

                  </div>

                </div>
              )}

            {/* =================================================
                TABLA POR ALIMENTO
                ================================================= */}

            <div className="space-y-3">

              <div className="flex flex-wrap items-center justify-between gap-3">

                <div>

                  <h2 className="text-lg font-semibold text-content">
                    Desempeño por alimento
                  </h2>

                  <p className="text-sm text-content-muted">
                    Resultados individuales de los alimentos
                    que componen el menú.
                  </p>

                </div>

                <button
                  type="button"
                  disabled={
                    !canExport ||
                    sortedFoodRows.length === 0
                  }
                  onClick={() =>
                    handleExportTable(
                      'Reporte 4: Desempeño por alimento',
                      FOOD_COLUMNS,
                      sortedFoodRows,
                      `reporte-4-alimentos-${exportSuffix}`
                    )
                  }
                  className={BUTTON_CLASS}
                >
                  Exportar tabla de alimentos a PDF
                </button>

              </div>

              <ReportTable
                columns={FOOD_COLUMNS}
                rows={sortedFoodRows}
                sortConfig={foodSortConfig}
                onSort={
                  isExporting
                    ? () => {}
                    : requestFoodSort
                }
                emptyMessage="No hay alimentos disponibles en este menú."
              />

              <p className="text-xs text-content-muted">
                El símbolo — indica que no hay datos
                suficientes para mostrar ese valor.
              </p>

            </div>

            {/* =================================================
                GRÁFICO POR ALIMENTO
                ================================================= */}

            {foodChartData.length > 0 && (
              <div className={`${CARD_CLASS} space-y-4`}>

                <div className="flex flex-wrap justify-end gap-3">

                  <button
                    type="button"
                    disabled={!canExport}
                    onClick={() =>
                      handleExportChart(
                        'foods',
                        foodChartRef.current,
                        'Reporte 4: Tasa de aceptación por alimento',
                        `reporte-4-grafico-alimentos-${exportSuffix}`
                      )
                    }
                    className={BUTTON_CLASS}
                  >
                    {exporting === 'foods'
                      ? 'Exportando gráfico...'
                      : 'Exportar gráfico de alimentos a PDF'}
                  </button>

                </div>

                <div ref={foodChartRef}>

                  <h2 className="text-lg font-semibold text-content">
                    Tasa de aceptación por alimento
                  </h2>

                  <p className="mb-4 text-sm text-content-muted">
                    Porcentaje de aceptación de cada alimento
                    con consumos registrados.
                  </p>

                  <ResponsiveContainer
                    width="100%"
                    height={Math.max(
                      300,
                      foodChartData.length * 40
                    )}
                  >

                    <BarChart
                      data={foodChartData}
                      layout="vertical"
                      margin={{
                        left: 8,
                        right: 30,
                        top: 8,
                        bottom: 8,
                      }}
                    >

                      <CartesianGrid strokeDasharray="3 3" />

                      <XAxis
                        type="number"
                        domain={[0, 100]}
                        tickFormatter={(value) => `${value}%`}
                      />

                      <YAxis
                        type="category"
                        dataKey="name"
                        width={160}
                        interval={0}
                        tick={{ fontSize: 12 }}
                      />

                      <Tooltip
                        formatter={(value) => [
                          formatPercentage(value),
                          'Tasa de aceptación',
                        ]}
                      />

                      <Bar
                        dataKey="acceptanceRate"
                        name="Tasa de aceptación"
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
