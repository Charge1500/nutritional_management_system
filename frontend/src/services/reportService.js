import {
  dietas,
  usuarios,
  menus,
  consumos,
  consumosPorAlimento,
  menusAsignados,
  contenidoMenuAlimento,
  alimentos,
  valoraciones,
  inscripcionesPacienteDieta,
  gruposNutricionales,
  alimentosGruposNutricionales,
  coberturaDietaGrupo,
} from '../data/mockData';

import { obtenerTodasLasDietas } from './dietService';


const SIMULATED_LATENCY_MS = 250; // retardo artificial para probar el estado "cargando"

// Devuelve una copia de los datos tras un retardo, como haría una petición HTTP real.
// La copia evita que la interfaz modifique por accidente los datos originales.
const simulateRequest = (payload) =>
  new Promise((resolve) => {
    setTimeout(() => resolve(JSON.parse(JSON.stringify(payload))), SIMULATED_LATENCY_MS);
  });

// Rechaza identificadores vacíos o que no sean texto antes de consultar.
const assertValidId = (id, label) => {
  if (typeof id !== 'string' || id.trim() === '') {
    throw new Error(`${label} inválido`);
  }
};

// Derivación de colecciones de reportes 
const reportDiets = dietas.map((d) => ({
  id: String(d.id_dieta),
  name: d.nombre_dieta,
}));

const reportReviewers = usuarios
  .filter((u) => u.rol === 'jefe' || u.rol === 'nutricionista')
  .map((u) => ({
    id: String(u.id_usuario),
    name: `${u.nombre} ${u.apellidos || ''}`.trim(),
  }));

const generatedMenus = menus.map((m) => {
  const creator = usuarios.find((u) => u.id_usuario === m.id_usuario_creador);
  const creatorName = creator ? `${creator.nombre} ${creator.apellidos || ''}`.trim() : 'Lic. Sistema';

  return {
    id: String(m.id_menu),
    name: m.nombre_menu,
    dietId: String(m.id_dieta),
    origin: m.id_menu === 5 ? 'manual' : 'automatico',
    creatorName,
    createdAt: m.fecha_creacion ? `${m.fecha_creacion}T10:30:00Z` : '2026-10-01T10:30:00Z',
    parameters: { targetCalories: 1800, mealsPerDay: 4, excludedGroups: [] },
    validation: m.fecha_validacion
      ? {
          reviewerId: reportReviewers[0]?.id || '1',
          validatedAt: `${m.fecha_validacion}T14:00:00Z`,
          result: m.estado_menu === 'rechazado' ? 'rechazado' : 'aprobado',
          observations: m.observaciones || '',
        }
      : null,
  };
});

// Opciones del selector de dietas:
export async function getDietOptions() {
  const dietas = await obtenerTodasLasDietas('guardado');

  return dietas.map((dieta) => ({
    id: String(dieta.id_dieta),
    name: dieta.nombre_dieta,
  }));
}

// Opciones del selector de revisores:
export async function getReviewerOptions() {
  return simulateRequest(reportReviewers);
}

// Reporte 1: menús generados automáticamente para una dieta.
export async function getGeneratedMenusByDiet(dietId) {
  assertValidId(dietId, 'Identificador de dieta');
  const rows = generatedMenus
    .filter((menu) => menu.origin === 'automatico' && menu.dietId === dietId) // solo automáticos de esa dieta
    .map(({ id, name, creatorName, createdAt, parameters }) => ({ id, name, creatorName, createdAt, parameters }));
  return simulateRequest(rows); // solo se devuelven los campos que el reporte necesita
}

// Reporte 3: menús validados por un revisor.
export async function getMenusValidatedByReviewer(reviewerId) {
  assertValidId(reviewerId, 'Identificador de revisor');
  const rows = generatedMenus
    .filter((menu) => menu.validation !== null && menu.validation.reviewerId === reviewerId) // solo los ya validados por él
    .map(({ id, name, validation }) => ({
      id,
      name,
      validatedAt: validation.validatedAt,
      observations: validation.observations,
      result: validation.result,
    }));
  return simulateRequest(rows);
}
// ============================================================
// PATRÓN STRATEGY
// Cada función implementa una estrategia distinta de cálculo
// para un reporte. El componente del reporte solo llama a la
// estrategia y muestra el resultado.
// ============================================================


