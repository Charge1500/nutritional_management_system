"""Consultas de los seis reportes.
"""
import logging
from collections import Counter, defaultdict

from pymongo.database import Database
from pymongo.errors import PyMongoError
from sqlalchemy import text
from sqlalchemy.engine import Connection

from app.core.access import ensure_patient_exists
from app.core.errors import AppError
from app.services import reporte_metrics as metrics
from app.services.ficha_service import COLLECTION

logger = logging.getLogger(__name__)

LEVELS = ("bajo", "medio", "alto")
TOP_REJECTED = 10


# --------------------------------------------------------------------------- utilidades


def _diet_ref(row) -> dict:
    return {"id_dieta": row["id_dieta"], "nombre_dieta": row["nombre_dieta"]}


def _user_ref(user_id: int, name: str) -> dict:
    return {"id_usuario": user_id, "nombre": name}


def _get_diet(db: Connection, diet_id: int) -> dict:
    """Dieta como referencia ``{id_dieta, nombre_dieta}``; 404 si no existe."""
    row = db.execute(
        text("SELECT id_dieta, nombre_dieta FROM dieta WHERE id_dieta = :id"), {"id": diet_id}
    ).mappings().first()
    if row is None:
        raise AppError(404, "NO_ENCONTRADO", "La dieta no existe.")
    return _diet_ref(row)


def _load_nutrition(mongo_db: Database, food_ids) -> dict[int, metrics.Nutrition]:
    """Datos nutricionales de las fichas de los alimentos indicados.

    Los alimentos sin ficha (o con una ficha ilegible) no aparecen en el resultado.
    """
    ids = sorted(set(food_ids))
    if not ids:
        return {}
    try:
        documents = list(mongo_db[COLLECTION].find({"id_alimento": {"$in": ids}}, {"_id": 0}))
    except PyMongoError:
        logger.warning("No se pudieron leer las fichas nutricionales para un reporte", exc_info=True)
        return {}
    nutrition = {}
    for document in documents:
        data = metrics.nutrition_from_sheet(document.get("informacion_nutricional"))
        if data is not None:
            nutrition[document["id_alimento"]] = data
    return nutrition


def _by_menu(rows) -> dict[int, list]:
    """Agrupa filas por ``id_menu`` conservando el orden de la consulta."""
    grouped: dict[int, list] = defaultdict(list)
    for row in rows:
        grouped[row["id_menu"]].append(row)
    return grouped


# --------------------------------------------------------------------------- reporte 1


def automatic_menus(db: Connection, diet_id: int) -> list[dict]:
    """Menús generados automáticamente para una dieta, con su creador y sus parámetros."""
    _get_diet(db, diet_id)
    menus = db.execute(
        text(
            """
            SELECT m.id_menu, m.nombre_menu, m.estado, m.fecha_creacion, m.cantidad_total_alimentos,
                   u.id_usuario AS id_creador, u.nombre AS nombre_creador
            FROM menu m
            JOIN usuario u ON u.id_usuario = m.id_creador
            WHERE m.id_dieta = :id_dieta AND m.origen = 'automatico'
            ORDER BY m.fecha_creacion DESC, m.id_menu DESC
            """
        ),
        {"id_dieta": diet_id},
    ).mappings().all()
    if not menus:
        return []
    ids = [menu["id_menu"] for menu in menus]
    proportions = _by_menu(
        db.execute(
            text(
                """
                SELECT id_menu, tipo_preparacion, proporcion
                FROM proporcion_menu
                WHERE id_menu = ANY(CAST(:ids AS INTEGER[]))
                ORDER BY id_menu, tipo_preparacion
                """
            ),
            {"ids": ids},
        ).mappings().all()
    )
    groups = _by_menu(
        db.execute(
            text(
                """
                SELECT mg.id_menu, g.id_grupo_nutricional, g.nombre_grupo
                FROM menu_grupo mg
                JOIN grupo_nutricional g ON g.id_grupo_nutricional = mg.id_grupo_nutricional
                WHERE mg.id_menu = ANY(CAST(:ids AS INTEGER[]))
                ORDER BY mg.id_menu, g.nombre_grupo
                """
            ),
            {"ids": ids},
        ).mappings().all()
    )
    return [
        {
            "id_menu": menu["id_menu"],
            "nombre_menu": menu["nombre_menu"],
            "estado": menu["estado"],
            "creador": _user_ref(menu["id_creador"], menu["nombre_creador"]),
            "fecha_creacion": menu["fecha_creacion"],
            "parametros": {
                "cantidad_total_alimentos": menu["cantidad_total_alimentos"],
                "proporciones": [
                    {"tipo_preparacion": p["tipo_preparacion"], "proporcion": p["proporcion"]}
                    for p in proportions.get(menu["id_menu"], [])
                ],
                "grupos_requeridos": [
                    {"id_grupo_nutricional": g["id_grupo_nutricional"], "nombre_grupo": g["nombre_grupo"]}
                    for g in groups.get(menu["id_menu"], [])
                ],
            },
        }
        for menu in menus
    ]


