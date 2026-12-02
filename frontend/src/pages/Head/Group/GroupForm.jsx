
import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";

import {
  obtenerGrupoPorId,
  crearGrupoNutricional,
  actualizarGrupoNutricional,
} from "../../../services/nutritionalGroupService";

import { Input } from "../../../components/Input";
import { Button } from "../../../components/Button";
import { Card } from "../../../components/Card";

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

  // Obtener el ID desde la URL: ?id=1
  const idGrupo = searchParams.get("id");

  // Si existe un ID, estamos editando.
  const modoEdicion = idGrupo !== null;

  // Grupo que vamos a editar.
  const [grupoEditar, setGrupoEditar] = useState(null);

  // Estados para controlar las peticiones.
  const [cargando, setCargando] = useState(modoEdicion);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState(null);

  // Datos del formulario.
  const [formData, setFormData] = useState(FORMULARIO_INICIAL);

  useEffect(() => {
  if (!modoEdicion) return;

  const cargarGrupo = async () => {
    try {
      const datos = await obtenerGrupoPorId(idGrupo);

      setGrupoEditar(datos);

      setFormData({
        nombre_grupo: datos.nombre_grupo ?? "",
        descripcion: datos.descripcion ?? "",
      });
    } catch (error) {
      console.error("Error al cargar el grupo:", error);

      setError(
        error.response?.data?.mensaje ||
          "No se pudo cargar el grupo nutricional."
      );
    } finally {
      setCargando(false);
    }
  };

  cargarGrupo();
}, [idGrupo, modoEdicion]);
  // Actualizar los valores del formulario.
  const handleChange = (e) => {
    const { name, value } = e.target;

    setFormData((datosAnteriores) => ({
      ...datosAnteriores,
      [name]: value,
    }));
  };

  // Cantidad de alimentos asociados.
  const cantidadAlimentos = Number(
    grupoEditar?.cantidad_alimentos ??
      grupoEditar?.alimentos?.length ??
      0
  );

  // Comprobar si el grupo puede modificarse.
  const puedeEditar = cantidadAlimentos === 0;

  // Guardar el grupo con el estado elegido.
  const handleGuardar = async (estadoSolicitado) => {
    if (guardando) return;

    const nombreGrupo = formData.nombre_grupo.trim();

    if (!nombreGrupo) {
      setError("El nombre del grupo es obligatorio.");
      return;
    }

    // Evitar modificar grupos con alimentos asociados.
    if (modoEdicion && !puedeEditar) {
      setError(
        "No se puede modificar un grupo que tiene alimentos asociados."
      );
      return;
    }

    /*
     * Un grupo que ya está guardado definitivamente
     * conserva su estado al editarse.
     *
     * Un borrador sí puede pasar a guardado.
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
      setError(null);

      if (modoEdicion) {
        await actualizarGrupoNutricional(idGrupo, datosGrupo);
      } else {
        await crearGrupoNutricional(datosGrupo);
      }

      // Regresar al listado y solicitar su actualización.
      navigate("/jefe/grupos", {
        state: { actualizar: true },
      });
    } catch (error) {
      console.error("Error al guardar el grupo:", error);

      const codigo = error.response?.data?.codigo;
      const mensaje = error.response?.data?.mensaje;

      if (codigo === "GRUPO_CON_ALIMENTOS") {
        setError(
          "Este grupo tiene alimentos asociados y no se puede editar."
        );
      } else {
        setError(
          mensaje || "No se pudo guardar el grupo nutricional."
        );
      }
    } finally {
      setGuardando(false);
    }
  };

  // Guardar definitivamente al enviar el formulario.
  const handleSubmit = (e) => {
    e.preventDefault();

    handleGuardar(ESTADOS_GRUPO.GUARDADO);
  };

  // Guardar como borrador.
  const handleGuardarBorrador = () => {
    handleGuardar(ESTADOS_GRUPO.BORRADOR);
  };

  // Mostrar estado de carga.
  if (cargando) {
    return (
      <Card className="p-8 text-center">
        <p className="text-content-muted">
          Cargando grupo nutricional...
        </p>
      </Card>
    );
  }

  // Mostrar errores al cargar el grupo.
  if (error && modoEdicion && !grupoEditar) {
    return (
      <Card className="space-y-4 p-6">
        <h2 className="font-semibold text-content">
          {error}
        </h2>

        <Button
          type="button"
          onClick={() => navigate("/jefe/grupos")}
        >
          Volver a los grupos
        </Button>
      </Card>
    );
  }

  // Evitar acceder a un grupo inexistente.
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

  // Aplicar la restricción RF-06.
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

  // Determinar si el grupo está guardado definitivamente.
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
            <Input
              label="Nombre del grupo"
              name="nombre_grupo"
              value={formData.nombre_grupo}
              onChange={handleChange}
              placeholder="Ej. Cereales"
              required
            />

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
            </div>
          </div>
        </section>

        {/* Mensaje de error */}
        {error && (
          <div
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          >
            {error}
          </div>
        )}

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

            {/* Guardar borrador:
                disponible al crear o editar un borrador. */}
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

            {/* Guardar definitivamente:
                al crear, confirmar un borrador
                o guardar cambios de un grupo definitivo. */}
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
