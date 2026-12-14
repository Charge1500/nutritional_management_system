
import { Card } from "../Card";
import { Button } from "../Button";
import { useNavigate } from "react-router-dom";
import { formatearFecha } from "../../utils/dateUtils";

// Componente visual de un menú asignado.
// Recibe la asignación, sus alimentos y sus consumos.
export const MenuCard = ({
  asignacion,
  alimentos = [],
  consumos = [],
}) => {
  const navigate = useNavigate();

const {
  menu,
  dieta,
  fecha_asignacion,
} = asignacion;

const idAsignacion =
  asignacion.id_menu_asignado ??
  asignacion.id_asignacion;

  if (!menu) {
    return (
      <Card className="space-y-4">
        <p className="text-sm text-content-muted">
          Menú no encontrado.
        </p>
      </Card>
    );
  }

  // Buscamos el consumo correspondiente a cada alimento.
// Ordenamos los consumos del más reciente al más antiguo.
const consumosOrdenados = [...consumos].sort(
  (a, b) =>
    new Date(b.fecha_hora) - new Date(a.fecha_hora) ||
    Number(b.id_consumo) - Number(a.id_consumo)
);

// Obtenemos el último consumo de cada alimento.
const alimentosConConsumo = alimentos.map((alimento) => {
  const consumo = consumosOrdenados.find(
    (c) =>
      Number(c.id_alimento) ===
      Number(alimento.id_alimento)
  );

  return {
    ...alimento,
    resultado: consumo?.resultado ?? null,
  };
});

  // Calculamos el progreso del menú.
  const totalAlimentos = alimentos.length;

  const totalRegistrados = alimentosConConsumo.filter(
    (a) => a.resultado !== null
  ).length;

  const totalRechazados = alimentosConConsumo.filter(
    (a) => a.resultado === "rechazado"
  ).length;

  const todosRegistrados =
    totalAlimentos > 0 &&
    totalRegistrados === totalAlimentos;

  // Determinamos el estado general.
  let estado = "Pendiente";
  let colorEstado = "bg-yellow-100 text-yellow-700";

  if (totalRechazados > 0) {
    estado = "Con rechazos";
    colorEstado = "bg-red-100 text-red-700";
  } else if (todosRegistrados) {
    estado = "Aceptado";
    colorEstado = "bg-green-100 text-green-700";
  } else if (totalRegistrados > 0) {
    estado = "En progreso";
    colorEstado = "bg-blue-100 text-blue-700";
  }

 const registrarConsumo = () => {
  navigate(`/paciente/consumo?idAsignacion=${idAsignacion}`);
};

  return (
    <Card className="space-y-4">

      {/* Cabecera */}
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-lg font-semibold text-content">
            {menu.nombre_menu}
          </h3>

          {dieta && (
            <p className="mt-1 text-sm text-content-muted">
              {dieta.nombre_dieta}
            </p>
          )}
        </div>

        <span
          className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium ${colorEstado}`}
        >
          {estado}
        </span>
      </div>

      {/* Progreso */}
      <div>
        <div className="flex justify-between text-xs text-content-muted">
          <span>Progreso del registro</span>
          <span>
            {totalRegistrados}/{totalAlimentos}
          </span>
        </div>

        <div className="mt-2 h-2 overflow-hidden rounded-full bg-gray-100">
          <div
            className="h-full rounded-full bg-health-500 transition-all"
            style={{
              width: `${
                totalAlimentos > 0
                  ? (totalRegistrados / totalAlimentos) * 100
                  : 0
              }%`,
            }}
          />
        </div>
      </div>

      {/* Alimentos */}
      <div>
        <p className="text-xs font-medium uppercase tracking-wider text-content-muted">
          Alimentos
        </p>

        {alimentosConConsumo.length === 0 ? (
          <p className="mt-2 text-sm text-content-muted">
            No hay alimentos registrados para este menú.
          </p>
        ) : (
          <ul className="mt-3 space-y-3">
            {alimentosConConsumo.map((alimento) => (
              <li
                key={alimento.id_alimento}
                className="flex items-center justify-between gap-3"
              >
                <div className="text-sm text-content">
                  <p>{alimento.nombre_alimento}</p>

                  {alimento.cantidad != null && (
                    <p className="text-xs text-content-muted">
                      {alimento.cantidad} {alimento.unidad_medida}
                    </p>
                  )}
                </div>

                {alimento.resultado === "aceptado" ? (
                  <span className="text-xs font-medium text-green-700">
                    Aceptado
                  </span>
                ) : alimento.resultado === "rechazado" ? (
                  <span className="text-xs font-medium text-red-700">
                    Rechazado
                  </span>
                ) : (
                  <span className="text-xs text-content-muted">
                    Pendiente
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Fecha */}
      <p className="text-sm text-content-muted">
       Asignado el {formatearFecha(
  fecha_asignacion?.length === 10
    ? `${fecha_asignacion}T00:00:00`
    : fecha_asignacion
)}
      </p>

      {/* Acción */}
      <div className="pt-2">
        <Button
          variant="health"
          onClick={registrarConsumo}
          className="w-full"
          disabled={alimentos.length === 0}
        >
          {todosRegistrados
            ? "Revisar consumos"
            : totalRegistrados > 0
              ? "Continuar registro"
              : "Registrar consumo"}
        </Button>
      </div>

    </Card>
  );
};