# --------------------------------------------------------------------------- reporte 2


def most_used_foods(
    db: Connection, diet_id: int, limit: int, caloric_level: str | None, group_id: int | None
) -> list[dict]:
    """Alimentos que más aparecen en los menús finales (aprobados) de una dieta."""
    _get_diet(db, diet_id)
    filters = ""
    params: dict = {"id_dieta": diet_id, "limite": limit}
    if caloric_level is not None:
        filters += " AND a.nivel_calorico = CAST(:nivel AS nivel_calorico)"
        params["nivel"] = caloric_level
    if group_id is not None:
        exists = db.execute(
            text("SELECT 1 FROM grupo_nutricional WHERE id_grupo_nutricional = :id"), {"id": group_id}
        ).first()
        if exists is None:
            raise AppError(404, "NO_ENCONTRADO", "El grupo nutricional no existe.")
        filters += " AND a.id_grupo_nutricional = :id_grupo"
        params["id_grupo"] = group_id
    rows = db.execute(
        text(
            f"""
            SELECT a.id_alimento, a.nombre_alimento, a.nivel_calorico,
                   g.id_grupo_nutricional, g.nombre_grupo, COUNT(*) AS veces_en_menus
            FROM menu m
            JOIN menu_alimento mal ON mal.id_menu = m.id_menu
            JOIN alimento a ON a.id_alimento = mal.id_alimento
            JOIN grupo_nutricional g ON g.id_grupo_nutricional = a.id_grupo_nutricional
            WHERE m.id_dieta = :id_dieta AND m.estado = 'aprobado' {filters}
            GROUP BY a.id_alimento, a.nombre_alimento, a.nivel_calorico,
                     g.id_grupo_nutricional, g.nombre_grupo
            ORDER BY veces_en_menus DESC, a.nombre_alimento, a.id_alimento
            LIMIT CAST(:limite AS INTEGER)
            """
        ),
        params,
    ).mappings().all()
    return [
        {
            "id_alimento": row["id_alimento"],
            "nombre_alimento": row["nombre_alimento"],
            "nivel_calorico": row["nivel_calorico"],
            "grupo": {"id_grupo_nutricional": row["id_grupo_nutricional"], "nombre_grupo": row["nombre_grupo"]},
            "veces_en_menus": row["veces_en_menus"],
        }
        for row in rows
    ]


# --------------------------------------------------------------------------- reporte 3


def validated_menus(db: Connection, reviewer_id: int) -> list[dict]:
    """Revisiones (aprobadas o rechazadas) que hizo un revisor, de la más reciente a la más antigua."""
    exists = db.execute(
        text("SELECT 1 FROM nutricionista WHERE id_usuario = :id"), {"id": reviewer_id}
    ).first()
    if exists is None:
        raise AppError(404, "NO_ENCONTRADO", "El revisor no existe.")
    rows = db.execute(
        text(
            """
            SELECT m.id_menu, m.nombre_menu, d.id_dieta, d.nombre_dieta,
                   r.num_revision, r.fecha_revision, r.resultado, r.observaciones
            FROM revision_menu r
            JOIN menu m ON m.id_menu = r.id_menu
            JOIN dieta d ON d.id_dieta = m.id_dieta
            WHERE r.id_jefe = :id_revisor
            ORDER BY r.fecha_revision DESC, r.id_menu DESC, r.num_revision DESC
            """
        ),
        {"id_revisor": reviewer_id},
    ).mappings().all()
    return [
        {
            "id_menu": row["id_menu"],
            "nombre_menu": row["nombre_menu"],
            "dieta": _diet_ref(row),
            "num_revision": row["num_revision"],
            "fecha_revision": row["fecha_revision"],
            "resultado": row["resultado"],
            "observaciones": row["observaciones"],
        }
        for row in rows
    ]


