
import { useRef, useState } from 'react';

import { Link } from 'react-router-dom';

import { ResponsiveContainer } from 'recharts';

import { useAuth } from '../hooks/useAuth';

import { useReport6Data } from '../hooks/useReport6Data';

import { useSortableData } from '../hooks/useSortableData';

import { ReportTable } from './ReportTable';

import ApiError from './ApiError';

import { exportTableToPdf } from '../utils/exportToPdf';

import { exportChartToPdf } from '../utils/exportChartToPdf';

const PANEL_CLASS =
  'bg-surface p-6 rounded-xl shadow-soft border border-gray-100';

const PRIMARY_BUTTON =
  'rounded-lg bg-health-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-health-700 disabled:cursor-not-allowed disabled:opacity-50 transition-colors';

const SECONDARY_BUTTON =
  'rounded-lg border border-gray-200 bg-surface px-4 py-2 text-sm font-medium text-content hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50 transition-colors';

// ============================================================
// INDICADORES
// ============================================================

export function Report6Summary({ items }) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">

      {items.map((item) => (

        <div
          key={item.title}
          className={PANEL_CLASS}
        >

          <p className="text-sm font-medium text-content-muted">
            {item.title}
          </p>

          <p className="mt-2 text-3xl font-bold text-content">
            {item.value}
          </p>

          {item.description && (

            <p className="mt-1 text-xs text-content-muted">
              {item.description}
            </p>

          )}

        </div>

      ))}

    </div>
  );
}

// ============================================================
// TABLA ORDENABLE Y EXPORTABLE
// ============================================================

export function Report6Table({
  title,
  description,
  section,
  columns,
  rows,
  sortConfig,
  onSort,
  locked,
  onExport,
  emptyMessage = 'No hay datos disponibles.',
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
          disabled={locked || rows.length === 0}
          className={PRIMARY_BUTTON}
          aria-label={`Exportar tabla: ${title}`}
          onClick={() =>
            onExport(
              section,
              title,
              columns,
              rows
            )
          }
        >
          Exportar tabla a PDF
        </button>

      </div>

      <div className="overflow-x-auto">

        <ReportTable
          columns={columns}
          rows={rows}
          sortConfig={sortConfig}
          onSort={locked ? () => {} : onSort}
          emptyMessage={emptyMessage}
        />

      </div>

    </div>
  );
}

// ============================================================
// GRÁFICO EXPORTABLE
// ============================================================

