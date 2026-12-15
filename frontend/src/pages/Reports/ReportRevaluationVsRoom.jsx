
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
  getRevaluationVsRoomAverage,
} from '../../services/reportService';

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

function formatPercentage(value) {

  if (
    value == null ||
    !Number.isFinite(value)
  ) {
    return '—';
  }

  return `${value.toFixed(1)} %`;
}

function formatDifference(value) {

  if (
    value == null ||
    !Number.isFinite(value)
  ) {
    return '—';
  }

  const rounded =
    Number(value.toFixed(1));

  const prefix =
    rounded > 0 ? '+' : '';

  return `${prefix}${rounded.toFixed(1)}`;
}

// ============================================================
// COLUMNAS COMUNES
// ============================================================

const COMMON_COLUMNS = [
  {
    key: 'patientName',
    label: 'Paciente',

    getText: (row) =>
      row.patientName,
  },
  {
    key: 'room',
    label: 'Sala',

    getText: (row) =>
      row.room ?? '—',
  },
  {
    key: 'diets',
    label: 'Dietas',

    getText: (row) =>
      row.diets
        .map((diet) => diet.name)
        .join(', ') || '—',
  },
];

// ============================================================
// CONSTRUCCIÓN DE COLUMNAS
// ============================================================

function buildColumns(
  metric,
  percentage = false
) {

  const formatValue =
    percentage
      ? formatPercentage
      : formatNumber;

  const patientLabel =
    percentage
      ? 'Aceptación del paciente (%)'
      : 'Puntuación del paciente';

  const roomLabel =
    percentage
      ? 'Promedio de sala (%)'
      : 'Puntuación promedio de sala';

  const differenceLabel =
    percentage
      ? 'Diferencia (p.p.)'
      : 'Diferencia (puntos)';

  return [
    ...COMMON_COLUMNS,

    {
      key: `${metric}-patient`,
      label: patientLabel,

      getText: (row) =>
        formatValue(row[metric].patient),

      sortValue: (row) =>
        row[metric].patient ?? NaN,
    },
    {
      key: `${metric}-room`,
      label: roomLabel,

      getText: (row) =>
        formatValue(row[metric].room),

      sortValue: (row) =>
        row[metric].room ?? NaN,
    },
    {
      key: `${metric}-difference`,
      label: differenceLabel,

      getText: (row) =>
        formatDifference(
          row[metric].difference
        ),

      sortValue: (row) =>
        row[metric].difference ?? NaN,

      render: (row) => {

        const difference =
          row[metric].difference;

        const color =
          difference == null
            ? 'text-gray-500'
            : difference > 0
              ? 'text-green-700'
              : difference < 0
                ? 'text-red-600'
                : 'text-content';

        return (
          <span
            className={`font-medium ${color}`}
          >
            {formatDifference(difference)}
          </span>
        );
      },
    },
    {
      key: `${metric}-roomPatients`,
      label: 'Pacientes de referencia',

      getText: (row) =>
        String(row[metric].roomPatients),

      sortValue: (row) =>
        row[metric].roomPatients,
    },
  ];
}

const ACCEPTANCE_COLUMNS =
  buildColumns('acceptance', true);

const VALUATION_COLUMNS =
  buildColumns('valuation');

// ============================================================
// DATOS PARA LOS GRÁFICOS
// ============================================================

function getComparisonRows(
  rows,
  metric
) {

  return rows.filter(
    (row) =>
      row[metric].patient != null &&
      row[metric].room != null
  );
}

function buildChartData(
  rows,
  metric
) {

  return getComparisonRows(
    rows,
    metric
  ).map((row) => ({
    id: row.id,

    patientName: row.patientName,

    roomName: row.room,

    chartLabel:
      `${row.patientName} (#${row.patientId})`,

    patient: row[metric].patient,

    room: row[metric].room,

    difference: row[metric].difference,

    roomPatients: row[metric].roomPatients,
  }));
}

// ============================================================
// TOOLTIP PERSONALIZADO
// ============================================================

function RoomComparisonTooltip({
  active,
  payload,
  percentage,
}) {

  if (!active || !payload?.length) {
    return null;
  }

  const row = payload[0].payload;

  const formatValue =
    percentage
      ? formatPercentage
      : formatNumber;

  return (
    <div className="rounded-lg border border-gray-200 bg-white p-3 text-sm shadow-sm">

      <p className="font-semibold text-gray-900">
        {row.patientName}
      </p>

      <p className="mt-1 text-gray-600">
        Sala: {row.roomName ?? '—'}
      </p>

      <p className="text-blue-600">
        Paciente: {formatValue(row.patient)}
      </p>

      <p className="text-green-700">
        Promedio de sala: {formatValue(row.room)}
      </p>

      <p className="text-gray-600">
        Diferencia: {formatDifference(row.difference)}
        {' '}
        {percentage ? 'p.p.' : 'puntos'}
      </p>

      <p className="text-gray-600">
        Pacientes de referencia: {row.roomPatients}
      </p>

    </div>
  );
}

// ============================================================
// GRÁFICOS COMPARATIVOS
// ============================================================

function renderComparisonChart(
  rows,
  metric,
  percentage = false
) {

  const data = buildChartData(
    rows,
    metric
  );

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
        unit={percentage ? '%' : undefined}
      />

      <YAxis
        type="category"
        dataKey="chartLabel"
        width={190}
        tick={{ fontSize: 12 }}
      />

      <Tooltip
        content={
          <RoomComparisonTooltip
            percentage={percentage}
          />
        }
      />

      <Legend />

      <Bar
        dataKey="patient"
        name="Paciente"
        fill="#3b82f6"
        radius={[0, 4, 4, 0]}
        isAnimationActive={false}
      />

      <Bar
        dataKey="room"
        name="Promedio de sala"
        fill="#059669"
        radius={[0, 4, 4, 0]}
        isAnimationActive={false}
      />

    </BarChart>
  );
}