# --------------------------------------------------------------------------- reporte 4


def menu_performance(db: Connection, mongo_db: Database, menu_id: int, patient_id: int | None) -> dict:
    """Desempeño de los pacientes ante un menú: tasa de aceptación por nivel calórico y por alimento."""
    menu = db.execute(
        text("SELECT id_menu, nombre_menu FROM menu WHERE id_menu = :id"), {"id": menu_id}
    ).mappings().first()
    if menu is None:
        raise AppError(404, "NO_ENCONTRADO", "El menú no existe.")
    patient_filter = ""
    params: dict = {"id_menu": menu_id}
    if patient_id is not None:
        ensure_patient_exists(db, patient_id)
        patient_filter = "AND ma.id_paciente = :id_paciente"
        params["id_paciente"] = patient_id

    foods = db.execute(
        text(
            f"""
            SELECT a.id_alimento, a.nombre_alimento, a.nivel_calorico,
                   COALESCE(s.consumos, 0) AS consumos, COALESCE(s.aceptados, 0) AS aceptados
            FROM menu_alimento mal
            JOIN alimento a ON a.id_alimento = mal.id_alimento
            LEFT JOIN (
                SELECT c.id_alimento, COUNT(*) AS consumos,
                       COUNT(*) FILTER (WHERE c.resultado = 'aceptado') AS aceptados
                FROM consumo c
                JOIN menu_asignado ma ON ma.id_menu_asignado = c.id_menu_asignado
                WHERE ma.id_menu = :id_menu {patient_filter}
                GROUP BY c.id_alimento
            ) s ON s.id_alimento = a.id_alimento
            WHERE mal.id_menu = :id_menu
            ORDER BY a.nombre_alimento, a.id_alimento
            """
        ),
        params,
    ).mappings().all()
    nutrition = _load_nutrition(mongo_db, [food["id_alimento"] for food in foods])

    levels = {level: {"consumos": 0, "aceptados": 0} for level in LEVELS if any(f["nivel_calorico"] == level for f in foods)}
    by_food = []
    for food in foods:
        levels[food["nivel_calorico"]]["consumos"] += food["consumos"]
        levels[food["nivel_calorico"]]["aceptados"] += food["aceptados"]
        data = nutrition.get(food["id_alimento"])
        by_food.append(
            {
                "id_alimento": food["id_alimento"],
                "nombre_alimento": food["nombre_alimento"],
                "nivel_calorico": food["nivel_calorico"],
                "calorias_totales": data.kcal if data else None,
                "consumos": food["consumos"],
                "aceptados": food["aceptados"],
                "tasa_aceptacion": metrics.acceptance_rate(food["aceptados"], food["consumos"]),
            }
        )
    total = sum(level["consumos"] for level in levels.values())
    accepted = sum(level["aceptados"] for level in levels.values())
    return {
        "id_menu": menu["id_menu"],
        "nombre_menu": menu["nombre_menu"],
        "id_paciente": patient_id,
        "consumos": total,
        "tasa_aceptacion": metrics.acceptance_rate(accepted, total),
        "por_nivel_calorico": [
            {
                "nivel_calorico": level,
                "consumos": counts["consumos"],
                "aceptados": counts["aceptados"],
                "rechazados": counts["consumos"] - counts["aceptados"],
                "tasa_aceptacion": metrics.acceptance_rate(counts["aceptados"], counts["consumos"]),
            }
            for level, counts in levels.items()
        ],
        "por_alimento": by_food,
    }


# --------------------------------------------------------------------------- reporte 5


