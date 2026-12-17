
import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";

import { useAuth } from "../../hooks/useAuth";
import { ROLES } from "../../data/roles";

import {
  validarMenu,
  eliminarMenu,
  enviarMenuRevision,
} from "../../services/menuService";
import { obtenerDetallesMenu,obtenerPacientesParaAsignarMenu } from "../../services/facades/menusFacade";

import { Card } from "../../components/Card";
import { Button } from "../../components/Button";
import { Badge } from "../../components/Badge";
import { ConfirmModal } from "../../components/ConfirmModal";
import { useApiError } from "../../hooks/useApiError";
import ApiError from "../../components/ApiError";

import { asignarMenuAPaciente } from "../../services/asignacionService"; 
import { MenuAssignmentForm } from "../../components/menus/MenuAssignmentForm";

// Convierte los valores del backend a etiquetas legibles.
const ETIQUETAS = {
  automatico: "Automático",
  manual: "Manual",
  entrante: "Entrante",
  plato_fuerte: "Plato fuerte",
  postre: "Postre",
  bebida: "Bebida",
  bajo: "Bajo",
  medio: "Medio",
  alto: "Alto",
  aprobado: "Aprobado",
  rechazado: "Rechazado",
  pendiente: "Pendiente",
  borrador: "Borrador",
};