// Devuelve el nivel calórico predominante de un menú (moda de los
// niveles de sus alimentos). Desempate: bajo > medio > alto, igual
// que en el Reporte 4. Devuelve null si el menú no tiene alimentos.
export function getPredominantCaloricLevel(menu) {
  const menuFoods = contenidoMenuAlimento
    .filter((c) => c.id_menu === menu.id_menu)
    .map((c) => alimentos.find((a) => a.id_alimento === c.id_alimento))
    .filter(Boolean);

  if (menuFoods.length === 0) return null;

  const levelCount = { bajo: 0, medio: 0, alto: 0 };
  menuFoods.forEach((food) => {
    if (levelCount[food.nivel_calorico] !== undefined) {
      levelCount[food.nivel_calorico] += 1;
    }
  });

  return Object.entries(levelCount).sort((a, b) => b[1] - a[1])[0][0];
}


// Reporte 4: desempeño por nivel calórico.
// Cada registro corresponde al consumo individual de un alimento.
export async function getPerformanceByCaloricLevel() {
  const byLevel = {};

  // Índice de asignaciones para localizar al paciente.
  const assignmentById = new Map(
    menusAsignados.map((assignment) => [
      Number(assignment.id_asignacion),
      assignment,
    ])
  );

  // Índice de alimentos para consultar su nivel calórico.
  const foodById = new Map(
    alimentos.map((food) => [
      Number(food.id_alimento),
      food,
    ])
  );

  // Conservamos la primera valoración disponible de cada paciente,
  // siguiendo el comportamiento de la implementación anterior.
  const scoreByPatient = new Map();

  valoraciones.forEach((valuation) => {
    const patientId = Number(valuation.id_usuario);
    const score = Number(valuation.puntuacion);

    if (
      valuation.puntuacion == null ||
      !Number.isFinite(score)
    ) {
      return;
    }

    if (!scoreByPatient.has(patientId)) {
      scoreByPatient.set(patientId, score);
    }
  });

  // Procesamos cada consumo individual.
  consumosPorAlimento.forEach((consumption) => {
    // Solo consideramos resultados válidos.
    if (
      !["aceptado", "rechazado"].includes(
        consumption.resultado
      )
    ) {
      return;
    }

    // Recuperamos la asignación.
    const assignment = assignmentById.get(
      Number(consumption.id_menu_asignado)
    );

    if (!assignment) return;

    // Recuperamos el alimento consumido.
    const food = foodById.get(
      Number(consumption.id_alimento)
    );

    if (!food) return;

    // El nivel se obtiene directamente del alimento.
    const level = food.nivel_calorico;

    if (!["bajo", "medio", "alto"].includes(level)) {
      return;
    }

    // Inicializamos la agrupación cuando sea necesario.
    if (!byLevel[level]) {
      byLevel[level] = {
        level,
        totalConsumptions: 0,
        acceptedConsumptions: 0,
        scores: [],
        patientsWithScore: new Set(),
      };
    }

    const group = byLevel[level];

    // Contabilizamos el consumo individual.
    group.totalConsumptions += 1;

    if (consumption.resultado === "aceptado") {
      group.acceptedConsumptions += 1;
    }

    // Incorporamos la puntuación del paciente una sola vez
    // por nivel calórico, evitando duplicarla por cada alimento.
    const patientId = Number(assignment.id_usuario);

    if (!group.patientsWithScore.has(patientId)) {
      const score = scoreByPatient.get(patientId);

      if (score !== undefined) {
        group.scores.push(score);
        group.patientsWithScore.add(patientId);
      }
    }
  });

  // Construimos las filas con el formato que espera ReportTable.
  const rows = Object.values(byLevel).map((item) => {
    const acceptanceRate =
      item.totalConsumptions > 0
        ? (item.acceptedConsumptions /
            item.totalConsumptions) * 100
        : 0;

    const averageScore =
      item.scores.length > 0
        ? item.scores.reduce(
            (sum, score) => sum + score,
            0
          ) / item.scores.length
        : null;

    return {
      id: item.level,
      level: item.level,
      totalConsumptions: item.totalConsumptions,
      acceptedConsumptions: item.acceptedConsumptions,
      acceptanceRate: Number(acceptanceRate.toFixed(1)),
      averageScore:
        averageScore != null
          ? Number(averageScore.toFixed(1))
          : "—",
    };
  });

  return simulateRequest(rows);
}