def compare_diets(db: Connection, mongo_db: Database, diet_ids: list[int], tolerance: float) -> list[dict]:
    """Compara los menús finales de varias dietas: distribución, aporte nutricional y equilibrio."""
    diets = {
        row["id_dieta"]: row
        for row in db.execute(
            text("SELECT id_dieta, nombre_dieta FROM dieta WHERE id_dieta = ANY(CAST(:ids AS INTEGER[]))"),
            {"ids": diet_ids},
        ).mappings().all()
    }
    missing = [diet_id for diet_id in diet_ids if diet_id not in diets]
    if missing:
        raise AppError(404, "NO_ENCONTRADO", "La dieta no existe: " + ", ".join(str(i) for i in missing) + ".")

    menus = db.execute(
        text(
            """
            SELECT id_menu, id_dieta, origen
            FROM menu
            WHERE estado = 'aprobado' AND id_dieta = ANY(CAST(:ids AS INTEGER[]))
            ORDER BY id_menu
            """
        ),
        {"ids": diet_ids},
    ).mappings().all()
    foods_by_menu: dict[int, list] = {}
    proportions_by_menu: dict[int, dict[str, float]] = defaultdict(dict)
    required_by_menu: dict[int, set[int]] = defaultdict(set)
    nutrition: dict[int, metrics.Nutrition] = {}
    if menus:
        menu_ids = [menu["id_menu"] for menu in menus]
        foods = db.execute(
            text(
                """
                SELECT mal.id_menu, a.id_alimento, a.nivel_calorico, a.tipo_preparacion,
                       g.id_grupo_nutricional, g.nombre_grupo
                FROM menu_alimento mal
                JOIN alimento a ON a.id_alimento = mal.id_alimento
                JOIN grupo_nutricional g ON g.id_grupo_nutricional = a.id_grupo_nutricional
                WHERE mal.id_menu = ANY(CAST(:ids AS INTEGER[]))
                ORDER BY mal.id_menu, a.id_alimento
                """
            ),
            {"ids": menu_ids},
        ).mappings().all()
        foods_by_menu = _by_menu(foods)
        for row in db.execute(
            text(
                "SELECT id_menu, tipo_preparacion, proporcion FROM proporcion_menu "
                "WHERE id_menu = ANY(CAST(:ids AS INTEGER[]))"
            ),
            {"ids": menu_ids},
        ).mappings().all():
            proportions_by_menu[row["id_menu"]][row["tipo_preparacion"]] = float(row["proporcion"])
        for row in db.execute(
            text(
                "SELECT id_menu, id_grupo_nutricional FROM menu_grupo "
                "WHERE id_menu = ANY(CAST(:ids AS INTEGER[]))"
            ),
            {"ids": menu_ids},
        ).mappings().all():
            required_by_menu[row["id_menu"]].add(row["id_grupo_nutricional"])
        nutrition = _load_nutrition(mongo_db, [food["id_alimento"] for food in foods])

    return [
        _diet_comparison(
            diets[diet_id],
            [menu for menu in menus if menu["id_dieta"] == diet_id],
            foods_by_menu,
            proportions_by_menu,
            required_by_menu,
            nutrition,
            tolerance,
        )
        for diet_id in diet_ids
    ]


def _diet_comparison(diet, menus, foods_by_menu, proportions_by_menu, required_by_menu, nutrition, tolerance) -> dict:
    """Cifras de una dieta para el reporte 5 (ver ``compare_diets``)."""
    group_counts: Counter = Counter()
    level_counts: Counter = Counter()
    menu_kcal: list[float] = []
    grams = {"proteinas": 0.0, "carbohidratos": 0.0, "grasas": 0.0}
    has_macros = False
    deviations: list[float] = []
    covers_groups = True

    for menu in menus:
        foods = foods_by_menu.get(menu["id_menu"], [])
        kcal = []
        for food in foods:
            group_counts[food["nombre_grupo"]] += 1
            level_counts[food["nivel_calorico"]] += 1
            data = nutrition.get(food["id_alimento"])
            kcal.append(data.kcal if data else None)
            if data is not None and data.has_macros:
                has_macros = True
                for name in grams:
                    grams[name] += getattr(data, name)
        if foods and None not in kcal:
            menu_kcal.append(sum(kcal))
        # El equilibrio solo se evalúa en menús automáticos: son los que guardan sus parámetros.
        proportions = proportions_by_menu.get(menu["id_menu"])
        if menu["origen"] == "automatico" and proportions:
            deviation = metrics.balance_deviation(Counter(f["tipo_preparacion"] for f in foods), proportions)
            if deviation is not None:
                deviations.append(deviation)
            present = {food["id_grupo_nutricional"] for food in foods}
            if not required_by_menu.get(menu["id_menu"], set()) <= present:
                covers_groups = False

    ide = metrics.rounded(metrics.mean(deviations))
    return {
        "id_dieta": diet["id_dieta"],
        "nombre_dieta": diet["nombre_dieta"],
        "menus_analizados": len(menus),
        "distribucion_por_grupo": [
            {"grupo": group, "alimentos": count}
            for group, count in sorted(group_counts.items(), key=lambda item: (-item[1], item[0]))
        ],
        "distribucion_por_nivel": [
            {"nivel_calorico": level, "alimentos": level_counts[level]} for level in LEVELS if level_counts[level]
        ],
        "kcal_promedio_por_menu": metrics.rounded(metrics.mean(menu_kcal)),
        "macronutrientes_pct": (
            metrics.macro_percentages(grams["proteinas"], grams["carbohidratos"], grams["grasas"])
            if has_macros
            else None
        ),
        "ide": ide,
        "cumple_equilibrio": None if ide is None else (ide <= tolerance and covers_groups),
    }


