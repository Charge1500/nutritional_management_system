import {
  dietas,
  usuarios,
  menus,
  consumos,
  menusAsignados,
  contenidoMenuAlimento,
  alimentos,
  valoraciones,
  inscripcionesPacienteDieta,
  gruposNutricionales,
  alimentosGruposNutricionales,
  coberturaDietaGrupo,
} from '../data/mockData';
import { api } from './api';

import { obtenerTodasLasDietas } from './dietService';

/// <summary>
/// Retardo artificial para simular latencia de red y permitir que la UI
/// muestre el estado "cargando" durante pruebas manuales.
/// </summary>
const SIMULATED_LATENCY_MS = 250; // retardo artificial para probar el estado "cargando"

/// <summary>
/// Devuelve una copia profunda del payload tras un retardo, simulando una
/// petición HTTP. La copia evita que la UI mutile los datos mock originales.
/// </summary>
/// <param name="payload">Datos a devolver.</param>
/// <returns>Promesa que resuelve con la copia tras SIMULATED_LATENCY_MS.</returns>
const simulateRequest = (payload) =>
  new Promise((resolve) => {
    setTimeout(() => resolve(JSON.parse(JSON.stringify(payload))), SIMULATED_LATENCY_MS);
  });

/// <summary>
/// Valida y convierte un identificador numérico de la API.
/// Lanza si el valor no es entero seguro positivo; detiene la petición antes
/// de llamar al backend con un id inválido.
/// </summary>
/// <param name="id">Identificador recibido (string o number).</param>
/// <param name="label">Nombre del campo para el mensaje de error.</param>
/// <returns>Entero positivo.</returns>
/// <exception cref="Error">Si id no es entero seguro positivo.</exception>
const toPositiveIntegerId = (id, label) => {
  const numericId = Number(id);

  if (!Number.isSafeInteger(numericId) || numericId <= 0) {
    throw new Error(`${label} inválido`);
  }

  return numericId;
};

/// <summary>
/// Comprueba que la respuesta del backend sea un arreglo.
/// Lanza si el formato no es el esperado; el llamador debe capturar y
/// mostrar un error de UI.
/// </summary>
/// <param name="data">Cuerpo de la respuesta.</param>
/// <param name="label">Nombre del recurso para el mensaje de error.</param>
/// <returns>El mismo arreglo.</returns>
/// <exception cref="Error">Si data no es arreglo.</exception>
const requireArrayResponse = (data, label) => {
  if (!Array.isArray(data)) {
    throw new Error(`La respuesta del backend para ${label} no tiene el formato esperado.`);
  }

  return data;
};

/// <summary>
/// Obtiene las dietas en estado "guardado" para el selector de reportes.
/// El backend devuelve id_dieta numérico; el selector HTML requiere string,
/// por eso se convierte aquí.
/// </summary>
/// <returns>Promesa con [{ id, name }].</returns>
export async function getDietOptions() {
  const response = await api.get('/dietas', {
    params: {
      estado: 'guardado',
    },
  });

  const rows = requireArrayResponse(response.data, 'las dietas');

  return rows.map((dieta) => ({
    id: String(dieta.id_dieta),
    name: dieta.nombre_dieta,
  }));
}

/// <summary>
/// Obtiene los nutricionistas y filtra al rol "jefe" porque es el único
/// autorizado para revisar menús. GET /nutricionistas devuelve todos los
/// nutricionistas; el filtro se hace en frontend por simplicidad.
/// </summary>
/// <returns>Promesa con [{ id, name }] de revisores autorizados.</returns>
export async function getReviewerOptions() {
  const response = await api.get('/nutricionistas');

  const rows = requireArrayResponse(
    response.data,
    'los nutricionistas'
  );

  return rows
    .filter((usuario) => usuario.rol === 'jefe')
    .map((usuario) => ({
      id: String(usuario.id_usuario),
      name: usuario.nombre,
    }));
}