// ============================================================
// Reporte 6.1 — Correlación de nivel calórico vs. resultado
// nutricional por dieta (RF-23 / RI-06)
// ============================================================

const CALORIC_LEVEL_CODE = { bajo: 1, medio: 2, alto: 3 };
export const MIN_VALORACIONES_CORRELACION = 2;

const ONLY_APPROVED_MENUS_61 = true;
const ONLY_ACTIVE_ASSIGNMENTS_61 = true;

function pearsonCorrelation(xs, ys) {
  const n = xs.length;
  if (n < 2 || n !== ys.length) return null;

  const meanX = xs.reduce((s, v) => s + v, 0) / n;
  const meanY = ys.reduce((s, v) => s + v, 0) / n;

  let num = 0;
  let denX = 0;
  let denY = 0;
  for (let i = 0; i < n; i += 1) {
    const dx = xs[i] - meanX;
    const dy = ys[i] - meanY;
    num += dx * dy;
    denX += dx * dx;
    denY += dy * dy;
  }

  if (denX === 0 || denY === 0) return null;
  return num / Math.sqrt(denX * denY);
}

export async function getCaloricCorrelationByDiet() {
  const rows = [];

  for (const dieta of dietas) {
    const dietId = dieta.id_dieta;

    const enrolledPatientIds = new Set(
      inscripcionesPacienteDieta
        .filter((i) => i.id_dieta === dietId)
        .map((i) => i.id_usuario)
    );

    const validAssignments = menusAsignados.filter((asg) => {
      if (ONLY_ACTIVE_ASSIGNMENTS_61 && asg.estado_asignacion !== 'activo') return false;
      if (!enrolledPatientIds.has(asg.id_usuario)) return false;
      const menu = menus.find((m) => m.id_menu === asg.id_menu);
      if (!menu || menu.id_dieta !== dietId) return false;
      if (ONLY_APPROVED_MENUS_61 && menu.estado_menu !== 'aprobado') return false;
      return true;
    });

    const latestAssignmentByPatient = new Map();
    for (const asg of validAssignments) {
      const prev = latestAssignmentByPatient.get(asg.id_usuario);
      if (
        !prev ||
        asg.fecha_asignacion > prev.fecha_asignacion ||
        (asg.fecha_asignacion === prev.fecha_asignacion && asg.id_asignacion > prev.id_asignacion)
      ) {
        latestAssignmentByPatient.set(asg.id_usuario, asg);
      }
    }

    const pairs = [];
    const byLevel = {
      bajo: { sum: 0, count: 0 },
      medio: { sum: 0, count: 0 },
      alto: { sum: 0, count: 0 },
    };

    for (const [patientId, asg] of latestAssignmentByPatient.entries()) {
      const menu = menus.find((m) => m.id_menu === asg.id_menu);
      if (!menu) continue;
      const level = getPredominantCaloricLevel(menu);
      if (!level || CALORIC_LEVEL_CODE[level] === undefined) continue;

      const patientValuations = valoraciones.filter(
        (v) => v.id_usuario === patientId && v.puntuacion != null
      );

      for (const v of patientValuations) {
        const score = Number(v.puntuacion);
        pairs.push([CALORIC_LEVEL_CODE[level], score]);
        byLevel[level].sum += score;
        byLevel[level].count += 1;
      }
    }

    const totalValuations = pairs.length;

    if (totalValuations < MIN_VALORACIONES_CORRELACION) {
      rows.push({
        id: String(dietId),
        dieta: dieta.nombre_dieta,
        promedioBajo: '—',
        promedioMedio: '—',
        promedioAlto: '—',
        pearson: null,
        totalValoraciones: totalValuations,
        insufficient: true,
      });
      continue;
    }

    const avg = (lvl) =>
      byLevel[lvl].count > 0
        ? Number((byLevel[lvl].sum / byLevel[lvl].count).toFixed(1))
        : '—';

    const xs = pairs.map((p) => p[0]);
    const ys = pairs.map((p) => p[1]);
    const r = pearsonCorrelation(xs, ys);

    rows.push({
      id: String(dietId),
      dieta: dieta.nombre_dieta,
      promedioBajo: avg('bajo'),
      promedioMedio: avg('medio'),
      promedioAlto: avg('alto'),
      pearson: r != null ? Number(r.toFixed(3)) : null,
      totalValoraciones: totalValuations,
      insufficient: false,
    });
  }

  return simulateRequest(rows);
}

 // ============================================================
 // Reporte 6.2 — Top 10 alimentos con mayor tasa de rechazo
 // ============================================================

