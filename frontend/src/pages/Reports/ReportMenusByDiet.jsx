import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ReportTable } from '../../components/ReportTable';
import { useSortableData } from '../../hooks/useSortableData';
import { useReportData } from '../../hooks/useReportData';
import { getDietOptions, getGeneratedMenusByDiet } from '../../services/reportService';
import { formatDate, formatParameters } from '../../utils/reportFormatters';
import { exportTableToPdf } from '../../utils/exportToPdf';

/// <summary>
/// Definición de columnas del Reporte 1 (menús generados por dieta).
/// getText = texto mostrado y exportado a PDF; sortValue = valor real para
/// ordenar (fecha real para la columna createdAt, no "dd/mm/aaaa").
/// Se define fuera del componente para mantener referencia estable.
/// </summary>
const COLUMNS = [
  { key: 'name', label: 'Menú', getText: (row) => row.name },
  { key: 'creatorName', label: 'Creador', getText: (row) => row.creatorName },
  {
    key: 'createdAt',
    label: 'Fecha de creación',
    getText: (row) => formatDate(row.createdAt),
    sortValue: (row) => Date.parse(row.createdAt), // ordena por la fecha real, no por "dd/mm/aaaa"
  },
  { key: 'parameters', label: 'Parámetros utilizados', getText: (row) => formatParameters(row.parameters) },
];

/// <summary>
/// Página del Reporte 1: menús generados automáticamente para una dieta.
/// Carga opciones de dietas (getDietOptions) al montar; al seleccionar una
/// dieta, useReportData invoca getGeneratedMenusByDiet con el ID numérico.
/// Integra orden por columna (useSortableData) y exportación a PDF.
/// </summary>
export function ReportMenusByDiet() {
  const [diets, setDiets] = useState([]); // opciones del selector
  // Las opciones de dietas tienen su propia carga
  const [optionsLoading, setOptionsLoading] = useState(false);
  const [selectedDietId, setSelectedDietId] = useState(''); // '' = ninguna seleccionada
  const [optionsError, setOptionsError] = useState(''); // error al cargar las dietas
  const { rows, loading, error, load } = useReportData(getGeneratedMenusByDiet); // datos del reporte
  const { sortedRows, sortConfig, requestSort } = useSortableData(rows, COLUMNS); // orden por columna

  // Carga las dietas desde FastAPI al abrir la pantalla
  useEffect(() => {
    let cancelled = false; // evita actualizar el estado si el usuario ya salió de la pantalla
    const loadDiets = async () => {
            setOptionsLoading(true);
            setOptionsError('');
            try {
                const data = await getDietOptions();
                if (!cancelled) {
                    setDiets(data);
                }
            } catch (error) {
                if (!cancelled) {
                    setOptionsError(
                        error.response?.data?.mensaje ||
                        'No se pudo cargar la lista de dietas.'
                    );
                }
            } finally {
                if (!cancelled) {
                    setOptionsLoading(false);
                }
            }
        };
        loadDiets();
        return () => {
            cancelled = true;
        };
  }, []);

/// <summary>
/// Maneja el cambio de dieta en el selector. Convierte el valor del <select>
/// (string) a número, valida que exista en las opciones cargadas y llama a
/// load(numericId). Valores vacíos o desconocidos limpian la tabla sin
/// lanzar petición (evita llamar a la API con ID 0 o con un ID inventado).
/// </summary>
/// <param name="event">Evento change del <select>.</param>
  const handleDietChange = (event) => {
      const requestedValue = event.target.value;
      // Si el usuario limpia la selección, no se envía ID 0
      if (requestedValue === '') {
          setSelectedDietId('');
          load(null);
          return;
      }
      // Los select HTML entregan strings. Convierte explícitamente el valor a número
      const numericDietId = Number(requestedValue);
      // Solo acepta IDs existentes en las opciones recibidas
      const exists = Number.isSafeInteger(numericDietId) &&
          numericDietId > 0 &&
          diets.some(
              (diet) => Number(diet.id) === numericDietId
          );
      if (!exists) {
          setSelectedDietId('');
          load(null);
          return;
      }
      setSelectedDietId(numericDietId);
      // load recibe un ID numérico
      load(numericDietId);
    };

  // Dieta seleccionada
  const selectedDiet = diets.find((diet) => Number(diet.id) === selectedDietId);
  const canExport = !loading && sortedRows.length > 0 && Boolean(selectedDiet); 

/// <summary>
/// Exporta la tabla actual a PDF. Usa sortedRows (mismo orden visible) y el
/// nombre de la dieta seleccionada en el subtítulo del PDF.
/// </summary>
  const handleExport = () => {
    if (!canExport) return; // protección extra además del botón deshabilitado
    exportTableToPdf({
      title: 'Reporte 1: Menús generados automáticamente',
      subtitle: `Dieta: ${selectedDiet.name} - Generado el ${formatDate(new Date().toISOString())}`,
      columns: COLUMNS,
      rows: sortedRows, // se exporta con el mismo orden que el usuario ve en pantalla
      fileName: `reporte-1-menus-por-dieta-${selectedDiet.id}`,
    });
  };

  return (
    <section className="space-y-6">
      <header>
        <Link to="/reportes" className="text-sm font-medium text-health-600 hover:text-health-700 transition-colors">← Volver a reportes</Link>
        <h1 className="mt-2 text-2xl font-bold text-content">Reporte 1: Menús generados automáticamente</h1>
        <p className="text-sm text-content-muted">Selecciona una dieta para ver sus menús generados automáticamente.</p>
      </header>

      <div className="flex flex-wrap items-end gap-4 bg-surface p-6 rounded-xl shadow-soft border border-gray-100">
        <div>
          {/* htmlFor + id asocian la etiqueta con el selector (accesibilidad) */}
          <label htmlFor="report-diet" className="block text-xs font-medium text-content-muted mb-1">Dieta</label>
          <select
            id="report-diet"
            value={selectedDietId}
            onChange={handleDietChange}
            disabled={optionsLoading}
            className="w-72 max-w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-health-500 focus:outline-none focus:ring-1 focus:ring-health-500"
          >
            <option value="">Selecciona una dieta...</option>
            {diets.map((diet) => (
              <option key={diet.id} value={diet.id}>{diet.name}</option>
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

      {/* role="alert" hace que los lectores de pantalla anuncien el error */}
      {optionsLoading && (<p role="status" className="text-content-muted">Cargando dietas...</p>)}
      {optionsError && <p role="alert" className="text-sm text-red-600">{optionsError}</p>}
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      {loading && <p role="status" className="text-content-muted">Cargando reporte...</p>}

      {!selectedDietId && !loading && (
        <p className="text-sm text-content-muted">Selecciona una dieta para ver el reporte.</p>
      )}
      {selectedDietId && !loading && !error && (
        <ReportTable
          columns={COLUMNS}
          rows={sortedRows}
          sortConfig={sortConfig}
          onSort={requestSort}
          emptyMessage="Esta dieta no tiene menús generados automáticamente."
        />
      )}
    </section>
  );
}