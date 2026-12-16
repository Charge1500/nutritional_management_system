
import { AsignacionCard } from "../asignaciones/AsignacionCard";

export const AsignacionSelector = ({
  asignaciones = [],
  idAsignacionSeleccionada,
  onSeleccionar,
  cargando = false,
}) => {
  if (cargando) {
    return (
      <div className="py-8 text-center text-sm text-content-secondary">
        Cargando asignaciones...
      </div>
    );
  }

  if (asignaciones.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-gray-300 p-6 text-center">
        <p className="text-sm font-medium text-content">
          No hay asignaciones disponibles.
        </p>

        <p className="mt-1 text-xs text-content-secondary">
          Este paciente no tiene menús asignados.
        </p>
      </div>
    );
  }

  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-base font-semibold text-content">
          Asignaciones del paciente
        </h2>

        <p className="mt-1 text-sm text-content-secondary">
          Selecciona la asignación que deseas valorar.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4">
        {asignaciones.map((asignacion) => (
          <AsignacionCard
            key={asignacion.id_menu_asignado}
            asignacion={asignacion}
            seleccionable
            seleccionada={
              Number(idAsignacionSeleccionada) ===
              Number(asignacion.id_menu_asignado)
            }
            onClick={() =>
              onSeleccionar(asignacion.id_menu_asignado)
            }
          />
        ))}
      </div>
    </section>
  );
};
