import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ReportTable } from '../../components/ReportTable';
import { useSortableData } from '../../hooks/useSortableData';
import { useReportData } from '../../hooks/useReportData';
import { getReviewerOptions, getMenusValidatedByReviewer } from '../../services/reportService';
import { formatDate } from '../../utils/reportFormatters';
import { exportTableToPdf } from '../../utils/exportToPdf';

/// <summary>
/// Traducción de códigos de resultado del backend a etiquetas mostrables.
/// Object.freeze evita mutaciones; getResultLabel usa Object.hasOwn para no
/// caer en claves heredadas.
/// </summary>
const RESULT_LABELS = Object.freeze({ aprobado: 'Aprobado', rechazado: 'Rechazado' });

/// <summary>
/// Clases Tailwind para la insignia de color según el resultado (aprobado/rechazado).
/// Si llega un valor desconocido, se aplica la clase gris de fallback.
/// </summary>
const RESULT_STYLES = Object.freeze({
  aprobado: 'bg-health-50 text-health-700 border border-health-200',
  rechazado: 'bg-red-50 text-red-700 border border-red-200',
});

/// <summary>
/// Devuelve la etiqueta legible del resultado, o "-" si el valor no está
/// en RESULT_LABELS.
/// </summary>
/// <param name="result">Código de resultado del backend.</param>
/// <returns>Etiqueta o "-".</returns>
const getResultLabel = (result) => (Object.hasOwn(RESULT_LABELS, result) ? RESULT_LABELS[result] : '-');

