
import { api } from './api';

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
// Reporte 4 — Desempeño nutricional por nivel calórico
// ============================================================

// Obtiene los menús aprobados accesibles al usuario.
export async function getPerformanceMenuOptions() {
  const { data } = await api.get('/menus', {
    params: {
      estado: 'aprobado',
    },
  });

  const rows = requireArrayResponse(
    data,
    'los menús del Reporte 4'
  );

  return rows.map((menu) => ({
    id: String(menu.id_menu),
    name: menu.nombre_menu,
    dietId: String(menu.id_dieta),
  }));
}

// Obtiene los pacientes disponibles según el rol del usuario.
export async function getPerformancePatientOptions(
  dietId,
  role
) {
  let data;

  if (role === 'admin') {
    const response = await api.get('/pacientes', {
      params: {
        estado_cuenta: 'activa',
      },
    });

    data = response.data;
  } else if (
    role === 'nutricionista' ||
    role === 'jefe'
  ) {
    const numericDietId = toPositiveIntegerId(
      dietId,
      'Identificador de dieta'
    );

    const response = await api.get(
      `/dietas/${numericDietId}/pacientes`
    );

    data = response.data;
  } else {
    throw new Error(
      'El usuario no tiene permisos para consultar estos pacientes.'
    );
  }

  const rows = requireArrayResponse(
    data,
    'los pacientes del Reporte 4'
  );

  return rows.map((patient) => ({
    id: String(patient.id_usuario),
    name: patient.nombre,
    room: patient.sala ?? null,
  }));
}

// Consulta el desempeño de un menú, con filtro opcional
// por paciente.
export async function getPerformanceByCaloricLevel(
  menuId,
  patientId = ''
) {
  const numericMenuId = toPositiveIntegerId(
    menuId,
    'Identificador de menú'
  );

  const params = {
    id_menu: numericMenuId,
  };

  if (
    patientId !== '' &&
    patientId !== null &&
    patientId !== undefined
  ) {
    params.id_paciente = toPositiveIntegerId(
      patientId,
      'Identificador de paciente'
    );
  }

  const { data } = await api.get(
    '/reportes/desempeno-menu',
    { params }
  );

  if (
    !data ||
    typeof data !== 'object' ||
    Array.isArray(data)
  ) {
    throw new Error(
      'La respuesta del Reporte 4 no tiene el formato esperado.'
    );
  }

  const levels = requireArrayResponse(
    data.por_nivel_calorico,
    'el desempeño por nivel calórico'
  );

  const foods = requireArrayResponse(
    data.por_alimento,
    'el desempeño por alimento'
  );

  const accepted = levels.reduce(
    (total, level) => total + level.aceptados,
    0
  );

  const rejected = levels.reduce(
    (total, level) => total + level.rechazados,
    0
  );

  return {
    id: String(data.id_menu),
    menuId: data.id_menu,
    menuName: data.nombre_menu,
    patientId: data.id_paciente ?? null,

    totalConsumptions: data.consumos,
    acceptedConsumptions: accepted,
    rejectedConsumptions: rejected,
    acceptanceRate: data.tasa_aceptacion ?? null,

    byLevel: levels.map((level) => ({
      id: level.nivel_calorico,
      level: level.nivel_calorico,
      totalConsumptions: level.consumos,
      acceptedConsumptions: level.aceptados,
      rejectedConsumptions: level.rechazados,
      acceptanceRate: level.tasa_aceptacion ?? null,
    })),

    byFood: foods.map((food) => ({
      id: String(food.id_alimento),
      foodId: food.id_alimento,
      name: food.nombre_alimento,
      level: food.nivel_calorico,
      calories: food.calorias_totales ?? null,
      totalConsumptions: food.consumos,
      acceptedConsumptions: food.aceptados,
      rejectedConsumptions:
        food.consumos - food.aceptados,
      acceptanceRate: food.tasa_aceptacion ?? null,
    })),
  };
}

// ============================================================
// Reporte 2 — Alimentos más utilizados de una dieta
// ============================================================

export const DEFAULT_MOST_USED_LIMIT = 10;

