
import {
  BarChart,
  Bar,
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
  getTop10FoodsByRejectionRate,
} from '../../services/reportService';

// ============================================================
// FORMATEADORES
// ============================================================

function formatPercentage(value) {

  if (
    value == null ||
    !Number.isFinite(value)
  ) {
    return '—';
  }

  return `${value.toFixed(2)} %`;
}

function formatCaloricLevel(level) {

  const labels = {
    bajo: 'Bajo',
    medio: 'Medio',
    alto: 'Alto',
  };

  return labels[level] ?? level ?? '—';
}

// ============================================================
// COLUMNAS DE LA TABLA
// ============================================================

const COLUMNS = [
  {
    key: 'rank',
    label: 'Posición',

    getText: (row) =>
      String(row.rank),

    sortValue: (row) =>
      row.rank,
  },
  {
    key: 'nombre_alimento',
    label: 'Alimento',

    getText: (row) =>
      row.nombre_alimento,
  },
 {
  key: 'nivel_calorico',
  label: 'Nivel calórico',

  getText: (row) =>
    formatCaloricLevel(row.nivel_calorico),

  sortValue: (row) =>
    ({ bajo: 1, medio: 2, alto: 3 })[row.nivel_calorico] ?? NaN,
},
  {
    key: 'nutricionista_creador',
    label: 'Nutricionista creador',

    getText: (row) =>
      row.nutricionista_creador,
  },
  {
    key: 'dieta_asociada',
    label: 'Dieta asociada',

    getText: (row) =>
      row.dieta_asociada,
  },
  {
    key: 'consumptions',
    label: 'Consumos',

    getText: (row) =>
      String(row.consumptions),

    sortValue: (row) =>
      row.consumptions,
  },
  {
    key: 'rejections',
    label: 'Rechazos',

    getText: (row) =>
      String(row.rejections),

    sortValue: (row) =>
      row.rejections,
  },
  {
    key: 'tasa_rechazo',
    label: 'Tasa de rechazo (%)',

    getText: (row) =>
      formatPercentage(row.tasa_rechazo),

    sortValue: (row) =>
      row.tasa_rechazo ?? NaN,
  },
];

// ============================================================
// GRÁFICO DEL RANKING
// ============================================================

function renderRejectionChart(rows) {

  const data = rows.map((row) => ({
    ...row,

    chartLabel:
      `${row.rank}. ${row.nombre_alimento}`,
  }));

  return (
    <BarChart
      data={data}
      layout="vertical"
      margin={{
        top: 10,
        right: 35,
        left: 10,
        bottom: 10,
      }}
    >

      <CartesianGrid strokeDasharray="3 3" />

      <XAxis
        type="number"
        domain={[0, 100]}
        unit="%"
      />

      <YAxis
        type="category"
        dataKey="chartLabel"
        width={180}
        tick={{ fontSize: 12 }}
      />

      <Tooltip
        formatter={(value) =>
          formatPercentage(value)
        }
      />

      <Legend />

      <Bar
        dataKey="tasa_rechazo"
        name="Tasa de rechazo"
        fill="#ef4444"
        isAnimationActive={false}
        radius={[0, 4, 4, 0]}
      />

    </BarChart>
  );
}

// ============================================================
// RESULTADOS
// ============================================================

function RejectionResults({ context }) {

  const { rows } = context;

  const totalConsumptions = rows.reduce(
    (total, row) =>
      total + row.consumptions,
    0
  );

  const totalRejections = rows.reduce(
    (total, row) =>
      total + row.rejections,
    0
  );

  const maximumRate =
    rows.reduce(
      (maximum, row) =>
        row.tasa_rechazo == null
          ? maximum
          : maximum == null
            ? row.tasa_rechazo
            : Math.max(
                maximum,
                row.tasa_rechazo
              ),
      null
    );

  const hasChartData = rows.some(
    (row) => row.tasa_rechazo != null
  );

  return (
    <>

      <Report6Summary
        items={[
          {
            title: 'Alimentos en el ranking',
            value: rows.length,
            description: 'Hasta diez alimentos',
          },
          {
            title: 'Consumos registrados',
            value: totalConsumptions,
            description: 'Consumos de los alimentos del ranking',
          },
          {
            title: 'Rechazos registrados',
            value: totalRejections,
            description: 'Rechazos de los alimentos del ranking',
          },
          {
            title: 'Mayor tasa de rechazo',
            value: formatPercentage(maximumRate),
            description: 'Valor máximo del ranking',
          },
        ]}
      />

      <Report6TableChart
        title="Top 10 alimentos con mayor rechazo"
        description="Ranking de alimentos según la tasa de rechazo calculada por el backend."
        section="top-10-rechazo"
        columns={COLUMNS}
        rows={rows}
        context={context}

        chartTitle="Comparativa de tasa de rechazo"
        chartDescription="Porcentaje de consumos rechazados para cada alimento del ranking."
        chartSection="tasa-rechazo"
        renderChart={renderRejectionChart}
        hasChartData={hasChartData}
        chartHeight={Math.max(340, rows.length * 48 + 60)}
        chartMinWidth={500}

        emptyMessage="No hay alimentos con suficientes consumos registrados."
        chartEmptyMessage="No hay tasas de rechazo disponibles."
      />

      <div className="space-y-3 rounded-xl border border-gray-100 bg-surface p-6 shadow-soft">

        <h2 className="text-lg font-semibold text-content">
          Interpretación del ranking
        </h2>

        <p className="text-sm text-content-muted">
          La tasa de rechazo se obtiene dividiendo
          la cantidad de consumos rechazados entre
          el total de consumos registrados del alimento
          y multiplicando por 100.
        </p>

        <p className="text-sm text-content-muted">
          Se utilizan los resultados de consumo registrados
          por los pacientes. El rechazo de un menú durante
          su revisión no interviene en este cálculo.
        </p>

        <p className="text-sm text-content-muted">
          El filtro de mínimo de consumos permite
          excluir alimentos cuya cantidad de registros
          sea inferior al valor seleccionado.
        </p>

        <p className="text-sm text-content-muted">
          La posición corresponde al orden original
          establecido por el backend. Ordenar la tabla
          por otra columna no modifica esa posición.
        </p>

        <p className="text-sm text-content-muted">
          Los indicadores superiores corresponden únicamente
          a los alimentos incluidos en el ranking, no al
          conjunto de todos los alimentos del sistema.
        </p>

      </div>

    </>
  );
}

// ============================================================
// COMPONENTE PRINCIPAL
// ============================================================

export function ReportTop10Rejection() {
  return (
    <Report6Layout
      number="6.2"
      title="Top 10 alimentos con mayor tasa de rechazo"
      description="Identifica los alimentos con mayor porcentaje de rechazo según los consumos registrados por los pacientes."
      fetcher={getTop10FoodsByRejectionRate}
      withMinimum={true}
      emptyMessage="No hay alimentos que cumplan los filtros de dieta y mínimo de consumos."
      ResultsComponent={RejectionResults}
    />
  );
}
