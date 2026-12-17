
import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";

import { obtenerAsignacionPorId } from "../../services/asignacionService";
import {
  obtenerValoraciones,
  crearValoracion,
} from "../../services/valoracionService";

import { useApiError } from "../../hooks/useApiError";

import { Card } from "../../components/Card";
import { Button } from "../../components/Button";
import ApiError from "../../components/ApiError";

import ConsumoCard from "../../components/consumo/ConsumoCard";
import { ValoracionCard } from "../../components/valoraciones/ValoracionesCard";
import { ValoracionModal } from "../../components/valoraciones/ValoracionModal";

// Formatea la fecha de asignación.
const formatearFechaAsignacion = (fecha) => {
  if (!fecha) return "No disponible";

  const [anio, mes, dia] = fecha.split("-");

  return `${dia}/${mes}/${anio}`;
};

const AssignmentDetails = () => {
  const { id } = useParams();
  const navigate = useNavigate();

  // Datos de la asignación.
  const [asignacion, setAsignacion] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [intento, setIntento] = useState(0);

  // Datos de la valoración existente.
  const [valoracion, setValoracion] = useState(null);
  const [cargandoValoracion, setCargandoValoracion] = useState(true);
  const [errorValoracion, setErrorValoracion] = useState("");

  // Estados del modal de valoración.
  const [mostrarModalValoracion, setMostrarModalValoracion] = useState(false);
  const [puntuacion, setPuntuacion] = useState("");
  const [observaciones, setObservaciones] = useState("");
  const [guardandoValoracion, setGuardandoValoracion] = useState(false);
  const [erroresCampos, setErroresCampos] = useState({});
  const [errorRegistroValoracion, setErrorRegistroValoracion] = useState("");

  // Error de carga de la asignación.
  const {
    error,
    manejarError,
    limpiarErrores,
  } = useApiError();

  // Carga la asignación y comprueba si ya tiene una valoración.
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

  // Reintenta la carga de los datos.
  const reintentar = () => {
    setIntento((actual) => actual + 1);
  };

  // Actualiza la puntuación.
  const manejarCambioPuntuacion = (event) => {
    setPuntuacion(event.target.value);
  };

  // Actualiza las observaciones.
  const manejarCambioObservaciones = (event) => {
    setObservaciones(event.target.value);
  };

  // Limpia el error de un campo.
  const limpiarErrorCampo = (campo) => {
    setErroresCampos((actuales) => ({
      ...actuales,
      [campo]: "",
    }));
  };

  // Cierra y reinicia el modal.
  const cerrarModalValoracion = () => {
    if (guardandoValoracion) return;

    setMostrarModalValoracion(false);
    setPuntuacion("");
    setObservaciones("");
    setErroresCampos({});
    setErrorRegistroValoracion("");
  };

  // Registra la valoración de la asignación.
  const gestionarValoracion = async () => {
    const puntuacionNumerica = Number(puntuacion);
    const errores = {};

    if (
      puntuacion === "" ||
      !Number.isInteger(puntuacionNumerica) ||
      puntuacionNumerica < 1 ||
      puntuacionNumerica > 100
    ) {
      errores.puntuacion =
        "La puntuación debe ser un número entero entre 1 y 100.";
    }

    if (Object.keys(errores).length > 0) {
      setErroresCampos(errores);
      return;
    }

    try {
      setGuardandoValoracion(true);
      setErroresCampos({});
      setErrorRegistroValoracion("");

      const nuevaValoracion = await crearValoracion({
        id_menu_asignado: asignacion.id_menu_asignado,
        puntuacion: puntuacionNumerica,
        observaciones: observaciones.trim() || null,
      });

      // Actualizamos la valoración sin recargar la página.
      setValoracion(nuevaValoracion);

      setMostrarModalValoracion(false);
      setPuntuacion("");
      setObservaciones("");
    } catch (err) {
      const respuesta = err.response?.data;

      setErrorRegistroValoracion(
        respuesta?.mensaje ||
        respuesta?.detail ||
        "No se pudo registrar la valoración."
      );

      if (respuesta?.campos) {
        setErroresCampos(respuesta.campos);
      }
    } finally {
      setGuardandoValoracion(false);
    }
  };

  // Estados de carga y error.
  if (cargando) {
    return (
      <div className="flex min-h-64 items-center justify-center">
        <p className="text-content-muted">
          Cargando detalles de la asignación...
        </p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-4">
        <Button
          variant="ghost"
          onClick={() => navigate("/nutricionista/asignaciones")}
          className="px-2"
        >
          ← Volver a asignaciones
        </Button>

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
        <Button
          variant="ghost"
          onClick={() => navigate("/nutricionista/asignaciones")}
          className="px-2"
        >
          ← Volver a asignaciones
        </Button>

        <Card>
          <p className="text-center text-content-muted">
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
        <Button
          variant="ghost"
          onClick={() => navigate("/nutricionista/asignaciones")}
          className="px-2"
        >
          ← Volver a asignaciones
        </Button>

        <div>
          <h1 className="text-2xl font-bold text-health-700">
            Detalles de asignación
          </h1>

          <p className="mt-1 text-sm text-content-muted">
            Consulta la información y el seguimiento de consumo del paciente.
          </p>
        </div>
      </div>

      {/* Información general */}
      <Card className="space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-sm text-content-muted">
              Menú asignado
            </p>

            <h2 className="mt-1 text-xl font-semibold text-content">
              {asignacion.menu?.nombre_menu || "Menú sin nombre"}
            </h2>
          </div>

          <span className="rounded-full bg-green-100 px-3 py-1 text-xs font-semibold text-green-700 capitalize">
            {asignacion.menu?.estado || "Sin estado"}
          </span>
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">

          <div>
            <p className="text-xs text-content-muted">
              ID de asignación
            </p>
            <p className="mt-1 font-medium text-content">
              #{asignacion.id_menu_asignado}
            </p>
          </div>

          <div>
            <p className="text-xs text-content-muted">
              Dieta
            </p>
            <p className="mt-1 font-medium text-content">
              {asignacion.dieta?.nombre_dieta || "No disponible"}
            </p>
          </div>

          <div>
            <p className="text-xs text-content-muted">
              Programa
            </p>
            <p className="mt-1 font-medium text-content">
              {asignacion.dieta?.programa || "No disponible"}
            </p>
          </div>

          <div>
            <p className="text-xs text-content-muted">
              Nutricionista
            </p>
            <p className="mt-1 font-medium text-content">
              {asignacion.nutricionista?.nombre || "No disponible"}
            </p>
          </div>

          <div>
            <p className="text-xs text-content-muted">
              Fecha de asignación
            </p>
            <p className="mt-1 font-medium text-content">
              {formatearFechaAsignacion(asignacion.fecha_asignacion)}
            </p>
          </div>

          <div>
            <p className="text-xs text-content-muted">
              Origen del menú
            </p>
            <p className="mt-1 font-medium text-content capitalize">
              {asignacion.menu?.origen || "No disponible"}
            </p>
          </div>

        </div>
      </Card>

      {/* Resumen de consumos */}
      <div>
        <h2 className="mb-3 text-lg font-semibold text-health-700">
          Resumen de consumo
        </h2>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">

          <Card className="space-y-1">
            <p className="text-sm text-content-muted">
              Total de registros
            </p>
            <p className="text-2xl font-bold text-content">
              {consumos.length}
            </p>
          </Card>

          <Card className="space-y-1">
            <p className="text-sm text-content-muted">
              Consumos aceptados
            </p>
            <p className="text-2xl font-bold text-green-600">
              {aceptados}
            </p>
          </Card>

          <Card className="space-y-1">
            <p className="text-sm text-content-muted">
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
        <h2 className="mb-3 text-lg font-semibold text-health-700">
          Valoración nutricional
        </h2>

        {cargandoValoracion ? (
          <Card>
            <p className="text-sm text-content-muted">
              Consultando valoración...
            </p>
          </Card>
        ) : errorValoracion ? (
          <Card className="space-y-3">
            <p className="text-sm text-red-600">
              {errorValoracion}
            </p>

            <Button
              variant="outline"
              onClick={reintentar}
            >
              Reintentar consulta
            </Button>
          </Card>
        ) : valoracion ? (
          <ValoracionCard valoracion={valoracion} />
        ) : (
          <Card className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="font-semibold text-content">
                Asignación sin valorar
              </h3>

              <p className="mt-1 text-sm text-content-muted">
                Todavía no existe una valoración para esta asignación.
              </p>
            </div>

            <Button
              variant="health"
              onClick={() => {
                setErrorRegistroValoracion("");
                setErroresCampos({});
                setMostrarModalValoracion(true);
              }}
            >
              Valorar asignación
            </Button>
          </Card>
        )}

        {errorRegistroValoracion && (
          <div className="mt-3">
            <ApiError mensaje={errorRegistroValoracion} />
          </div>
        )}
      </div>

      {/* Modal para registrar la valoración */}
      <ValoracionModal
        isOpen={mostrarModalValoracion}
        onClose={cerrarModalValoracion}
        puntuacion={puntuacion}
        onChangePuntuacion={manejarCambioPuntuacion}
        observaciones={observaciones}
        onChangeObservaciones={manejarCambioObservaciones}
        onSubmit={gestionarValoracion}
        guardando={guardandoValoracion}
        erroresCampos={erroresCampos}
        limpiarErrorCampo={limpiarErrorCampo}
      />

    </div>
  );
};

export default AssignmentDetails;
