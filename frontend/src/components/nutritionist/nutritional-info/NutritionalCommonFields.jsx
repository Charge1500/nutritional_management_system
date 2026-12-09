
const COMMON_FIELDS = [
  { key: "descripcion", label: "Descripción", type: "string", placeholder: "Describe el alimento" },
  { key: "porcion", label: "Porción", type: "number", placeholder: "Ej. 100" },
  { key: "unidad", label: "Unidad de la porción", type: "string", placeholder: "Ej. g, ml, taza" },
  { key: "calorias", label: "Calorías", type: "number", placeholder: "Ej. 130" },
  { key: "proteinas", label: "Proteínas", type: "number", placeholder: "Ej. 2.7" },
  { key: "carbohidratos", label: "Carbohidratos", type: "number", placeholder: "Ej. 28" },
  { key: "grasas", label: "Grasas", type: "number", placeholder: "Ej. 0.3" },
  { key: "alergenos", label: "Alérgenos", type: "array", placeholder: "Ej. Leche, soja, maní" },
];

const fieldClass =
  "w-full rounded-lg border border-border bg-surface px-3 py-2 text-content outline-none focus:ring-2 focus:ring-food";

const addField = (value, field) => {
  if (field.type === "array") return [];
  return "";
};

export const NutritionalCommonFields = ({
  value = {},
  onChange,
}) => {
  // Los campos habituales que todavía no forman parte de la ficha.
  const missingFields = COMMON_FIELDS.filter(
    (field) => !Object.hasOwn(value, field.key)
  );

  // Agrega un campo habitual sin modificar los demás datos.
  const handleAddField = (field) => {
    onChange({
      ...value,
      [field.key]: addField(value, field),
    });
  };

  // Actualiza un campo conservando el resto de la ficha.
  const handleChangeField = (key, nextValue) => {
    onChange({
      ...value,
      [key]: nextValue,
    });
  };

  // Elimina un campo habitual de la ficha.
  const handleRemoveField = (key) => {
    const next = { ...value };
    delete next[key];
    onChange(next);
  };

  // Muestra el control correspondiente al tipo de dato.
  const renderFieldInput = (field) => {
    const currentValue = value[field.key];

    if (field.type === "array") {
      return (
        <textarea
          className={fieldClass}
          rows={2}
          value={Array.isArray(currentValue) ? currentValue.join(", ") : ""}
          placeholder={field.placeholder}
          onChange={(event) => {
            const items = event.target.value
              .split(",")
              .map((item) => item.trim())
              .filter(Boolean);

            handleChangeField(field.key, items);
          }}
        />
      );
    }

    return (
      <input
        className={fieldClass}
        type={field.type === "number" ? "number" : "text"}
        min={field.type === "number" ? 0 : undefined}
        step={field.type === "number" ? "any" : undefined}
        value={currentValue ?? ""}
        placeholder={field.placeholder}
        onChange={(event) => {
          const nextValue = event.target.value;

          handleChangeField(
            field.key,
            field.type === "number"
              ? nextValue === ""
                ? ""
                : Number(nextValue)
              : nextValue
          );
        }}
      />
    );
  };

  return (
    <section className="space-y-5">
      <div>
        <h3 className="text-base font-semibold text-content">
          Datos habituales
        </h3>
        <p className="mt-1 text-sm text-content/70">
          Agrega los datos nutricionales que conozcas. No es obligatorio
          completar todos los campos.
        </p>
      </div>

      {missingFields.length > 0 && (
        <div className="space-y-2">
          <p className="text-sm font-medium text-content">
            Agregar campo
          </p>

          <div className="flex flex-wrap gap-2">
            {missingFields.map((field) => (
              <button
                key={field.key}
                type="button"
                onClick={() => handleAddField(field)}
                className="rounded-full border border-border bg-surface px-3 py-1.5 text-sm text-content hover:ring-2 hover:ring-food focus:outline-none focus:ring-2 focus:ring-food"
              >
                + {field.label}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="space-y-3">
        {COMMON_FIELDS.filter((field) =>
          Object.hasOwn(value, field.key)
        ).map((field) => (
          <div
            key={field.key}
            className="space-y-2 rounded-lg border border-border p-3"
          >
            <div className="flex items-center justify-between gap-3">
              <label
                htmlFor={`nutritional-${field.key}`}
                className="text-sm font-medium text-content"
              >
                {field.label}
              </label>

              <button
                type="button"
                onClick={() => handleRemoveField(field.key)}
                className="text-sm text-red-600 hover:underline"
              >
                Quitar
              </button>
            </div>

            <div id={`nutritional-${field.key}`}>
              {renderFieldInput(field)}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
};