# --------------------------------------------------------------------------- reporte 6


def caloric_correlation(db: Connection, diet_id: int | None, min_consumptions: int) -> dict:
    """Correlación calórica por dieta, alimentos más rechazados y revalorizaciones frente a su sala."""
    if diet_id is not None:
        _get_diet(db, diet_id)
    return {
        "id_dieta": diet_id,
        "por_dieta": _correlation_by_diet(db, diet_id),
        "top_rechazados": _top_rejected_foods(db, diet_id, min_consumptions),
        "revalorizaciones": _revaluations_vs_room(db, diet_id),
    }


def _correlation_by_diet(db: Connection, diet_id: int | None) -> list[dict]:
    """Por dieta: Pearson entre el nivel calórico medio de cada menú final y su puntuación promedio."""
    params: dict = {}
    diet_filter = menu_filter = ""
    if diet_id is not None:
        params["id_dieta"] = diet_id
        diet_filter = "WHERE d.id_dieta = :id_dieta"
        menu_filter = "AND m.id_dieta = :id_dieta"
    diets = db.execute(
        text(f"SELECT d.id_dieta, d.nombre_dieta FROM dieta d {diet_filter} ORDER BY d.nombre_dieta, d.id_dieta"),
        params,
    ).mappings().all()
    food_levels = db.execute(
        text(
            f"""
            SELECT m.id_dieta, m.id_menu, a.nivel_calorico
            FROM menu m
            JOIN menu_alimento mal ON mal.id_menu = m.id_menu
            JOIN alimento a ON a.id_alimento = mal.id_alimento
            WHERE m.estado = 'aprobado' {menu_filter}
            """
        ),
        params,
    ).mappings().all()
    scores = {
        row["id_menu"]: row
        for row in db.execute(
            text(
                f"""
                SELECT ma.id_menu, COUNT(*) AS valoraciones, SUM(v.puntuacion) AS suma
                FROM valoracion_nutricional v
                JOIN menu_asignado ma ON ma.id_menu_asignado = v.id_menu_asignado
                JOIN menu m ON m.id_menu = ma.id_menu
                WHERE m.estado = 'aprobado' {menu_filter}
                GROUP BY ma.id_menu
                """
            ),
            params,
        ).mappings().all()
    }

    levels_by_menu: dict[int, list[str]] = defaultdict(list)
    diet_of_menu: dict[int, int] = {}
    for row in food_levels:
        levels_by_menu[row["id_menu"]].append(row["nivel_calorico"])
        diet_of_menu[row["id_menu"]] = row["id_dieta"]

    points_by_diet: dict[int, list[dict]] = defaultdict(list)
    for menu_id, levels in levels_by_menu.items():
        score = scores.get(menu_id)
        if score is None:
            continue  # sin valoraciones no hay resultado nutricional que correlacionar
        count = int(score["valoraciones"])
        points_by_diet[diet_of_menu[menu_id]].append(
            {
                "id_menu": menu_id,
                "level_mean": metrics.mean_level(levels),
                "valoraciones": count,
                "suma": int(score["suma"]),
            }
        )

    result = []
    for diet in diets:
        points = sorted(points_by_diet.get(diet["id_dieta"], []), key=lambda p: p["id_menu"])
        per_level = {level: {"menus": 0, "valoraciones": 0, "suma": 0} for level in LEVELS}
        for point in points:
            band = per_level[metrics.level_band(point["level_mean"])]
            band["menus"] += 1
            band["valoraciones"] += point["valoraciones"]
            band["suma"] += point["suma"]
        result.append(
            {
                "id_dieta": diet["id_dieta"],
                "nombre_dieta": diet["nombre_dieta"],
                "menus": len(points),
                "valoraciones": sum(point["valoraciones"] for point in points),
                "coeficiente": metrics.rounded(
                    metrics.pearson(
                        [point["level_mean"] for point in points],
                        [point["suma"] / point["valoraciones"] for point in points],
                    ),
                    3,
                ),
                "puntos": [
                    {
                        "id_menu": point["id_menu"],
                        "nivel_calorico_medio": metrics.rounded(point["level_mean"], 2),
                        "puntuacion_promedio": metrics.rounded(point["suma"] / point["valoraciones"]),
                        "valoraciones": point["valoraciones"],
                    }
                    for point in points
                ],
                "por_nivel_calorico": [
                    {
                        "nivel_calorico": level,
                        "menus": band["menus"],
                        "valoraciones": band["valoraciones"],
                        "valoracion_promedio": metrics.rounded(band["suma"] / band["valoraciones"]),
                    }
                    for level, band in per_level.items()
                    if band["menus"]
                ],
            }
        )
    return result