export const MIN_APPEARANCES_TOP_REJECTION = 1;

// Conservamos los filtros originales del reporte.
const ONLY_APPROVED_MENUS_62 = true;
const ONLY_ACTIVE_ASSIGNMENTS_62 = true;

const getUserFullName = (id) => {
  const u = usuarios.find((x) => x.id_usuario === id);
  return u ? `${u.nombre} ${u.apellidos || ''}`.trim() : `Usuario ${id}`;
};

const getDietName = (id) => {
  const d = dietas.find((x) => x.id_dieta === id);
  return d ? d.nombre_dieta : `Dieta ${id}`;
};

export async function getTop10FoodsByRejectionRate() {

  // Índice de asignaciones.
  const assignmentById = new Map(
    menusAsignados.map((assignment) => [
      Number(assignment.id_asignacion),
      assignment,
    ])
  );

  // Índice de alimentos.
  const foodById = new Map(
    alimentos.map((food) => [
      Number(food.id_alimento),
      food,
    ])
  );

  // Si existen varios registros para una misma combinación
  // asignación-alimento, conservamos el más reciente.
  const latestConsumptionByFood = new Map();

  for (const consumption of consumosPorAlimento) {

    if (
      !["aceptado", "rechazado"].includes(
        consumption.resultado
      )
    ) {
      continue;
    }

    const key =
      `${Number(consumption.id_menu_asignado)}::` +
      `${Number(consumption.id_alimento)}`;

    const previous = latestConsumptionByFood.get(key);

    if (
      !previous ||
      consumption.fecha_hora > previous.fecha_hora ||
      (
        consumption.fecha_hora === previous.fecha_hora &&
        Number(consumption.id_consumo) >
          Number(previous.id_consumo)
      )
    ) {
      latestConsumptionByFood.set(key, consumption);
    }
  }

  // Acumuladores globales por alimento.
  const globalAgg = new Map();

  // Acumuladores por combinación alimento-dieta.
  const byFoodDiet = new Map();

  // Procesamos los consumos individuales.
  for (const consumption of latestConsumptionByFood.values()) {

    // Recuperamos la asignación.
    const assignment = assignmentById.get(
      Number(consumption.id_menu_asignado)
    );

    if (!assignment) continue;

    // Solo asignaciones activas.
    if (
      ONLY_ACTIVE_ASSIGNMENTS_62 &&
      assignment.estado_asignacion !== "activo"
    ) {
      continue;
    }

    // Recuperamos el menú.
    const menu = menus.find(
      (m) => Number(m.id_menu) === Number(assignment.id_menu)
    );

    if (!menu) continue;

    // Solo menús aprobados.
    if (
      ONLY_APPROVED_MENUS_62 &&
      menu.estado_menu !== "aprobado"
    ) {
      continue;
    }

    // Recuperamos el alimento.
    const food = foodById.get(
      Number(consumption.id_alimento)
    );

    if (!food) continue;

    // Comprobamos que el alimento realmente pertenezca al menú.
    const belongsToMenu = contenidoMenuAlimento.some(
      (item) =>
        Number(item.id_menu) === Number(menu.id_menu) &&
        Number(item.id_alimento) === Number(food.id_alimento)
    );

    if (!belongsToMenu) continue;

    const isRejected = consumption.resultado === "rechazado";

    // --------------------------------------------------------
    // ACUMULACIÓN GLOBAL POR ALIMENTO
    // --------------------------------------------------------

    if (!globalAgg.has(food.id_alimento)) {
      globalAgg.set(food.id_alimento, {
        id: food.id_alimento,
        id_alimento: food.id_alimento,
        nombre_alimento: food.nombre_alimento,
        nivel_calorico: food.nivel_calorico,
        nutricionista_creador: getUserFullName(
          food.id_usuario_creador
        ),
        appearances: 0,
        rejections: 0,
      });
    }

    const foodAgg = globalAgg.get(food.id_alimento);

    foodAgg.appearances += 1;

    if (isRejected) {
      foodAgg.rejections += 1;
    }

    // --------------------------------------------------------
    // ACUMULACIÓN POR ALIMENTO Y DIETA
    // --------------------------------------------------------

    const dietKey =
      `${food.id_alimento}::${menu.id_dieta}`;

    if (!byFoodDiet.has(dietKey)) {
      byFoodDiet.set(dietKey, {
        id_alimento: food.id_alimento,
        id_dieta: menu.id_dieta,
        appearances: 0,
        rejections: 0,
      });
    }

    const dietAgg = byFoodDiet.get(dietKey);

    dietAgg.appearances += 1;

    if (isRejected) {
      dietAgg.rejections += 1;
    }
  }

  // ----------------------------------------------------------
  // CONSTRUCCIÓN DEL TOP 10
  // ----------------------------------------------------------

  const rows = [];

  for (const foodAgg of globalAgg.values()) {

    if (
      foodAgg.appearances <
      MIN_APPEARANCES_TOP_REJECTION
    ) {
      continue;
    }

    const rejectionRate = Number(
      (
        (foodAgg.rejections / foodAgg.appearances) * 100
      ).toFixed(2)
    );

    // Buscamos la dieta con mayor tasa de rechazo
    // para ese alimento.
    let bestDiet = null;

    for (const dietAgg of byFoodDiet.values()) {

      if (
        dietAgg.id_alimento !== foodAgg.id_alimento
      ) {
        continue;
      }

      const rate =
        (dietAgg.rejections / dietAgg.appearances) * 100;

      if (
        !bestDiet ||
        rate > bestDiet.rate ||
        (
          rate === bestDiet.rate &&
          dietAgg.rejections > bestDiet.rejections
        ) ||
        (
          rate === bestDiet.rate &&
          dietAgg.rejections === bestDiet.rejections &&
          dietAgg.id_dieta < bestDiet.id_dieta
        )
      ) {
        bestDiet = {
          ...dietAgg,
          rate,
        };
      }
    }

    rows.push({
      ...foodAgg,
      dieta_asociada: bestDiet
        ? getDietName(bestDiet.id_dieta)
        : "—",
      tasa_rechazo: rejectionRate,
    });
  }

  // Ordenamos por tasa de rechazo, cantidad de rechazos
  // y nombre del alimento.
  rows.sort((a, b) => {

    if (b.tasa_rechazo !== a.tasa_rechazo) {
      return b.tasa_rechazo - a.tasa_rechazo;
    }

    if (b.rejections !== a.rejections) {
      return b.rejections - a.rejections;
    }

    return a.nombre_alimento.localeCompare(
      b.nombre_alimento,
      "es"
    );
  });

  return simulateRequest(rows.slice(0, 10));
}