export function Report6Chart({
  title,
  description,
  section,
  hasData,
  exporting,
  onExport,
  children,
  height = 360,
  minWidth = 320,
  emptyMessage = 'No hay información suficiente para representar este gráfico.',
}) {

  const chartRef = useRef(null);

  const isExporting =
    exporting === section;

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
          disabled={Boolean(exporting) || !hasData}
          aria-label={`Exportar gráfico: ${title}`}
          className={PRIMARY_BUTTON}
          onClick={() =>
            onExport(
              section,
              title,
              chartRef.current
            )
          }
        >
          {isExporting
            ? 'Exportando gráfico...'
            : 'Exportar gráfico a PDF'}
        </button>

      </div>

      {hasData ? (

        <div className="overflow-x-auto">

          <div
            ref={chartRef}
            className="bg-white p-3"
            style={{ minWidth }}
          >

            <ResponsiveContainer
              width="100%"
              height={height}
            >
              {children}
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
// TABLA Y GRÁFICO CON ORDENAMIENTO COMPARTIDO
// ============================================================

export function Report6TableChart({
  title,
  description,
  section,
  columns,
  rows,
  context,
  chartTitle,
  chartDescription,
  chartSection,
  renderChart,
  hasChartData,
  chartHeight = 360,
  chartMinWidth = 320,
  emptyMessage,
  chartEmptyMessage,
}) {

  const {
    sortedRows,
    sortConfig,
    requestSort,
  } = useSortableData(rows, columns);

  return (
    <>

      <Report6Table
        title={title}
        description={description}
        section={section}
        columns={columns}
        rows={sortedRows}
        sortConfig={sortConfig}
        onSort={requestSort}
        locked={context.locked}
        onExport={context.exportTable}
        emptyMessage={emptyMessage}
      />

      <Report6Chart
        title={chartTitle}
        description={chartDescription}
        section={chartSection}
        hasData={hasChartData}
        exporting={context.exporting}
        onExport={context.exportChart}
        height={chartHeight}
        minWidth={chartMinWidth}
        emptyMessage={chartEmptyMessage}
      >

        {renderChart(sortedRows)}

      </Report6Chart>

    </>
  );
}

// ============================================================
// CONTENEDOR PRINCIPAL
// ============================================================

function Report6Content({
  number,
  title,
  description,
  fetcher,
  withMinimum,
  emptyMessage,
  ResultsComponent,
}) {

  const report = useReport6Data(
    fetcher,
    withMinimum
  );

  const [exporting, setExporting] =
    useState(null);

  const [exportError, setExportError] =
    useState('');

  const exportLock = useRef(false);

  const locked = Boolean(exporting);

  // ----------------------------------------------------------
  // ACCIONES DE LOS FILTROS
  // ----------------------------------------------------------

  function changeDiet(event) {

    if (exportLock.current) return;

    setExportError('');

    report.setDietId(event.target.value);

  }

  function changeMinimum(event) {

    if (exportLock.current) return;

    setExportError('');

    report.setMinimum(event.target.value);

  }

  function clearFilters() {

    if (exportLock.current) return;

    setExportError('');

    report.clearFilters();

  }

  function reloadReport() {

    if (exportLock.current) return;

    setExportError('');

    report.reloadReport();

  }

  function reloadOptions() {

    if (exportLock.current) return;

    setExportError('');

    report.reloadOptions();

  }

  // ----------------------------------------------------------
  // EXPORTACIONES
  // ----------------------------------------------------------

  function buildSubtitle() {

    const minimumText = withMinimum
      ? ` | Mínimo de consumos: ${report.numericMinimum}`
      : '';

    return (
      `Dieta: ${report.selectedDietName}` +
      minimumText +
      ` | Fecha: ${new Date().toLocaleDateString('es-ES')}`
    );
  }

  function buildFileName(section) {

    const dietPart =
      report.dietId || 'todas';

    const minimumPart = withMinimum
      ? `-min-${report.numericMinimum}`
      : '';

    return (
      `reporte-${number.replace('.', '-')}` +
      `-${section}-${dietPart}` +
      minimumPart
    );
  }

  function handleExportTable(
    section,
    sectionTitle,
    columns,
    rows
  ) {

    if (
      exportLock.current ||
      !report.reportReady ||
      rows.length === 0
    ) {
      return;
    }

    setExportError('');

    try {

      exportTableToPdf({
        title: `Reporte ${number}: ${sectionTitle}`,
        subtitle: buildSubtitle(),
        columns,
        rows,
        fileName: buildFileName(section),
      });

    } catch {

      setExportError(
        'No se pudo exportar la tabla a PDF.'
      );

    }
  }

  async function handleExportChart(
    section,
    sectionTitle,
    element
  ) {

    if (
      exportLock.current ||
      !report.reportReady ||
      !element
    ) {
      return;
    }

    exportLock.current = true;

    setExporting(section);

    setExportError('');

    try {

      await exportChartToPdf({
        element,
        title: `Reporte ${number}: ${sectionTitle}`,
        subtitle: buildSubtitle(),
        fileName: buildFileName(
          `grafico-${section}`
        ),
      });

    } catch {

      setExportError(
        'No se pudo exportar el gráfico a PDF.'
      );

    } finally {

      exportLock.current = false;

      setExporting(null);

    }
  }

  // ----------------------------------------------------------
  // INTERFAZ
  // ----------------------------------------------------------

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
          Reporte {number}: {title}
        </h1>

        <p className="mt-1 text-sm text-content-muted">
          {description}
        </p>

      </header>

      {/* FILTROS */}

      <div className={PANEL_CLASS}>

        <h2 className="mb-4 text-lg font-semibold text-content">
          Filtros del reporte
        </h2>

        {report.loadingOptions && (

          <p
            role="status"
            className="text-sm text-content-muted"
          >
            Cargando dietas...
          </p>

        )}

        {!report.loadingOptions &&
          report.optionsError && (

            <ApiError
              mensaje={report.optionsError.mensaje}
              onRetry={reloadOptions}
            />

          )}

        {!report.loadingOptions &&
          !report.optionsError && (

            <div className="flex flex-wrap items-end gap-4">

              <div className="min-w-[220px]">

                <label
                  htmlFor="report-6-diet"
                  className="mb-2 block text-sm font-medium text-content"
                >
                  Dieta
                </label>

                <select
                  id="report-6-diet"
                  value={report.dietId}
                  onChange={changeDiet}
                  disabled={locked}
                  className="w-full rounded-lg border border-gray-200 bg-surface px-3 py-2 text-sm text-content disabled:opacity-60"
                >

                  <option value="">
                    Todas las dietas
                  </option>

                  {report.diets.map((diet) => (

                    <option
                      key={diet.id}
                      value={diet.id}
                    >
                      {diet.name}
                    </option>

                  ))}

                </select>

              </div>

              {withMinimum && (

                <div>

                  <label
                    htmlFor="report-6-minimum"
                    className="mb-2 block text-sm font-medium text-content"
                  >
                    Mínimo de consumos
                  </label>

                  <input
                    id="report-6-minimum"
                    type="number"
                    min="1"
                    step="1"
                    value={report.minimum}
                    onChange={changeMinimum}
                    disabled={locked}
                    aria-invalid={!report.validMinimum}
                    className={`w-40 rounded-lg border bg-surface px-3 py-2 text-sm text-content disabled:opacity-60 ${
                      report.validMinimum
                        ? 'border-gray-200'
                        : 'border-red-500'
                    }`}
                  />

                </div>

              )}

              <button
                type="button"
                onClick={clearFilters}
                disabled={
                  locked ||
                  !report.filtersChanged
                }
                className={SECONDARY_BUTTON}
              >
                Limpiar filtros
              </button>

              <button
                type="button"
                onClick={reloadReport}
                disabled={
                  locked ||
                  !report.canQuery ||
                  report.loadingReport
                }
                className={PRIMARY_BUTTON}
              >
                Actualizar reporte
              </button>

            </div>

          )}

        {withMinimum &&
          !report.validMinimum && (

            <p
              role="alert"
              className="mt-3 text-sm text-red-600"
            >
              El mínimo de consumos debe ser un número entero mayor o igual a 1.
            </p>

          )}

        {withMinimum && (

          <p className="mt-3 text-xs text-content-muted">
            El mínimo de consumos permite excluir alimentos
            con pocos registros del ranking de rechazo.
          </p>

        )}

      </div>

      {/* CARGA Y ERRORES */}

      {report.loadingReport && (

        <div className={PANEL_CLASS}>

          <p
            role="status"
            className="text-sm text-content-muted"
          >
            Cargando reporte...
          </p>

        </div>

      )}

      {report.canQuery &&
        !report.loadingReport &&
        report.reportError && (

          <ApiError
            mensaje={report.reportError.mensaje}
            onRetry={reloadReport}
          />

        )}

      {exportError && (

        <ApiError mensaje={exportError} />

      )}

      {/* RESULTADOS */}

      {report.reportReady && (

        report.rows.length > 0 ? (

        <ResultsComponent
  context={{
    rows: report.rows,
    locked,
    exporting,
    exportTable: handleExportTable,
    exportChart: handleExportChart,
  }}
/>

        ) : (

          <div className={PANEL_CLASS}>

            <p className="text-sm text-content-muted">
              {emptyMessage || 'No hay resultados para los filtros seleccionados.'}
            </p>

          </div>

        )

      )}

    </section>
  );
}

// Reinicia el estado de la página si cambia la sesión.

export function Report6Layout(props) {

  const { user } = useAuth();

  const sessionKey = JSON.stringify([
    user?.id_usuario ?? null,
    user?.rol ?? null,
    props.number,
  ]);

  return (
    <Report6Content
      key={sessionKey}
      {...props}
    />
  );
}
