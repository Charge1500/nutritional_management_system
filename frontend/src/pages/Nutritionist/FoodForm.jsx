import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";

import FoodBasicInfo from "../../components/nutritionist/FoodBasicInfo";
import FoodGroupSelector from "../../components/nutritionist/FoodGroupSelector";
import FoodCompositionSection from "../../components/nutritionist/FoodComposition";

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

// Convierte cualquier error de axios en un objeto con forma fija.
const obtenerErrorApi = (error) => {
  // Sin respuesta: red caída, CORS o servidor apagado.
  if (!error.response) {
    return {
      codigo: "SIN_CONEXION",
      mensaje: "No se pudo conectar con el servidor.",
      campos: {},
    };
  }

  const datos = error.response.data;

  return {
    codigo: datos?.codigo ?? "ERROR_DESCONOCIDO",
    mensaje:
      datos?.mensaje ?? "Ha ocurrido un error al procesar la solicitud.",
    campos:
      datos?.campos && typeof datos.campos === "object" ? datos.campos : {},
  };
};

// Muestra el error de un campo (no pinta nada si no hay mensaje).
const ErrorCampo = ({ mensaje }) =>
  mensaje ? <p className="mt-2 text-sm text-red-600">{mensaje}</p> : null;

export const FoodForm = () => {
  const { id } = useParams();
  const navigate = useNavigate();

  const esEdicion = Boolean(id);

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

  const [errorCarga, setErrorCarga] = useState(null);
  const [errorApi, setErrorApi] = useState(null);
  const [erroresValidacion, setErroresValidacion] = useState({});

  // Actualizar un campo y limpiar su error mientras el usuario lo corrige.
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
  };

  // Cargar alimentos, grupos y, si corresponde, el alimento que se edita.
  useEffect(() => {
    let componenteActivo = true;

    const cargarDatos = async () => {
      try {
        setCargando(true);
        setErrorCarga(null);

        const [alimentos, grupos, alimentoActual] = await Promise.all([
          obtenerAlimentos(),
          obtenerGruposNutricionales(),
          esEdicion ? obtenerAlimentoPorId(id) : Promise.resolve(null),
        ]);

        if (!componenteActivo) return;

      
        console.log("FoodForm -> id:", id, "| esEdicion:", esEdicion);
        console.log("FoodForm -> alimentoActual:", alimentoActual);

        // En edición, si el alimento no llegó, avisar en vez de mostrar
        // un formulario vacío.
        if (esEdicion && !alimentoActual) {
          setErrorCarga({
            codigo: "NO_ENCONTRADO",
            mensaje: "No se pudo cargar el alimento a editar.",
            campos: {},
          });
          return;
        }

        // No permitir que el alimento se seleccione como ingrediente de sí mismo.
        const alimentosFiltrados = alimentos.filter(
          (alimento) => Number(alimento.id_alimento) !== Number(id)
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
            // El detalle puede traer el grupo suelto o anidado.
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
      } catch (error) {
        if (!componenteActivo) return;

        setErrorCarga(obtenerErrorApi(error));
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
  }, [id, esEdicion]);

  // Solo validaciones de comodidad (campos vacíos).
  // Las reglas de negocio las valida el backend.
  const validarFormulario = () => {
    const errores = {};

    if (!formulario.nombre_alimento.trim()) {
      errores.nombre_alimento = "El nombre es obligatorio.";
    }

    if (!formulario.tipo_preparacion) {
      errores.tipo_preparacion = "Selecciona un tipo de preparación.";
    }

    if (!formulario.nivel_calorico) {
      errores.nivel_calorico = "Selecciona un nivel calórico.";
    }

    if (!formulario.id_grupo_nutricional) {
      errores.id_grupo_nutricional = "Selecciona un grupo nutricional.";
    }

    if (
      formulario.tipo_alimento === "compuesto" &&
      formulario.ids_ingredientes.length === 0
    ) {
      errores.ids_ingredientes = "Selecciona al menos un ingrediente.";
    }

    setErroresValidacion(errores);

    return Object.keys(errores).length === 0;
  };

  // Crear o actualizar el alimento.
  const guardarAlimento = async (estado) => {
    setErrorApi(null);
    setErroresValidacion({});

    if (!validarFormulario()) return;

    const datosAlimento = {
      nombre_alimento: formulario.nombre_alimento.trim(),
      tipo_alimento: formulario.tipo_alimento,
      tipo_preparacion: formulario.tipo_preparacion,
      nivel_calorico: formulario.nivel_calorico,
      id_grupo_nutricional: Number(formulario.id_grupo_nutricional),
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
    } catch (error) {
      const errorProcesado = obtenerErrorApi(error);

      // Errores por campo (422): se muestran junto a cada control.
      const erroresCampo = { ...errorProcesado.campos };

      // Error de negocio que corresponde a un campo concreto.
      if (errorProcesado.codigo === "ALIMENTO_DUPLICADO") {
        erroresCampo.nombre_alimento =
          "Ya existe un alimento con ese nombre.";
      }

      setErroresValidacion(erroresCampo);
      setErrorApi(errorProcesado);
    } finally {
      setGuardando(false);
    }
  };

  if (cargando) {
    return (
      <div className="py-12 text-center text-content-muted">
        Cargando información del alimento...
      </div>
    );
  }

  if (errorCarga) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-5">
        <p className="font-medium text-red-700">{errorCarga.mensaje}</p>
        <p className="mt-1 text-sm text-red-600">
          Código: {errorCarga.codigo}
        </p>
      </div>
    );
  }

  // Un alimento ya guardado no vuelve a borrador.
  const esGuardado =
    esEdicion && estadoOriginal === ESTADOS_ALIMENTO.GUARDADO;

  // Errores del backend que no tienen un control propio en pantalla.
  const erroresSinControl = errorApi
    ? Object.entries(errorApi.campos).filter(
        ([campo]) => !CAMPOS_CON_CONTROL.includes(campo)
      )
    : [];

  // Si el error ya se mostró junto a un campo, no repetirlo en el banner.
  const errorYaMostradoEnCampo = errorApi?.codigo === "ALIMENTO_DUPLICADO";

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
          onNombreChange={(valor) => actualizarCampo("nombre_alimento", valor)}
          onTipoPreparacionChange={(valor) =>
            actualizarCampo("tipo_preparacion", valor)
          }
          onNivelCaloricoChange={(valor) =>
            actualizarCampo("nivel_calorico", valor)
          }
        />

        <ErrorCampo mensaje={erroresValidacion.nombre_alimento} />
        <ErrorCampo mensaje={erroresValidacion.tipo_preparacion} />
        <ErrorCampo mensaje={erroresValidacion.nivel_calorico} />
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

        <ErrorCampo mensaje={erroresValidacion.ids_ingredientes} />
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

        <ErrorCampo mensaje={erroresValidacion.id_grupo_nutricional} />
      </div>

      {/* Banner general: errores de negocio, de red y campos sin control */}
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
            onClick={() => guardarAlimento(ESTADOS_ALIMENTO.BORRADOR)}
            className="rounded-lg border border-slate-300 px-5 py-2.5 text-sm font-medium text-content transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Guardar como borrador
          </button>
        )}

        <button
          type="button"
          disabled={guardando}
          onClick={() => guardarAlimento(ESTADOS_ALIMENTO.GUARDADO)}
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