def _top_rejected_foods(db: Connection, diet_id: int | None, min_consumptions: int) -> list[dict]:
    """Los 10 alimentos con mayor tasa de rechazo, con su creador y la dieta donde más se rechazan."""
    params: dict = {}
    diet_filter = ""
    if diet_id is not None:
        params["id_dieta"] = diet_id
        diet_filter = "WHERE m.id_dieta = :id_dieta"
    rows = db.execute(
        text(
            f"""
            SELECT a.id_alimento, a.nombre_alimento, a.nivel_calorico,
                   u.id_usuario AS id_creador, u.nombre AS nombre_creador,
                   m.id_dieta, d.nombre_dieta,
                   COUNT(*) AS consumos,
                   COUNT(*) FILTER (WHERE c.resultado = 'rechazado') AS rechazos
            FROM consumo c
            JOIN menu_asignado ma ON ma.id_menu_asignado = c.id_menu_asignado
            JOIN menu m ON m.id_menu = ma.id_menu
            JOIN dieta d ON d.id_dieta = m.id_dieta
            JOIN alimento a ON a.id_alimento = c.id_alimento
            JOIN usuario u ON u.id_usuario = a.id_creador
            {diet_filter}
            GROUP BY a.id_alimento, a.nombre_alimento, a.nivel_calorico, u.id_usuario, u.nombre,
                     m.id_dieta, d.nombre_dieta
            """
        ),
        params,
    ).mappings().all()

    per_food: dict[int, list] = defaultdict(list)
    for row in rows:
        per_food[row["id_alimento"]].append(row)

    ranking = []
    for diet_rows in per_food.values():
        consumptions = sum(row["consumos"] for row in diet_rows)
        rejections = sum(row["rechazos"] for row in diet_rows)
        if consumptions < min_consumptions:
            continue
        # La dieta del alimento es aquella donde más se rechaza (desempate: más rechazos, menor id).
        worst = min(diet_rows, key=lambda r: (-r["rechazos"] / r["consumos"], -r["rechazos"], r["id_dieta"]))
        ranking.append(
            {
                "id_alimento": worst["id_alimento"],
                "nombre_alimento": worst["nombre_alimento"],
                "nivel_calorico": worst["nivel_calorico"],
                "creador": _user_ref(worst["id_creador"], worst["nombre_creador"]),
                "dieta": _diet_ref(worst),
                "consumos": consumptions,
                "rechazos": rejections,
                "tasa_rechazo": metrics.rounded(100 * rejections / consumptions),
            }
        )
    ranking.sort(key=lambda r: (-r["tasa_rechazo"], -r["rechazos"], r["nombre_alimento"], r["id_alimento"]))
    return ranking[:TOP_REJECTED]