// ==========================================================
// Reporte 6.3 — Revalorización vs. promedio de sala
// ==========================================================

const ONLY_APPROVED_MENUS_63 = true;
const ONLY_ACTIVE_ASSIGNMENTS_63 = true;

export async function getRevaluationVsRoomAverage() {

  // Índice de asignaciones.
  const assignmentById = new Map(
    menusAsignados.map((assignment) => [
      Number(assignment.id_asignacion),
      assignment,
    ])
  );

  // Estadísticas individuales por paciente.
  const patientStats = new Map();

  const registerOutcome = (patientId, accepted) => {
    const id = Number(patientId);

    if (!patientStats.has(id)) {
      patientStats.set(id, {
        accepted: 0,
        total: 0,
      });
    }

    const stats = patientStats.get(id);
    stats.total += 1;

    if (accepted) {
      stats.accepted += 1;
    }
  };

  // Comprueba si una asignación puede participar.
  const getEligibleMenu = (assignment) => {

    if (
      ONLY_ACTIVE_ASSIGNMENTS_63 &&
      assignment.estado_asignacion !== "activo"
    ) {
      return null;
    }

    const menu = menus.find(
      (m) =>
        Number(m.id_menu) === Number(assignment.id_menu)
    );

    if (!menu) return null;

    if (
      ONLY_APPROVED_MENUS_63 &&
      menu.estado_menu !== "aprobado"
    ) {
      return null;
    }

    return menu;
  };

  // ========================================================
  // MODO 1: CONSUMOS INDIVIDUALES POR ALIMENTO
  // ========================================================

  if (consumosPorAlimento.length > 0) {

    const latestByFood = new Map();

    // Conservamos el consumo más reciente de cada alimento
    // dentro de cada asignación.

    for (const consumption of consumosPorAlimento) {

      if (
        !["aceptado", "rechazado"].includes(
          consumption.resultado
        )
      ) {
        continue;
      }

      const key =
        `${Number(consumption.id_menu_asignado)}::` +
        `${Number(consumption.id_alimento)}`;

      const previous = latestByFood.get(key);

      if (
        !previous ||
        consumption.fecha_hora > previous.fecha_hora ||
        (
          consumption.fecha_hora === previous.fecha_hora &&
          Number(consumption.id_consumo) >
            Number(previous.id_consumo)
        )
      ) {
        latestByFood.set(key, consumption);
      }
    }

    const foodById = new Map(
      alimentos.map((food) => [
        Number(food.id_alimento),
        food,
      ])
    );

    // Procesamos los resultados individuales.

    for (const consumption of latestByFood.values()) {

      const assignment = assignmentById.get(
        Number(consumption.id_menu_asignado)
      );

      if (!assignment) continue;

      const menu = getEligibleMenu(assignment);
      if (!menu) continue;

      const food = foodById.get(
        Number(consumption.id_alimento)
      );

      if (!food) continue;

      // Comprobamos que el alimento pertenezca al menú.

      const belongsToMenu = contenidoMenuAlimento.some(
        (item) =>
          Number(item.id_menu) === Number(menu.id_menu) &&
          Number(item.id_alimento) === Number(food.id_alimento)
      );

      if (!belongsToMenu) continue;

      registerOutcome(
        assignment.id_usuario,
        consumption.resultado === "aceptado"
      );
    }

  }

  // ========================================================
  // MODO 2: CONSUMOS GENERALES POR MENÚ
  // Respaldo para los datos simulados actuales.
  // ========================================================

  else {

    const latestByAssignment = new Map();

    // Conservamos el consumo más reciente por asignación.

    for (const consumption of consumos) {

      const id = Number(consumption.id_asignacion);
      const previous = latestByAssignment.get(id);

      if (
        !previous ||
        consumption.fecha_consumo > previous.fecha_consumo ||
        (
          consumption.fecha_consumo === previous.fecha_consumo &&
          Number(consumption.id_consumo) >
            Number(previous.id_consumo)
        )
      ) {
        latestByAssignment.set(id, consumption);
      }
    }

    for (const assignment of menusAsignados) {

      const menu = getEligibleMenu(assignment);
      if (!menu) continue;

      const consumption = latestByAssignment.get(
        Number(assignment.id_asignacion)
      );

      // Sin registro de consumo se considera rechazo,
      // siguiendo el criterio del reporte original.

      if (!consumption) {
        registerOutcome(assignment.id_usuario, false);
        continue;
      }

      switch (consumption.estado_consumo) {

        case "consumido":
          registerOutcome(assignment.id_usuario, true);
          break;

        case "parcial":
          registerOutcome(assignment.id_usuario, false);
          break;

        case "pendiente":
        default:
          // No participa en el denominador.
          break;
      }
    }
  }

  // ========================================================
  // IDENTIFICAR PACIENTES EN REVALORIZACIÓN
  // ========================================================

  const revaluationPatients = new Set(
    valoraciones
      .filter(
        (v) => v.tipo_valoracion === "revalorizacion"
      )
      .map((v) => Number(v.id_usuario))
  );

  // ========================================================
  // AGRUPAR PACIENTES POR SALA
  // ========================================================

  const patientsByRoom = new Map();

  for (const user of usuarios) {

    if (user.rol !== "paciente") continue;
    if (!user.sala) continue;

    // Excluimos pacientes sin consumos válidos.

    if (!patientStats.has(Number(user.id_usuario))) {
      continue;
    }

    if (!patientsByRoom.has(user.sala)) {
      patientsByRoom.set(user.sala, []);
    }

    patientsByRoom.get(user.sala).push(
      Number(user.id_usuario)
    );
  }

  // ========================================================
  // CALCULAR PROMEDIOS POR SALA
  // ========================================================

  // Tasa individual de aceptación.

  const rateOf = (id) => {

    const stats = patientStats.get(Number(id));

    if (!stats || stats.total === 0) {
      return null;
    }

    return (stats.accepted / stats.total) * 100;
  };

  // Promedio de aceptación de un conjunto de pacientes.

  const averageOf = (ids) => {

    const rates = ids
      .map(rateOf)
      .filter((rate) => rate !== null);

    if (rates.length === 0) {
      return null;
    }

    return (
      rates.reduce((sum, rate) => sum + rate, 0) /
      rates.length
    );
  };

  // ========================================================
  // CONSTRUIR RESULTADOS
  // ========================================================

  const rows = [];

  for (const [sala, patientIds] of patientsByRoom.entries()) {

    // Pacientes con revalorización.

    const revaluationIds = patientIds.filter(
      (id) => revaluationPatients.has(id)
    );

    // Pacientes sin revalorización.

    const generalIds = patientIds.filter(
      (id) => !revaluationPatients.has(id)
    );

    const generalAverage = averageOf(generalIds);
    const revaluationAverage = averageOf(revaluationIds);

    // Diferencia entre ambos promedios.

    const difference =
      generalAverage !== null &&
      revaluationAverage !== null
        ? revaluationAverage - generalAverage
        : null;

    rows.push({

      id: sala,
      sala,

      generalAverage:
        generalAverage !== null
          ? Number(generalAverage.toFixed(1))
          : null,

      revaluationAverage:
        revaluationAverage !== null
          ? Number(revaluationAverage.toFixed(1))
          : null,

      difference:
        difference !== null
          ? Number(difference.toFixed(1))
          : null,

      patientsCount: patientIds.length,

      revaluationPatientsCount: revaluationIds.length,

    });
  }

  // Orden alfabético de las salas.

  rows.sort((a, b) =>
    a.sala.localeCompare(b.sala, "es")
  );

  return simulateRequest(rows);
}


