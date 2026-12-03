
import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";

import { AssignNutritionistsModal } from "../../components/Head/AssignNutritionistsModal";
import { DietNutritionists } from "../../components/Head/DietNutritionists";



import {
  obtenerDietaPorId,
  obtenerDietasAutorizadas,
  eliminarDieta,
  asignarNutricionistasADieta,
} from "../../services/dietService";

import { obtenerNutricionistas } from "../../services/userService";

import { Card } from "../../components/Card";
import { Button } from "../../components/Button";
import { useAuth } from "../../hooks/useAuth";
import { ConfirmModal } from "../../components/ConfirmModal";
import { ROLES } from "../../data/roles";


export const DietDetails = () => {
  const { user } = useAuth();
  const { id } = useParams();
  const navigate = useNavigate();

  // Datos de la dieta.
  const [dieta, setDieta] = useState(null);

  // Dietas autorizadas para el nutricionista.
  const [dietasAutorizadas, setDietasAutorizadas] = useState([]);

  // Estados de carga y error.
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");

  // Estados para eliminar la dieta.
  const [eliminando, setEliminando] = useState(false);
  const [errorEliminar, setErrorEliminar] = useState("");
  const [modalEliminarAbierto, setModalEliminarAbierto] = useState(false);

  // Estados para asignar nutricionistas.
  const [modalAsignacionAbierto, setModalAsignacionAbierto] = useState(false);
  const [nutricionistasDisponibles, setNutricionistasDisponibles] = useState([]);
 
  const [cargandoNutricionistas, setCargandoNutricionistas] = useState(false);
  const [guardandoAsignacion, setGuardandoAsignacion] = useState(false);
  const [errorAsignacion, setErrorAsignacion] = useState("");

  const esJefe = user?.rol === ROLES.JEFE;
  const esNutricionista = user?.rol === ROLES.NUTRICIONISTA;

  // Carga los datos de la dieta.
  useEffect(() => {
    let componenteActivo = true;

    const cargarDatos = async () => {
      try {
        const dietaObtenida = await obtenerDietaPorId(id);

        let autorizadas = [];

        // Solo consultamos las dietas autorizadas
        // cuando el usuario que entra es nutricionista.
        if (esNutricionista) {
          autorizadas = await obtenerDietasAutorizadas();
        }

        if (componenteActivo) {
          setDieta(dietaObtenida);
          setDietasAutorizadas(autorizadas);
          setError("");
        }
      } catch (error) {
        console.error("Error al cargar los detalles de la dieta:", error);

        if (componenteActivo) {
          const detalle = error.response?.data?.detail;
          const mensaje = error.response?.data?.mensaje;

          setError(
            (typeof mensaje === "string" && mensaje) ||
            (typeof detalle === "string" && detalle) ||
            "No fue posible cargar los detalles de la dieta."
          );
        }
      } finally {
        if (componenteActivo) {
          setCargando(false);
        }
      }
    };

    cargarDatos();

    // Evita actualizar el componente si se desmonta.
    return () => {
      componenteActivo = false;
    };
  }, [id, esNutricionista]);

  // Elimina la dieta.
  const handleEliminar = async () => {
    try {
      setErrorEliminar("");
      setEliminando(true);

      await eliminarDieta(dieta.id_dieta);

      setModalEliminarAbierto(false);

      // Regresamos al listado después de eliminar correctamente.
      navigate(-1);
    } catch (error) {
      console.error("Error al eliminar la dieta:", error);

      const detalle = error.response?.data?.detail;
      const mensaje = error.response?.data?.mensaje;

      setErrorEliminar(
        (typeof mensaje === "string" && mensaje) ||
        (typeof detalle === "string" && detalle) ||
        "No se pudo eliminar la dieta. Inténtalo nuevamente."
      );

      setModalEliminarAbierto(false);
    } finally {
      setEliminando(false);
    }
  };

  // Abre el modal y carga los nutricionistas disponibles.
  const abrirModalAsignacion = async () => {
    setModalAsignacionAbierto(true);
    setCargandoNutricionistas(true);
    setErrorAsignacion("");
    setNutricionistasDisponibles([]);

    try {
      const usuarios = await obtenerNutricionistas();
     

      // El endpoint devuelve nutricionistas y jefe.
      // Solo necesitamos los nutricionistas para asignarlos.
      const nutricionistas = usuarios.filter(
        (usuario) => usuario.rol === ROLES.NUTRICIONISTA
      );

      setNutricionistasDisponibles(nutricionistas);
    } catch (error) {
      console.error("Error al obtener nutricionistas:", error);

      const detalle = error.response?.data?.detail;
      const mensaje = error.response?.data?.mensaje;

      setErrorAsignacion(
        (typeof mensaje === "string" && mensaje) ||
        (typeof detalle === "string" && detalle) ||
        "No fue posible cargar la lista de nutricionistas."
      );
    } finally {
      setCargandoNutricionistas(false);
    }
  };

  // Guarda los nutricionistas seleccionados para la dieta.
  const handleConfirmarAsignacion = async (ids) => {
    try {
      setGuardandoAsignacion(true);
      setErrorAsignacion("");

      // Envía al backend la lista de IDs seleccionados.
      await asignarNutricionistasADieta(dieta.id_dieta, ids);

      // Consultamos nuevamente la dieta para obtener
      // la lista actualizada de nutricionistas asignados.
      const dietaActualizada = await obtenerDietaPorId(id);

      setDieta(dietaActualizada);

      // Cerramos el modal después de guardar correctamente.
      setModalAsignacionAbierto(false);
    } catch (error) {
      console.error("Error al asignar nutricionistas:", error);

      const detalle = error.response?.data?.detail;
      const mensaje = error.response?.data?.mensaje;

      setErrorAsignacion(
        (typeof mensaje === "string" && mensaje) ||
        (typeof detalle === "string" && detalle) ||
        "No fue posible guardar la asignación de nutricionistas."
      );
    } finally {
      setGuardandoAsignacion(false);
    }
  };

  // Comprobamos si la dieta está autorizada para el nutricionista.
  const dietaAutorizada = dietasAutorizadas.some(
    (d) => d.id_dieta === Number(id)
  );

  // Permisos de consulta.
  const puedeVerDieta =
    Boolean(dieta) &&
    (
      esJefe ||
      (
        esNutricionista &&
        dieta.estado === "guardado" &&
        dietaAutorizada
      )
    );

  // Los grupos y restricciones vienen en el detalle de la dieta.
  const grupos = dieta?.grupos ?? [];
  const restricciones = dieta?.restricciones ?? [];

  // Formateamos la fecha de creación.
  const fechaCreacion = dieta?.fecha_creacion
    ? new Date(dieta.fecha_creacion).toLocaleDateString("es", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      })
    : "No disponible";

  // Estado de carga.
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

  // Estado de error.
  if (error) {
    return (
      <section className="mx-auto max-w-3xl">
        <Card className="space-y-4 py-10 text-center">
          <h1 className="text-xl font-bold text-content">
            Error al cargar la dieta
          </h1>

          <p className="text-sm text-content-muted">
            {error}
          </p>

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

  // Dieta inexistente o usuario sin permisos.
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

        {esJefe && (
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

            <button
              type="button"
              onClick={() => {
                setErrorEliminar("");
                setModalEliminarAbierto(true);
              }}
              disabled={eliminando}
              className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Eliminar dieta
            </button>
          </div>
        )}
      </div>

      {/* Error devuelto por el backend al intentar eliminar. */}
      {errorEliminar && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700"
        >
          {errorEliminar}
        </div>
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
            className={`rounded-full px-3 py-1 text-xs font-medium ${
              dieta.estado === "guardado"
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
            <p className="text-sm text-content-muted">
              Id
            </p>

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
              {fechaCreacion}
            </p>
          </div>
        </div>
      </Card>

      {/* Nutricionistas asignados. Solo visible para el jefe. */}
      {esJefe && (
        <DietNutritionists
          nutricionistas={dieta.nutricionistas ?? []}
          esJefe={esJefe}
          onAsignar={abrirModalAsignacion}
        />
      )}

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

      {/* Restricciones alimentarias. */}
      <Card className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold text-content">
            Restricciones alimentarias
          </h2>

          <p className="mt-1 text-sm text-content-muted">
            Cantidades mínimas y máximas definidas para los alimentos.
          </p>
        </div>

        {restricciones.length === 0 ? (
          <p className="text-sm text-content-muted">
            No hay restricciones alimentarias registradas.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-gray-200 text-content-muted">
                  <th className="px-4 py-3 font-medium">
                    Alimento
                  </th>

                  <th className="px-4 py-3 font-medium">
                    Cantidad mínima
                  </th>

                  <th className="px-4 py-3 font-medium">
                    Cantidad máxima
                  </th>

                  <th className="px-4 py-3 font-medium">
                    Acciones
                  </th>
                </tr>
              </thead>

              <tbody>
                {restricciones.map((restriccion) => (
                  <tr
                    key={`${dieta.id_dieta}-${restriccion.alimento?.id_alimento}`}
                    className="border-b border-gray-100 last:border-0"
                  >
                    <td className="px-4 py-3 font-medium text-content">
                      {restriccion.alimento?.nombre_alimento ?? "—"}
                    </td>

                    <td className="px-4 py-3 text-content">
                      {restriccion.cantidad_minima ?? "—"}{" "}
                      {restriccion.unidad_medida}
                    </td>

                    <td className="px-4 py-3 text-content">
                      {restriccion.cantidad_maxima ?? "—"}{" "}
                      {restriccion.unidad_medida}
                    </td>

                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() =>
                          navigate(
                            `/nutricionista/alimentos/${restriccion.alimento?.id_alimento}`
                          )
                        }
                        className="whitespace-nowrap text-xs font-medium text-health-600 hover:text-health-700 hover:underline"
                      >
                        Ver detalles →
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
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

      {/* Modal para asignar nutricionistas. Solo se renderiza una vez. */}
      {esJefe && (
        <AssignNutritionistsModal
          abierto={modalAsignacionAbierto}
          nutricionistas={nutricionistasDisponibles}
          asignados={dieta.nutricionistas ?? []}
          cargando={cargandoNutricionistas}
          guardando={guardandoAsignacion}
          error={errorAsignacion}
          onCancelar={() => {
            setErrorAsignacion("");
            setModalAsignacionAbierto(false);
          }}
          onConfirmar={handleConfirmarAsignacion}
        />
      )}

      {/* Modal para confirmar la eliminación. */}
      <ConfirmModal
        abierto={modalEliminarAbierto}
        titulo="Eliminar dieta"
        mensaje={`¿Estás segura de que deseas eliminar la dieta "${dieta.nombre_dieta}"? Esta acción no se puede deshacer.`}
        textoConfirmar="Eliminar dieta"
        textoCancelar="Cancelar"
        cargando={eliminando}
        peligro={true}
        onConfirmar={handleEliminar}
        onCancelar={() => setModalEliminarAbierto(false)}
      />
    </section>
  );
};