export async function getMostUsedFoodsByDiet(
  dietId,
  limit = DEFAULT_MOST_USED_LIMIT,
  filters = {}
) {
  const numericDietId = toPositiveIntegerId(
    dietId,
    'Identificador de dieta'
  );

  const numericLimit = Number(limit);

  if (
    !Number.isInteger(numericLimit) ||
    numericLimit < 1 ||
    numericLimit > 100
  ) {
    throw new Error(
      'El límite debe ser un número entero entre 1 y 100.'
    );
  }

  const params = {
    id_dieta: numericDietId,
    limite: numericLimit,
  };

  if (filters.nivel_calorico) {
    if (
      !['bajo', 'medio', 'alto'].includes(
        filters.nivel_calorico
      )
    ) {
      throw new Error('Nivel calórico inválido.');
    }

    params.nivel_calorico = filters.nivel_calorico;
  }

  if (filters.id_grupo) {
    params.id_grupo = toPositiveIntegerId(
      filters.id_grupo,
      'Identificador de grupo nutricional'
    );
  }

  const { data } = await api.get(
    '/reportes/alimentos-mas-utilizados',
    { params }
  );

  const rows = requireArrayResponse(
    data,
    'el Reporte 2'
  );

  return rows.map((food) => ({
    id: String(food.id_alimento),
    id_alimento: food.id_alimento,
    nombre_alimento: food.nombre_alimento,
    nivel_calorico: food.nivel_calorico,
    grupo: food.grupo?.nombre_grupo ?? '—',
    veces_en_menus: food.veces_en_menus,
  }));
}

// Obtiene los grupos nutricionales para el selector del reporte 2.
export async function getReportGroupOptions() {
  const { data } = await api.get('/grupos');

  const rows = requireArrayResponse(
    data,
    'los grupos nutricionales'
  );

  return rows.map((group) => ({
    id: String(group.id_grupo_nutricional),
    name: group.nombre_grupo,
  }));
}

// ============================================================
// REPORTE 5: COMPARACIÓN DE DIETAS
// ============================================================

const DEFAULT_COMPARISON_TOLERANCE = 5;

export async function getDietComparison(
  idsDieta,
  tolerancia = DEFAULT_COMPARISON_TOLERANCE
) {
  // Validar que se hayan seleccionado dietas.
  if (!Array.isArray(idsDieta) || idsDieta.length === 0) {
    throw new Error(
      'Debes seleccionar al menos una dieta.'
    );
  }

  // Validar los identificadores y eliminar duplicados,
  // conservando el orden de selección.
  const dietIds = [
    ...new Set(
      idsDieta.map((id) =>
        toPositiveIntegerId(
          id,
          'Identificador de dieta'
        )
      )
    ),
  ];

  // Validar la tolerancia de equilibrio.
  if (
    tolerancia == null ||
    typeof tolerancia === 'boolean' ||
    (
      typeof tolerancia !== 'number' &&
      typeof tolerancia !== 'string'
    ) ||
    String(tolerancia).trim() === ''
  ) {
    throw new Error(
      'La tolerancia debe ser un número entre 0 y 100.'
    );
  }

  const numericTolerance = Number(tolerancia);

  if (
    !Number.isFinite(numericTolerance) ||
    numericTolerance < 0 ||
    numericTolerance > 100
  ) {
    throw new Error(
      'La tolerancia debe ser un número entre 0 y 100.'
    );
  }

  // Consultar la comparación real desde el backend.
  const { data } = await api.get(
    '/reportes/comparacion-dietas',
    {
      params: {
        ids_dieta: dietIds.join(','),
        tolerancia: numericTolerance,
      },
    }
  );

  const rows = requireArrayResponse(
    data,
    'la comparación de dietas del Reporte 5'
  );

  // Transformar la respuesta al formato del frontend.
  return rows.map((diet) => {

    const groups = requireArrayResponse(
      diet.distribucion_por_grupo,
      'la distribución por grupo nutricional del Reporte 5'
    );

    const levels = requireArrayResponse(
      diet.distribucion_por_nivel,
      'la distribución por nivel calórico del Reporte 5'
    );

    const macros = diet.macronutrientes_pct;

    return {
      id: String(diet.id_dieta),

      dietId: diet.id_dieta,

      dietName: diet.nombre_dieta,

      analyzedMenus: diet.menus_analizados,

      // Distribución por grupos nutricionales.
      byGroup: groups.map((group) => ({
        id: group.grupo,
        group: group.grupo,
        foodCount: group.alimentos,
      })),

      // Distribución por niveles calóricos.
      byLevel: levels.map((level) => ({
        id: level.nivel_calorico,
        level: level.nivel_calorico,
        foodCount: level.alimentos,
      })),

      // Total de apariciones de alimentos en los menús.
      totalFoodAppearances: levels.reduce(
        (total, level) => total + level.alimentos,
        0
      ),

      // Aporte calórico promedio por menú.
      averageCalories:
        diet.kcal_promedio_por_menu ?? null,

      // Distribución porcentual de macronutrientes.
      macronutrients: macros == null
        ? null
        : {
            proteins: macros.proteinas,
            carbohydrates: macros.carbohidratos,
            fats: macros.grasas,
          },

      // Índice de Desviación de Equilibrio.
      ide: diet.ide ?? null,

      // Conserva true, false y null como estados distintos.
      meetsBalance: diet.cumple_equilibrio ?? null,
    };
  });
}

// ============================================================
// REPORTE 6 — Correlación, rechazo y revalorizaciones
// ============================================================

export const DEFAULT_MIN_CONSUMPTIONS = 1;