/// <summary>
/// Reporte 1: menús generados automáticamente para una dieta.
/// GET /reportes/menus-automaticos?id_dieta=
/// </summary>
/// <param name="dietId">Identificador de la dieta.</param>
/// <returns>Promesa con [{ id, name, creatorName, createdAt, parameters }].</returns>
/// <exception cref="Error">Si dietId no es entero positivo.</exception>
export async function getGeneratedMenusByDiet(dietId) {
  const numericDietId = toPositiveIntegerId(
    dietId,
    'Identificador de dieta'
  );

  const response = await api.get('/reportes/menus-automaticos', {
    params: {
      id_dieta: numericDietId,
    },
  });

  const rows = requireArrayResponse(
    response.data,
    'el Reporte 1'
  );

  return rows.map((menu) => ({
    id: String(menu.id_menu),
    name: menu.nombre_menu,
    creatorName: menu.creador?.nombre ?? 'Sin información',
    createdAt: menu.fecha_creacion,
    parameters: menu.parametros ?? null,
  }));
}

/// <summary>
/// Reporte 3: menús validados por un revisor.
/// GET /reportes/menus-validados?id_revisor=
/// </summary>
/// <param name="reviewerId">Identificador del revisor.</param>
/// <returns>Promesa con [{ id, name, validatedAt, result, observations }].</returns>
/// <exception cref="Error">Si reviewerId no es entero positivo.</exception>
export async function getMenusValidatedByReviewer(reviewerId) {
  const numericReviewerId = toPositiveIntegerId(
    reviewerId,
    'Identificador de revisor'
  );

  const response = await api.get('/reportes/menus-validados', {
    params: {
      id_revisor: numericReviewerId,
    },
  });

  const rows = requireArrayResponse(
    response.data,
    'el Reporte 3'
  );

  return rows.map((menu) => ({
  id: String(menu.id_menu),
  name: menu.nombre_menu,
  dietName: menu.dieta?.nombre_dieta ?? '—',
  revisionNumber: menu.num_revision,
  validatedAt: menu.fecha_revision,
  result: menu.resultado,
  observations: menu.observaciones ?? '',
}));
}

// ============================================================
// PATRÓN STRATEGY
// Cada función implementa una estrategia distinta de cálculo
// para un reporte. El componente del reporte solo llama a la
// estrategia y muestra el resultado.
// ============================================================

/// <summary>
/// Devuelve el nivel calórico predominante de un menú (moda de los niveles
/// de sus alimentos). Desempate: bajo > medio > alto, para consistencia con
/// el Reporte 4. Devuelve null si el menú no tiene alimentos.
/// </summary>
/// <param name="menu">Menú con id_menu.</param>
/// <returns>"bajo", "medio", "alto" o null.</returns>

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

/// <summary>
/// Reporte 4: desempeño por nivel calórico.
/// Agrupa consumos por nivel predominante del menú asignado, calcula tasa de
/// aceptación y promedio de puntuación de los pacientes.
/// </summary>
/// <returns>Promesa con filas por nivel: { id, level, totalConsumptions,
/// acceptedConsumptions, acceptanceRate, averageScore }.</returns>

