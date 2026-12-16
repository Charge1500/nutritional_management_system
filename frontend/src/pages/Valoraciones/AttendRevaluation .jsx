
import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";

import { Button } from "../../components/Button";
import ApiError from "../../components/ApiError";
import { AsignacionSelector } from "../../components/asignaciones/AssignacionSelector"; 
import { FormValoracion } from "../../components/valoraciones/FormValoration";

import { useApiError } from "../../hooks/useApiError"; 

import {
  obtenerSolicitudes,
  atenderSolicitud,
} from "../../services/solicitudService";

import {
  obtenerMenusAsignados,
} from "../../services/asignacionService";

const AttendRevaluation = () => {
  const { idSolicitud } = useParams();
  const navigate = useNavigate();

  const [solicitud, setSolicitud] = useState(null);
  const [asignaciones, setAsignaciones] = useState([]);

  const [idMenuAsignado, setIdMenuAsignado] = useState("");
  const [puntuacion, setPuntuacion] = useState("");
  const [observaciones, setObservaciones] = useState("");

  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [intentoCarga, setIntentoCarga] = useState(0);

  // Errores de carga.
  const {
    error: errorCarga,
    manejarError: manejarErrorCarga,
    limpiarErrores: limpiarErrorCarga,
  } = useApiError();

  // Errores del registro de la revalorización.
  const {
    error: errorRegistro,
    erroresCampos,
    manejarError: manejarErrorRegistro,
    limpiarErrores: limpiarErrorRegistro,
    limpiarErrorCampo,
  } = useApiError();

  // Cargar solicitud y asignaciones del paciente.
  useEffect(() => {
    let componenteActivo = true;

    const cargarDatos = async () => {
      try {
        setCargando(true);
        limpiarErrorCarga();

        setSolicitud(null);
        setAsignaciones([]);
        setIdMenuAsignado("");

        const solicitudes = await obtenerSolicitudes();

        const solicitudEncontrada = solicitudes.find(
          (item) =>
            Number(item.id_solicitud) === Number(idSolicitud)
        );

        if (!solicitudEncontrada) {
          throw new Error("No se encontró la solicitud.");
        }

        if (solicitudEncontrada.tipo !== "revalorizacion") {
          throw new Error(
            "La solicitud indicada no corresponde a una revalorización."
          );
        }

        if (solicitudEncontrada.estado !== "pendiente") {
          throw new Error(
            "Esta solicitud ya fue atendida y no puede volver a procesarse."
          );
        }

        const idPaciente = solicitudEncontrada.remitente?.id_usuario;

        if (!idPaciente) {
          throw new Error(
            "No se pudo identificar al paciente que realizó la solicitud."
          );
        }

        if (!componenteActivo) return;

        setSolicitud(solicitudEncontrada);

        const datosAsignaciones = await obtenerMenusAsignados(
          Number(idPaciente)
        );

        if (!componenteActivo) return;

        setAsignaciones(
          Array.isArray(datosAsignaciones)
            ? datosAsignaciones
            : []
        );
      } catch (err) {
        if (componenteActivo) {
          manejarErrorCarga(err);
        }
      } finally {
        if (componenteActivo) {
          setCargando(false);
        }
      }
    };

    cargarDatos();

    return () => {
      componenteActivo = false;
    };
  }, [
    idSolicitud,
    intentoCarga,
    manejarErrorCarga,
    limpiarErrorCarga,
  ]);

  // Seleccionar asignación.
  const handleSeleccionarAsignacion = (id) => {
    setIdMenuAsignado(String(id));

    setPuntuacion("");
    setObservaciones("");

    limpiarErrorRegistro();
  };

  // Registrar revalorización.
  const handleSubmit = async (event) => {
    event.preventDefault();

    limpiarErrorRegistro();

    const puntuacionNumerica = Number(puntuacion);

    if (
      !Number.isInteger(puntuacionNumerica) ||
      puntuacionNumerica < 1 ||
      puntuacionNumerica > 100
    ) {
      manejarErrorRegistro({
        response: {
          status: 422,
          data: {
            codigo: "DATOS_INVALIDOS",
            mensaje: "Revisa los datos introducidos.",
            campos: {
              puntuacion: "La puntuación debe ser un entero entre 1 y 100.",
            },
          },
        },
      });
      return;
    }

    if (!idMenuAsignado) {
      manejarErrorRegistro(
        new Error("Debes seleccionar una asignación.")
      );
      return;
    }

    try {
      setGuardando(true);

      const datos = {
        id_menu_asignado: Number(idMenuAsignado),
        puntuacion: puntuacionNumerica,
        observaciones: observaciones.trim() || undefined,
      };

      await atenderSolicitud(Number(idSolicitud), datos);

      navigate("/nutricionista/solicitudes", {
        replace: true,
        state: {
          mensajeExito:
            "La solicitud de revalorización fue atendida correctamente.",
        },
      });
    } catch (err) {
      manejarErrorRegistro(err);
    } finally {
      setGuardando(false);
    }
  };

  if (cargando) {
    return (
      <div className="flex justify-center items-center py-16">
        <p className="text-sm text-content-secondary">
          Cargando información de la solicitud...
        </p>
      </div>
    );
  }

  // Si no se pudo obtener la solicitud, no mostramos el formulario.
  if (!solicitud) {
    return (
      <div className="max-w-3xl mx-auto space-y-5">
        <ApiError
          mensaje={errorCarga?.mensaje}
          onRetry={() => setIntentoCarga((actual) => actual + 1)}
        />

        <Button
          variant="outline"
          onClick={() => navigate("/nutricionista/solicitudes")}
        >
          Volver a solicitudes
        </Button>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">

      {/* Encabezado */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <p className="text-sm text-content-secondary">
            Gestión de solicitudes
          </p>

          <h1 className="text-2xl font-bold text-content mt-1">
            Atender revalorización
          </h1>

          <p className="text-sm text-content-secondary mt-1">
            Solicitud #{idSolicitud}
          </p>
        </div>

        <Button
          variant="outline"
          onClick={() => navigate("/nutricionista/solicitudes")}
          disabled={guardando}
        >
          Volver
        </Button>
      </div>

      {/* Error de carga de asignaciones */}
      {errorCarga && (
        <ApiError
          mensaje={errorCarga.mensaje}
          onRetry={() => setIntentoCarga((actual) => actual + 1)}
        />
      )}

      {/* Información de la solicitud */}
      <section className="rounded-xl border border-gray-200 bg-surface p-5 space-y-4">
        <h2 className="text-base font-semibold text-content">
          Información de la solicitud
        </h2>

        <div>
          <p className="text-xs text-content-secondary">
            Paciente
          </p>
          <p className="text-sm font-medium text-content">
            {solicitud.remitente?.nombre || "Paciente"}
          </p>
        </div>

        <div>
          <p className="text-xs text-content-secondary">
            Fecha de solicitud
          </p>
          <p className="text-sm font-medium text-content">
            {solicitud.fecha_solicitud
              ? new Date(solicitud.fecha_solicitud).toLocaleDateString()
              : "No disponible"}
          </p>
        </div>

        <div>
          <p className="text-xs text-content-secondary">
            Descripción
          </p>
          <p className="text-sm text-content whitespace-pre-wrap">
            {solicitud.descripcion || "Sin descripción"}
          </p>
        </div>
      </section>

      {/* Selección de asignación */}
      {!errorCarga && (
        <section className="space-y-4">
          <div>
          </div>

          <AsignacionSelector
            asignaciones={asignaciones}
            idAsignacionSeleccionada={idMenuAsignado}
            onSeleccionar={handleSeleccionarAsignacion}
          />
        </section>
      )}

      {/* Formulario general de valoración */}
      {idMenuAsignado && !errorCarga && (
        <section className="rounded-xl border border-gray-200 bg-surface p-5">
          <FormValoracion
            puntuacion={puntuacion}
            onChangePuntuacion={(event) => {
              setPuntuacion(event.target.value);
              limpiarErrorCampo("puntuacion");
            }}
            observaciones={observaciones}
            onChangeObservaciones={(event) => {
              setObservaciones(event.target.value);
              limpiarErrorCampo("observaciones");
            }}
            onSubmit={handleSubmit}
            guardando={guardando}
            disabled={guardando}
            textoBoton="Registrar revalorización"
            errorPuntuacion={erroresCampos.puntuacion}
            errorObservaciones={erroresCampos.observaciones}
          />
        </section>
      )}

      {/* Error general del registro */}
      <ApiError mensaje={errorRegistro?.mensaje} />

    </div>
  );
};

export default AttendRevaluation;