function requireObjectResponse(data, label) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new Error(`La respuesta del backend para ${label} no tiene el formato esperado.`);
  }
  return data;
}

function validateReport6Integer(value, label) {
  if (
    (typeof value !== 'number' && typeof value !== 'string') ||
    String(value).trim() === ''
  ) {
    throw new Error(`${label} inválido`);
  }
  return toPositiveIntegerId(value, label);
}

function mapRoomComparison(value, label) {
  const measure = requireObjectResponse(value, label);

  return {
    patient: measure.paciente ?? null,
    room: measure.sala ?? null,
    difference: measure.diferencia ?? null,
    roomPatients: measure.pacientes_sala ?? 0,
  };
}

export async function getCaloricCorrelation(
  dietId = '',
  minConsumptions = DEFAULT_MIN_CONSUMPTIONS
) {
  const params = {
    min_consumos: validateReport6Integer(
      minConsumptions,
      'Mínimo de consumos'
    ),
  };

  if (dietId !== '' && dietId != null) {
    params.id_dieta = validateReport6Integer(
      dietId,
      'Identificador de dieta'
    );
  }

  const { data } = await api.get('/reportes/correlacion-calorica', { params });
  const report = requireObjectResponse(data, 'el Reporte 6');

  const diets = requireArrayResponse(report.por_dieta, 'la correlación por dieta');
  const foods = requireArrayResponse(report.top_rechazados, 'los alimentos rechazados');
  const patients = requireArrayResponse(report.revalorizaciones, 'las revalorizaciones');

  return {
    dietId: report.id_dieta ?? null,

    // 6.1 — El backend calcula Pearson y los promedios.
    correlations: diets.map((diet) => {
      const levels = requireArrayResponse(
        diet.por_nivel_calorico,
        'las valoraciones por nivel calórico'
      );
      const points = requireArrayResponse(diet.puntos, 'los puntos de correlación');
      const scoreFor = (level) =>
        levels.find((row) => row.nivel_calorico === level)?.valoracion_promedio ?? null;

      return {
        id: String(diet.id_dieta),
        dietId: diet.id_dieta,
        dieta: diet.nombre_dieta,
        totalMenus: diet.menus,
        totalValoraciones: diet.valoraciones,
        promedioBajo: scoreFor('bajo'),
        promedioMedio: scoreFor('medio'),
        promedioAlto: scoreFor('alto'),
        pearson: diet.coeficiente ?? null,
        insufficient: diet.coeficiente == null,
        byLevel: levels.map((level) => ({
          id: level.nivel_calorico,
          level: level.nivel_calorico,
          menus: level.menus,
          valuations: level.valoraciones,
          averageScore: level.valoracion_promedio ?? null,
        })),
        points: points.map((point) => ({
          id: String(point.id_menu),
          menuId: point.id_menu,
          averageLevel: point.nivel_calorico_medio,
          averageScore: point.puntuacion_promedio,
          valuations: point.valoraciones,
        })),
      };
    }),

    // 6.2 — Se conserva el ranking calculado por el backend.
    rejectedFoods: foods.map((food, index) => ({
      id: String(food.id_alimento),
      rank: index + 1,
      id_alimento: food.id_alimento,
      nombre_alimento: food.nombre_alimento,
      nivel_calorico: food.nivel_calorico,
      nutricionista_creador: food.creador.nombre,
      creatorId: food.creador.id_usuario,
      dieta_asociada: food.dieta.nombre_dieta,
      dietId: food.dieta.id_dieta,
      consumptions: food.consumos,
      rejections: food.rechazos,
      tasa_rechazo: food.tasa_rechazo,
    })),

    // 6.3 — Cada paciente frente a los demás pacientes de su sala.
    revaluations: patients.map((patient) => ({
      id: String(patient.id_paciente),
      patientId: patient.id_paciente,
      patientName: patient.nombre,
      room: patient.sala,
      diets: requireArrayResponse(patient.dietas, 'las dietas del paciente')
        .map((diet) => ({
          id: String(diet.id_dieta),
          name: diet.nombre_dieta,
        })),
      acceptance: mapRoomComparison(patient.aceptacion, 'la comparación de aceptación'),
      valuation: mapRoomComparison(patient.valoracion, 'la comparación de valoraciones'),
    })),
  };
}

// Adaptadores de los tres subreportes. Cada página realiza una sola consulta.
export async function getCaloricCorrelationByDiet(dietId = '') {
  const report = await getCaloricCorrelation(dietId);
  return report.correlations;
}

export async function getTop10FoodsByRejectionRate(
  dietId = '',
  minConsumptions = DEFAULT_MIN_CONSUMPTIONS
) {
  const report = await getCaloricCorrelation(dietId, minConsumptions);
  return report.rejectedFoods;
}

export async function getRevaluationVsRoomAverage(dietId = '') {
  const report = await getCaloricCorrelation(dietId);
  return report.revaluations;
}
