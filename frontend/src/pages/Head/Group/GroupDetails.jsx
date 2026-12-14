
import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";

import {
  obtenerGrupoPorId,
  eliminarGrupoNutricional,
} from "../../../services/nutritionalGroupService";

import { useApiError } from "../../../hooks/useApiError";

import { Card } from "../../../components/Card";
import { ConfirmModal } from "../../../components/ConfirmModal";
import ApiError from "../../../components/ApiError";

export const GroupDetails = () => {
  const { id } = useParams();
  const navigate = useNavigate();

  const [grupo, setGrupo] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [eliminando, setEliminando] = useState(false);
  const [mostrarConfirmacion, setMostrarConfirmacion] = useState(false);

  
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

  // Permite volver a solicitar los datos.
  const [intentoCarga, setIntentoCarga] = useState(0);

  // Obtener grupo.
  useEffect(() => {
    let componenteActivo = true;

    const cargarGrupo = async () => {
      try {
        setCargando(true);
        limpiarErrorCarga();

        const datos = await obtenerGrupoPorId(id);

        if (componenteActivo) {
          setGrupo(datos);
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

    cargarGrupo();

    return () => {
      componenteActivo = false;
    };
  }, [id, intentoCarga, manejarErrorCarga, limpiarErrorCarga]);

  // Los alimentos vienen incluidos en la respuesta del grupo.
  const alimentos = grupo?.alimentos ?? [];

 
  const handleEliminarGrupo = async () => {
    if (alimentos.length > 0 || eliminando) {
      return;
    }

    try {
      setEliminando(true);
      limpiarErrorEliminar();

      await eliminarGrupoNutricional(grupo.id_grupo_nutricional);

      navigate("/jefe/grupos", {
        state: { actualizar: true },
      });
    } catch (err) {
      const resultado = manejarErrorEliminar(err);

      if (resultado.tipo === "cancelacion") {
        return;
      }
    } finally {
      setEliminando(false);
      setMostrarConfirmacion(false);
    }
  };

  // Estado de carga.
  if (cargando) {
    return (
      <Card className="p-8 text-center">
        <p className="text-content-muted">
          Cargando grupo nutricional...
        </p>
      </Card>
    );
  }

  // Error al obtener el grupo.
  if (errorCarga) {
    return (
      <Card className="space-y-4 p-6 text-center">
        <ApiError
          mensaje={errorCarga.mensaje}
          onRetry={() => setIntentoCarga((actual) => actual + 1)}
        />

        <button
          onClick={() => navigate("/jefe/grupos")}
          className="text-sm font-medium text-health-600 hover:underline"
        >
          Volver a los grupos
        </button>
      </Card>
    );
  }

  // Grupo no encontrado.
  if (!grupo) {
    return (
      <Card className="p-6 text-center">
        <h2 className="font-semibold text-content">
          Grupo no encontrado
        </h2>

        <button
          onClick={() => navigate("/jefe/grupos")}
          className="mt-4 text-sm font-medium text-health-600 hover:underline"
        >
          Volver a los grupos
        </button>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Navegación */}
      <button
        onClick={() => navigate(-1)}
        className="text-sm font-medium text-health-600 hover:underline"
      >
        ← Regresar
      </button>

      {/* Información del grupo */}
      <Card className="space-y-5 p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="text-sm font-medium text-health-600">
              Grupo nutricional
            </p>

            <h1 className="mt-1 text-2xl font-bold text-content">
              {grupo.nombre_grupo}
            </h1>

            <p className="mt-2 text-sm text-content-muted">
              {grupo.descripcion || "Sin descripción disponible."}
            </p>
          </div>

          <span
            className={`w-fit rounded-full px-3 py-1 text-xs font-medium ${
              grupo.estado === "guardado"
                ? "bg-green-100 text-green-700"
                : "bg-amber-100 text-amber-700"
            }`}
          >
            {grupo.estado === "guardado" ? "Guardado" : "Borrador"}
          </span>
        </div>

        <div className="flex flex-col gap-4 border-t border-border pt-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-sm text-content-muted">
                Alimentos asociados
              </p>

              <p className="text-2xl font-bold text-content">
                {alimentos.length}
              </p>
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() =>
                  navigate(
                    `/jefe/grupos/nuevo?id=${grupo.id_grupo_nutricional}`
                  )
                }
                disabled={alimentos.length > 0}
                className="rounded-lg bg-health-500 px-4 py-2 text-sm font-medium text-white transition hover:bg-health-600 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Editar grupo
              </button>

              <button
                type="button"
                onClick={() => {
                  limpiarErrorEliminar();
                  setMostrarConfirmacion(true);
                }}
                disabled={alimentos.length > 0 || eliminando}
                className="rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-sm font-medium text-red-700 transition hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-40"
              >
                {eliminando ? "Eliminando..." : "Eliminar grupo"}
              </button>
            </div>
          </div>

          {alimentos.length > 0 && (
            <p className="text-xs text-content-muted">
              No puedes editar ni eliminar este grupo porque tiene alimentos
              asociados.
            </p>
          )}

          {/* Error específico de la eliminación */}
          <ApiError mensaje={errorEliminar?.mensaje} />
        </div>
      </Card>

      {/* Alimentos asociados */}
      <section className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold text-content">
            Alimentos del grupo
          </h2>

          <p className="text-sm text-content-muted">
            Listado de alimentos que pertenecen a {grupo.nombre_grupo}.
          </p>
        </div>

        {alimentos.length > 0 ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {alimentos.map((alimento) => (
              <Card key={alimento.id_alimento} className="space-y-3 p-4">
                <div>
                  <h3 className="font-semibold text-content">
                    {alimento.nombre_alimento}
                  </h3>

                  <p className="mt-1 text-sm text-content-muted">
                    {alimento.tipo_alimento}
                  </p>
                </div>

                <div className="space-y-1 border-t border-border pt-3 text-sm">
                  <p className="text-content-muted">
                    Preparación:{" "}
                    <span className="text-content">
                      {alimento.tipo_preparacion || "No especificada"}
                    </span>
                  </p>

                  <p className="text-content-muted">
                    Nivel calórico:{" "}
                    <span className="text-content">
                      {alimento.nivel_calorico || "No especificado"}
                    </span>
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    navigate(
                      `/nutricionista/alimentos/${alimento.id_alimento}`
                    )
                  }
                  className="text-sm font-medium text-health-600 hover:underline"
                >
                  Ver alimento →
                </button>
              </Card>
            ))}
          </div>
        ) : (
          <Card className="p-8 text-center">
            <h3 className="font-semibold text-content">
              Este grupo no tiene alimentos asociados
            </h3>

            <p className="mt-2 text-sm text-content-muted">
              Puedes modificar la información del grupo.
            </p>
          </Card>
        )}
      </section>

      {/* Modal de confirmación */}
      <ConfirmModal
        abierto={mostrarConfirmacion}
        titulo="Eliminar grupo nutricional"
        mensaje={`¿Seguro que deseas eliminar el grupo "${grupo.nombre_grupo}"? Esta acción no se puede deshacer.`}
        textoConfirmar="Eliminar"
        peligro
        cargando={eliminando}
        onConfirmar={handleEliminarGrupo}
        onCancelar={() => setMostrarConfirmacion(false)}
      />
    </div>
  );
};