// Formatea las fechas recibidas desde el backend.
const formatearFecha = (fecha) => {
  if (!fecha) return "No disponible";

  const fechaFormateada = new Date(fecha);

  if (Number.isNaN(fechaFormateada.getTime())) {
    return fecha;
  }

  return new Intl.DateTimeFormat("es", {
    day: "2-digit",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(fechaFormateada);
};

const obtenerEtiqueta = (valor) => {
  return ETIQUETAS[valor] || valor || "No especificado";
};

export const MenuDetails = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [detalles, setDetalles] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [intentoCarga, setIntentoCarga] = useState(0);

  const [mostrarObservaciones, setMostrarObservaciones] =
    useState(false);

  const [observaciones, setObservaciones] = useState("");
  const [errorObservaciones, setErrorObservaciones] = useState("");
  const [procesando, setProcesando] = useState(false);
  const [eliminando, setEliminando] = useState(false);

  const [mostrarConfirmacionEliminar, setMostrarConfirmacionEliminar] =
    useState(false);

  const [mostrarConfirmacionRevision, setMostrarConfirmacionRevision] =
    useState(false);
  const [enviandoRevision, setEnviandoRevision] = useState(false);

  // Estados para la asignación del menú.
  const [pacientes, setPacientes] = useState([]);
  const [cargandoPacientes, setCargandoPacientes] = useState(false);
  const [asignando, setAsignando] = useState(false);
  const [asignacionExitosa, setAsignacionExitosa] = useState("");

  // Errores independientes por operación.
  const {
    error: errorCarga,
    manejarError: manejarErrorCarga,
    limpiarErrores: limpiarErrorCarga,
  } = useApiError();

  const {
    error: errorEliminar,
    manejarError: manejarErrorEliminar,
    limpiarErrores: limpiarErrorEliminar,
  } = useApiError();

  const {
    error: errorRevision,
    manejarError: manejarErrorRevision,
    limpiarErrores: limpiarErrorRevision,
  } = useApiError();

  const {
    error: errorValidacion,
    manejarError: manejarErrorValidacion,
    limpiarErrores: limpiarErrorValidacion,
  } = useApiError();
  const {
  error: errorPacientes,
  manejarError: manejarErrorPacientes,
  limpiarErrores: limpiarErrorPacientes,
} = useApiError();

const {
  error: errorAsignacion,
  manejarError: manejarErrorAsignacion,
  limpiarErrores: limpiarErrorAsignacion,
} = useApiError();

  // Permisos del usuario actual.
  const esJefe = user?.rol === ROLES.JEFE;

  // Obtiene los detalles del menú y su dieta.
  useEffect(() => {
    let componenteActivo = true;

    const cargarDetalles = async () => {
      try {
        setCargando(true);
        limpiarErrorCarga();

        const resultado = await obtenerDetallesMenu(id);

        if (componenteActivo) {
          setDetalles(resultado);
        }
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

    cargarDetalles();

    return () => {
      componenteActivo = false;
    };
  }, [id, intentoCarga, manejarErrorCarga, limpiarErrorCarga]);

  // Obtiene los pacientes de la dieta cuando el usuario
// tiene permiso para asignar un menú aprobado.
useEffect(() => {
  if (!detalles?.menu || !detalles?.dieta) return;

  const { menu } = detalles;

  const idCreador =
    menu.id_creador ??
    menu.id_usuario_creador ??
    menu.creador?.id_usuario;

  const esCreador =
    Number(idCreador) === Number(user?.id_usuario);

  const puedeAsignar =
    menu.estado === "aprobado" && (esJefe || esCreador);

  if (!puedeAsignar) return;

  let componenteActivo = true;

  const cargarPacientes = async () => {
    try {
      setCargandoPacientes(true);
      limpiarErrorPacientes();

      const resultado = await obtenerPacientesParaAsignarMenu(
        detalles.dieta.id_dieta
      );

      if (componenteActivo) {
        setPacientes(
          resultado.filter(
            (paciente) => paciente.estado_cuenta === "activa"
          )
        );
      }
    } catch (err) {
      if (componenteActivo) {
        manejarErrorPacientes(err);
      }
    } finally {
      if (componenteActivo) {
        setCargandoPacientes(false);
      }
    }
  };

  cargarPacientes();

  return () => {
    componenteActivo = false;
  };
}, [
  detalles,
  user?.id_usuario,
  esJefe,
  limpiarErrorPacientes,
  manejarErrorPacientes,
]);

  // Estados de carga y error.
  if (cargando) {
    return (
      <section className="py-12 text-center">
        <p className="text-content-muted">
          Cargando detalles del menú...
        </p>
      </section>
    );
  }

  if (errorCarga || !detalles) {
    return (
      <section className="space-y-4">
        <div>
          <h1 className="text-2xl font-bold text-health-700">
            Menú no encontrado
          </h1>

          {errorCarga ? (
            <ApiError
              mensaje={errorCarga.mensaje}
              onRetry={() =>
                setIntentoCarga((actual) => actual + 1)
              }
            />
          ) : (
            <p className="mt-2 text-sm text-content-muted">
              No se encontró el menú solicitado.
            </p>
          )}
        </div>

        <Button variant="outline" onClick={() => navigate(-1)}>
          Volver
        </Button>
      </section>
    );
  }

  const { menu, dieta } = detalles;

  // Permisos para eliminar el menú.
  const idCreador =
    menu.id_creador ??
    menu.id_usuario_creador ??
    menu.creador?.id_usuario;

  const esCreador =
    Number(idCreador) === Number(user?.id_usuario);

  const esBorrador = menu.estado === "borrador";
  const esRechazado = menu.estado === "rechazado";

  // Permiso para asignar un menú aprobado.
const puedeAsignarMenu =
  menu.estado === "aprobado" && (esJefe || esCreador);
  // Permiso general: el jefe o el nutricionista creador pueden gestionar el menú.
  const puedeGestionarMenu =
    (esJefe || esCreador) && (esBorrador || esRechazado);

  // Información proporcionada directamente por el backend.
  const alimentos = menu.alimentos || [];
  const grupos = menu.grupos_requeridos || [];
  const proporciones = menu.proporciones || [];
  const revisiones = menu.revisiones || [];
  const restricciones = dieta?.restricciones || [];

  const esPendiente = menu.estado === "pendiente";

  // Obtiene la revisión más reciente.
  const ultimaRevision =
    [...revisiones].sort(
      (a, b) =>
        new Date(b.fecha_revision) - new Date(a.fecha_revision)
    )[0] || null;

  // Elimina el menú.
  const gestionarEliminacion = async () => {
    if (!puedeGestionarMenu || eliminando) return;

    try {
      setEliminando(true);
      limpiarErrorEliminar();

      await eliminarMenu(menu.id_menu);

      navigate("/nutricionista/menus", {
        state: { actualizar: true },
      });
    } catch (err) {
      manejarErrorEliminar(err);
    } finally {
      setEliminando(false);
    }
  };

  // Envía el menú al proceso de revisión.
  const gestionarEnvioRevision = async () => {
    const estadoPermiteEnvio =
      menu.estado === "borrador" || menu.estado === "rechazado";

    if (!puedeGestionarMenu || !estadoPermiteEnvio || enviandoRevision) {
      return;
    }

    try {
      setEnviandoRevision(true);
      limpiarErrorRevision();

      await enviarMenuRevision(menu.id_menu);

      navigate(esJefe ? "/jefe/menus" : "/nutricionista/menus", {
        state: { actualizar: true },
      });
    } catch (err) {
      manejarErrorRevision(err);
    } finally {
      setEnviandoRevision(false);
    }
  };

  // Aprueba o rechaza el menú.
  const gestionarRevision = async (resultado) => {
    if (!esJefe || !esPendiente || procesando) return;

    const motivo = observaciones.trim();

    if (resultado === "rechazado" && !motivo) {
      setErrorObservaciones(
        "Debes indicar el motivo del rechazo."
      );
      return;
    }

    try {
      setProcesando(true);
      setErrorObservaciones("");
      limpiarErrorValidacion();

      await validarMenu(menu.id_menu, {
        resultado,
        observaciones: resultado === "rechazado" ? motivo : "",
      });

      navigate("/jefe/menus");
    } catch (err) {
      manejarErrorValidacion(err);
    } finally {
      setProcesando(false);
    }
  };

  // Asigna el menú seleccionado a un paciente.
const gestionarAsignacion = async (datosAsignacion) => {
  if (!puedeAsignarMenu || asignando) return;

  try {
    setAsignando(true);
    limpiarErrorAsignacion();
    setAsignacionExitosa("");

    await asignarMenuAPaciente(datosAsignacion);

    setAsignacionExitosa(
      "El menú se asignó correctamente al paciente."
    );
  } catch (err) {
    manejarErrorAsignacion(err);
  } finally {
    setAsignando(false);
  }
};
// Interpreta las restricciones alimentarias de la dieta.
const obtenerTipoRestriccion = (restriccion) => {
  const minima = Number(restriccion.cantidad_minima);
  const maxima = Number(restriccion.cantidad_maxima);

  if (minima === 1 && maxima === 1) {
    return {
      nombre: "Obligatorio",
      descripcion: "Este alimento debe estar presente en el menú.",
      estilo: "bg-green-50 text-green-700",
    };
  }

  if (minima === 0 && maxima === 0) {
    return {
      nombre: "Prohibido",
      descripcion: "Este alimento no puede aparecer en el menú.",
      estilo: "bg-red-50 text-red-700",
    };
  }

  return {
    nombre: "No especificado",
    descripcion: `Mínimo: ${minima} · Máximo: ${maxima}`,
    estilo: "bg-amber-50 text-amber-700",
  };
};

  return (
    <section className="space-y-6">

      {/* Volver */}
      <div>
        <Button
          variant="ghost"
          onClick={() => navigate(-1)}
          className="gap-2 px-2"
        >
          <span aria-hidden="true">←</span>
          Volver a menús
        </Button>
      </div>

      {/* Encabezado */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-wider text-content-muted">
            Gestión de menús / Detalles
          </p>

          <h1 className="mt-2 break-words text-2xl font-bold text-health-700 sm:text-3xl">
            {menu.nombre_menu}
          </h1>

          <p className="mt-2 text-sm text-content-muted">
            Menú {obtenerEtiqueta(menu.origen).toLowerCase()}
          </p>
        </div>

        <div className="flex shrink-0 flex-col items-start gap-3 sm:items-end">
          <span className="text-xs text-content-muted">#{menu.id_menu}</span>

          <Badge status={menu.estado} />

          {puedeGestionarMenu && (
            <div className="flex flex-wrap gap-2 sm:justify-end">

              <Button
                variant="health"
                onClick={() =>
                  navigate(`/nutricionista/menus/${menu.id_menu}/editar`)
                }
                disabled={eliminando || enviandoRevision || procesando}
              >
                Editar menú
              </Button>

              <Button
                variant="outline"
                onClick={() => {
                  limpiarErrorRevision();
                  setMostrarConfirmacionRevision(true);
                }}
                disabled={eliminando || enviandoRevision || procesando}
                className="border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100 focus:ring-blue-500"
              >
                Enviar a revisión
              </Button>

              <Button
                variant="outline"
                onClick={() => {
                  limpiarErrorEliminar();
                  setMostrarConfirmacionEliminar(true);
                }}
                disabled={eliminando || enviandoRevision || procesando}
                className="border-red-200 bg-red-50 text-red-700 hover:bg-red-100 focus:ring-red-500"
              >
                Eliminar menú
              </Button>

            </div>
          )}
        </div>
      </div>

      {/* Información general */}
      <Card className="space-y-5">
        <div>
          <h2 className="text-lg font-semibold text-health-700">
            Información general
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-x-8 gap-y-5 border-t border-gray-100 pt-5 sm:grid-cols-2">

          <div>
            <p className="text-xs text-content-muted">
              Nombre del menú
            </p>
            <p className="mt-1 font-medium text-content">
              {menu.nombre_menu}
            </p>
          </div>

          <div>
            <p className="text-xs text-content-muted">
              Estado
            </p>
            <div className="mt-2">
              <Badge status={menu.estado} />
            </div>
          </div>

          <div>
            <p className="text-xs text-content-muted">
              Origen
            </p>
            <p className="mt-1 font-medium text-content">
              {obtenerEtiqueta(menu.origen)}
            </p>
          </div>

          <div>
            <p className="text-xs text-content-muted">
              Fecha de creación
            </p>
            <p className="mt-1 font-medium text-content">
              {formatearFecha(menu.fecha_creacion)}
            </p>
          </div>

          <div>
            <p className="text-xs text-content-muted">
              Nutricionista creador
            </p>
            <p className="mt-1 font-medium text-content">
              {menu.creador?.nombre || "No disponible"}
            </p>

            {menu.creador?.especialidad && (
              <p className="mt-1 text-xs text-content-muted">
                {menu.creador.especialidad}
              </p>
            )}
          </div>

          <div>
            <p className="text-xs text-content-muted">
              Cantidad total de alimentos
            </p>
            <p className="mt-1 font-medium text-content">
              {menu.cantidad_total_alimentos ?? alimentos.length}
            </p>
          </div>

        </div>
      </Card>

      {/* Dieta asociada */}
      <Card className="space-y-5">
        <div>
          <h2 className="text-lg font-semibold text-health-700">
            Dieta asociada
          </h2>

          <p className="mt-1 text-sm text-content-muted">
            Información de la dieta utilizada para generar este menú.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-5 border-t border-gray-100 pt-5 sm:grid-cols-2">

          <div>
            <p className="text-xs text-content-muted">
              Nombre de la dieta
            </p>
            <p className="mt-1 font-medium text-content">
              {dieta?.nombre_dieta || "No disponible"}
            </p>
          </div>

          <div>
            <p className="text-xs text-content-muted">
              Programa nutricional
            </p>
            <p className="mt-1 font-medium text-content">
              {dieta?.programa || "No disponible"}
            </p>
          </div>

          <div>
            <p className="text-xs text-content-muted">
              Estado de la dieta
            </p>
            <div className="mt-2">
              {dieta?.estado ? (
                <Badge status={dieta.estado} />
              ) : (
                <span className="text-sm text-content-muted">
                  No disponible
                </span>
              )}
            </div>
          </div>

          <div>
            <p className="text-xs text-content-muted">
              Fecha de creación de la dieta
            </p>
            <p className="mt-1 font-medium text-content">
              {formatearFecha(dieta?.fecha_creacion)}
            </p>
          </div>

        </div>
      </Card>
{/* Asignación del menú */}
{puedeAsignarMenu && (
  <div className="space-y-3">
    <MenuAssignmentForm
      idMenu={menu.id_menu}
      nombreMenu={menu.nombre_menu}
      pacientes={pacientes}
      cargando={cargandoPacientes}
      error={errorPacientes?.mensaje || ""}
      errorAsignacion={errorAsignacion?.mensaje || ""}
      asignando={asignando}
      onAsignar={gestionarAsignacion}
    />

    {asignacionExitosa && (
      <div className="rounded-lg border border-green-200 bg-green-50 p-4">
        <p className="text-sm font-medium text-green-700">
          {asignacionExitosa}
        </p>
      </div>
    )}
  </div>
)}
      {/* Grupos nutricionales */}
      <Card className="space-y-5">
        <div>
          <h2 className="text-lg font-semibold text-health-700">
            Grupos nutricionales requeridos
          </h2>

          <p className="mt-1 text-sm text-content-muted">
            Grupos que debe cubrir la dieta asociada a este menú.
          </p>
        </div>

        {grupos.length > 0 ? (
          <div className="flex flex-wrap gap-2 border-t border-gray-100 pt-5">
            {grupos.map((grupo) => (
              <span
                key={grupo.id_grupo_nutricional}
                className="rounded-full bg-health-50 px-3 py-1.5 text-sm font-medium text-health-700"
              >
                {grupo.nombre_grupo}
              </span>
            ))}
          </div>
        ) : (
          <p className="rounded-lg bg-background p-4 text-sm text-content-muted">
            No hay grupos nutricionales asociados a este menú.
          </p>
        )}
      </Card>

     {/* Restricciones alimentarias de la dieta */}
<Card className="space-y-5">
  <div>
    <h2 className="text-lg font-semibold text-health-700">
      Restricciones alimentarias
    </h2>

    <p className="mt-1 text-sm text-content-muted">
      Alimentos que deben incluirse o excluirse del menú según la dieta asociada.
    </p>
  </div>

  {restricciones.length > 0 ? (
    <div className="divide-y divide-gray-100 border-t border-gray-100">
      {restricciones.map((restriccion, index) => {
        const tipo = obtenerTipoRestriccion(restriccion);

        const idAlimento =
          restriccion.id_alimento ??
          restriccion.alimento?.id_alimento;

        return (
          <div
            key={idAlimento ?? index}
            className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="min-w-0">
              <h3 className="font-medium text-content">
                {restriccion.alimento?.nombre_alimento ||
                  `Alimento ${idAlimento ?? ""}`}
              </h3>

              <p className="mt-1 text-sm text-content-muted">
                {tipo.descripcion}
              </p>
            </div>

            <div className="flex shrink-0">
              <span
                className={`rounded-full px-3 py-1.5 text-xs font-semibold ${tipo.estilo}`}
              >
                {tipo.nombre}
              </span>
            </div>
          </div>
        );
      })}
    </div>
  ) : (
    <p className="rounded-lg bg-background p-4 text-sm text-content-muted">
      Esta dieta no tiene restricciones alimentarias registradas.
    </p>
  )}
</Card>

      {/* Alimentos */}
      <Card className="space-y-5">
        <div>
          <h2 className="text-lg font-semibold text-health-700">
            Alimentos del menú
          </h2>

          <p className="mt-1 text-sm text-content-muted">
            Alimentos incluidos en la composición del menú.
          </p>
        </div>

        {alimentos.length > 0 ? (
          <div className="divide-y divide-gray-100 border-t border-gray-100">
            {alimentos.map((alimento) => (
              <div
                key={alimento.id_alimento}
                className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <h3 className="font-medium text-content">
                    {alimento.nombre_alimento}
                  </h3>

                  <p className="mt-1 text-sm text-content-muted">
                    {obtenerEtiqueta(alimento.tipo_preparacion)}
                  </p>
                </div>

                <div className="flex shrink-0 flex-wrap gap-2">
                  <span className="rounded-lg bg-background px-3 py-2 text-xs font-medium text-content">
                    Calorías: {obtenerEtiqueta(alimento.nivel_calorico)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="rounded-lg bg-background p-4 text-sm text-content-muted">
            Este menú todavía no tiene alimentos registrados.
          </p>
        )}
      </Card>

      {/* Proporciones */}
      <Card className="space-y-5">
        <div>
          <h2 className="text-lg font-semibold text-health-700">
            Proporciones de preparación
          </h2>

          <p className="mt-1 text-sm text-content-muted">
            Distribución porcentual de los tipos de preparación del menú.
          </p>
        </div>

        {proporciones.length > 0 ? (
          <div className="space-y-5 border-t border-gray-100 pt-5">
            {proporciones.map((item) => (
              <div key={item.tipo_preparacion}>
                <div className="mb-2 flex items-center justify-between gap-3">
                  <span className="text-sm font-medium text-content">
                    {obtenerEtiqueta(item.tipo_preparacion)}
                  </span>

                  <span className="text-sm font-semibold text-health-700">
                    {item.proporcion}%
                  </span>
                </div>

                <div className="h-2.5 overflow-hidden rounded-full bg-background">
                  <div
                    className="h-full rounded-full bg-health-500"
                    style={{
                      width: `${Math.min(
                        Math.max(Number(item.proporcion) || 0, 0),
                        100
                      )}%`,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="rounded-lg bg-background p-4 text-sm text-content-muted">
            No se han registrado proporciones para este menú.
          </p>
        )}
      </Card>

      {/* Historial de revisiones */}
      <Card className="space-y-5">
        <div>
          <h2 className="text-lg font-semibold text-health-700">
            Historial de revisiones
          </h2>

          <p className="mt-1 text-sm text-content-muted">
            Registro de las evaluaciones realizadas por el jefe de nutrición.
          </p>
        </div>

        {revisiones.length > 0 ? (
          <div className="space-y-5 border-t border-gray-100 pt-5">
            {revisiones.map((revision, index) => (
              <div
                key={`${revision.num_revision}-${index}`}
                className="rounded-lg border border-border p-4 space-y-3"
              >
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="font-semibold text-content">
                      Revisión #{revision.num_revision}
                    </p>

                    <p className="mt-1 text-sm text-content-muted">
                      {revision.jefe?.nombre || "Jefe no disponible"}
                    </p>
                  </div>

                  <Badge status={revision.resultado} />
                </div>

                <div>
                  <p className="text-xs text-content-muted">
                    Fecha de revisión
                  </p>

                  <p className="mt-1 text-sm text-content">
                    {formatearFecha(revision.fecha_revision)}
                  </p>
                </div>

                <div>
                  <p className="text-xs text-content-muted">
                    Observaciones
                  </p>

                  <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-content">
                    {revision.observaciones || "Sin observaciones."}
                  </p>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="rounded-lg bg-background p-4 text-sm text-content-muted">
            Este menú todavía no tiene revisiones registradas.
          </p>
        )}
      </Card>

      {/* Última revisión */}
      <Card className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold text-health-700">
            Estado de validación
          </h2>

          <p className="mt-1 text-sm text-content-muted">
            Resultado de la revisión más reciente del menú.
          </p>
        </div>

        <div className="space-y-4 border-t border-gray-100 pt-5">
          <div>
            <p className="text-xs text-content-muted">
              Estado actual
            </p>
            <div className="mt-2">
              <Badge status={menu.estado} />
            </div>
          </div>

          <div>
            <p className="text-xs text-content-muted">
              Fecha de validación
            </p>

            <p className="mt-1 text-sm font-medium text-content">
              {ultimaRevision
                ? formatearFecha(ultimaRevision.fecha_revision)
                : "Pendiente de validación"}
            </p>
          </div>

          <div>
            <p className="text-xs text-content-muted">
              Observaciones
            </p>

            <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-content">
              {ultimaRevision?.observaciones || "Sin observaciones."}
            </p>
          </div>
        </div>
      </Card>

      {/* Acciones del jefe */}
      {esJefe && esPendiente && (
        <Card className="space-y-4">
          <div>
            <h2 className="text-lg font-semibold text-health-700">
              Revisar menú
            </h2>

            <p className="mt-1 text-sm text-content-muted">
              Decide si el menú cumple los requisitos nutricionales.
            </p>
          </div>

          {!mostrarObservaciones ? (
            <div className="flex flex-wrap gap-3">
              <Button
                variant="health"
                onClick={() => gestionarRevision("aprobado")}
                disabled={procesando}
              >
                {procesando ? "Procesando..." : "Aprobar menú"}
              </Button>

              <Button
                variant="outline"
                onClick={() => {
                  limpiarErrorValidacion();
                  setMostrarObservaciones(true);
                }}
                disabled={procesando}
              >
                Rechazar menú
              </Button>
            </div>
          ) : (
            <div className="space-y-4">
              <div>
                <label
                  htmlFor="observaciones-rechazo"
                  className="mb-2 block text-sm font-medium text-content"
                >
                  Motivo del rechazo
                </label>

                <textarea
                  id="observaciones-rechazo"
                  value={observaciones}
                  onChange={(e) => {
                    setObservaciones(e.target.value);
                    setErrorObservaciones("");
                  }}
                  rows={4}
                  required
                  placeholder="Explica qué debe corregir el nutricionista..."
                  className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-content outline-none focus:ring-2 focus:ring-health"
                />

                {errorObservaciones && (
                  <p className="mt-1 text-sm text-red-600">
                    {errorObservaciones}
                  </p>
                )}

                {errorValidacion && (
                  <ApiError mensaje={errorValidacion.mensaje} />
                )}
              </div>

              <div className="flex flex-wrap gap-3">
                <Button
                  variant="outline"
                  disabled={procesando}
                  onClick={() => {
                    setMostrarObservaciones(false);
                    setObservaciones("");
                    setErrorObservaciones("");
                    limpiarErrorValidacion();
                  }}
                >
                  Cancelar
                </Button>

                <Button
                  onClick={() => gestionarRevision("rechazado")}
                  disabled={procesando}
                >
                  {procesando ? "Procesando..." : "Confirmar rechazo"}
                </Button>
              </div>
            </div>
          )}
        </Card>
      )}

      <ConfirmModal
        abierto={mostrarConfirmacionRevision}
        titulo="Enviar menú a revisión"
        mensaje={
          errorRevision?.mensaje ||
          `¿Estás segura de que deseas enviar el menú "${menu.nombre_menu}" a revisión? El menú pasará al estado pendiente y quedará a la espera de la evaluación del jefe de nutrición.`
        }
        textoConfirmar="Sí, enviar a revisión"
        textoCancelar="Cancelar"
        cargando={enviandoRevision}
        onConfirmar={gestionarEnvioRevision}
        onCancelar={() => {
          if (!enviandoRevision) {
            setMostrarConfirmacionRevision(false);
            limpiarErrorRevision();
          }
        }}
      />

      <ConfirmModal
        abierto={mostrarConfirmacionEliminar}
        titulo="Eliminar menú"
        mensaje={
          errorEliminar?.mensaje ||
          `¿Estás segura de que deseas eliminar el menú "${menu.nombre_menu}"? Esta acción no se puede deshacer.`
        }
        textoConfirmar="Sí, eliminar"
        textoCancelar="Cancelar"
        cargando={eliminando}
        peligro={true}
        onConfirmar={gestionarEliminacion}
        onCancelar={() => {
          if (!eliminando) {
            setMostrarConfirmacionEliminar(false);
            limpiarErrorEliminar();
          }
        }}
      />

    </section>
  );
};
