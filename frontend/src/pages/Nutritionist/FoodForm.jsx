
import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";

import FoodBasicInfo from "../../components/nutritionist/FoodBasicInfo";
import FoodGroupSelector from "../../components/nutritionist/FoodGroupSelector";
import FoodCompositionSection from "../../components/nutritionist/FoodComposition";

import FieldError from "../../components/FieldError";
import ApiError from "../../components/ApiError";

import { useApiError } from "../../hooks/useApiError";

import {
  obtenerAlimentos,
  obtenerAlimentoPorId,
  crearAlimento,
  actualizarAlimento,
} from "../../services/foodService";

import { obtenerGruposNutricionales } from "../../services/nutritionalGroupService";

const ESTADOS_ALIMENTO = {
  BORRADOR: "borrador",
  GUARDADO: "guardado",
};

// Campos del backend que ya tienen un sitio propio en el formulario.
const CAMPOS_CON_CONTROL = [
  "nombre_alimento",
  "tipo_preparacion",
  "nivel_calorico",
  "ids_ingredientes",
  "id_grupo_nutricional",
];

export const FoodForm = () => {
  const { id } = useParams();
  const navigate = useNavigate();

  const esEdicion = Boolean(id);

  // --------------------------------------------------
  // Estados del formulario
  // --------------------------------------------------

  const [formulario, setFormulario] = useState({
    nombre_alimento: "",
    tipo_alimento: "simple",
    tipo_preparacion: "",
    nivel_calorico: "",
    id_grupo_nutricional: "",
    ids_ingredientes: [],
  });

  const [estadoOriginal, setEstadoOriginal] = useState(null);

  const [alimentosDisponibles, setAlimentosDisponibles] = useState([]);
  const [gruposDisponibles, setGruposDisponibles] = useState([]);

  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);

  const [intentoCarga, setIntentoCarga] = useState(0);

  // Errores de validaciones propias del formulario.
  const [erroresValidacion, setErroresValidacion] = useState({});

  // --------------------------------------------------
  // Manejo independiente de errores
  // --------------------------------------------------

  const {
    error: errorCarga,
    manejarError: manejarErrorCarga,
    limpiarErrores: limpiarErrorCarga,
  } = useApiError();

  const {
    error: errorApi,
    erroresCampos,
    manejarError: manejarErrorApi,
    limpiarErrores: limpiarErroresApi,
    limpiarErrorCampo,
  } = useApiError();

  // --------------------------------------------------
  // Actualizar campos
  // --------------------------------------------------

  const actualizarCampo = (campo, valor) => {
    setFormulario((anterior) => ({
      ...anterior,
      [campo]: valor,
    }));

    setErroresValidacion((anterior) => {
      if (!anterior[campo]) return anterior;

      const resto = { ...anterior };
      delete resto[campo];

      return resto;
    });

    limpiarErrorCampo(campo);
  };

  // --------------------------------------------------
  // Cargar alimentos, grupos y alimento en edición
  // --------------------------------------------------

  useEffect(() => {
    let componenteActivo = true;

    const cargarDatos = async () => {
      try {
        setCargando(true);
        limpiarErrorCarga();

        const [alimentos, grupos, alimentoActual] = await Promise.all([
          obtenerAlimentos(),
          obtenerGruposNutricionales(),
          esEdicion
            ? obtenerAlimentoPorId(Number(id))
            : Promise.resolve(null),
        ]);

        if (!componenteActivo) return;

        // En edición, si el alimento no llegó, mostrar el error.
        if (esEdicion && !alimentoActual) {
          throw new Error("No se pudo cargar el alimento a editar.");
        }

        // No permitir que el alimento se seleccione como ingrediente de sí mismo.
        const alimentosFiltrados = alimentos.filter(
          (alimento) =>
            Number(alimento.id_alimento) !== Number(id)
        );

        setAlimentosDisponibles(alimentosFiltrados);
        setGruposDisponibles(grupos);

        if (alimentoActual) {
          setEstadoOriginal(alimentoActual.estado ?? null);

          setFormulario({
            nombre_alimento: alimentoActual.nombre_alimento ?? "",
            tipo_alimento: alimentoActual.tipo_alimento ?? "simple",
            tipo_preparacion: alimentoActual.tipo_preparacion ?? "",
            nivel_calorico: alimentoActual.nivel_calorico ?? "",

            id_grupo_nutricional:
              alimentoActual.id_grupo_nutricional ??
              alimentoActual.grupo?.id_grupo_nutricional ??
              "",

            ids_ingredientes:
              alimentoActual.ingredientes?.map(
                (ingrediente) => ingrediente.id_alimento
              ) ?? [],
          });
        }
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
    esEdicion,
    intentoCarga,
    manejarErrorCarga,
    limpiarErrorCarga,
  ]);

  // --------------------------------------------------
  // Validaciones locales
  // --------------------------------------------------

  const validarFormulario = () => {
    const errores = {};

    if (!formulario.nombre_alimento.trim()) {
      errores.nombre_alimento = "El nombre es obligatorio.";
    }

    if (!formulario.tipo_preparacion) {
      errores.tipo_preparacion =
        "Selecciona un tipo de preparación.";
    }

    if (!formulario.nivel_calorico) {
      errores.nivel_calorico =
        "Selecciona un nivel calórico.";
    }

    if (!formulario.id_grupo_nutricional) {
      errores.id_grupo_nutricional =
        "Selecciona un grupo nutricional.";
    }

    if (
      formulario.tipo_alimento === "compuesto" &&
      formulario.ids_ingredientes.length === 0
    ) {
      errores.ids_ingredientes =
        "Selecciona al menos un ingrediente.";
    }

    setErroresValidacion(errores);

    return Object.keys(errores).length === 0;
  };

  // --------------------------------------------------
  // Crear o actualizar alimento
  // --------------------------------------------------

  const guardarAlimento = async (estado) => {
    limpiarErroresApi();
    setErroresValidacion({});

    if (!validarFormulario()) return;

    const datosAlimento = {
      nombre_alimento: formulario.nombre_alimento.trim(),
      tipo_alimento: formulario.tipo_alimento,
      tipo_preparacion: formulario.tipo_preparacion,
      nivel_calorico: formulario.nivel_calorico,
      id_grupo_nutricional: Number(
        formulario.id_grupo_nutricional
      ),
      estado,
    };

    // El backend rechaza ids_ingredientes en alimentos simples.
    if (formulario.tipo_alimento === "compuesto") {
      datosAlimento.ids_ingredientes =
        formulario.ids_ingredientes.map(Number);
    }

    try {
      setGuardando(true);

      if (esEdicion) {
        await actualizarAlimento(id, datosAlimento);
      } else {
        await crearAlimento(datosAlimento);
      }

      navigate(-1);
    } catch (err) {
      const errorProcesado = manejarErrorApi(err);

      // Error de negocio que corresponde a un campo concreto.
      if (errorProcesado.codigo === "ALIMENTO_DUPLICADO") {
        setErroresValidacion((anterior) => ({
          ...anterior,
          nombre_alimento:
            "Ya existe un alimento con ese nombre.",
        }));
      }
    } finally {
      setGuardando(false);
    }
  };

  // --------------------------------------------------
  // Estados de carga y error
  // --------------------------------------------------

  if (cargando) {
    return (
      <div className="py-12 text-center text-content-muted">
        Cargando información del alimento...
      </div>
    );
  }

  if (errorCarga) {
    return (
      <div className="mx-auto max-w-3xl space-y-4 rounded-xl border border-red-200 bg-red-50 p-5">
        <ApiError mensaje={errorCarga.mensaje} />

        <p className="text-sm text-red-600">
          Código: {errorCarga.codigo}
        </p>

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => setIntentoCarga((actual) => actual + 1)}
            className="rounded-lg bg-health-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-health-700"
          >
            Reintentar
          </button>

          <button
            type="button"
            onClick={() => navigate(-1)}
            className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-content transition hover:bg-white"
          >
            Volver
          </button>
        </div>
      </div>
    );
  }

  // Un alimento ya guardado no vuelve a borrador.
  const esGuardado =
    esEdicion &&
    estadoOriginal === ESTADOS_ALIMENTO.GUARDADO;

  // Errores del backend que no tienen un control propio en pantalla.
  const erroresSinControl = errorApi
    ? Object.entries(errorApi.campos ?? {}).filter(
        ([campo]) => !CAMPOS_CON_CONTROL.includes(campo)
      )
    : [];

  // Si el error ya se mostró junto a un campo, no repetirlo en el banner.
  const errorYaMostradoEnCampo =
    errorApi?.codigo === "ALIMENTO_DUPLICADO";

  // --------------------------------------------------
  // Render
  // --------------------------------------------------

  return (
    <div className="mx-auto max-w-3xl space-y-6 pb-10">
      <div>
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="mb-3 text-sm font-medium text-health-600 hover:underline"
        >
          ← Regresar
        </button>

        <h1 className="text-2xl font-bold text-content">
          {esEdicion ? "Editar alimento" : "Registrar alimento"}
        </h1>

        <p className="mt-1 text-sm text-content-muted">
          {esEdicion
            ? `Estado actual: ${esGuardado ? "Publicado" : "Borrador"}.`
            : "Completa la información necesaria para registrar el alimento."}
        </p>
      </div>

      {/* Información básica */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-soft">
        <FoodBasicInfo
          nombreAlimento={formulario.nombre_alimento}
          tipoPreparacion={formulario.tipo_preparacion}
          nivelCalorico={formulario.nivel_calorico}
          onNombreChange={(valor) =>
            actualizarCampo("nombre_alimento", valor)
          }
          onTipoPreparacionChange={(valor) =>
            actualizarCampo("tipo_preparacion", valor)
          }
          onNivelCaloricoChange={(valor) =>
            actualizarCampo("nivel_calorico", valor)
          }
        />

        <FieldError
          mensaje={
            erroresValidacion.nombre_alimento ||
            erroresCampos.nombre_alimento
          }
        />

        <FieldError
          mensaje={
            erroresValidacion.tipo_preparacion ||
            erroresCampos.tipo_preparacion
          }
        />

        <FieldError
          mensaje={
            erroresValidacion.nivel_calorico ||
            erroresCampos.nivel_calorico
          }
        />
      </div>

      {/* Composición e ingredientes */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-soft">
        <FoodCompositionSection
          tipoAlimento={formulario.tipo_alimento}
          idsIngredientes={formulario.ids_ingredientes}
          alimentosDisponibles={alimentosDisponibles}
          onTipoAlimentoChange={(valor) =>
            actualizarCampo("tipo_alimento", valor)
          }
          onIngredientesChange={(valor) =>
            actualizarCampo("ids_ingredientes", valor)
          }
        />

        <FieldError
          mensaje={
            erroresValidacion.ids_ingredientes ||
            erroresCampos.ids_ingredientes
          }
        />
      </div>

      {/* Grupo nutricional */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-soft">
        <FoodGroupSelector
          gruposDisponibles={gruposDisponibles}
          idGrupoSeleccionado={formulario.id_grupo_nutricional}
          onGrupoChange={(valor) =>
            actualizarCampo("id_grupo_nutricional", valor)
          }
        />

        <FieldError
          mensaje={
            erroresValidacion.id_grupo_nutricional ||
            erroresCampos.id_grupo_nutricional
          }
        />
      </div>

      {/* Banner general de errores */}
      {errorApi && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-4"
        >
          <p className="font-medium text-red-700">
            {errorYaMostradoEnCampo
              ? "Revisa los campos marcados."
              : errorApi.mensaje}
          </p>

          {erroresSinControl.map(([campo, mensaje]) => (
            <p key={campo} className="mt-1 text-sm text-red-600">
              {campo === "_" ? "" : `${campo}: `}
              {String(mensaje)}
            </p>
          ))}

          <p className="mt-1 text-xs text-red-600">
            Código: {errorApi.codigo}
          </p>
        </div>
      )}

      {/* Acciones */}
      <div className="flex flex-col-reverse justify-end gap-3 sm:flex-row">
        {!esGuardado && (
          <button
            type="button"
            disabled={guardando}
            onClick={() =>
              guardarAlimento(ESTADOS_ALIMENTO.BORRADOR)
            }
            className="rounded-lg border border-slate-300 px-5 py-2.5 text-sm font-medium text-content transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Guardar como borrador
          </button>
        )}

        <button
          type="button"
          disabled={guardando}
          onClick={() =>
            guardarAlimento(ESTADOS_ALIMENTO.GUARDADO)
          }
          className="rounded-lg bg-health-600 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-health-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {guardando
            ? "Guardando..."
            : esGuardado
              ? "Guardar cambios"
              : "Publicar"}
        </button>
      </div>
    </div>
  );
};
