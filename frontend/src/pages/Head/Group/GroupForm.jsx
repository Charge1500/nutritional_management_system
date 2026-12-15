
import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";

import {
  obtenerGrupoPorId,
  crearGrupoNutricional,
  actualizarGrupoNutricional,
} from "../../../services/nutritionalGroupService";

import { useApiError } from "../../../hooks/useApiError";

import { Input } from "../../../components/Input";
import { Button } from "../../../components/Button";
import { Card } from "../../../components/Card";
import ApiError from "../../../components/ApiError";
import FieldError from "../../../components/FieldError";

const FORMULARIO_INICIAL = {
  nombre_grupo: "",
  descripcion: "",
};

const ESTADOS_GRUPO = {
  BORRADOR: "borrador",
  GUARDADO: "guardado",
};

export const GroupForm = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const idGrupo = searchParams.get("id");
  const modoEdicion = idGrupo !== null;

  const [grupoEditar, setGrupoEditar] = useState(null);
  const [formData, setFormData] = useState(FORMULARIO_INICIAL);

  const [cargando, setCargando] = useState(modoEdicion);
  const [guardando, setGuardando] = useState(false);

  const [intentoCarga, setIntentoCarga] = useState(0);

  // Errores independientes para cargar y guardar.
  const {
    error: errorCarga,
    manejarError: manejarErrorCarga,
    limpiarErrores: limpiarErrorCarga,
  } = useApiError();

  const {
    error: errorGuardar,
    erroresCampos,
    manejarError: manejarErrorGuardar,
    limpiarErrores: limpiarErrorGuardar,
    limpiarErrorCampo,
  } = useApiError();

  // Cargar grupo cuando estamos editando.
  useEffect(() => {
    if (!modoEdicion) return;

    let componenteActivo = true;

    const cargarGrupo = async () => {
      try {
        setCargando(true);
        limpiarErrorCarga();

        const datos = await obtenerGrupoPorId(idGrupo);

        if (!componenteActivo) return;

        setGrupoEditar(datos);

        setFormData({
          nombre_grupo: datos.nombre_grupo ?? "",
          descripcion: datos.descripcion ?? "",
        });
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
  }, [
    idGrupo,
    modoEdicion,
    intentoCarga,
    manejarErrorCarga,
    limpiarErrorCarga,
  ]);

  // Actualizar los valores del formulario.
  const handleChange = (e) => {
    const { name, value } = e.target;

    setFormData((datosAnteriores) => ({
      ...datosAnteriores,
      [name]: value,
    }));

    // Si el usuario modifica un campo, limpiamos su error anterior.
    limpiarErrorCampo(name);
  };

  // Cantidad de alimentos asociados.
  const cantidadAlimentos = Number(
    grupoEditar?.cantidad_alimentos ??
      grupoEditar?.alimentos?.length ??
      0
  );

  const puedeEditar = cantidadAlimentos === 0;

  // Guardar grupo.
  const handleGuardar = async (estadoSolicitado) => {
    if (guardando) return;

    const nombreGrupo = formData.nombre_grupo.trim();

    if (!nombreGrupo) return;

    if (modoEdicion && !puedeEditar) return;

    /*
     * Un grupo guardado conserva su estado.
     * Un borrador puede pasar a guardado.
     */
    const estadoDestino =
      grupoEditar?.estado === ESTADOS_GRUPO.GUARDADO
        ? ESTADOS_GRUPO.GUARDADO
        : estadoSolicitado;

    const datosGrupo = {
      nombre_grupo: nombreGrupo,
      descripcion: formData.descripcion.trim(),
      estado: estadoDestino,
    };

    try {
      setGuardando(true);
      limpiarErrorGuardar();

      if (modoEdicion) {
        await actualizarGrupoNutricional(idGrupo, datosGrupo);
      } else {
        await crearGrupoNutricional(datosGrupo);
      }

      navigate("/jefe/grupos", {
        state: { actualizar: true },
      });
    } catch (err) {
      const resultado = manejarErrorGuardar(err);

      if (resultado.tipo === "cancelacion") return;
    } finally {
      setGuardando(false);
    }
  };

  // Guardar definitivamente.
  const handleSubmit = (e) => {
    e.preventDefault();
    handleGuardar(ESTADOS_GRUPO.GUARDADO);
  };

  // Guardar como borrador.
  const handleGuardarBorrador = () => {
    handleGuardar(ESTADOS_GRUPO.BORRADOR);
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

  // Error al cargar el grupo.
  if (errorCarga && modoEdicion && !grupoEditar) {
    return (
      <Card className="space-y-4 p-6">
        <ApiError
          mensaje={errorCarga.mensaje}
          onRetry={() => setIntentoCarga((actual) => actual + 1)}
        />

        <Button
          type="button"
          onClick={() => navigate("/jefe/grupos")}
        >
          Volver a los grupos
        </Button>
      </Card>
    );
  }

  // Grupo inexistente.
  if (modoEdicion && !grupoEditar) {
    return (
      <Card className="space-y-4 p-6">
        <h2 className="text-lg font-bold text-content">
          Grupo no encontrado
        </h2>

        <p className="text-sm text-content-muted">
          El grupo que intentas editar no existe.
        </p>

        <Button
          type="button"
          onClick={() => navigate("/jefe/grupos")}
        >
          Volver a los grupos
        </Button>
      </Card>
    );
  }

  // Aplicar restricción RF-06.
  if (modoEdicion && !puedeEditar) {
    return (
      <Card className="space-y-4 p-6">
        <h2 className="text-lg font-bold text-content">
          No se puede editar este grupo
        </h2>

        <p className="text-sm text-content-muted">
          Este grupo tiene {cantidadAlimentos} alimentos asociados.
          Según las reglas del sistema, no se puede modificar
          mientras tenga alimentos relacionados.
        </p>

        <Button
          type="button"
          onClick={() => navigate(`/jefe/grupos/${idGrupo}`)}
        >
          Volver a los detalles
        </Button>
      </Card>
    );
  }

  const grupoGuardado =
    grupoEditar?.estado === ESTADOS_GRUPO.GUARDADO;

  return (
    <Card className="space-y-8 p-5 sm:p-8">
      <form onSubmit={handleSubmit} className="space-y-8">
        {/* Encabezado */}
        <header className="border-b border-gray-100 pb-6">
          <div className="flex items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-health-50 text-health-700">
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
                  d="M12 3v18m9-9H3"
                />
                <circle cx="12" cy="12" r="9" />
              </svg>
            </div>

            <div>
              <h2 className="text-xl font-bold tracking-tight text-content sm:text-2xl">
                {modoEdicion
                  ? "Editar grupo nutricional"
                  : "Nuevo grupo nutricional"}
              </h2>

              <p className="mt-1 text-sm leading-6 text-content-muted">
                {modoEdicion
                  ? "Actualiza la información del grupo nutricional."
                  : "Registra un nuevo grupo nutricional en el sistema."}
              </p>

              {modoEdicion && (
                <p className="mt-2 text-sm">
                  Estado actual:{" "}
                  <span className="font-semibold text-content">
                    {grupoGuardado ? "Guardado" : "Borrador"}
                  </span>
                </p>
              )}
            </div>
          </div>
        </header>

        {/* Información general */}
        <section className="space-y-5">
          <div className="flex items-center gap-3">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-health-50 text-sm font-bold text-health-700">
              1
            </span>

            <div>
              <h3 className="font-semibold text-content">
                Información general
              </h3>

              <p className="text-sm text-content-muted">
                Datos básicos para identificar el grupo.
              </p>
            </div>
          </div>

          <div className="space-y-5">
            <div>
              <Input
                label="Nombre del grupo"
                name="nombre_grupo"
                value={formData.nombre_grupo}
                onChange={handleChange}
                placeholder="Ej. Cereales"
                required
              />

              <FieldError mensaje={erroresCampos.nombre_grupo} />
            </div>

            <div className="space-y-2">
              <label
                htmlFor="descripcion"
                className="block text-sm font-medium text-content"
              >
                Descripción
                <span className="ml-1 font-normal text-content-muted">
                  (opcional)
                </span>
              </label>

              <textarea
                id="descripcion"
                name="descripcion"
                value={formData.descripcion}
                onChange={handleChange}
                rows={4}
                placeholder="Describe los alimentos que pertenecen a este grupo..."
                className="w-full resize-y rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm leading-6 text-content outline-none transition placeholder:text-gray-400 focus:border-health-500 focus:ring-4 focus:ring-health-100"
              />

              <FieldError mensaje={erroresCampos.descripcion} />
            </div>
          </div>
        </section>

        {/* Error general al guardar */}
        <ApiError mensaje={errorGuardar?.mensaje} />

        {/* Acciones */}
        <div className="flex flex-col gap-4 border-t border-gray-100 pt-6 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-content-muted">
            El nombre del grupo es obligatorio.
          </p>

          <div className="flex flex-col-reverse gap-3 sm:flex-row">
            <Button
              type="button"
              variant="outline"
              disabled={guardando}
              onClick={() =>
                navigate("/jefe/grupos", {
                  state: { actualizar: true },
                })
              }
            >
              Cancelar
            </Button>

            {!grupoGuardado && (
              <Button
                type="button"
                variant="outline"
                disabled={!formData.nombre_grupo.trim() || guardando}
                onClick={handleGuardarBorrador}
              >
                {guardando
                  ? "Guardando..."
                  : "Guardar como borrador"}
              </Button>
            )}

            <Button
              type="submit"
              variant="health"
              disabled={!formData.nombre_grupo.trim() || guardando}
            >
              {guardando
                ? "Guardando..."
                : grupoGuardado
                  ? "Guardar cambios"
                  : "Publicar"}
            </Button>
          </div>
        </div>
      </form>
    </Card>
  );
};