/// <summary>
/// Definición de columnas de la tabla del Reporte 3.
/// Cada columna tiene key (identificador para ordenar), label (encabezado),
/// getText (texto mostrado y exportado a PDF) y opcionalmente sortValue
/// (valor real para ordenar) y render (celda personalizada en pantalla).
/// Se define fuera del componente para mantener referencia estable y evitar
/// re-renders innecesarios en useSortableData.
/// </summary>
const COLUMNS = [
  { key: 'name', label: 'Menú', getText: (row) => row.name },
  {
    key: 'validatedAt',
    label: 'Fecha de validación',
    getText: (row) => formatDate(row.validatedAt),
    sortValue: (row) => Date.parse(row.validatedAt), // ordena por la fecha real
  },
  {
    key: 'result',
    label: 'Resultado',
    getText: (row) => getResultLabel(row.result), // texto plano para PDF y orden
    render: (row) => ( // insignia de color solo para la pantalla
      <span
        className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${
          Object.hasOwn(RESULT_STYLES, row.result) ? RESULT_STYLES[row.result] : 'bg-gray-100 text-gray-700'
        }`}
      >
        {getResultLabel(row.result)}
      </span>
    ),
  },
  {
    key: 'observations',
    label: 'Observaciones',
    getText: (row) => (row.observations && row.observations.trim() !== '' ? row.observations : 'Sin observaciones'),
  },
];

/// <summary>
/// Página del Reporte 3: menús validados por un revisor.
/// Carga la lista de revisores al montar y deja al usuario seleccionar uno.
/// Al seleccionar, delega en useReportData (que invoca
/// getMenusValidatedByReviewer con el ID numérico del revisor). Combina
/// useSortableData para orden por columna y exporta a PDF con el orden actual.
/// </summary>
export function ReportValidatedMenus() {
  const [reviewers, setReviewers] = useState([]); // opciones del selector
  const [selectedReviewerId, setSelectedReviewerId] = useState(''); // '' = ninguno seleccionado
  const [optionsError, setOptionsError] = useState('');
  const { rows, loading, error, load } = useReportData(getMenusValidatedByReviewer);
  const { sortedRows, sortConfig, requestSort } = useSortableData(rows, COLUMNS);

  // Carga los revisores una sola vez al abrir la pantalla.
  useEffect(() => {
    let cancelled = false;
    getReviewerOptions()
      .then((data) => { if (!cancelled) setReviewers(data); })
      .catch(() => { if (!cancelled) setOptionsError('No se pudo cargar la lista de revisores.'); });
    return () => { cancelled = true; };
  }, []);

/// <summary>
/// Maneja el cambio de revisor en el selector: si el usuario limpia la
/// selección o el valor no corresponde a un revisor conocido, se limpia la
/// tabla y se evita la petición (load(null)). Si es válido, se convierte a
/// número y se pasa a load().
/// </summary>
/// <param name="event">Evento change del <select>.</param>
const handleReviewerChange = (event) => {
    const requestedValue = event.target.value;
    if (requestedValue === '') {
        setSelectedReviewerId('');
        load(null);
        return;
    }
    const numericReviewerId = Number(requestedValue);
    const exists = Number.isSafeInteger(numericReviewerId) &&
        numericReviewerId > 0 &&
        reviewers.some(
            (reviewer) => Number(reviewer.id) === numericReviewerId
        );
    if (!exists) {
        setSelectedReviewerId('');
        load(null);
        return;
    }
    setSelectedReviewerId(numericReviewerId);
    // El ID se pasa como número
    load(numericReviewerId);
};

 const selectedReviewer = reviewers.find((reviewer) => Number(reviewer.id) === selectedReviewerId);
  const canExport = !loading && sortedRows.length > 0 && Boolean(selectedReviewer);

/// <summary>
/// Exporta la tabla actual a PDF. Usa el orden visible (sortedRows) y el
/// nombre del revisor seleccionado en el subtítulo del PDF. Protección
/// extra además del botón deshabilitado.
/// </summary>
  const handleExport = () => {
    if (!canExport) return;
    exportTableToPdf({
      title: 'Reporte 3: Menús validados por revisor',
      subtitle: `Revisor: ${selectedReviewer.name} - Generado el ${formatDate(new Date().toISOString())}`,
      columns: COLUMNS,
      rows: sortedRows,
      fileName: `reporte-3-menus-validados-${selectedReviewer.id}`,
    });
  };

  return (
    <section className="space-y-6">
      <header>
        <Link to="/reportes" className="text-sm font-medium text-health-600 hover:text-health-700 transition-colors">← Volver a reportes</Link>
        <h1 className="mt-2 text-2xl font-bold text-content">Reporte 3: Menús validados por revisor</h1>
        <p className="text-sm text-content-muted">Selecciona un revisor para ver los menús que validó.</p>
      </header>

      <div className="flex flex-wrap items-end gap-4 bg-surface p-6 rounded-xl shadow-soft border border-gray-100">
        <div>
          <label htmlFor="report-reviewer" className="block text-xs font-medium text-content-muted mb-1">Revisor</label>
          <select
            id="report-reviewer"
            value={selectedReviewerId}
            onChange={handleReviewerChange}
            className="w-72 max-w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-health-500 focus:outline-none focus:ring-1 focus:ring-health-500"
          >
            <option value="">Selecciona un revisor...</option>
            {reviewers.map((reviewer) => (
              <option key={reviewer.id} value={reviewer.id}>{reviewer.name}</option>
            ))}
          </select>
        </div>
        <button
          type="button"
          onClick={handleExport}
          disabled={!canExport}
          className="rounded-lg bg-health-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-health-700 disabled:cursor-not-allowed disabled:opacity-50 transition-colors"
        >
          Exportar a PDF
        </button>
      </div>

      {optionsError && <p role="alert" className="text-sm text-red-600">{optionsError}</p>}
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      {loading && <p role="status" className="text-content-muted">Cargando reporte...</p>}

      {!selectedReviewerId && !loading && (
        <p className="text-sm text-content-muted">Selecciona un revisor para ver el reporte.</p>
      )}
      {selectedReviewerId && !loading && !error && (
        <ReportTable
          columns={COLUMNS}
          rows={sortedRows}
          sortConfig={sortConfig}
          onSort={requestSort}
          emptyMessage="Este revisor aún no ha validado menús."
        />
      )}
    </section>
  );
}