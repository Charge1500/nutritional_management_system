
import { Select } from "../Select";

export const DietSelect = ({
  dietas = [],
  value,
  onChange,
  disabled = false,
  label = "Dieta",
  incluirTodas = true,
}) => {
  const opciones = [
    ...(incluirTodas
      ? [{ value: "todas", label: "Todas las dietas" }]
      : []),
    ...dietas.map((dieta) => ({
      value: String(dieta.id_dieta),
      label: dieta.nombre_dieta,
    })),
  ];

  return (
    <Select
      id="dieta"
      label={label}
      options={opciones}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      disabled={disabled || dietas.length === 0}
    />
  );
};