// ============================================================
// Reporte 2 — Alimentos más utilizados de una dieta
// ============================================================

export const DEFAULT_MOST_USED_LIMIT = 10;

const ONLY_APPROVED_MENUS_R2 = true;

export async function getMostUsedFoodsByDiet(dietId, limit = DEFAULT_MOST_USED_LIMIT) {
  assertValidId(dietId, 'Identificador de dieta');
  const numericDietId = Number(dietId);

  const approvedMenus = menus.filter((m) => {
    if (Number(m.id_dieta) !== numericDietId) return false;
    const estado = m.estado ?? m.estado_menu;
    return !ONLY_APPROVED_MENUS_R2 || estado === 'aprobado';
  });

  if (approvedMenus.length === 0) {
    return simulateRequest([]);
  }

  const approvedMenuIds = new Set(approvedMenus.map((m) => m.id_menu));

  const countByFood = new Map();
  for (const item of contenidoMenuAlimento) {
    if (!approvedMenuIds.has(item.id_menu)) continue;
    countByFood.set(item.id_alimento, (countByFood.get(item.id_alimento) || 0) + 1);
  }

  const rows = [];
  for (const [idAlimento, veces] of countByFood.entries()) {
    const food = alimentos.find((a) => a.id_alimento === idAlimento);
    if (!food) continue;

    let grupoNombre = '—';
    if (food.id_grupo_nutricional != null) {
      const g = gruposNutricionales.find((x) => x.id_grupo_nutricional === food.id_grupo_nutricional);
      grupoNombre = g ? g.nombre_grupo : '—';
    } else {
      const rel = alimentosGruposNutricionales.find((r) => r.id_alimento === idAlimento);
      if (rel) {
        const g = gruposNutricionales.find((x) => x.id_grupo_nutricional === rel.id_grupo_nutricional);
        grupoNombre = g ? g.nombre_grupo : '—';
      }
    }

    rows.push({
      id_alimento: food.id_alimento,
      nombre_alimento: food.nombre_alimento,
      nivel_calorico: food.nivel_calorico,
      grupo: grupoNombre,
      veces_en_menus: veces,
    });
  }

  rows.sort((a, b) => {
    if (b.veces_en_menus !== a.veces_en_menus) return b.veces_en_menus - a.veces_en_menus;
    return a.nombre_alimento.localeCompare(b.nombre_alimento, 'es');
  });

  return simulateRequest(rows.slice(0, limit));
}
// ============================================================
// Reporte 5 — Comparación de menús entre dietas
// ============================================================

