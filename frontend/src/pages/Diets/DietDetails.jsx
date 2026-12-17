
import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";


import { AssignNutritionistsModal } from "../../components/Head/AssignNutritionistsModal";
import { DietNutritionists } from "../../components/diets/DietNutritionists";

import {
  obtenerDietaPorId,
  obtenerDietasAutorizadas,
  eliminarDieta,
  asignarNutricionistasADieta,
  obtenerPacientesDeDieta,
  obtenerDisponibilidadCalorica,
} from "../../services/dietService";

import { obtenerNutricionistas } from "../../services/userService";

import { Card } from "../../components/Card";
import { Button } from "../../components/Button";
import { ConfirmModal } from "../../components/ConfirmModal";
import ApiError from "../../components/ApiError";

import { useAuth } from "../../hooks/useAuth";
import { useApiError } from "../../hooks/useApiError";

import { ROLES } from "../../data/roles";
import { formatearFecha } from "../../utils/dateUtils";
import { DietPatients } from "../../components/diets/DietPatients";
import { DietCaloricAvailability } from "../../components/diets/DietCaloricAvailability";

export const DietDetails = () => {
  const { user } = useAuth();
  const { id } = useParams();
  const navigate = useNavigate();

  const esJefe = user?.rol === ROLES.JEFE;
  const esNutricionista = user?.rol === ROLES.NUTRICIONISTA;
  const esAdmin = user?.rol === ROLES.ADMIN;

  // Datos de la dieta.
  const [dieta, setDieta] = useState(null);
  const [dietasAutorizadas, setDietasAutorizadas] = useState([]);

  // Estados de carga.
  const [cargando, setCargando] = useState(true);
  const [intentoCarga, setIntentoCarga] = useState(0);

  // Estados para eliminar la dieta.
  const [eliminando, setEliminando] = useState(false);
  const [modalEliminarAbierto, setModalEliminarAbierto] = useState(false);

  // Estados para asignar nutricionistas.
  const [modalAsignacionAbierto, setModalAsignacionAbierto] = useState(false);
  const [nutricionistasDisponibles, setNutricionistasDisponibles] = useState([]);
  const [cargandoNutricionistas, setCargandoNutricionistas] = useState(false);
  const [guardandoAsignacion, setGuardandoAsignacion] = useState(false);

  // Pacientes asociados a la dieta.
  const [pacientes, setPacientes] = useState([]);
  const [cargandoPacientes, setCargandoPacientes] = useState(true);

  // Disponibilidad calórica de los menús aprobados de la dieta.
  const [disponibilidadCalorica, setDisponibilidadCalorica] = useState(null);
  const [cargandoDisponibilidad, setCargandoDisponibilidad] = useState(false);

  // Manejo independiente de errores por operación.
  const {
    error: errorCarga,
    manejarError: manejarErrorCarga,
    limpiarErrores: limpiarErrorCarga,
  } = useApiError();

  const {
    error: errorEliminacion,
    manejarError: manejarErrorEliminacion,
    limpiarErrores: limpiarErrorEliminacion,
  } = useApiError();

  const {
    error: errorNutricionistas,
    manejarError: manejarErrorNutricionistas,
    limpiarErrores: limpiarErrorNutricionistas,
  } = useApiError();

  const {
    error: errorAsignacion,
    manejarError: manejarErrorAsignacion,
    limpiarErrores: limpiarErrorAsignacion,
  } = useApiError();

  const {
    error: errorPacientes,
    manejarError: manejarErrorPacientes,
    limpiarErrores: limpiarErrorPacientes,
  } = useApiError();

  const {
    error: errorDisponibilidad,
    manejarError: manejarErrorDisponibilidad,
    limpiarErrores: limpiarErrorDisponibilidad,
  } = useApiError();

  // Carga la dieta y, cuando corresponde, las dietas autorizadas.
  useEffect(() => {
    let componenteActivo = true;

    const cargarDatos = async () => {
      try {
        limpiarErrorCarga();

        const dietaObtenida = await obtenerDietaPorId(id);

        let autorizadas = [];

        if (esNutricionista) {
          autorizadas = await obtenerDietasAutorizadas();
        }

        if (!componenteActivo) return;

        setDieta(dietaObtenida);
        setDietasAutorizadas(autorizadas);
      } catch (err) {
        if (!componenteActivo) return;

        manejarErrorCarga(err);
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
    id,
    esNutricionista,
    intentoCarga,
    manejarErrorCarga,
    limpiarErrorCarga,
  ]);
  // Carga los pacientes asociados a la dieta.
  useEffect(() => {
    let componenteActivo = true;

    const cargarPacientes = async () => {
      try {
        setCargandoPacientes(true);
        limpiarErrorPacientes();

        const datos = await obtenerPacientesDeDieta(id);

        if (componenteActivo) {
          setPacientes(datos);
        }
      } catch (err) {
        if (!componenteActivo) return;

        manejarErrorPacientes(err);
      } finally {
        if (componenteActivo) {
          setCargandoPacientes(false);
        }
      }
    };

    if (id && (esJefe || esNutricionista)) {
      cargarPacientes();
    }

    return () => {
      componenteActivo = false;
    };
  }, [
    id,
    esJefe,
    esNutricionista,
    manejarErrorPacientes,
    limpiarErrorPacientes,
  ]);
  // Comprueba si la dieta está autorizada para el nutricionista.
  const dietaAutorizada = dietasAutorizadas.some(
    (d) => Number(d.id_dieta) === Number(id)
  );

  const puedeVerDieta =
    Boolean(dieta) &&
    (
      esJefe ||
      esAdmin ||
      (
        esNutricionista &&
        dieta.estado === "guardado" &&
        dietaAutorizada
      )
    );

  // Carga la disponibilidad calórica solo cuando el usuario puede ver la dieta.
  useEffect(() => {
    let componenteActivo = true;

    const cargarDisponibilidad = async () => {
      try {
        setCargandoDisponibilidad(true);
        limpiarErrorDisponibilidad();

        const datos = await obtenerDisponibilidadCalorica(id);

        if (componenteActivo) {
          setDisponibilidadCalorica(datos);
        }
      } catch (err) {
        if (!componenteActivo) return;

        setDisponibilidadCalorica(null);
        manejarErrorDisponibilidad(err);
      } finally {
        if (componenteActivo) {
          setCargandoDisponibilidad(false);
        }
      }
    };

    if (id && puedeVerDieta) {
      cargarDisponibilidad();
    }
    return () => {
      componenteActivo = false;
    };
  }, [
    id,
    puedeVerDieta,
    manejarErrorDisponibilidad,
    limpiarErrorDisponibilidad,
  ]);

  // Elimina la dieta y regresa al listado.
  const handleEliminar = async () => {
    try {
      limpiarErrorEliminacion();
      setEliminando(true);

      await eliminarDieta(dieta.id_dieta);

      setModalEliminarAbierto(false);
      navigate(-1);
    } catch (err) {
      manejarErrorEliminacion(err);
    } finally {
      setEliminando(false);
    }
  };

  // Carga los nutricionistas disponibles para la asignación.
  const abrirModalAsignacion = async () => {
    setModalAsignacionAbierto(true);
    setCargandoNutricionistas(true);

    limpiarErrorNutricionistas();
    limpiarErrorAsignacion();
    setNutricionistasDisponibles([]);

    try {
      const usuarios = await obtenerNutricionistas();

      const nutricionistas = usuarios.filter(
        (usuario) => usuario.rol === ROLES.NUTRICIONISTA
      );

      setNutricionistasDisponibles(nutricionistas);
    } catch (err) {
      manejarErrorNutricionistas(err);
    } finally {
      setCargandoNutricionistas(false);
    }
  };

  // Guarda la asignación y actualiza los datos de la dieta.
  const handleConfirmarAsignacion = async (ids) => {
    try {
      setGuardandoAsignacion(true);
      limpiarErrorAsignacion();

      await asignarNutricionistasADieta(dieta.id_dieta, ids);

      const dietaActualizada = await obtenerDietaPorId(id);

      setDieta(dietaActualizada);
      setModalAsignacionAbierto(false);
    } catch (err) {
      manejarErrorAsignacion(err);
    } finally {
      setGuardandoAsignacion(false);
    }
  };

  const puedeGestionar = esJefe &&
    !cargandoPacientes &&
    !errorPacientes &&
    pacientes.length === 0;
  const grupos = dieta?.grupos ?? [];
  const restricciones = dieta?.restricciones ?? [];


  const obtenerTipoRestriccion = (restriccion) => {
    const minima = Number(restriccion.cantidad_minima);
    const maxima = Number(restriccion.cantidad_maxima);

    if (minima === 1 && maxima === 1) {
      return {
        nombre: "Obligatorio",
        descripcion: "Debe estar presente en el menú.",
        estilo: "bg-green-50 text-green-700",
      };
    }

    if (minima === 0 && maxima === 0) {
      return {
        nombre: "Prohibido",
        descripcion: "No puede aparecer en el menú.",
        estilo: "bg-red-50 text-red-700",
      };
    }

    return {
      nombre: "No especificado",
      descripcion: `Puede o no parecer`,
      estilo: "bg-amber-50 text-amber-700",
    };
  };

  if (cargando) {
    return (
      <section className="mx-auto max-w-3xl">
        <Card className="py-10 text-center">
          <p className="text-sm text-content-muted">
            Cargando detalles de la dieta...
          </p>
        </Card>
      </section>
    );
  }

  // Permite reintentar si falla la consulta de la dieta.
  if (errorCarga) {
    return (
      <section className="mx-auto max-w-3xl">
        <Card className="space-y-4 py-10 text-center">
          <h1 className="text-xl font-bold text-content">
            No se pudieron cargar los detalles de la dieta
          </h1>

          <ApiError
            mensaje={errorCarga.mensaje}
            onRetry={() => setIntentoCarga((actual) => actual + 1)}
          />

          <Button
            variant="outline"
            onClick={() => navigate(-1)}
          >
            Volver
          </Button>
        </Card>
      </section>
    );
  }

  // Dieta inexistente o usuario sin permisos de consulta.
  if (!puedeVerDieta) {
    return (
      <section className="mx-auto max-w-3xl">
        <Card className="py-10 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-slate-100">
            <span
              className="text-2xl text-slate-500"
              aria-hidden="true"
            >
              !
            </span>
          </div>

          <h1 className="mt-4 text-xl font-bold text-content">
            Dieta no disponible
          </h1>

          <p className="mx-auto mt-2 max-w-md text-sm text-content-muted">
            Esta dieta no está disponible para tu consulta.
            Puede que todavía esté en borrador o que no esté
            asignada a tu perfil.
          </p>

          <div className="mt-6">
            <Button
              variant="outline"
              onClick={() => navigate(-1)}
            >
              Volver
            </Button>
          </div>
        </Card>
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-7xl space-y-8">

      {/* Navegación y acciones principales. */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Button
          variant="ghost"
          onClick={() => navigate(-1)}
          className="gap-2 px-3 py-2"
        >
          <span aria-hidden="true">←</span>
          Volver
        </Button>

        {puedeGestionar && (
          <div className="flex flex-wrap gap-3">
            <Button
              variant="health"
              onClick={() =>
                navigate(`/jefe/dietas/nueva?id=${dieta.id_dieta}`)
              }
              className="gap-2"
            >
              Editar dieta
            </Button>

            <Button
              onClick={handleEliminar}
              variant="food"
              disabled={eliminando}
            >
              Eliminar dieta
            </Button>
          </div>
        )}
      </div>

      {errorEliminacion && (
        <ApiError mensaje={errorEliminacion.mensaje} />
      )}

      {/* Encabezado. */}
      <header className="space-y-3">
        <p className="text-sm font-medium text-health-500">
          DETALLES DE LA DIETA
        </p>

        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-bold tracking-tight text-content sm:text-3xl">
            {dieta.nombre_dieta}
          </h1>

          <span
            className={`rounded-full px-3 py-1 text-xs font-medium ${dieta.estado === "guardado"
              ? "bg-green-100 text-green-700"
              : "bg-slate-100 text-slate-700"
              }`}
          >
            {dieta.estado === "guardado" ? "Guardado" : "Borrador"}
          </span>
        </div>

        <p className="text-sm text-content-muted">
          Consulta la información y las restricciones de esta dieta.
        </p>
      </header>

      {/* Información general. */}
      <Card className="space-y-5">
        <div>
          <h2 className="text-lg font-semibold text-content">
            Información general
          </h2>

          <p className="mt-1 text-sm text-content-muted">
            Datos principales de la dieta.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <div>
            <p className="text-sm text-content-muted">Id</p>
            <p className="mt-1 font-medium text-content">
              {dieta.id_dieta}
            </p>
          </div>

          <div>
            <p className="text-sm text-content-muted">
              Programa de atención
            </p>
            <p className="mt-1 font-medium text-content">
              {dieta.programa || "No especificado"}
            </p>
          </div>

          <div>
            <p className="text-sm text-content-muted">
              Fecha de creación
            </p>
            <p className="mt-1 font-medium text-content">
              {formatearFecha(dieta.fecha_creacion)}
            </p>
          </div>
        </div>
      </Card>

      {/* Nutricionistas asignados. */}
      {esJefe && (
        <DietNutritionists
          nutricionistas={dieta.nutricionistas ?? []}
          esJefe={esJefe}
          onAsignar={abrirModalAsignacion}
        />
      )}

      {!esAdmin && (
        <DietPatients
          pacientes={pacientes}
          cargando={cargandoPacientes}
          error={errorPacientes?.mensaje || ""}
        />
      )}

      {/* Disponibilidad calórica de los menús aprobados. */}
      <DietCaloricAvailability
        disponibilidad={disponibilidadCalorica}
        cargando={cargandoDisponibilidad}
        error={errorDisponibilidad?.mensaje || ""}
      />

      {/* Grupos nutricionales. */}
      <Card className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold text-content">
            Grupos nutricionales
          </h2>

          <p className="mt-1 text-sm text-content-muted">
            Grupos que debe cubrir esta dieta.
          </p>
        </div>

        {grupos.length === 0 ? (
          <p className="text-sm text-content-muted">
            No hay grupos nutricionales asociados a esta dieta.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {grupos.map((grupo) => (
              <div
                key={grupo.id_grupo_nutricional}
                className="space-y-3 rounded-lg border border-gray-200 p-4"
              >
                <div>
                  <h3 className="font-medium text-content">
                    {grupo.nombre_grupo}
                  </h3>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    navigate(
                      `/nutricionista/grupos/${grupo.id_grupo_nutricional}`
                    )
                  }
                  className="text-xs font-medium text-health-600 hover:text-health-700 hover:underline"
                >
                  Ver detalles →
                </button>
              </div>
            ))}
          </div>
        )}
      </Card>


      {/* Restricciones alimentarias */}
      <Card className="space-y-5">
        <div>
          <h2 className="text-lg font-semibold text-content">
            Restricciones alimentarias
          </h2>

          <p className="mt-1 text-sm text-content-muted">
            Alimentos que deben estar presentes o que no pueden aparecer
            en los menús de esta dieta.
          </p>
        </div>

        {restricciones.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border bg-background px-4 py-8 text-center">
            <p className="font-medium text-content">
              No hay restricciones alimentarias
            </p>

            <p className="mt-1 text-sm text-content-muted">
              Esta dieta no tiene alimentos obligatorios ni prohibidos.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {restricciones.map((restriccion) => {
              const tipo = obtenerTipoRestriccion(restriccion);

              const idAlimento =
                restriccion.id_alimento ??
                restriccion.alimento?.id_alimento;

              return (
                <div
                  key={idAlimento}
                  className="flex flex-col gap-3 rounded-xl border border-border bg-surface p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-food-50 text-food-700">
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.8"
                        className="h-5 w-5"
                        aria-hidden="true"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          d="M4 12h16M12 4v16"
                        />
                      </svg>
                    </div>

                    <div className="min-w-0">
                      <p className="font-medium text-content">
                        {restriccion.alimento?.nombre_alimento ??
                          `Alimento ${idAlimento}`}
                      </p>

                      <p className="mt-1 text-xs text-content-muted">
                        {tipo.descripcion}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-3 sm:justify-end">
                    <span
                      className={`inline-flex w-fit rounded-full px-3 py-1.5 text-xs font-semibold ${tipo.estilo}`}
                    >
                      {tipo.nombre}
                    </span>

                    {idAlimento && (
                      <button
                        type="button"
                        onClick={() =>
                          navigate(
                            `/nutricionista/alimentos/${idAlimento}`
                          )
                        }
                        className="whitespace-nowrap text-xs font-medium text-health-600 hover:text-health-700 hover:underline"
                      >
                        Ver alimento →
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>


      {/* Acción para diseñar un menú. */}
      {esNutricionista && (
        <Card className="overflow-hidden border border-health-100 bg-gradient-to-br from-health-50/70 to-white shadow-sm">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white text-health-600 shadow-sm">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  className="h-6 w-6"
                  aria-hidden="true"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M8 4h8m-9 4h10m-10 4h10m-10 4h6M5 2h14a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1Z"
                  />
                </svg>
              </div>

              <div className="max-w-2xl">
                <h2 className="text-lg font-bold text-content">
                  Diseña un menú para esta dieta
                </h2>

                <p className="mt-2 text-sm leading-6 text-content-muted">
                  Utiliza los requisitos nutricionales, los grupos
                  alimentarios y las restricciones definidos en esta
                  dieta para crear una propuesta de menú adaptada
                  a sus necesidades.
                </p>
              </div>
            </div>

            <div className="shrink-0">
              <Button
                variant="health"
                onClick={() =>
                  navigate(
                    `/nutricionista/menus/nuevo?id_dieta=${dieta.id_dieta}`
                  )
                }
                className="w-full gap-2 sm:w-auto"
              >
                Diseñar menú
                <span aria-hidden="true">→</span>
              </Button>
            </div>
          </div>
        </Card>
      )}

      {/* Asignación de nutricionistas. */}
      {esJefe && (
        <AssignNutritionistsModal
          abierto={modalAsignacionAbierto}
          nutricionistas={nutricionistasDisponibles}
          asignados={dieta.nutricionistas ?? []}
          cargando={cargandoNutricionistas}
          guardando={guardandoAsignacion}
          error={
            errorNutricionistas?.mensaje ||
            errorAsignacion?.mensaje ||
            ""
          }
          onCancelar={() => {
            limpiarErrorNutricionistas();
            limpiarErrorAsignacion();
            setModalAsignacionAbierto(false);
          }}
          onConfirmar={handleConfirmarAsignacion}
        />
      )}

      {/* Confirmación de eliminación. */}
      <ConfirmModal
        abierto={modalEliminarAbierto}
        titulo="Eliminar dieta"
        mensaje={`¿Estás segura de que deseas eliminar la dieta "${dieta.nombre_dieta}"? Esta acción no se puede deshacer.`}
        textoConfirmar="Eliminar dieta"
        textoCancelar="Cancelar"
        cargando={eliminando}
        peligro={true}
        onConfirmar={handleEliminar}
        onCancelar={() => {
          limpiarErrorEliminacion();
          setModalEliminarAbierto(false);
        }}
      />
    </section>
  );
};
