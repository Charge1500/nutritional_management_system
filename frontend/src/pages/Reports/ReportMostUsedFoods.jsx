// src/pages/Reports/ReportMostUsedFoods.jsx
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from 'recharts';
import { ReportTable } from '../../components/ReportTable';
import { useSortableData } from '../../hooks/useSortableData';
import { useReportData } from '../../hooks/useReportData';
import { getDietOptions, getMostUsedFoodsByDiet } from '../../services/reportService';
import { exportTableToPdf } from '../../utils/exportToPdf';

const COLUMNS = [
  { key: 'nombre_alimento', label: 'Alimento', getText: (row) => row.nombre_alimento },
  { key: 'nivel_calorico', label: 'Nivel calórico', getText: (row) => row.nivel_calorico },
  { key: 'grupo', label: 'Grupo nutricional', getText: (row) => row.grupo },
  {
    key: 'veces_en_menus',
    label: 'Veces en menús',
    getText: (row) => row.veces_en_menus,
    sortValue: (row) => row.veces_en_menus,
  },
];

export function ReportMostUsedFoods() {
  const [diets, setDiets] = useState([]);
  const [selectedDietId, setSelectedDietId] = useState('');
  const [optionsError, setOptionsError] = useState('');
  const { rows, loading, error, load } = useReportData(getMostUsedFoodsByDiet);
  const { sortedRows, sortConfig, requestSort } = useSortableData(rows, COLUMNS);

  useEffect(() => {
    let cancelled = false;
    getDietOptions()
      .then((data) => { if (!cancelled) setDiets(data); })
      .catch(() => { if (!cancelled) setOptionsError('No se pudo cargar la lista de dietas.'); });
    return () => { cancelled = true; };
  }, []);

  const handleDietChange = (event) => {
    const requestedId = event.target.value;
    const dietId = diets.some((diet) => diet.id === requestedId) ? requestedId : '';
    setSelectedDietId(dietId);
    load(dietId);
  };

  const selectedDiet = diets.find((diet) => diet.id === selectedDietId);
  const canExport = !loading && sortedRows.length > 0 && Boolean(selectedDiet);

  const handleExport = () => {
    if (!canExport) return;
    exportTableToPdf({
      title: 'Reporte 2: Alimentos más utilizados de una dieta',
      subtitle: `Dieta: ${selectedDiet.name} - Generado el ${new Date().toLocaleDateString('es-ES')}`,
      columns: COLUMNS,
      rows: sortedRows,
      fileName: `reporte-2-alimentos-mas-utilizados-${selectedDiet.id}`,
    });
  };

  return (
    <section className="space-y-6">
      <header>
        <Link to="/reportes" className="text-sm font-medium text-health-600 hover:text-health-700 transition-colors">
          ← Volver a reportes
        </Link>
        <h1 className="mt-2 text-2xl font-bold text-content">
          Reporte 2: Alimentos más utilizados de una dieta
        </h1>
        <p className="text-sm text-content-muted">
          Alimentos que más aparecen en los menús aprobados de la dieta, con su nivel calórico
          y grupo nutricional.
        </p>
      </header>

      <div className="flex flex-wrap items-end gap-4 bg-surface p-6 rounded-xl shadow-soft border border-gray-100">
        <div>
          <label htmlFor="report-diet" className="block text-xs font-medium text-content-muted mb-1">Dieta</label>
          <select
            id="report-diet"
            value={selectedDietId}
            onChange={handleDietChange}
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

      {optionsError && <p role="alert" className="text-sm text-red-600">{optionsError}</p>}
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      {loading && <p role="status" className="text-content-muted">Cargando reporte...</p>}

      {!selectedDietId && !loading && (
        <p className="text-sm text-content-muted">Selecciona una dieta para ver el reporte.</p>
      )}

      {selectedDietId && !loading && !error && (
        <>
          <ReportTable
            columns={COLUMNS}
            rows={sortedRows}
            sortConfig={sortConfig}
            onSort={requestSort}
            emptyMessage="Esta dieta no tiene menús aprobados con alimentos."
          />

          {sortedRows.length > 0 && (
            <div className="bg-surface p-6 rounded-xl shadow-soft border border-gray-100">
              <h2 className="text-lg font-semibold text-content mb-4">
                Apariciones por alimento (top {sortedRows.length})
              </h2>
              <ResponsiveContainer width="100%" height={Math.max(240, sortedRows.length * 32)}>
                <BarChart
                  data={sortedRows}
                  layout="vertical"
                  margin={{ left: 160, right: 24, top: 8, bottom: 8 }}
                >
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis type="number" allowDecimals={false} />
                  <YAxis type="category" dataKey="nombre_alimento" width={150} />
                  <Tooltip />
                  <Bar dataKey="veces_en_menus" fill="#059669" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </>
      )}
    </section>
  );
}