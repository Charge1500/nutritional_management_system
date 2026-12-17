import pytest
from pydantic import ValidationError

from app.schemas.ficha import SheetIn


def test_sheet_accepts_minimum_and_preserves_additional_nutritional_fields():
    sheet = SheetIn.model_validate(
        {
            "informacion_nutricional": {
                "calorias_totales": 120,
                "macronutrientes": {"proteinas": 4, "carbohidratos": 20, "grasas": 2},
                "descripcion": "Yogur",
                "micronutrientes": {"calcio_mg": 150},
            }
        }
    )

    assert sheet.informacion_nutricional.model_dump()["micronutrientes"] == {"calcio_mg": 150}


@pytest.mark.parametrize(
    "information,field",
    [
        ({"macronutrientes": {"proteinas": 1, "carbohidratos": 2, "grasas": 3}},
         "calorias_totales"),
        ({"calorias_totales": 1, "macronutrientes": {"proteinas": 1, "grasas": 3}},
         "macronutrientes.carbohidratos"),
        ({"calorias_totales": -1, "macronutrientes": {"proteinas": 1, "carbohidratos": 2, "grasas": 3}},
         "calorias_totales"),
        ({"calorias_totales": float("inf"), "macronutrientes": {"proteinas": 1, "carbohidratos": 2, "grasas": 3}},
         "calorias_totales"),
        ({"calorias_totales": 1, "macronutrientes": {"proteinas": True, "carbohidratos": 2, "grasas": 3}},
         "macronutrientes.proteinas"),
    ],
)
def test_sheet_rejects_missing_or_invalid_minimum_values(information, field):
    with pytest.raises(ValidationError) as error:
        SheetIn.model_validate({"informacion_nutricional": information})

    assert any(".".join(str(part) for part in item["loc"][1:]) == field for item in error.value.errors())
