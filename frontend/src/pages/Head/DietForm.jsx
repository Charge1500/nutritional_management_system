
import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";

import {
  obtenerDatosFormularioDieta,
  obtenerDatosNuevaDieta,
  guardarDieta,
} from "../../services/facades/nutritionistBossFecade";

import { useApiError } from "../../hooks/useApiError";

import { Input } from "../../components/Input";
import { Select } from "../../components/Select";
import { Button } from "../../components/Button";
import { Card } from "../../components/Card";
import ApiError from "../../components/ApiError";
import FieldError from "../../components/FieldError";

const ESTADOS_DIETA = {
  BORRADOR: "borrador",
  GUARDADO: "guardado",
};

const FORMULARIO_INICIAL = {
  nombre_dieta: "",
  programa: "",
};

export const DietForm = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const idDieta = searchParams.get("id");
  const modoEdicion = idDieta !== null;

  const [datosDieta, setDatosDieta] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [intentoCarga, setIntentoCarga] = useState(0);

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

  const [errorLocal, setErrorLocal] = useState("");
  const [formData, setFormData] = useState(FORMULARIO_INICIAL);
  const [gruposSeleccionados, setGruposSeleccionados] = useState([]);
  const [restricciones, setRestricciones] = useState([]);

  const [alimentoSeleccionado, setAlimentoSeleccionado] = useState("");
  const [cantidadMinima, setCantidadMinima] = useState("");
  const [cantidadMaxima, setCantidadMaxima] = useState("");

  useEffect(() => {
    let componenteActivo = true;

    const cargarDatos = async () => {
      try {
        setCargando(true);
        limpiarErrorCarga();

        const datos = modoEdicion
          ? await obtenerDatosFormularioDieta(idDieta)
          : await obtenerDatosNuevaDieta();

        if (!componenteActivo) return;

        setDatosDieta(datos);

        if (modoEdicion && datos?.dieta) {
          const dieta = datos.dieta;

          setFormData({
            nombre_dieta: dieta.nombre_dieta ?? "",
            programa: dieta.programa ?? "",
          });

          setGruposSeleccionados(
            (dieta.grupos ?? []).map((grupo) =>
              Number(grupo.id_grupo_nutricional ?? grupo.id)
            )
          );

          setRestricciones(
            (dieta.restricciones ?? []).map((restriccion) => ({
              id_alimento: Number(
                restriccion.id_alimento ??
                  restriccion.alimento?.id_alimento
              ),
              cantidad_minima: Number(restriccion.cantidad_minima),
              cantidad_maxima: Number(restriccion.cantidad_maxima),
            }))
          );
        }
      } catch (err) {
        if (!componenteActivo) return;

        const errorNormalizado = manejarErrorCarga(err);

        if (errorNormalizado.tipo === "cancelacion") return;
      } finally {
        if (componenteActivo) setCargando(false);
      }
    };

    cargarDatos();

    return () => {
      componenteActivo = false;
    };
  }, [
    modoEdicion,
    idDieta,
    intentoCarga,
    manejarErrorCarga,
    limpiarErrorCarga,
  ]);

  const gruposNutricionales = datosDieta?.gruposDisponibles ?? [];
  const alimentosDisponibles = datosDieta?.alimentosDisponibles ?? [];
  const dietaEditar = datosDieta?.dieta ?? null;

  const dietaGuardada =
    dietaEditar?.estado === ESTADOS_DIETA.GUARDADO;

  const limpiarErroresFormulario = () => {
    limpiarErrorGuardar();
    setErrorLocal("");
  };

  const handleChange = (e) => {
    const { name, value } = e.target;

    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));

    limpiarErrorCampo(name);
    setErrorLocal("");
  };

  const manejarGrupo = (idGrupo) => {
    const id = Number(idGrupo);

    setGruposSeleccionados((prev) =>
      prev.includes(id)
        ? prev.filter((item) => item !== id)
        : [...prev, id]
    );

    limpiarErroresFormulario();
    limpiarErrorCampo("ids_grupos");
  };

  const agregarRestriccion = () => {
    setErrorLocal("");
    limpiarErrorGuardar();

    if (!alimentoSeleccionado) {
      setErrorLocal("Selecciona un alimento.");
      return;
    }

    if (cantidadMinima === "" || cantidadMaxima === "") {
      setErrorLocal("Debes indicar ambas cantidades.");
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
      setErrorLocal(
        "Las cantidades deben ser válidas y la máxima no puede ser menor que la mínima."
      );
      return;
    }

    const idAlimento = Number(alimentoSeleccionado);

    const yaExiste = restricciones.some(
      (restriccion) => restriccion.id_alimento === idAlimento
    );

    if (yaExiste) {
      setErrorLocal("Este alimento ya tiene una restricción.");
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

    limpiarErrorCampo("restricciones");
  };

  const eliminarRestriccion = (idAlimento) => {
    setRestricciones((prev) =>
      prev.filter(
        (restriccion) =>
          restriccion.id_alimento !== Number(idAlimento)
      )
    );

    limpiarErroresFormulario();
    limpiarErrorCampo("restricciones");
  };

  const handleGuardar = async (estadoSolicitado) => {
    if (guardando) return;

    limpiarErrorGuardar();
    setErrorLocal("");

    const nombreDieta = formData.nombre_dieta.trim();

    if (!nombreDieta) {
      setErrorLocal("El nombre de la dieta es obligatorio.");
      return;
    }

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

      await guardarDieta(
        modoEdicion ? Number(idDieta) : null,
        datos
      );

      navigate("/jefe/dietas", {
        state: { actualizar: true },
      });
    } catch (err) {
      manejarErrorGuardar(err);
    } finally {
      setGuardando(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    handleGuardar(ESTADOS_DIETA.GUARDADO);
  };

  const handleGuardarBorrador = () => {
    handleGuardar(ESTADOS_DIETA.BORRADOR);
  };

  const obtenerNombreAlimento = (idAlimento) => {
    const alimento = alimentosDisponibles.find(
      (item) => Number(item.id_alimento) === idAlimento
    );

    return alimento?.nombre_alimento ?? `Alimento ${idAlimento}`;
  };

  if (cargando) {
    return (
      <div className="mx-auto max-w-5xl">
        <Card className="py-12 text-center">
          <div className="mx-auto mb-3 h-8 w-8 animate-spin rounded-full border-4 border-health-200 border-t-health-600" />
          <p className="font-medium text-content">
            Cargando información de la dieta...
          </p>
          <p className="mt-1 text-sm text-content-muted">
            Estamos preparando el formulario.
          </p>
        </Card>
      </div>
    );
  }

  if (errorCarga) {
    return (
      <div className="mx-auto max-w-3xl">
        <Card className="space-y-5">
          <div>
            <h2 className="text-xl font-semibold text-content">
              No se pudo cargar la dieta
            </h2>
            <p className="mt-1 text-sm text-content-muted">
              Ocurrió un problema al obtener la información necesaria.
            </p>
          </div>

          <ApiError
            mensaje={errorCarga.mensaje}
            onRetry={() => setIntentoCarga((actual) => actual + 1)}
          />

          <Button
            type="button"
            variant="outline"
            onClick={() => navigate("/jefe/dietas")}
          >
            Volver a las dietas
          </Button>
        </Card>
      </div>
    );
  }

  if (modoEdicion && !dietaEditar) {
    return (
      <div className="mx-auto max-w-3xl">
        <Card className="space-y-4">
          <h2 className="text-xl font-semibold text-content">
            Dieta no encontrada
          </h2>
          <p className="text-sm text-content-muted">
            No se encontró la dieta que intentas consultar.
          </p>
          <Button onClick={() => navigate("/jefe/dietas")}>
            Volver a las dietas
          </Button>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6 pb-8">
      <form onSubmit={handleSubmit} className="space-y-6">

        {/* Encabezado */}
        <div className="overflow-hidden rounded-2xl border border-border bg-surface shadow-soft">
          <div className="border-l-4 border-health-600 p-6 sm:p-8">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
              <div>
                <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-health-700">
                  Gestión de dietas
                </p>

                <h1 className="text-2xl font-bold tracking-tight text-content sm:text-3xl">
                  {modoEdicion ? "Editar dieta" : "Crear nueva dieta"}
                </h1>

                <p className="mt-2 max-w-xl text-sm leading-relaxed text-content-muted">
                  Configura la información general, los grupos nutricionales
                  y las restricciones alimentarias.
                </p>
              </div>

              {modoEdicion && (
                <span
                  className={`inline-flex w-fit items-center gap-2 rounded-full px-3 py-1.5 text-xs font-semibold ${
                    dietaGuardada
                      ? "bg-health-50 text-health-700"
                      : "bg-amber-50 text-amber-700"
                  }`}
                >
                  <span
                    className={`h-2 w-2 rounded-full ${
                      dietaGuardada ? "bg-health-600" : "bg-amber-500"
                    }`}
                  />
                  {dietaGuardada ? "Guardada" : "Borrador"}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Información general */}
        <Card className="space-y-5">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-health-50 text-health-700">
              <span className="text-lg font-bold">01</span>
            </div>

            <div>
              <h2 className="font-semibold text-content">
                Información general
              </h2>
              <p className="mt-1 text-sm text-content-muted">
                Identifica la dieta y el programa al que pertenece.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-5 border-t border-border pt-5 md:grid-cols-2">
            <div>
              <Input
                label="Nombre de la dieta"
                name="nombre_dieta"
                value={formData.nombre_dieta}
                onChange={handleChange}
                required
              />
              <FieldError mensaje={erroresCampos.nombre_dieta} />
            </div>

            <div>
              <Input
                label="Programa"
                name="programa"
                value={formData.programa}
                onChange={handleChange}
              />
              <FieldError mensaje={erroresCampos.programa} />
            </div>
          </div>
        </Card>

        {/* Grupos nutricionales */}
        <Card className="space-y-5">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-health-50 text-health-700">
                <span className="text-lg font-bold">02</span>
              </div>

              <div>
                <h2 className="font-semibold text-content">
                  Grupos nutricionales
                </h2>
                <p className="mt-1 text-sm text-content-muted">
                  Selecciona los grupos que formarán parte de esta dieta.
                </p>
              </div>
            </div>

            <span className="w-fit rounded-full bg-health-50 px-3 py-1 text-xs font-semibold text-health-700">
              {gruposSeleccionados.length} seleccionados
            </span>
          </div>

          <div className="border-t border-border pt-5">
            {gruposNutricionales.length > 0 ? (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {gruposNutricionales.map((grupo) => {
                  const idGrupo = Number(
                    grupo.id_grupo_nutricional ?? grupo.id
                  );

                  const seleccionado =
                    gruposSeleccionados.includes(idGrupo);

                  return (
                    <label
                      key={idGrupo}
                      className={`flex cursor-pointer items-center gap-3 rounded-xl border p-4 transition-all ${
                        seleccionado
                          ? "border-health-500 bg-health-50/70 shadow-sm"
                          : "border-border bg-surface hover:border-health-300 hover:bg-background"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={seleccionado}
                        onChange={() => manejarGrupo(idGrupo)}
                        className="h-4 w-4 shrink-0 cursor-pointer accent-health-600"
                      />

                      <span
                        className={`text-sm font-medium ${
                          seleccionado
                            ? "text-health-800"
                            : "text-content"
                        }`}
                      >
                        {grupo.nombre_grupo}
                      </span>
                    </label>
                  );
                })}
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-border bg-background p-6 text-center">
                <p className="text-sm text-content-muted">
                  No hay grupos nutricionales disponibles.
                </p>
              </div>
            )}

            <FieldError mensaje={erroresCampos.ids_grupos} />
          </div>
        </Card>

        {/* Restricciones alimentarias */}
        <Card className="space-y-5">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-food-50 text-food-700">
              <span className="text-lg font-bold">03</span>
            </div>

            <div>
              <h2 className="font-semibold text-content">
                Restricciones alimentarias
              </h2>
              <p className="mt-1 text-sm text-content-muted">
                Define los rangos de cantidad permitidos para determinados
                alimentos.
              </p>
            </div>
          </div>

          {/* Formulario para agregar restricciones */}
          <div className="rounded-xl border border-border bg-background p-4 sm:p-5">
            <h3 className="mb-4 text-sm font-semibold text-content">
              Agregar una restricción
            </h3>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <Select
                label="Alimento"
                value={alimentoSeleccionado}
                onChange={(e) => {
                  setAlimentoSeleccionado(e.target.value);
                  setErrorLocal("");
                }}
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
                onChange={(e) => {
                  setCantidadMinima(e.target.value);
                  setErrorLocal("");
                }}
              />

              <Input
                label="Cantidad máxima"
                type="number"
                min="0"
                value={cantidadMaxima}
                onChange={(e) => {
                  setCantidadMaxima(e.target.value);
                  setErrorLocal("");
                }}
              />
            </div>

            <div className="mt-4 flex justify-end">
              <Button
                type="button"
                variant="health"
                onClick={agregarRestriccion}
              >
                + Agregar restricción
              </Button>
            </div>
          </div>

          <FieldError mensaje={erroresCampos.restricciones} />

          {/* Restricciones agregadas */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-content">
                Restricciones configuradas
              </h3>

              <span className="text-xs text-content-muted">
                {restricciones.length} en total
              </span>
            </div>

            {restricciones.length > 0 ? (
              <div className="space-y-2">
                {restricciones.map((restriccion) => (
                  <div
                    key={restriccion.id_alimento}
                    className="flex flex-col gap-3 rounded-xl border border-border bg-surface p-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <p className="font-medium text-content">
                        {obtenerNombreAlimento(restriccion.id_alimento)}
                      </p>

                      <div className="mt-2 flex flex-wrap gap-2">
                        <span className="rounded-md bg-background px-2.5 py-1 text-xs text-content-muted">
                          Mínimo:{" "}
                          <strong className="text-content">
                            {restriccion.cantidad_minima}
                          </strong>
                        </span>

                        <span className="rounded-md bg-background px-2.5 py-1 text-xs text-content-muted">
                          Máximo:{" "}
                          <strong className="text-content">
                            {restriccion.cantidad_maxima}
                          </strong>
                        </span>
                      </div>
                    </div>

                    <Button
                      type="button"
                      variant="ghost"
                      className="self-start text-red-600 hover:bg-red-50 hover:text-red-700 sm:self-center"
                      onClick={() =>
                        eliminarRestriccion(restriccion.id_alimento)
                      }
                    >
                      Eliminar
                    </Button>
                  </div>
                ))}
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-border bg-background px-4 py-8 text-center">
                <p className="font-medium text-content">
                  Todavía no hay restricciones
                </p>
                <p className="mt-1 text-sm text-content-muted">
                  Las restricciones que agregues aparecerán aquí.
                </p>
              </div>
            )}
          </div>
        </Card>

        {/* Mensajes de error */}
        {errorLocal && <ApiError mensaje={errorLocal} />}
        <ApiError mensaje={errorGuardar?.mensaje} />

        {/* Acciones */}
        <div className="flex flex-col-reverse gap-3 rounded-2xl border border-border bg-surface p-4 shadow-soft sm:flex-row sm:items-center sm:justify-between sm:p-5">
          <Button
            type="button"
            variant="ghost"
            disabled={guardando}
            onClick={() =>
              navigate("/jefe/dietas", {
                state: { actualizar: true },
              })
            }
          >
            Cancelar
          </Button>

          <div className="flex flex-col gap-3 sm:flex-row">
            {!dietaGuardada && (
              <Button
                type="button"
                variant="outline"
                disabled={!formData.nombre_dieta.trim() || guardando}
                onClick={handleGuardarBorrador}
              >
                {guardando ? "Guardando..." : "Guardar borrador"}
              </Button>
            )}

            <Button
              type="submit"
              variant="health"
              disabled={!formData.nombre_dieta.trim() || guardando}
            >
              {guardando
                ? "Guardando..."
                : dietaGuardada
                  ? "Guardar cambios"
                  : "Publicar dieta"}
            </Button>
          </div>
        </div>
      </form>
    </div>
  );
};