def _revaluations_vs_room(db: Connection, diet_id: int | None) -> list[dict]:
    """Pacientes que pidieron una revalorización, comparados con el resto de su sala en sus mismas dietas.

    Se comparan dos medidas: la tasa de aceptación de sus consumos y la puntuación de sus
    valoraciones. La cifra de la sala es la media de los demás pacientes de la sala (cada
    uno cuenta una vez); solo entran los que tienen datos en esas dietas.
    """
    requesters = db.execute(
        text(
            """
            SELECT DISTINCT p.id_usuario AS id_paciente, u.nombre, p.sala
            FROM solicitud s
            JOIN solicitud_revalorizacion sr ON sr.id_solicitud = s.id_solicitud
            JOIN paciente p ON p.id_usuario = s.id_remitente
            JOIN usuario u ON u.id_usuario = p.id_usuario
            ORDER BY p.sala, u.nombre, p.id_usuario
            """
        )
    ).mappings().all()
    if not requesters:
        return []

    params: dict = {}
    enrollment_filter = menu_filter = ""
    if diet_id is not None:
        params["id_dieta"] = diet_id
        enrollment_filter = "WHERE i.id_dieta = :id_dieta"
        menu_filter = "WHERE m.id_dieta = :id_dieta"
    enrollments: dict[int, list] = defaultdict(list)
    for row in db.execute(
        text(
            f"""
            SELECT i.id_paciente, d.id_dieta, d.nombre_dieta
            FROM inscripcion_dieta i
            JOIN dieta d ON d.id_dieta = i.id_dieta
            {enrollment_filter}
            ORDER BY d.nombre_dieta, d.id_dieta
            """
        ),
        params,
    ).mappings().all():
        enrollments[row["id_paciente"]].append(row)

    consumptions = {
        (row["id_paciente"], row["id_dieta"]): (row["total"], row["aceptados"])
        for row in db.execute(
            text(
                f"""
                SELECT ma.id_paciente, m.id_dieta, COUNT(*) AS total,
                       COUNT(*) FILTER (WHERE c.resultado = 'aceptado') AS aceptados
                FROM consumo c
                JOIN menu_asignado ma ON ma.id_menu_asignado = c.id_menu_asignado
                JOIN menu m ON m.id_menu = ma.id_menu
                {menu_filter}
                GROUP BY ma.id_paciente, m.id_dieta
                """
            ),
            params,
        ).mappings().all()
    }
    valuations = {
        (row["id_paciente"], row["id_dieta"]): (row["total"], row["suma"])
        for row in db.execute(
            text(
                f"""
                SELECT ma.id_paciente, m.id_dieta, COUNT(*) AS total, SUM(v.puntuacion) AS suma
                FROM valoracion_nutricional v
                JOIN menu_asignado ma ON ma.id_menu_asignado = v.id_menu_asignado
                JOIN menu m ON m.id_menu = ma.id_menu
                {menu_filter}
                GROUP BY ma.id_paciente, m.id_dieta
                """
            ),
            params,
        ).mappings().all()
    }
    room_of: dict[int, str] = {}
    patients_by_room: dict[str, list[int]] = defaultdict(list)
    for row in db.execute(text("SELECT id_usuario, sala FROM paciente ORDER BY id_usuario")).mappings().all():
        room_of[row["id_usuario"]] = row["sala"]
        patients_by_room[row["sala"]].append(row["id_usuario"])

    def acceptance(patient_id: int, diet_ids: list[int]) -> float | None:
        stats = [consumptions[(patient_id, d)] for d in diet_ids if (patient_id, d) in consumptions]
        total = sum(total for total, _ in stats)
        return 100 * sum(accepted for _, accepted in stats) / total if total else None

    def score(patient_id: int, diet_ids: list[int]) -> float | None:
        stats = [valuations[(patient_id, d)] for d in diet_ids if (patient_id, d) in valuations]
        total = sum(total for total, _ in stats)
        return sum(int(suma) for _, suma in stats) / total if total else None

    def versus(measure, patient_id: int, peers: list[int], diet_ids: list[int]) -> dict:
        own = measure(patient_id, diet_ids)
        room_values = [value for value in (measure(peer, diet_ids) for peer in peers) if value is not None]
        room = metrics.mean(room_values)
        return {
            "paciente": metrics.rounded(own),
            "sala": metrics.rounded(room),
            "diferencia": None if own is None or room is None else metrics.rounded(own - room),
            "pacientes_sala": len(room_values),
        }

    result = []
    for requester in requesters:
        patient_id = requester["id_paciente"]
        diets = enrollments.get(patient_id, [])
        if not diets:
            continue  # sin inscripción (o no inscrito en la dieta consultada) no hay dieta que comparar
        diet_ids = [row["id_dieta"] for row in diets]
        peers = [peer for peer in patients_by_room[room_of[patient_id]] if peer != patient_id]
        result.append(
            {
                "id_paciente": patient_id,
                "nombre": requester["nombre"],
                "sala": requester["sala"],
                "dietas": [_diet_ref(row) for row in diets],
                "aceptacion": versus(acceptance, patient_id, peers, diet_ids),
                "valoracion": versus(score, patient_id, peers, diet_ids),
            }
        )
    return result
