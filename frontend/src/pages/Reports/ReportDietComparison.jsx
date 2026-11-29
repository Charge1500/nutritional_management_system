// src/pages/Reports/ReportDietComparison.jsx
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
} from 'recharts';
import { ReportTable } from '../../components/ReportTable';
import { useSortableData } from '../../hooks/useSortableData';
import { useReportData } from '../../hooks/useReportData';
import { getDietComparison, getDietOptions } from '../../services/reportService';
import { exportTableToPdf } from '../../utils/exportToPdf';

const COLUMNS = [
  { key: 'nombre_dieta', label: 'Dieta', getText: (row) => row.nombre_dieta },
  {
    key: 'grupos',
    label: 'Grupos representados',
    getText: (row) => row.distribucion_por_grupo.map((g) => g.grupo).join(', ') || '—',
  },
  {
    key: 'niveles',
    label: 'Niveles representados',
    getText: (row) => row.distribucion_por_nivel.map((n) => n.nivel_calorico).join(', ') || '—',
  },
  {
    key: 'proporciones',
    label: 'Proporciones',
    getText: (row) => (row.criterios.proporciones_cumplidas === null ? '—' : row.criterios.proporciones_cumplidas ? '✅' : '❌'),
    sortValue: (row) => (row.criterios.proporciones_cumplidas === null ? null : row.criterios.proporciones_cumplidas ? 1 : 0),
  },
  {
    key: 'gruposCubiertos',
    label: 'Grupos cubiertos',
    getText: (row) => (row.criterios.grupos_cubiertos === null ? '—' : row.criterios.grupos_cubiertos ? '✅' : '❌'),
    sortValue: (row) => (row.criterios.grupos_cubiertos === null ? null : row.criterios.grupos_cubiertos ? 1 : 0),
  },
  {
    key: 'cantidadTotal',
    label: 'Cantidad total',
    getText: (row) => (row.criterios.cantidad_total === null ? '—' : row.criterios.cantidad_total ? '✅' : '❌'),
    sortValue: (row) => (row.criterios.cantidad_total === null ? null : row.criterios.cantidad_total ? 1 : 0),
  },
];

const GROUP_COLORS = ['#059669', '#f59e0b', '#3b82f6', '#ef4444', '#8b5cf6', '#ec4899', '#14b8a6', '#f97316'];

