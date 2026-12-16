import { Link } from 'react-router-dom';

/// <summary>
/// Catálogo de reportes disponibles. Cada objeto describe ruta, título y
/// descripción. Para agregar un nuevo reporte basta con añadir una entrada
/// aquí (y su ruta en AppRoutes).
/// </summary>
const REPORTS = [
  {
    path: '/reportes/menus-por-dieta',
    title: 'Reporte 1: Menús generados por dieta',
    description: 'Menús generados automáticamente para una dieta, con creador, fecha y parámetros.',
  },
  {
  path: '/reportes/alimentos-mas-utilizados',
  title: 'Reporte 2: Alimentos más utilizados de una dieta',
  description: 'Alimentos que más aparecen en los menús aprobados de una dieta, con su nivel calórico y grupo nutricional.',
  },
  {
    path: '/reportes/menus-validados',
    title: 'Reporte 3: Menús validados por revisor',
    description: 'Menús validados por un revisor, con fecha de validación y observaciones.',
  },
    {
    path: '/reportes/desempeno-calorico',
    title: 'Reporte 4: Desempeño por nivel calórico',
    description: 'Tasa de aceptación y puntuación promedio por nivel calórico.',
  },
  {
    path: '/reportes/comparacion-dietas',
    title: 'Reporte 5: Comparación de menús entre dietas',
    description: 'Distribución de alimentos por grupo y nivel calórico de los menús aprobados, con criterios de equilibrio.',
  },
    {
    path: '/reportes/correlacion-calorica',
    title: 'Reporte 6.1: Correlación calórica por dieta',
    description: 'Puntuación promedio por nivel calórico y coeficiente de Pearson entre nivel y resultado nutricional, por dieta.',
  },
  {
  path: '/reportes/top-rechazo',
  title: 'Reporte 6.2: Top 10 alimentos con mayor rechazo',
  description: 'Alimentos con mayor tasa de rechazo según los consumos de los pacientes, con dieta asociada y nutricionista creador.',
},
{
  path: '/reportes/revalorizacion-vs-sala',
  title: 'Reporte 6.3: Revalorización vs. promedio de sala',
  description: 'Compara la tasa de aceptación de pacientes en revalorización con el promedio del resto de su sala.',
},
];

/// <summary>
/// Página índice del Hub de Reportes.
/// Lista los reportes disponibles como tarjetas que enlazan a su ruta.
/// Rejilla responsiva: 1 columna en móvil, 2 en pantallas medianas.
/// </summary>
export function ReportsHome() {
  return (
    <section className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold text-content">Reportes del Sistema</h1>
        <p className="mt-1 text-sm text-content-muted">Seleccione el reporte que desee consultar.</p>
      </header>
      {/* Rejilla responsiva: 1 columna en móvil, 2 en pantallas medianas */}
      <div className="grid gap-4 md:grid-cols-2">
        {REPORTS.map((report) => (
          // Link navega sin recargar la página)
          <Link
            key={report.path}
            to={report.path}
            className="rounded-xl border border-gray-100 bg-surface p-5 shadow-soft transition hover:border-health-500 hover:shadow-md"
          >
            <h2 className="text-lg font-semibold text-content">{report.title}</h2>
            <p className="mt-2 text-sm text-content-muted">{report.description}</p>
          </Link>
        ))}
      </div>
    </section>
  );
}