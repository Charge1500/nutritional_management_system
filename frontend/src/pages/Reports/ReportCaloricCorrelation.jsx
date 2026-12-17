
import {
  BarChart,
  Bar,
  ScatterChart,
  Scatter,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';

import {
  Report6Layout,
  Report6Summary,
  Report6TableChart,
} from '../../components/Report6Layout';

import {
  getCaloricCorrelationByDiet,
} from '../../services/reportService';

// ============================================================
// CONSTANTES
// ============================================================

const COLORS = [
  '#059669',
  '#3b82f6',
  '#f59e0b',
  '#ef4444',
  '#8b5cf6',
  '#14b8a6',
  '#ec4899',
  '#f97316',
];

// ============================================================
// FORMATEADORES
// ============================================================

function formatNumber(value, decimals = 1) {

  if (
    value == null ||
    !Number.isFinite(value)
  ) {
    return '—';
  }

  return value.toFixed(decimals);
}

function formatCorrelation(value) {

  if (value == null) {
    return 'No calculable';
  }

  if (value === 0) {
    return 'Nula';
  }

  const absolute = Math.abs(value);

  const direction =
    value > 0 ? 'positiva' : 'negativa';

  if (absolute < 0.3) {
    return `Débil ${direction}`;
  }

  if (absolute < 0.7) {
    return `Moderada ${direction}`;
  }

  return `Fuerte ${direction}`;
}

// ============================================================
// COLUMNAS DE LA TABLA GENERAL
// ============================================================

const COLUMNS = [
  {
    key: 'dieta',
    label: 'Dieta',
    getText: (row) => row.dieta,
  },
  {
    key: 'totalMenus',
    label: 'Menús valorados',

    getText: (row) =>
      String(row.totalMenus),

    sortValue: (row) =>
      row.totalMenus,
  },
  {
    key: 'totalValoraciones',
    label: 'Valoraciones',

    getText: (row) =>
      String(row.totalValoraciones),

    sortValue: (row) =>
      row.totalValoraciones,
  },
  {
    key: 'promedioBajo',
    label: 'Prom. nivel bajo',

    getText: (row) =>
      formatNumber(row.promedioBajo),

    sortValue: (row) =>
      row.promedioBajo ?? NaN,
  },
  {
    key: 'promedioMedio',
    label: 'Prom. nivel medio',

    getText: (row) =>
      formatNumber(row.promedioMedio),

    sortValue: (row) =>
      row.promedioMedio ?? NaN,
  },
  {
    key: 'promedioAlto',
    label: 'Prom. nivel alto',

    getText: (row) =>
      formatNumber(row.promedioAlto),

    sortValue: (row) =>
      row.promedioAlto ?? NaN,
  },
  {
    key: 'pearson',
    label: 'Pearson (r)',

    getText: (row) =>
      formatNumber(row.pearson, 3),

    sortValue: (row) =>
      row.pearson ?? NaN,
  },
  {
    key: 'interpretation',
    label: 'Interpretación',

    getText: (row) =>
      formatCorrelation(row.pearson),

    render: (row) => {

      const color =
        row.pearson == null
          ? 'bg-gray-100 text-gray-600'
          : row.pearson > 0
            ? 'bg-blue-100 text-blue-700'
            : row.pearson < 0
              ? 'bg-amber-100 text-amber-700'
              : 'bg-gray-100 text-gray-700';

      return (
        <span
          className={`inline-flex rounded-full px-3 py-1 text-xs font-medium ${color}`}
        >
          {formatCorrelation(row.pearson)}
        </span>
      );
    },
  },
];

// ============================================================
// COLUMNAS DE LOS MENÚS VALORADOS
// ============================================================

const POINT_COLUMNS = [
  {
    key: 'dietName',
    label: 'Dieta',
    getText: (row) => row.dietName,
  },
  {
    key: 'menuId',
    label: 'Identificador del menú',

    getText: (row) =>
      String(row.menuId),

    sortValue: (row) =>
      row.menuId,
  },
  {
    key: 'averageLevel',
    label: 'Nivel calórico medio',

    getText: (row) =>
      formatNumber(row.averageLevel, 2),

    sortValue: (row) =>
      row.averageLevel,
  },
  {
    key: 'averageScore',
    label: 'Puntuación promedio',

    getText: (row) =>
      formatNumber(row.averageScore),

    sortValue: (row) =>
      row.averageScore,
  },
  {
    key: 'valuations',
    label: 'Valoraciones',

    getText: (row) =>
      String(row.valuations),

    sortValue: (row) =>
      row.valuations,
  },
];

// ============================================================
// GRÁFICO DE PUNTUACIONES POR NIVEL
// ============================================================

function renderLevelChart(rows) {

  const data = rows.map((row) => ({
    dieta: row.dieta,

    bajo: row.promedioBajo,
    medio: row.promedioMedio,
    alto: row.promedioAlto,
  }));

  return (
    <BarChart
      data={data}
      margin={{
        top: 10,
        right: 24,
        left: 10,
        bottom: 10,
      }}
    >

      <CartesianGrid strokeDasharray="3 3" />

      <XAxis
        dataKey="dieta"
        interval={0}
        tick={{ fontSize: 12 }}
      />

      <YAxis domain={[0, 100]} />

      <Tooltip
        formatter={(value) =>
          formatNumber(value)
        }
      />

      <Legend />

      <Bar
        dataKey="bajo"
        name="Bajo"
        fill="#22c55e"
        isAnimationActive={false}
      />

      <Bar
        dataKey="medio"
        name="Medio"
        fill="#f59e0b"
        isAnimationActive={false}
      />

      <Bar
        dataKey="alto"
        name="Alto"
        fill="#ef4444"
        isAnimationActive={false}
      />

    </BarChart>
  );
}

// ============================================================
// TOOLTIP DE LOS PUNTOS DE CORRELACIÓN
// ============================================================

function CorrelationTooltip({
  active,
  payload,
}) {

  if (!active || !payload?.length) {
    return null;
  }

  const point = payload[0].payload;

  return (
    <div className="rounded-lg border border-gray-200 bg-white p-3 text-sm shadow-sm">

      <p className="font-semibold text-gray-900">
        Menú #{point.menuId}
      </p>

      <p className="mt-1 text-gray-600">
        Dieta: {point.dietName}
      </p>

      <p className="text-gray-600">
        Nivel calórico medio: {formatNumber(point.averageLevel, 2)}
      </p>

      <p className="text-gray-600">
        Puntuación: {formatNumber(point.averageScore)}
      </p>

      <p className="text-gray-600">
        Valoraciones: {point.valuations}
      </p>

    </div>
  );
}

// ============================================================
// GRÁFICO DE DISPERSIÓN
// ============================================================

function renderScatterChart(
  points,
  diets
) {

  return (
    <ScatterChart
      margin={{
        top: 15,
        right: 25,
        left: 15,
        bottom: 25,
      }}
    >

      <CartesianGrid strokeDasharray="3 3" />

      <XAxis
        type="number"
        dataKey="averageLevel"
        name="Nivel calórico medio"
        domain={[1, 3]}
        ticks={[1, 1.5, 2, 2.5, 3]}
        label={{
          value: 'Nivel calórico medio',
          position: 'insideBottom',
          offset: -15,
        }}
      />

      <YAxis
        type="number"
        dataKey="averageScore"
        name="Puntuación promedio"
        domain={[0, 100]}
      />

      <Tooltip
        content={<CorrelationTooltip />}
      />

      <Legend
        verticalAlign="top"
      />

      {diets.map((diet, index) => (

        <Scatter
          key={diet.id}
          name={diet.dieta}
          data={points.filter(
            (point) =>
              point.dietId === diet.dietId
          )}
          fill={COLORS[index % COLORS.length]}
          isAnimationActive={false}
        />

      ))}

    </ScatterChart>
  );
}

// ============================================================
// RESULTADOS DEL REPORTE
// ============================================================

function CorrelationResults({ context }) {

  const { rows } = context;

  const totalMenus = rows.reduce(
    (total, row) =>
      total + row.totalMenus,
    0
  );

  const totalValuations = rows.reduce(
    (total, row) =>
      total + row.totalValoraciones,
    0
  );

  const calculableCorrelations =
    rows.filter(
      (row) => row.pearson != null
    ).length;

  const points = rows.flatMap(
    (diet) =>
      diet.points.map((point) => ({
        ...point,

        id: `${diet.id}-${point.id}`,

        dietId: diet.dietId,
        dietName: diet.dieta,
      }))
  );

  const hasLevelData = rows.some(
    (row) =>
      row.promedioBajo != null ||
      row.promedioMedio != null ||
      row.promedioAlto != null
  );

  return (
    <>

      <Report6Summary
        items={[
          {
            title: 'Dietas analizadas',
            value: rows.length,
            description: 'Dietas incluidas en el reporte',
          },
          {
            title: 'Menús valorados',
            value: totalMenus,
            description: 'Menús incluidos en el análisis',
          },
          {
            title: 'Valoraciones',
            value: totalValuations,
            description: 'Registros de valoración analizados',
          },
          {
            title: 'Correlaciones calculables',
            value: `${calculableCorrelations}/${rows.length}`,
            description: 'Dietas con coeficiente de Pearson disponible',
          },
        ]}
      />

      <Report6TableChart
        title="Correlación calórica por dieta"
        description="Puntuaciones promedio y coeficiente de correlación de Pearson."
        section="correlacion-calorica"
        columns={COLUMNS}
        rows={rows}
        context={context}

        chartTitle="Puntuación promedio por nivel calórico"
        chartDescription="Comparación de las valoraciones según el nivel calórico agrupado de los menús."
        chartSection="puntuaciones-por-nivel"
        renderChart={renderLevelChart}
        hasChartData={hasLevelData}
        chartMinWidth={Math.max(320, rows.length * 150)}

        emptyMessage="No hay datos de correlación disponibles."
        chartEmptyMessage="No hay puntuaciones por nivel calórico disponibles."
      />

      <Report6TableChart
        title="Menús incluidos en la correlación"
        description="Cada fila representa un menú valorado y los datos empleados para calcular Pearson."
        section="menus-valorados"
        columns={POINT_COLUMNS}
        rows={points}
        context={context}

        chartTitle="Dispersión de nivel calórico y puntuación"
        chartDescription="Cada punto representa un menú. Los colores identifican las dietas."
        chartSection="dispersion"
        renderChart={(sortedPoints) =>
          renderScatterChart(sortedPoints, rows)
        }
        hasChartData={points.length > 0}
        chartHeight={420}

        emptyMessage="No hay menús valorados disponibles."
        chartEmptyMessage="No hay menús suficientes para representar la dispersión."
      />

      {/* INTERPRETACIÓN */}

      <div className="space-y-3 rounded-xl border border-gray-100 bg-surface p-6 shadow-soft">

        <h2 className="text-lg font-semibold text-content">
          Interpretación de la correlación
        </h2>

        <p className="text-sm text-content-muted">
          El nivel calórico medio de cada menú se obtiene
          a partir de los niveles de sus alimentos:
          bajo = 1, medio = 2 y alto = 3.
        </p>

        <p className="text-sm text-content-muted">
          El coeficiente de Pearson toma valores entre
          -1 y 1. Los valores positivos indican una asociación
          lineal positiva y los negativos una asociación
          lineal negativa.
        </p>

        <p className="text-sm text-content-muted">
          Un coeficiente próximo a cero indica una asociación
          lineal débil o inexistente. No implica necesariamente
          que las variables sean independientes.
        </p>

        <p className="text-sm text-content-muted">
          Se utilizan como referencias descriptivas los valores
          absolutos inferiores a 0.3 para asociaciones débiles,
          entre 0.3 y menos de 0.7 para moderadas, y desde
          0.7 para fuertes.
        </p>

        <p className="text-sm text-content-muted">
          Si hay menos de dos menús valorados o alguna de las
          variables no presenta variación, el coeficiente
          no puede calcularse.
        </p>

        <p className="text-sm font-medium text-content">
          La correlación no implica causalidad.
        </p>

        <p className="text-sm text-content-muted">
          El símbolo — representa información no disponible.
          No equivale a una puntuación de cero.
        </p>

      </div>

    </>
  );
}

// ============================================================
// COMPONENTE PRINCIPAL
// ============================================================

export function ReportCaloricCorrelation() {
  return (
    <Report6Layout
      number="6.1"
      title="Correlación de nivel calórico vs. resultado nutricional"
      description="Analiza la asociación entre el nivel calórico medio de los menús y las puntuaciones de las valoraciones nutricionales."
      fetcher={getCaloricCorrelationByDiet}
      withMinimum={false}
      emptyMessage="No hay dietas con resultados de correlación disponibles."
      ResultsComponent={CorrelationResults}
    />
  );
}