export function ReportDietComparison() {
  const [diets, setDiets] = useState([]);
  const [selectedIds, setSelectedIds] = useState([]);
  const [optionsError, setOptionsError] = useState('');
  const { rows, loading, error, load } = useReportData(getDietComparison);
  const { sortedRows, sortConfig, requestSort } = useSortableData(rows, COLUMNS);

  useEffect(() => {
    let cancelled = false;
    getDietOptions()
      .then((data) => { if (!cancelled) setDiets(data); })
      .catch(() => { if (!cancelled) setOptionsError('No se pudo cargar la lista de dietas.'); });
    return () => { cancelled = true; };
  }, []);

  const toggleDiet = (dietId) => {
    setSelectedIds((current) => {
      const next = current.includes(dietId)
        ? current.filter((id) => id !== dietId)
        : [...current, dietId];
      if (next.length >= 2) load(next);
      else load([]);
      return next;
    });
  };

  const canExport = !loading && sortedRows.length >= 2;

  const levelChartData = useMemo(() => {
    const levels = ['bajo', 'medio', 'alto'];
    return sortedRows.map((r) => {
      const entry = { dieta: r.nombre_dieta };
      for (const lvl of levels) {
        const found = r.distribucion_por_nivel.find((n) => n.nivel_calorico === lvl);
        entry[lvl] = found ? found.alimentos : 0;
      }
      return entry;
    });
  }, [sortedRows]);

  const allGroups = useMemo(() => {
    const set = new Set();
    for (const r of sortedRows) for (const g of r.distribucion_por_grupo) set.add(g.grupo);
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'es'));
  }, [sortedRows]);

  const groupChartData = useMemo(() => {
    return sortedRows.map((r) => {
      const entry = { dieta: r.nombre_dieta };
      for (const g of allGroups) {
        const found = r.distribucion_por_grupo.find((x) => x.grupo === g);
        entry[g] = found ? found.alimentos : 0;
      }
      return entry;
    });
  }, [sortedRows, allGroups]);

  const handleExport = () => {
    if (!canExport) return;
    exportTableToPdf({
      title: 'Reporte 5: Comparación de menús entre dietas',
      subtitle: `Dietas: ${sortedRows.map((r) => r.nombre_dieta).join(', ')} - Generado el ${new Date().toLocaleDateString('es-ES')}`,
      columns: COLUMNS,
      rows: sortedRows,
      fileName: 'reporte-5-comparacion-dietas',
    });
  };

  return (
    <section className="space-y-6">
      <header>
        <Link to="/reportes" className="text-sm font-medium text-health-600 hover:text-health-700 transition-colors">
          ← Volver a reportes
        </Link>
        <h1 className="mt-2 text-2xl font-bold text-content">
          Reporte 5: Comparación de menús entre dietas
        </h1>
        <p className="text-sm text-content-muted">
          Compara la distribución de alimentos por grupo y nivel calórico de los menús aprobados
          de cada dieta, y evalúa tres criterios de equilibrio.
        </p>
      </header>

      <div className="flex flex-wrap items-end gap-4 bg-surface p-6 rounded-xl shadow-soft border border-gray-100">
        <div>
          <label className="block text-xs font-medium text-content-muted mb-2">
            Dietas a comparar (mínimo 2)
          </label>
          <div className="flex flex-wrap gap-2">
            {diets.map((diet) => (
              <label
                key={diet.id}
                className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border cursor-pointer text-sm transition-colors ${
                  selectedIds.includes(diet.id)
                    ? 'border-health-500 bg-health-50 text-health-700'
                    : 'border-gray-200 bg-white text-content'
                }`}
              >
                <input
                  type="checkbox"
                  checked={selectedIds.includes(diet.id)}
                  onChange={() => toggleDiet(diet.id)}
                  className="accent-health-600"
                />
                {diet.name}
              </label>
            ))}
          </div>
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

      {selectedIds.length < 2 && !loading && (
        <p className="text-sm text-content-muted">Selecciona al menos 2 dietas para comparar.</p>
      )}

      {selectedIds.length >= 2 && !loading && !error && (
        <>
          <ReportTable
            columns={COLUMNS}
            rows={sortedRows}
            sortConfig={sortConfig}
            onSort={requestSort}
            emptyMessage="No hay datos para comparar las dietas seleccionadas."
          />

          {levelChartData.length > 0 && (
            <div className="bg-surface p-6 rounded-xl shadow-soft border border-gray-100">
              <h2 className="text-lg font-semibold text-content mb-4">
                Distribución por nivel calórico
              </h2>
              <ResponsiveContainer width="100%" height={320}>
                <BarChart data={levelChartData} margin={{ top: 8, right: 24, left: 0, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="dieta" />
                  <YAxis allowDecimals={false} />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="bajo" fill="#22c55e" name="Bajo" />
                  <Bar dataKey="medio" fill="#f59e0b" name="Medio" />
                  <Bar dataKey="alto" fill="#ef4444" name="Alto" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}

          {groupChartData.length > 0 && allGroups.length > 0 && (
            <div className="bg-surface p-6 rounded-xl shadow-soft border border-gray-100">
              <h2 className="text-lg font-semibold text-content mb-4">
                Distribución por grupo nutricional
              </h2>
              <ResponsiveContainer width="100%" height={320}>
                <BarChart data={groupChartData} margin={{ top: 8, right: 24, left: 0, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="dieta" />
                  <YAxis allowDecimals={false} />
                  <Tooltip />
                  <Legend />
                  {allGroups.map((grupo, idx) => (
                    <Bar key={grupo} dataKey={grupo} fill={GROUP_COLORS[idx % GROUP_COLORS.length]} name={grupo} />
                  ))}
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </>
      )}
    </section>
  );
}