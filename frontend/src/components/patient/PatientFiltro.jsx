
import { Select } from "../Select";

export const PatientSelect = ({
  pacientes = [],
  value,
  onChange,
  disabled = false,
  cargando = false,
}) => {
  const opciones = [
    { value: "", label: "Todos los pacientes" },
    ...pacientes.map((paciente) => ({
      value: String(paciente.id_usuario),
      label: paciente.nombre,
    })),
  ];

  return (
    <Select
      id="paciente"
      label="Paciente"
      options={opciones}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      disabled={disabled || cargando}
    />
  );
};