// Reporte 4: desempeño por nivel calórico.
export async function getPerformanceByCaloricLevel() {
  const byLevel = {};

  consumos.forEach((consumption) => {
    const assignment = menusAsignados.find(
      (a) => a.id_asignacion === consumption.id_asignacion
    );
    if (!assignment) return;

    const menu = menus.find((m) => m.id_menu === assignment.id_menu);
    if (!menu) return;

    // Usa el helper compartido
    const predominantLevel = getPredominantCaloricLevel(menu);
    if (!predominantLevel) return;

    if (!byLevel[predominantLevel]) {
      byLevel[predominantLevel] = {
        level: predominantLevel,
        totalConsumptions: 0,
        acceptedConsumptions: 0,
        scores: [],
      };
    }

    byLevel[predominantLevel].totalConsumptions += 1;
    if (consumption.estado_consumo === 'consumido') {
      byLevel[predominantLevel].acceptedConsumptions += 1;
    }

    const patientScore = valoraciones.find(
      (v) => v.id_usuario === assignment.id_usuario
    );
    if (patientScore && patientScore.puntuacion != null) {
      byLevel[predominantLevel].scores.push(patientScore.puntuacion);
    }
  });

  const rows = Object.values(byLevel).map((item) => {
    const acceptanceRate =
      item.totalConsumptions > 0
        ? (item.acceptedConsumptions / item.totalConsumptions) * 100
        : 0;
    const averageScore =
      item.scores.length > 0
        ? item.scores.reduce((sum, s) => sum + s, 0) / item.scores.length
        : null;

    return {
      id: item.level,
      level: item.level,
      totalConsumptions: item.totalConsumptions,
      acceptedConsumptions: item.acceptedConsumptions,
      acceptanceRate: Number(acceptanceRate.toFixed(1)),
      averageScore: averageScore != null ? Number(averageScore.toFixed(1)) : '—',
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

/// <summary>
/// Correlación de Pearson entre dos series. Devuelve null si n &lt; 2, si las
/// series tienen longitudes distintas o si alguna tiene varianza 0.
/// </summary>
/// <param name="xs">Valores de X (códigos 1/2/3 de nivel calórico).</param>
/// <param name="ys">Valores de Y (puntuaciones).</param>
/// <returns>r entre -1 y 1, o null.</returns>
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

/// <summary>
/// Reporte 6.1: correlación nivel calórico vs. resultado nutricional por dieta.
/// Solo considera menús aprobados y asignaciones activas (flags
/// ONLY_APPROVED_MENUS_61 y ONLY_ACTIVE_ASSIGNMENTS_61). Para cada dieta usa
/// la última asignación de cada paciente. Si hay menos de
/// MIN_VALORACIONES_CORRELACION valoraciones marca insufficient=true para que
/// la UI lo indique.
/// </summary>
/// <returns>Promesa con [{ id, dieta, promedioBajo, promedioMedio,
/// promedioAlto, pearson, totalValoraciones, insufficient }].</returns>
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

// Minimum valid appearances for a food to be eligible for the ranking.
// Set to 1 so the mock produces results; raise it in production.
export const MIN_APPEARANCES_TOP_REJECTION = 1;

// Data-sanitizing filters. Boss rejection does NOT affect the rate;
// these filters only discard inconsistent rows (a rejected menu
// should never have been assigned).
const ONLY_APPROVED_MENUS_62 = true;
const ONLY_ACTIVE_ASSIGNMENTS_62 = true;

// Index consumptions by assignment. If several exist for the same
// assignment, the most recent one wins (tie-break by id_consumo).
const consumptionByAssignment = (() => {
  const map = new Map();
  for (const c of consumos) {
    const prev = map.get(c.id_asignacion);
    if (
      !prev ||
      c.fecha_consumo > prev.fecha_consumo ||
      (c.fecha_consumo === prev.fecha_consumo && c.id_consumo > prev.id_consumo)
    ) {
      map.set(c.id_asignacion, c);
    }
  }
  return map;
})();

// Classify an assignment's outcome from the patient consumption:
// - accepted: consumido
// - rejected: parcial, or no consumption record (denominator = assignments)
// - excluded: pendiente (counts neither in numerator nor denominator)
const classifyAssignment = (consumption) => {
  if (!consumption) return 'rejected';
  switch (consumption.estado_consumo) {
    case 'consumido': return 'accepted';
    case 'parcial': return 'rejected';
    case 'pendiente': return 'excluded';
    default: return 'excluded';
  }
};

const getUserFullName = (id) => {
  const u = usuarios.find((x) => x.id_usuario === id);
  return u ? `${u.nombre} ${u.apellidos || ''}`.trim() : `Usuario ${id}`;
};

const getDietName = (id) => {
  const d = dietas.find((x) => x.id_dieta === id);
  return d ? d.nombre_dieta : `Dieta ${id}`;
};

/// <summary>
/// Reporte 6.2: top 10 alimentos con mayor tasa de rechazo.
/// Clasifica cada asignación: consumido=aceptado, parcial=rechazado, sin
/// consumo=rechazado, pendiente=excluido. El rechazo del jefe NO afecta la
/// tasa; ONLY_APPROVED_MENUS_62 y ONLY_ACTIVE_ASSIGNMENTS_62 solo descartan
/// filas inconsistentes. Para cada alimento elige la dieta con mayor tasa de
/// rechazo (desempate por más rechazos y luego por id_dieta menor).
/// </summary>
/// <returns>Promesa con hasta 10 filas ordenadas por tasa descendente,
/// luego por número de rechazos y luego por nombre.</returns>
export async function getTop10FoodsByRejectionRate() {
  // Global accumulation: id_alimento -> aggregate
  const globalAgg = new Map();
  // Per (food, diet) accumulation to pick the associated diet
  const byFoodDiet = new Map();

  for (const assignment of menusAsignados) {
    if (ONLY_ACTIVE_ASSIGNMENTS_62 && assignment.estado_asignacion !== 'activo') continue;

    const menu = menus.find((m) => m.id_menu === assignment.id_menu);
    if (!menu) continue;
    if (ONLY_APPROVED_MENUS_62 && menu.estado_menu !== 'aprobado') continue;

    const outcome = classifyAssignment(consumptionByAssignment.get(assignment.id_asignacion));
    if (outcome === 'excluded') continue; // pendiente does not participate
    const isRejected = outcome === 'rejected';

    const items = contenidoMenuAlimento.filter((c) => c.id_menu === menu.id_menu);

    for (const item of items) {
      const food = alimentos.find((a) => a.id_alimento === item.id_alimento);
      if (!food) continue;

      if (!globalAgg.has(food.id_alimento)) {
        globalAgg.set(food.id_alimento, {
          id: food.id_alimento,
          id_alimento: food.id_alimento,
          nombre_alimento: food.nombre_alimento,
          nivel_calorico: food.nivel_calorico,
          nutricionista_creador: getUserFullName(food.id_usuario_creador),
          appearances: 0,
          rejections: 0,
        });
      }
      const foodAgg = globalAgg.get(food.id_alimento);
      foodAgg.appearances += 1;
      if (isRejected) foodAgg.rejections += 1;

      const dietKey = `${food.id_alimento}::${menu.id_dieta}`;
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
      if (isRejected) dietAgg.rejections += 1;
    }
  }

  const rows = [];
  for (const foodAgg of globalAgg.values()) {
    if (foodAgg.appearances < MIN_APPEARANCES_TOP_REJECTION) continue;

    const rejectionRate = Number(
      ((foodAgg.rejections / foodAgg.appearances) * 100).toFixed(2)
    );

    let bestDiet = null;
    for (const dietAgg of byFoodDiet.values()) {
      if (dietAgg.id_alimento !== foodAgg.id_alimento) continue;
      const rate = (dietAgg.rejections / dietAgg.appearances) * 100;
      if (
        !bestDiet ||
        rate > bestDiet.rate ||
        (rate === bestDiet.rate && dietAgg.rejections > bestDiet.rejections) ||
        (rate === bestDiet.rate &&
          dietAgg.rejections === bestDiet.rejections &&
          dietAgg.id_dieta < bestDiet.id_dieta)
      ) {
        bestDiet = { ...dietAgg, rate };
      }
    }

    rows.push({
      ...foodAgg,
      dieta_asociada: bestDiet ? getDietName(bestDiet.id_dieta) : '—',
      tasa_rechazo: rejectionRate,
    });
  }

  rows.sort((a, b) => {
    if (b.tasa_rechazo !== a.tasa_rechazo) return b.tasa_rechazo - a.tasa_rechazo;
    if (b.rejections !== a.rejections) return b.rejections - a.rejections;
    return a.nombre_alimento.localeCompare(b.nombre_alimento, 'es');
  });

  return simulateRequest(rows.slice(0, 10));
}
// ============================================================
// Reporte 6.3 — Revalorización vs. promedio de sala
// ============================================================


const ONLY_APPROVED_MENUS_63 = true;
const ONLY_ACTIVE_ASSIGNMENTS_63 = true;


/// <summary>
/// Reporte 6.3: revalorización vs. promedio de sala.
/// Calcula tasa de aceptación por paciente (misma lógica que 6.2), separa
/// pacientes en revalorización (con alguna valoración de tipo "revalorizacion")
/// y generales, y agrupa por sala. La diferencia es
/// revaluationAverage - generalAverage; null si falta alguna de las dos.
/// </summary>
/// <returns>Promesa con filas por sala ordenadas por nombre.</returns>
export async function getRevaluationVsRoomAverage() {
  // Step 1: collect per-patient acceptance stats (reuse 6.2 logic).
  // patientId -> { accepted, total }
  const patientStats = new Map();

  for (const assignment of menusAsignados) {
    if (ONLY_ACTIVE_ASSIGNMENTS_63 && assignment.estado_asignacion !== 'activo') continue;

    const menu = menus.find((m) => m.id_menu === assignment.id_menu);
    if (!menu) continue;
    if (ONLY_APPROVED_MENUS_63 && menu.estado_menu !== 'aprobado') continue;

    const outcome = classifyAssignment(consumptionByAssignment.get(assignment.id_asignacion));
    if (outcome === 'excluded') continue; // pendiente does not participate

    if (!patientStats.has(assignment.id_usuario)) {
      patientStats.set(assignment.id_usuario, { accepted: 0, total: 0 });
    }
    const stats = patientStats.get(assignment.id_usuario);
    stats.total += 1;
    if (outcome === 'accepted') stats.accepted += 1;
  }

  // Step 2: identify patients in revaluation (any valoración of that type).
  const revaluationPatients = new Set(
    valoraciones
      .filter((v) => v.tipo_valoracion === 'revalorizacion')
      .map((v) => v.id_usuario)
  );

  // Step 3: group patients by room.
  const patientsByRoom = new Map(); // sala -> [patientId]
  for (const user of usuarios) {
    if (user.rol !== 'paciente') continue;
    if (!user.sala) continue; // skip patients without room
    if (!patientStats.has(user.id_usuario)) continue; // no valid assignments -> exclude

    if (!patientsByRoom.has(user.sala)) patientsByRoom.set(user.sala, []);
    patientsByRoom.get(user.sala).push(user.id_usuario);
  }

  // Step 4: compute averages per room.
  const rows = [];
  for (const [sala, patientIds] of patientsByRoom.entries()) {
    const revaluationIds = patientIds.filter((id) => revaluationPatients.has(id));
    const generalIds = patientIds.filter((id) => !revaluationPatients.has(id));

    const rateOf = (id) => {
      const { accepted, total } = patientStats.get(id);
      return total > 0 ? (accepted / total) * 100 : null;
    };

    const averageOf = (ids) => {
      const rates = ids.map(rateOf).filter((r) => r != null);
      if (rates.length === 0) return null;
      return rates.reduce((sum, r) => sum + r, 0) / rates.length;
    };

    const generalAverage = averageOf(generalIds);
    const revaluationAverage = averageOf(revaluationIds);

    const difference =
      generalAverage != null && revaluationAverage != null
        ? revaluationAverage - generalAverage
        : null;

    rows.push({
      id: sala,
      sala,
      generalAverage: generalAverage != null ? Number(generalAverage.toFixed(1)) : null,
      revaluationAverage: revaluationAverage != null ? Number(revaluationAverage.toFixed(1)) : null,
      difference: difference != null ? Number(difference.toFixed(1)) : null,
      patientsCount: patientIds.length,
      revaluationPatientsCount: revaluationIds.length,
    });
  }

  // Sort by room name for stable output.
  rows.sort((a, b) => a.sala.localeCompare(b.sala, 'es'));

  return simulateRequest(rows);
}
// ============================================================
// Reporte 2 — Alimentos más utilizados de una dieta
// ============================================================

export const DEFAULT_MOST_USED_LIMIT = 10;

const ONLY_APPROVED_MENUS_R2 = true;

/// <summary>
/// Reporte 2: alimentos más utilizados de una dieta.
/// Solo considera menús aprobados (ONLY_APPROVED_MENUS_R2). Cuenta apariciones
/// de cada alimento y resuelve su grupo nutricional por dos caminos: campo
/// directo en el alimento o tabla de relación.
/// </summary>
/// <param name="dietId">Identificador de la dieta.</param>
/// <param name="limit">Máximo de filas a devolver (por defecto 10).</param>
/// <returns>Promesa con filas ordenadas por veces_en_menus descendente, luego
/// por nombre.</returns>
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

/// <summary>
/// Reporte 5: comparación de menús entre dietas.
/// Para cada dieta aprobada calcula: distribución de alimentos por grupo
/// nutricional, distribución por nivel calórico y tres criterios de calidad
/// (proporciones suman 100, grupos requeridos cubiertos, cantidad total > 0).
/// Un criterio es null si no hay datos suficientes para evaluarlo.
/// </summary>
/// <param name="idsDieta">Lista de identificadores de dieta.</param>
/// <returns>Promesa con filas por dieta: { id_dieta, nombre_dieta,
/// distribucion_por_grupo, distribucion_por_nivel, criterios }.</returns>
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