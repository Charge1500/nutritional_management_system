
import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";

import { obtenerAsignacionPorId } from "../../services/asignacionService";
import { useApiError } from "../../hooks/useApiError";

import { Card } from "../../components/Card";
import ApiError from "../../components/ApiError";
import ConsumoCard from "../../components/consumo/ConsumoCard";

import { obtenerValoraciones } from "../../services/valoracionService";
import { ValoracionCard } from "../../components/valoraciones/ValoracionesCard";
import { Button } from "../../components/Button";

const formatearFechaAsignacion = (fecha) => {
  if (!fecha) return "No disponible";

  const [anio, mes, dia] = fecha.split("-");

  return `${dia}/${mes}/${anio}`;
};

const AssignmentDetails = () => {
  const { id } = useParams();
  const navigate = useNavigate();

  const [asignacion, setAsignacion] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [intento, setIntento] = useState(0);

  const [valoracion, setValoracion] = useState(null);
  const [cargandoValoracion, setCargandoValoracion] = useState(true);
  const [errorValoracion, setErrorValoracion] = useState("");

  const {
    error,
    manejarError,
    limpiarErrores,
  } = useApiError();



  
useEffect(() => {
  let componenteActivo = true;

  const cargar = async () => {
    setCargando(true);
    setCargandoValoracion(true);
    setAsignacion(null);
    setValoracion(null);
    setErrorValoracion("");
    limpiarErrores();

    try {
      // Primero cargamos los detalles de la asignación.
      const data = await obtenerAsignacionPorId(id);

      if (!componenteActivo) return;

      setAsignacion(data);

      // Después comprobamos si ya existe una valoración.
      try {
        const valoraciones = await obtenerValoraciones({
          id_paciente: data.id_paciente,
          id_dieta: data.dieta.id_dieta,
        });

        if (!componenteActivo) return;

        const valoracionEncontrada = valoraciones.find(
          (item) =>
            Number(item.id_menu_asignado) ===
            Number(data.id_menu_asignado)
        );

        setValoracion(valoracionEncontrada ?? null);
      } catch (err) {
        if (componenteActivo) {
          const mensaje =
            err.response?.data?.mensaje ||
            err.response?.data?.detail ||
            "No se pudo consultar la valoración.";

          setErrorValoracion(mensaje);
        }
      }
    } catch (err) {
      // Este error corresponde a la carga de la asignación.
      if (componenteActivo) {
        manejarError(err);
      }
    } finally {
      if (componenteActivo) {
        setCargando(false);
        setCargandoValoracion(false);
      }
    }
  };

  cargar();

  return () => {
    componenteActivo = false;
  };
}, [id, intento, manejarError, limpiarErrores]);


  const reintentar = () => {
    setIntento((actual) => actual + 1);
  };

  if (cargando) {
    return (
      <div className="flex justify-center items-center min-h-64">
        <p className="text-gray-500">
          Cargando detalles de la asignación...
        </p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-4">
        <button
          onClick={() => navigate("/nutricionista/asignaciones")}
          className="text-sm font-medium text-health-700 hover:underline"
        >
          ← Volver a asignaciones
        </button>

        <ApiError
          mensaje={error.mensaje}
          onRetry={reintentar}
        />
      </div>
    );
  }

  if (!asignacion) {
    return (
      <div className="space-y-4">
        <button
          onClick={() => navigate("/nutricionista/asignaciones")}
          className="text-sm font-medium text-health-700 hover:underline"
        >
          ← Volver a asignaciones
        </button>

        <Card>
          <p className="text-center text-gray-500">
            No se encontró la asignación solicitada.
          </p>
        </Card>
      </div>
    );
  }

  const consumos = asignacion.consumos ?? [];
  const alimentos = asignacion.alimentos ?? [];

  const aceptados = consumos.filter(
    (consumo) => consumo.resultado === "aceptado"
  ).length;

  const rechazados = consumos.filter(
    (consumo) => consumo.resultado === "rechazado"
  ).length;

  return (
    <div className="space-y-6">

      {/* Encabezado */}
      <div className="space-y-2">
        <button
          onClick={() => navigate("/nutricionista/asignaciones")}
          className="text-sm font-medium text-health-700 hover:underline"
        >
          ← Volver a asignaciones
        </button>

        <div>
          <h1 className="text-2xl font-bold text-gray-800">
            Detalles de asignación
          </h1>

          <p className="text-sm text-gray-500 mt-1">
            Consulta la información y el seguimiento de consumo del paciente.
          </p>
        </div>
      </div>

      {/* Información general */}
      <Card className="space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-sm text-gray-500">
              Menú asignado
            </p>

            <h2 className="text-xl font-semibold text-gray-800 mt-1">
              {asignacion.menu?.nombre_menu || "Menú sin nombre"}
            </h2>
          </div>

          <span className="rounded-full bg-green-100 px-3 py-1 text-xs font-semibold text-green-700 capitalize">
            {asignacion.menu?.estado || "Sin estado"}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">

          <div>
            <p className="text-xs text-gray-500">
              ID de asignación
            </p>
            <p className="font-medium text-gray-800 mt-1">
              #{asignacion.id_menu_asignado}
            </p>
          </div>

          <div>
            <p className="text-xs text-gray-500">
              Dieta
            </p>
            <p className="font-medium text-gray-800 mt-1">
              {asignacion.dieta?.nombre_dieta || "No disponible"}
            </p>
          </div>

          <div>
            <p className="text-xs text-gray-500">
              Programa
            </p>
            <p className="font-medium text-gray-800 mt-1">
              {asignacion.dieta?.programa || "No disponible"}
            </p>
          </div>

          <div>
            <p className="text-xs text-gray-500">
              Nutricionista
            </p>
            <p className="font-medium text-gray-800 mt-1">
              {asignacion.nutricionista?.nombre || "No disponible"}
            </p>
          </div>

          <div>
            <p className="text-xs text-gray-500">
              Fecha de asignación
            </p>
            <p className="font-medium text-gray-800 mt-1">
              {formatearFechaAsignacion(asignacion.fecha_asignacion)}
            </p>
          </div>

          <div>
            <p className="text-xs text-gray-500">
              Origen del menú
            </p>
            <p className="font-medium text-gray-800 mt-1 capitalize">
              {asignacion.menu?.origen || "No disponible"}
            </p>
          </div>

        </div>
      </Card>

      {/* Resumen de consumos */}
      <div>
        <h2 className="text-lg font-semibold text-gray-800 mb-3">
          Resumen de consumo
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">

          <Card className="space-y-1">
            <p className="text-sm text-gray-500">
              Total de registros
            </p>
            <p className="text-2xl font-bold text-gray-800">
              {consumos.length}
            </p>
          </Card>

          <Card className="space-y-1">
            <p className="text-sm text-gray-500">
              Consumos aceptados
            </p>
            <p className="text-2xl font-bold text-green-600">
              {aceptados}
            </p>
          </Card>

          <Card className="space-y-1">
            <p className="text-sm text-gray-500">
              Consumos rechazados
            </p>
            <p className="text-2xl font-bold text-red-600">
              {rechazados}
            </p>
          </Card>

        </div>
      </div>



      {/* Detalle de consumos */}
      <ConsumoCard
        alimentos={alimentos}
        consumos={consumos}
      />

{/* Valoración de la asignación */}
<div>
  <h2 className="text-lg font-semibold text-gray-800 mb-3">
    Valoración nutricional
  </h2>

 {cargandoValoracion ? (
  <Card>
    <p className="text-sm text-gray-500">
      Consultando valoración...
    </p>
  </Card>
) : errorValoracion ? (
  <Card>
    <p className="text-sm text-red-600">
      {errorValoracion}
    </p>
  </Card>
) : valoracion ? (
  <ValoracionCard valoracion={valoracion} />
) : (
  <Card className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
    <div>
      <h3 className="font-semibold text-gray-800">
        Asignación sin valorar
      </h3>
      <p className="text-sm text-gray-500 mt-1">
        Todavía no existe una valoración para esta asignación.
      </p>
    </div>

    <Button>
      Valorar asignación
    </Button>
  </Card>
)}
</div>
    </div>
  );
};

export default AssignmentDetails;
