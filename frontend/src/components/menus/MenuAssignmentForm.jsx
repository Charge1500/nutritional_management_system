
import { useState } from "react";

import { Card } from "../Card";
import { Button } from "../Button";
import { Select } from "../Select";

export const MenuAssignmentForm = ({
  idMenu,
  nombreMenu,
  pacientes = [],
  cargando = false,
  error = "",
  errorAsignacion = "",
  asignando = false,
  onAsignar,
}) => {
  const [pacienteSeleccionado, setPacienteSeleccionado] = useState("");
  const [fechaAsignacion, setFechaAsignacion] = useState("");

  const opcionesPacientes = pacientes.map((paciente) => ({
    value: String(paciente.id_usuario),
    label: `${paciente.nombre} - ${paciente.email}`,
  }));

  const handleSubmit = (e) => {
    e.preventDefault();

    if (!pacienteSeleccionado || !idMenu) return;

    const datosAsignacion = {
      id_menu: Number(idMenu),
      id_paciente: Number(pacienteSeleccionado),
    };

    if (fechaAsignacion) {
      datosAsignacion.fecha_asignacion = fechaAsignacion;
    }

    onAsignar(datosAsignacion);
  };

  return (
    <Card className="space-y-5">
      <div>
        <p className="text-sm font-medium text-health-600">
          ASIGNACIÓN DE MENÚ
        </p>

        <h2 className="mt-1 text-xl font-semibold text-content">
          Asignar menú a un paciente
        </h2>

        <p className="mt-1 text-sm text-content-muted">
          Selecciona un paciente inscrito en la dieta para asignarle este menú.
        </p>
      </div>

      {nombreMenu && (
        <div className="rounded-lg bg-background p-3">
          <p className="text-xs text-content-muted">
            Menú seleccionado
          </p>
          <p className="mt-1 font-medium text-content">
            {nombreMenu}
          </p>
        </div>
      )}

      {cargando ? (
        <p className="py-6 text-center text-sm text-content-muted">
          Cargando pacientes...
        </p>
      ) : error ? (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4">
          <p className="text-sm text-red-700">{error}</p>
        </div>
      ) : pacientes.length === 0 ? (
        <div className="rounded-lg bg-background p-5 text-center">
          <p className="text-sm font-medium text-content">
            No hay pacientes inscritos en esta dieta.
          </p>
          <p className="mt-1 text-sm text-content-muted">
            No hay pacientes disponibles para asignar este menú.
          </p>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-5">
          <Select
            id="paciente"
            label="Paciente"
            options={opcionesPacientes}
            value={pacienteSeleccionado}
            onChange={(e) => setPacienteSeleccionado(e.target.value)}
            required
          />

          <div className="flex flex-col space-y-1.5">
            <label
              htmlFor="fecha_asignacion"
              className="text-sm font-medium text-content"
            >
              Fecha de asignación
              <span className="ml-2 font-normal text-content-muted">
                (Opcional)
              </span>
            </label>

            <input
              id="fecha_asignacion"
              type="date"
              value={fechaAsignacion}
              onChange={(e) => setFechaAsignacion(e.target.value)}
              className="w-full rounded-lg border border-gray-300 bg-surface px-3 py-2 text-sm text-content shadow-sm focus:border-health-500 focus:outline-none focus:ring-1 focus:ring-health-500"
            />

            <p className="text-xs text-content-muted">
              Si no seleccionas una fecha, se utilizará la fecha actual.
            </p>
          </div>

          {errorAsignacion && (
            <div className="rounded-lg border border-red-200 bg-red-50 p-3">
              <p className="text-sm text-red-700">
                {errorAsignacion}
              </p>
            </div>
          )}

          <div className="flex justify-end border-t border-gray-100 pt-4">
            <Button
              type="submit"
              variant="health"
              disabled={!pacienteSeleccionado || asignando}
            >
              {asignando ? "Asignando..." : "Asignar menú"}
            </Button>
          </div>
        </form>
      )}
    </Card>
  );
};
