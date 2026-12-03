
import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";

import {
  obtenerDatosFormularioDieta,
  obtenerDatosNuevaDieta,
  guardarDieta,
} from "../../services/facades/nutritionistBossFecade";

import { Input } from "../../components/Input";
import { Select } from "../../components/Select";
import { Button } from "../../components/Button";
import { Card } from "../../components/Card";

// Estados permitidos para una dieta.
const ESTADOS_DIETA = {
  BORRADOR: "borrador",
  GUARDADO: "guardado",
};

// Datos iniciales del formulario.
const FORMULARIO_INICIAL = {
  nombre_dieta: "",
  programa: "",
};

// Obtiene el mensaje enviado por el backend.
const obtenerMensajeError = (error, mensajePredeterminado) => {
  const respuesta = error.response?.data;

  if (typeof respuesta?.mensaje === "string") {
    return respuesta.mensaje;
  }

  if (typeof respuesta?.detail === "string") {
    return respuesta.detail;
  }

  return mensajePredeterminado;
};

export const DietForm = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const idDieta = searchParams.get("id");
  const modoEdicion = idDieta !== null;

  // Datos obtenidos del Facade.
  const [datosDieta, setDatosDieta] = useState(null);

  // Estados para controlar las peticiones.
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");

  // Información principal de la dieta.
  const [formData, setFormData] = useState(FORMULARIO_INICIAL);

  // Grupos nutricionales seleccionados.
  const [gruposSeleccionados, setGruposSeleccionados] = useState([]);

  // Restricciones alimentarias.
  const [restricciones, setRestricciones] = useState([]);

  // Datos temporales para agregar una restricción.
  const [alimentoSeleccionado, setAlimentoSeleccionado] = useState("");
  const [cantidadMinima, setCantidadMinima] = useState("");
  const [cantidadMaxima, setCantidadMaxima] = useState("");

  // Cargar los datos necesarios para crear o editar.
  useEffect(() => {
    let activo = true;

    const cargarDatos = async () => {
      try {
        const datos = modoEdicion
          ? await obtenerDatosFormularioDieta(idDieta)
          : await obtenerDatosNuevaDieta();

        if (!activo) return;

        setDatosDieta(datos);

        // Inicializar el formulario al editar.
        if (modoEdicion && datos?.dieta) {
          const dieta = datos.dieta;

          setFormData({
            nombre_dieta: dieta.nombre_dieta ?? "",
            programa: dieta.programa ?? "",
          });

          setGruposSeleccionados(
            (dieta.grupos ?? []).map((grupo) =>
              Number(
                grupo.id_grupo_nutricional ?? grupo.id
              )
            )
          );

          setRestricciones(
            (dieta.restricciones ?? []).map((restriccion) => ({
              id_alimento: Number(
                restriccion.id_alimento ??
                restriccion.alimento?.id_alimento
              ),
              cantidad_minima: Number(
                restriccion.cantidad_minima
              ),
              cantidad_maxima: Number(
                restriccion.cantidad_maxima
              ),
            }))
          );
        }
      } catch (error) {
        if (!activo) return;

        setError(
          obtenerMensajeError(
            error,
            "No se pudieron cargar los datos de la dieta."
          )
        );
      } finally {
        if (activo) {
          setCargando(false);
        }
      }
    };

    cargarDatos();

    return () => {
      activo = false;
    };
  }, [modoEdicion, idDieta]);

  const gruposNutricionales =
    datosDieta?.gruposDisponibles ?? [];

  const alimentosDisponibles =
    datosDieta?.alimentosDisponibles ?? [];

  const dietaEditar = datosDieta?.dieta ?? null;

  // Determinar si la dieta ya está guardada.
  const dietaGuardada =
    dietaEditar?.estado === ESTADOS_DIETA.GUARDADO;

  // Actualizar los campos principales.
  const handleChange = (e) => {
    const { name, value } = e.target;

    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  // Seleccionar o deseleccionar grupos.
  const manejarGrupo = (idGrupo) => {
    const id = Number(idGrupo);

    setGruposSeleccionados((prev) =>
      prev.includes(id)
        ? prev.filter((item) => item !== id)
        : [...prev, id]
    );
  };

  // Agregar una restricción.
  const agregarRestriccion = () => {
    setError("");

    if (!alimentoSeleccionado) {
      setError("Selecciona un alimento.");
      return;
    }

    if (
      cantidadMinima === "" ||
      cantidadMaxima === ""
    ) {
      setError("Debes indicar ambas cantidades.");
      return;
    }

    const minima = Number(cantidadMinima);
    const maxima = Number(cantidadMaxima);

    if (
      !Number.isFinite(minima) ||
      !Number.isFinite(maxima) ||
      minima < 0 ||
      maxima < minima
    ) {
      setError(
        "Las cantidades deben ser válidas y la máxima no puede ser menor que la mínima."
      );
      return;
    }

    const idAlimento = Number(alimentoSeleccionado);

    const yaExiste = restricciones.some(
      (restriccion) =>
        restriccion.id_alimento === idAlimento
    );

    if (yaExiste) {
      setError("Este alimento ya tiene una restricción.");
      return;
    }

    setRestricciones((prev) => [
      ...prev,
      {
        id_alimento: idAlimento,
        cantidad_minima: minima,
        cantidad_maxima: maxima,
      },
    ]);

    setAlimentoSeleccionado("");
    setCantidadMinima("");
    setCantidadMaxima("");
  };

  // Eliminar una restricción del formulario.
  const eliminarRestriccion = (idAlimento) => {
    setRestricciones((prev) =>
      prev.filter(
        (restriccion) =>
          restriccion.id_alimento !== Number(idAlimento)
      )
    );
  };

  // Crear o actualizar una dieta.
  const handleGuardar = async (estadoSolicitado) => {
    if (guardando) return;

    setError("");

    const nombreDieta = formData.nombre_dieta.trim();

    if (!nombreDieta) {
      setError("El nombre de la dieta es obligatorio.");
      return;
    }

    /*
     * Si la dieta ya está guardada, conserva ese estado.
     * Un borrador sí puede pasar a guardado.
     */
    const estadoDestino = dietaGuardada
      ? ESTADOS_DIETA.GUARDADO
      : estadoSolicitado;

    const datos = {
      nombre_dieta: nombreDieta,
      programa: formData.programa.trim(),
      estado: estadoDestino,
      ids_grupos: gruposSeleccionados,
      restricciones: restricciones.map((restriccion) => ({
        id_alimento: restriccion.id_alimento,
        cantidad_minima: restriccion.cantidad_minima,
        cantidad_maxima: restriccion.cantidad_maxima,
      })),
    };

    try {
      setGuardando(true);

      // El Facade decide si crea o actualiza.
      await guardarDieta(
        modoEdicion ? Number(idDieta) : null,
        datos
      );

      // Regresar al listado y solicitar su actualización.
      navigate("/jefe/dietas", {
        state: { actualizar: true },
      });

    } catch (error) {
      console.error("Error al guardar la dieta:", error);

      // Mostrar el mensaje proporcionado por el backend.
      setError(
        obtenerMensajeError(
          error,
          "No se pudo guardar la dieta. Comprueba los datos e inténtalo nuevamente."
        )
      );

    } finally {
      setGuardando(false);
    }
  };

  // Publicar la dieta.
  const handleSubmit = (e) => {
    e.preventDefault();

    handleGuardar(ESTADOS_DIETA.GUARDADO);
  };

  // Guardar la dieta como borrador.
  const handleGuardarBorrador = () => {
    handleGuardar(ESTADOS_DIETA.BORRADOR);
  };

  // Estado de carga.
  if (cargando) {
    return (
      <Card className="p-8 text-center">
        Cargando información de la dieta...
      </Card>
    );
  }

  // Dieta inexistente.
  if (modoEdicion && !dietaEditar) {
    return (
      <Card className="space-y-4 p-6">
        <h2 className="text-xl font-semibold">
          Dieta no encontrada
        </h2>

        <p className="text-content-muted">
          No se encontró la dieta que intentas consultar.
        </p>

        <Button onClick={() => navigate("/jefe/dietas")}>
          Volver
        </Button>
      </Card>
    );
  }

  return (
    <Card>
      <form onSubmit={handleSubmit} className="space-y-6">

        {/* Encabezado */}
        <div>
          <h2 className="text-xl font-semibold">
            {modoEdicion ? "Editar dieta" : "Crear dieta"}
          </h2>

          <p className="mt-1 text-sm text-content-muted">
            Define las características, grupos y restricciones de la dieta.
          </p>

          {modoEdicion && (
            <p className="mt-2 text-sm">
              Estado actual:{" "}
              <span className="font-semibold text-content">
                {dietaGuardada ? "Guardado" : "Borrador"}
              </span>
            </p>
          )}
        </div>

        {/* Información general */}
        <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Input
            label="Nombre de la dieta"
            name="nombre_dieta"
            value={formData.nombre_dieta}
            onChange={handleChange}
            required
          />

          <Input
            label="Programa"
            name="programa"
            value={formData.programa}
            onChange={handleChange}
          />
        </section>

        {/* Grupos nutricionales */}
        <section>
          <h3 className="mb-3 font-semibold">
            Grupos nutricionales
          </h3>

          {gruposNutricionales.length > 0 ? (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {gruposNutricionales.map((grupo) => {
                const idGrupo = Number(
                  grupo.id_grupo_nutricional ?? grupo.id
                );

                const seleccionado =
                  gruposSeleccionados.includes(idGrupo);

                return (
                  <label
                    key={idGrupo}
                    className="flex cursor-pointer items-center gap-2 rounded-lg border p-3"
                  >
                    <input
                      type="checkbox"
                      checked={seleccionado}
                      onChange={() => manejarGrupo(idGrupo)}
                    />

                    <span>{grupo.nombre_grupo}</span>
                  </label>
                );
              })}
            </div>
          ) : (
            <p className="text-sm text-content-muted">
              No hay grupos nutricionales disponibles.
            </p>
          )}
        </section>

        {/* Restricciones alimentarias */}
        <section className="space-y-4">
          <h3 className="font-semibold">
            Restricciones alimentarias
          </h3>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <Select
              label="Alimento"
              value={alimentoSeleccionado}
              onChange={(e) =>
                setAlimentoSeleccionado(e.target.value)
              }
              options={alimentosDisponibles.map((alimento) => ({
                value: alimento.id_alimento,
                label: alimento.nombre_alimento,
              }))}
            />

            <Input
              label="Cantidad mínima"
              type="number"
              min="0"
              value={cantidadMinima}
              onChange={(e) =>
                setCantidadMinima(e.target.value)
              }
            />

            <Input
              label="Cantidad máxima"
              type="number"
              min="0"
              value={cantidadMaxima}
              onChange={(e) =>
                setCantidadMaxima(e.target.value)
              }
            />
          </div>

          <Button
            type="button"
            variant="outline"
            onClick={agregarRestriccion}
          >
            Agregar restricción
          </Button>

          {restricciones.length > 0 && (
            <div className="space-y-2">
              {restricciones.map((restriccion) => {
                const alimento = alimentosDisponibles.find(
                  (item) =>
                    Number(item.id_alimento) ===
                    restriccion.id_alimento
                );

                return (
                  <div
                    key={restriccion.id_alimento}
                    className="flex items-center justify-between rounded-lg border p-3"
                  >
                    <div>
                      <p className="font-medium">
                        {alimento?.nombre_alimento ??
                          `Alimento ${restriccion.id_alimento}`}
                      </p>

                      <p className="text-sm text-content-muted">
                        Mínimo: {restriccion.cantidad_minima}
                        {" · "}
                        Máximo: {restriccion.cantidad_maxima}
                      </p>
                    </div>

                    <Button
                      type="button"
                      variant="outline"
                      onClick={() =>
                        eliminarRestriccion(
                          restriccion.id_alimento
                        )
                      }
                    >
                      Eliminar
                    </Button>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Mensaje de error */}
        {error && (
          <div
            role="alert"
            className="rounded-lg bg-red-50 p-3 text-sm text-red-700"
          >
            {error}
          </div>
        )}

        {/* Acciones */}
        <div className="flex flex-col gap-3 border-t pt-6 sm:flex-row sm:justify-end">

          <Button
            type="button"
            variant="outline"
            disabled={guardando}
            onClick={() =>
              navigate("/jefe/dietas", {
                state: { actualizar: true },
              })
            }
          >
            Cancelar
          </Button>

          {/* Guardar como borrador.
              Solo aparece al crear o editar un borrador. */}
          {!dietaGuardada && (
            <Button
              type="button"
              variant="outline"
              disabled={!formData.nombre_dieta.trim() || guardando}
              onClick={handleGuardarBorrador}
            >
              {guardando
                ? "Guardando..."
                : "Guardar como borrador"}
            </Button>
          )}

          {/* Publicar o guardar cambios. */}
          <Button
            type="submit"
            disabled={!formData.nombre_dieta.trim() || guardando}
          >
            {guardando
              ? "Guardando..."
              : dietaGuardada
                ? "Guardar cambios"
                : "Publicar"}
          </Button>
        </div>
      </form>
    </Card>
  );
};
