import { Card } from "../Card";

export const DietPatients = ({
  pacientes,
  cargando,
  error,
}) => {
  return (
    <Card>
       {/* Encabezado */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-lg font-semibold text-gray-800">
            Pacientes asociados
          </h2>
          <p className="text-sm text-gray-500 mt-1">
            Personas asignadas a esta dieta.
          </p>
          {cargando && <p>Cargando pacientes...</p>}

      {!cargando && error && (
        <p className="text-red-600">{error}</p>
      )}

      {!cargando && !error && pacientes.length === 0 && (
        <p className="text-gray-500">
          No hay pacientes asociados a esta dieta.
        </p>
      )}
        </div>
        </div>


      

      {!cargando && !error && pacientes.length > 0 && (
        <div className="space-y-3">
          {pacientes.map((paciente) => (
            <div
              key={paciente.id_usuario}
              className="flex items-center justify-between p-4 rounded-lg border border-gray-100"
            >
              <div>
                <p className="font-medium text-gray-800">
                  {paciente.nombre}
                </p>
                <p className="text-sm text-gray-500">
                  {paciente.email}
                </p>
              </div>

              <div className="text-right text-sm">
                <p className="text-gray-600">
                  {paciente.edad} años
                </p>
                <p className="text-gray-500">
                  {paciente.sala || "Sin sala"}
                </p>
                <span className="text-xs text-green-700">
                  {paciente.estado_cuenta}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
};