const ONLY_APPROVED_MENUS_R5 = true;

// Sum of proportions must be exactly 100 to count as "cumplidas".
const PROPORTIONS_TOTAL = 100;

export async function getDietComparison(idsDieta) {
  const dietIds = idsDieta.map((id) => Number(id));

  const rows = [];

  for (const dietId of dietIds) {
    const dieta = dietas.find((d) => d.id_dieta === dietId);
    if (!dieta) continue;

    const approvedMenus = menus.filter((m) => {
      if (Number(m.id_dieta) !== dietId) return false;
      const estado = m.estado ?? m.estado_menu;
      return !ONLY_APPROVED_MENUS_R5 || estado === 'aprobado';
    });

    const approvedMenuIds = new Set(approvedMenus.map((m) => m.id_menu));

    // Foods in approved menus
    const foodIds = new Set();
    for (const item of contenidoMenuAlimento) {
      if (approvedMenuIds.has(item.id_menu)) foodIds.add(item.id_alimento);
    }

    // Distribution by group
    const groupCount = new Map();
    for (const idAlimento of foodIds) {
      const rel = alimentosGruposNutricionales.find((r) => r.id_alimento === idAlimento);
      if (!rel) continue;
      const g = gruposNutricionales.find((x) => x.id_grupo_nutricional === rel.id_grupo_nutricional);
      if (!g) continue;
      groupCount.set(g.nombre_grupo, (groupCount.get(g.nombre_grupo) || 0) + 1);
    }
    const distribucion_por_grupo = Array.from(groupCount.entries())
      .map(([grupo, alimentos]) => ({ grupo, alimentos }))
      .sort((a, b) => b.alimentos - a.alimentos || a.grupo.localeCompare(b.grupo, 'es'));

    // Distribution by caloric level
    const levelCount = { bajo: 0, medio: 0, alto: 0 };
    for (const idAlimento of foodIds) {
      const food = alimentos.find((a) => a.id_alimento === idAlimento);
      if (food && levelCount[food.nivel_calorico] !== undefined) {
        levelCount[food.nivel_calorico] += 1;
      }
    }
    const distribucion_por_nivel = Object.entries(levelCount)
      .filter(([, count]) => count > 0)
      .map(([nivel_calorico, alimentos]) => ({ nivel_calorico, alimentos }));

    // Criterion 1: proportions sum exactly 100 in every approved menu
    let proporciones_cumplidas = null;
    if (approvedMenus.length > 0 && approvedMenus.every((m) => m.proporciones)) {
      proporciones_cumplidas = approvedMenus.every((m) => {
        const p = m.proporciones;
        const total = Number(p.entrante || 0) + Number(p.plato_fuerte || 0)
          + Number(p.postre || 0) + Number(p.bebida || 0);
        return total === PROPORTIONS_TOTAL;
      });
    }

    // Criterion 2: all groups the diet covers are represented
    const requiredGroupIds = coberturaDietaGrupo
      .filter((c) => c.id_dieta === dietId)
      .map((c) => c.id_grupo_nutricional);
    let grupos_cubiertos = null;
    if (requiredGroupIds.length > 0) {
      const representedGroupIds = new Set();
      for (const idAlimento of foodIds) {
        const rel = alimentosGruposNutricionales.find((r) => r.id_alimento === idAlimento);
        if (rel) representedGroupIds.add(rel.id_grupo_nutricional);
      }
      grupos_cubiertos = requiredGroupIds.every((gid) => representedGroupIds.has(gid));
    }

    // Criterion 3: cantidad_total_alimentos > 0 in every approved menu
    let cantidad_total = null;
    if (approvedMenus.length > 0 && approvedMenus.every((m) => m.cantidad_total_alimentos != null)) {
      cantidad_total = approvedMenus.every((m) => Number(m.cantidad_total_alimentos) > 0);
    }

    rows.push({
      id_dieta: dietId,
      nombre_dieta: dieta.nombre_dieta,
      distribucion_por_grupo,
      distribucion_por_nivel,
      criterios: { proporciones_cumplidas, grupos_cubiertos, cantidad_total },
    });
  }

  return simulateRequest(rows);
}