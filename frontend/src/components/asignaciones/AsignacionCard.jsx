
import { Card } from "../Card";
import { formatearFecha } from "../../utils/dateUtils"; 

export const AsignacionCard = ({ asignacion}) => {
  const {
    id_menu_asignado,
    id_paciente,
    id_nutricionista,
    fecha_asignacion,
    menu,
    dieta,
  } = asignacion;

  return (
    <Card className="hover:shadow-md transition-shadow">
      <div className="flex flex-col gap-4">

        {/* Encabezado */}
        <div className="flex items-start justify-between gap-3">
          <div>
            <span className="text-xs font-medium text-text-muted uppercase tracking-wide">
              Asignación #{id_menu_asignado}
            </span>

            <h3 className="text-lg font-semibold text-text-primary mt-1">
              {menu?.nombre_menu || "Menú sin nombre"}
            </h3>
          </div>

          <span className="px-3 py-1 rounded-full text-xs font-medium bg-green-100 text-green-700">
            {menu?.estado || "Sin estado"}
          </span>
        </div>

        {/* Información */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">

          <div>
            <p className="text-xs text-text-muted">Paciente</p>
            <p className="text-sm font-medium text-text-primary">
              Paciente #{id_paciente}
            </p>
          </div>

          <div>
            <p className="text-xs text-text-muted">Nutricionista</p>
            <p className="text-sm font-medium text-text-primary">
              Nutricionista #{id_nutricionista}
            </p>
          </div>

          <div>
            <p className="text-xs text-text-muted">Dieta</p>
            <p className="text-sm font-medium text-text-primary">
              {dieta?.nombre_dieta || "Sin dieta"}
            </p>
          </div>

          <div>
            <p className="text-xs text-text-muted">Fecha de asignación</p>
            <p className="text-sm font-medium text-text-primary">
              {formatearFecha(fecha_asignacion)}
            </p>
          </div>

        </div>

    

      </div>
    </Card>
  );
};
