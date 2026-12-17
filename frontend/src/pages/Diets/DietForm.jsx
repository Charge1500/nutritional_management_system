
import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";

import {
  obtenerDatosFormularioDieta,
  obtenerDatosNuevaDieta,
  guardarDieta,
} from "../../services/facades/nutritionistBossFecade";

import { useApiError } from "../../hooks/useApiError";

import { Button } from "../../components/Button";
import { Card } from "../../components/Card";
import ApiError from "../../components/ApiError";

import { DietGeneralInfo } from "../../components/diets/DietGeneralInfo";
import { DietGroupSelector } from "../../components/diets/DietGroupSelector";
import { DietRestrictionSelector } from "../../components/diets/DietRestrictionSelector";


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

  // Cargar información inicial de la dieta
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
            (dieta.restricciones ?? []).map((restriccion) => {
              const cantidadMinima = Number(
                restriccion.cantidad_minima
              );

              const cantidadMaxima = Number(
                restriccion.cantidad_maxima
              );

              let tipo = "incompatible";

              if (
                cantidadMinima === 1 &&
                cantidadMaxima === 1
              ) {
                tipo = "obligatorio";
              } else if (
                cantidadMinima === 0 &&
                cantidadMaxima === 0
              ) {
                tipo = "prohibido";
              }

              return {
                id_alimento: Number(
                  restriccion.id_alimento ??
                    restriccion.alimento?.id_alimento
                ),
                tipo,
                cantidad_minima: cantidadMinima,
                cantidad_maxima: cantidadMaxima,
              };
            })
          );
        }
      } catch (err) {
        if (!componenteActivo) return;

        const errorNormalizado = manejarErrorCarga(err);

        if (errorNormalizado.tipo === "cancelacion") return;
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
    modoEdicion,
    idDieta,
    intentoCarga,
    manejarErrorCarga,
    limpiarErrorCarga,
  ]);

  // Datos disponibles para los componentes
  const gruposNutricionales =
    datosDieta?.gruposDisponibles ?? [];

  const alimentosDisponibles =
    datosDieta?.alimentosDisponibles ?? [];

  const dietaEditar = datosDieta?.dieta ?? null;

  const dietaGuardada =
    dietaEditar?.estado === ESTADOS_DIETA.GUARDADO;

  // Limpiar errores del formulario
  const limpiarErroresFormulario = () => {
    limpiarErrorGuardar();
    setErrorLocal("");
  };

  // Actualizar información general
  const handleChange = (e) => {
    const { name, value } = e.target;

    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));

    limpiarErrorCampo(name);
    setErrorLocal("");
  };

  // Seleccionar o quitar un grupo nutricional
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

  // Agregar, actualizar o quitar una restricción
  const manejarRestriccion = (idAlimento, tipo) => {
    limpiarErroresFormulario();
    limpiarErrorCampo("restricciones");

    setRestricciones((prev) => {
      const otrasRestricciones = prev.filter(
        (restriccion) =>
          restriccion.id_alimento !== Number(idAlimento)
      );

      if (tipo === "sin_restriccion") {
        return otrasRestricciones;
      }

      return [
        ...otrasRestricciones,
        {
          id_alimento: Number(idAlimento),
          tipo,
        },
      ];
    });
  };

  // Eliminar una restricción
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

  // Guardar dieta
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

      restricciones: restricciones.map((restriccion) => {
        if (restriccion.tipo === "obligatorio") {
          return {
            id_alimento: restriccion.id_alimento,
            cantidad_minima: 1,
            cantidad_maxima: 1,
          };
        }

        if (restriccion.tipo === "prohibido") {
          return {
            id_alimento: restriccion.id_alimento,
            cantidad_minima: 0,
            cantidad_maxima: 0,
          };
        }

        // Mantener temporalmente las configuraciones antiguas incompatibles
        return {
          id_alimento: restriccion.id_alimento,
          cantidad_minima: restriccion.cantidad_minima,
          cantidad_maxima: restriccion.cantidad_maxima,
        };
      }),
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

  // Estado de carga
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

  // Error al cargar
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
            onRetry={() =>
              setIntentoCarga((actual) => actual + 1)
            }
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

  // Dieta inexistente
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
                  {modoEdicion
                    ? "Editar dieta"
                    : "Crear nueva dieta"}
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
                      dietaGuardada
                        ? "bg-health-600"
                        : "bg-amber-500"
                    }`}
                  />

                  {dietaGuardada ? "Guardada" : "Borrador"}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Información general */}
        <DietGeneralInfo
          formData={formData}
          onChange={handleChange}
          erroresCampos={erroresCampos}
        />

        {/* Grupos nutricionales */}
        <DietGroupSelector
          grupos={gruposNutricionales}
          gruposSeleccionados={gruposSeleccionados}
          onChange={manejarGrupo}
          error={erroresCampos.ids_grupos}
        />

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
                Define qué alimentos son obligatorios o están prohibidos
                en los menús de esta dieta.
              </p>
            </div>
          </div>

          <div className="border-t border-border pt-5">
            <DietRestrictionSelector
              alimentos={alimentosDisponibles}
              restricciones={restricciones}
              onChange={manejarRestriccion}
              onRemove={eliminarRestriccion}
              error={erroresCampos.restricciones}
            />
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
                disabled={
                  !formData.nombre_dieta.trim() || guardando
                }
                onClick={handleGuardarBorrador}
              >
                {guardando
                  ? "Guardando..."
                  : "Guardar borrador"}
              </Button>
            )}

            <Button
              type="submit"
              variant="health"
              disabled={
                !formData.nombre_dieta.trim() || guardando
              }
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
