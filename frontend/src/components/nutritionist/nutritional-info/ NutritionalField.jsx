
import { NutritionalValueEditor } from "./NutritionalValueEditor"; 

const VALUE_TYPES = [
  { value: "number", label: "Cantidad", hint: "Un número, como 25 o 3.5" },
  { value: "string", label: "Texto", hint: "Una palabra o una frase" },
  { value: "array", label: "Lista", hint: "Varios elementos, como los alérgenos" },
  { value: "object", label: "Grupo de datos", hint: "Varios datos juntos, como las vitaminas" },
];

const fieldClass =
  "w-full rounded-lg border border-border bg-surface px-3 py-2 text-content outline-none focus:ring-2 focus:ring-food";

const getType = (value) => {
  if (Array.isArray(value)) return "array";
  if (value !== null && typeof value === "object") return "object";
  if (typeof value === "number") return "number";
  return "string";
};

const getInitialValue = (type) => {
  switch (type) {
    case "number":
      return "";
    case "array":
      return [];
    case "object":
      return {};
    default:
      return "";
  }
};

export const NutritionalField = ({
  name,
  value,
  onChange,
  type,
  allowTypeChange = false,
  placeholder = "Escribe aquí",
}) => {
  // Si se proporciona un tipo, lo utilizamos.
  // De lo contrario, lo deducimos del valor.
  const currentType = type ?? getType(value);

  const handleTypeChange = (event) => {
    const nextType = event.target.value;
    onChange(getInitialValue(nextType));
  };

  const renderEditor = () => {
    switch (currentType) {
      case "number":
        return (
          <input
            className={fieldClass}
            type="number"
            min="0"
            step="any"
            value={value ?? ""}
            placeholder={placeholder}
            aria-label={name}
            onChange={(event) => {
              const nextValue = event.target.value;

              onChange(
                nextValue === "" ? "" : Number(nextValue)
              );
            }}
          />
        );

      case "string":
        return (
          <input
            className={fieldClass}
            type="text"
            value={value ?? ""}
            placeholder={placeholder}
            aria-label={name}
            onChange={(event) => onChange(event.target.value)}
          />
        );

      case "array":
case "object":
  return (
    <NutritionalValueEditor
      type={currentType}
      value={value}
      onChange={onChange}
    />
  );

      default:
        return (
          <p className="text-sm text-red-600">
            Tipo de dato no compatible.
          </p>
        );
    }
  };

  const selectedType = VALUE_TYPES.find(
    (item) => item.value === currentType
  );

  return (
    <div className="space-y-2">
      {allowTypeChange && (
        <div>
          <select
            className={fieldClass}
            value={currentType}
            onChange={handleTypeChange}
            aria-label={`Tipo de dato de ${name}`}
          >
            {VALUE_TYPES.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>

          <p className="mt-1 text-xs text-content/60">
            {selectedType?.hint}
          </p>
        </div>
      )}

      {renderEditor()}
    </div>
  );
};
