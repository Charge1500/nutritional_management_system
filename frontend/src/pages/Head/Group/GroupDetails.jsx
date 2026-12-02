import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";

import {
  obtenerGrupoPorId,
  eliminarGrupoNutricional,
} from "../../../services/nutritionalGroupService";
import { Card } from "../../../components/Card";
import { ConfirmModal } from "../../../components/ConfirmModal";

export const GroupDetails = () => {
  const { id } = useParams();
  const navigate = useNavigate();

  // Estado para guardar el grupo recibido del backend.
  const [grupo, setGrupo] = useState(null);

  // Estado para controlar la carga.
  const [cargando, setCargando] = useState(true);

  // Estado para guardar posibles errores.
  const [error, setError] = useState(null);

  // Controlar la petición de eliminación.
  const [eliminando, setEliminando] = useState(false);

  // Error específico al eliminar.
  const [errorEliminar, setErrorEliminar] = useState(null);

  // Controlar la visibilidad del modal de confirmación.
  const [mostrarConfirmacion, setMostrarConfirmacion] = useState(false);

  useEffect(() => {
    const cargarGrupo = async () => {
      try {
        setCargando(true);
        setError(null);

        const datos = await obtenerGrupoPorId(id);

        setGrupo(datos);
      } catch (error) {
        console.error("Error al obtener el grupo:", error);

        setError(
          error.response?.data?.mensaje ||
            "No se pudo cargar el grupo nutricional."
        );
      } finally {
        setCargando(false);
      }
    };

    cargarGrupo();
  }, [id]);

  // Los alimentos vienen incluidos en la respuesta del grupo.
  const alimentos = grupo?.alimentos ?? [];

  const handleEliminarGrupo = async () => {
    // No permitir eliminar si tiene alimentos.
    if (alimentos.length > 0 || eliminando) {
      return;
    }

    try {
      setEliminando(true);
      setErrorEliminar(null);

      await eliminarGrupoNutricional(grupo.id_grupo_nutricional);

      // Regresar al listado y solicitar su actualización.
      navigate("/jefe/grupos", {
        state: { actualizar: true },
      });
    } catch (error) {
      console.error("Error al eliminar el grupo:", error);

      const codigo = error.response?.data?.codigo;
      const mensaje = error.response?.data?.mensaje;

      if (codigo === "GRUPO_CON_ALIMENTOS") {
        setErrorEliminar(
          "No se puede eliminar este grupo porque tiene alimentos asociados."
        );
      } else {
        setErrorEliminar(
          mensaje || "No se pudo eliminar el grupo nutricional."
        );
      }
    } finally {
      setEliminando(false);
      setMostrarConfirmacion(false); // Cierra el modal.
    }
  };

  // Mientras esperamos la respuesta, mostramos la carga.
  if (cargando) {
    return (
      <Card className="p-8 text-center">
        <p className="text-content-muted">Cargando grupo nutricional...</p>
      </Card>
    );
  }

  // Si ocurrió un error en la petición.
  if (error) {
    return (
      <Card className="p-6 text-center">
        <h2 className="font-semibold text-content">{error}</h2>

        <button
          onClick={() => navigate("/jefe/grupos")}
          className="mt-4 text-sm font-medium text-health-600 hover:underline"
        >
          Volver a los grupos
        </button>
      </Card>
    );
  }

  // Si el backend no encontró el grupo.
  if (!grupo) {
    return (
      <Card className="p-6 text-center">
        <h2 className="font-semibold text-content">Grupo no encontrado</h2>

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
        onClick={() => navigate("/jefe/grupos")}
        className="text-sm font-medium text-health-600 hover:underline"
      >
        ← Volver a grupos nutricionales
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
              <p className="text-sm text-content-muted">Alimentos asociados</p>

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

              {/* Ahora solo abre el modal de confirmación */}
              <button
                type="button"
                onClick={() => setMostrarConfirmacion(true)}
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

          {errorEliminar && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
            >
              {errorEliminar}
            </div>
          )}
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
                    navigate(`/nutricionista/alimentos/${alimento.id_alimento}`)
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

      {/* Modal de confirmación para eliminar */}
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