// ============================================================
// RESULTADOS
// ============================================================

function RevaluationResults({ context }) {

  const { rows } = context;

  const rooms = new Set(
    rows
      .map((row) => row.room)
      .filter(Boolean)
  );

  const acceptanceRows =
    getComparisonRows(
      rows,
      'acceptance'
    );

  const valuationRows =
    getComparisonRows(
      rows,
      'valuation'
    );

  return (
    <>

      <Report6Summary
        items={[
          {
            title: 'Pacientes analizados',
            value: rows.length,
            description: 'Pacientes incluidos en el reporte de revalorizaciones',
          },
          {
            title: 'Salas representadas',
            value: rooms.size,
            description: 'Salas de los pacientes analizados',
          },
          {
            title: 'Comparaciones de aceptación',
            value: `${acceptanceRows.length}/${rows.length}`,
            description: 'Pacientes con ambos indicadores disponibles',
          },
          {
            title: 'Comparaciones de valoración',
            value: `${valuationRows.length}/${rows.length}`,
            description: 'Pacientes con ambas puntuaciones disponibles',
          },
        ]}
      />

      {/* ACEPTACIÓN */}

      <Report6TableChart
        title="Aceptación del paciente vs. promedio de sala"
        description="Comparación de la tasa de aceptación individual respecto a los demás pacientes de la misma sala."
        section="comparacion-aceptacion"
        columns={ACCEPTANCE_COLUMNS}
        rows={rows}
        context={context}

        chartTitle="Comparativa de aceptación"
        chartDescription="Tasa de aceptación del paciente y promedio de sus pacientes de referencia."
        chartSection="aceptacion"
        renderChart={(sortedRows) =>
          renderComparisonChart(
            sortedRows,
            'acceptance',
            true
          )
        }
        hasChartData={acceptanceRows.length > 0}
        chartHeight={Math.max(
          340,
          acceptanceRows.length * 64 + 60
        )}
        chartMinWidth={520}

        emptyMessage="No hay pacientes disponibles para comparar."
        chartEmptyMessage="No hay pacientes con datos suficientes de aceptación individual y de sala."
      />

      {/* VALORACIONES */}

      <Report6TableChart
        title="Valoración del paciente vs. promedio de sala"
        description="Comparación de la puntuación promedio individual respecto a los demás pacientes de la misma sala."
        section="comparacion-valoracion"
        columns={VALUATION_COLUMNS}
        rows={rows}
        context={context}

        chartTitle="Comparativa de valoraciones"
        chartDescription="Puntuación promedio del paciente y promedio de sus pacientes de referencia."
        chartSection="valoraciones"
        renderChart={(sortedRows) =>
          renderComparisonChart(
            sortedRows,
            'valuation'
          )
        }
        hasChartData={valuationRows.length > 0}
        chartHeight={Math.max(
          340,
          valuationRows.length * 64 + 60
        )}
        chartMinWidth={520}

        emptyMessage="No hay pacientes disponibles para comparar."
        chartEmptyMessage="No hay pacientes con puntuaciones suficientes para realizar la comparación."
      />

      {/* INTERPRETACIÓN */}

      <div className="space-y-3 rounded-xl border border-gray-100 bg-surface p-6 shadow-soft">

        <h2 className="text-lg font-semibold text-content">
          Interpretación del reporte
        </h2>

        <p className="text-sm text-content-muted">
          Cada fila representa un paciente incluido en el
          análisis de revalorizaciones y su comparación con
          los demás pacientes de la misma sala, según las
          dietas consideradas por el backend.
        </p>

        <p className="text-sm text-content-muted">
          La comparación de aceptación utiliza los
          porcentajes obtenidos a partir de los consumos
          registrados.
        </p>

        <p className="text-sm text-content-muted">
          La comparación de valoraciones utiliza las
          puntuaciones nutricionales promedio.
        </p>

        <p className="text-sm text-content-muted">
          La diferencia se calcula como el indicador
          individual del paciente menos el promedio
          de sus pacientes de referencia.
        </p>

        <p className="text-sm text-content-muted">
          Una diferencia positiva indica un valor superior
          al promedio de referencia. Una diferencia negativa
          indica un valor inferior.
        </p>

        <p className="text-sm text-content-muted">
          La cantidad de pacientes de referencia puede
          ser distinta para la aceptación y las valoraciones,
          dependiendo de los registros disponibles.
        </p>

        <p className="text-sm text-content-muted">
          El símbolo — indica que no existe información
          suficiente. Los gráficos incluyen únicamente
          comparaciones con ambos valores disponibles.
        </p>

      </div>

    </>
  );
}

// ============================================================
// COMPONENTE PRINCIPAL
// ============================================================
export function ReportRevaluationVsRoom() {
  return (
    <Report6Layout
      number="6.3"
      title="Revalorización vs. promedio de sala"
      description="Compara la aceptación y las puntuaciones nutricionales de los pacientes incluidos en revalorizaciones con los promedios de referencia de sus salas."
      fetcher={getRevaluationVsRoomAverage}
      withMinimum={false}
      emptyMessage="No hay pacientes con revalorizaciones que correspondan a los filtros seleccionados."
      ResultsComponent={RevaluationResults}
    />
  );
}

