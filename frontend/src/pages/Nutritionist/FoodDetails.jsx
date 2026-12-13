
import { useState, useEffect } from "react";
import { useParams, useNavigate, useLocation } from "react-router-dom";

import { obtenerAlimentoPorId,
  eliminarAlimento
 } from "../../services/foodService";

import { Card } from "../../components/Card";
import { Button } from "../../components/Button";
import ApiError from "../../components/ApiError";

import { useAuth } from "../../hooks/useAuth";
import { useApiError } from "../../hooks/useApiError";

import { NutritionalInfoSections } from "../../components/nutritionist/NutritionalInfo";
import { formatearFecha } from "../../utils/dateUtils";
import { ConfirmModal } from "../../components/ConfirmModal";

const TIPOS_PREPARACION = [
  { value: "entrante", label: "Entrante" },
  { value: "plato_fuerte", label: "Plato fuerte" },
  { value: "bebida", label: "Bebida" },
  { value: "postre", label: "Postre" },
];

// Muestra un dato individual con su etiqueta y valor.
const InfoItem = ({ label, value }) => (
  <div className="rounded-xl border border-gray-200 bg-background p-4">
    <p className="text-xs font-medium uppercase tracking-wide text-content-muted">
      {label}
    </p>

    <p className="mt-2 break-words font-semibold text-content">
      {value ?? "No disponible"}
    </p>
  </div>
);

// Título reutilizable para las secciones.
const SectionHeading = ({ title, description }) => (
  <div className="mb-5">
    <h2 className="text-lg font-bold tracking-tight text-content">
      {title}
    </h2>

    {description && (
      <p className="mt-1 text-sm leading-6 text-content-muted">
        {description}
      </p>
    )}
  </div>
);

// Página de detalles de un alimento.
export const FoodDetails = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();

  const { user } = useAuth();

  const [food, setFood] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [modalEliminarAbierto, setModalEliminarAbierto] = useState(false);
  const [intentoCarga, setIntentoCarga] = useState(0);
  

  const {
    error,
    manejarError,
    limpiarErrores,
  } = useApiError();

  const [eliminando, setEliminando] = useState(false);

const {
  error: errorEliminar,
  manejarError: manejarErrorEliminar,
  limpiarErrores: limpiarErrorEliminar,
} = useApiError();

  // Carga el alimento desde el backend.
  useEffect(() => {
    let componenteActivo = true;

    const cargarAlimento = async () => {
      try {
        setCargando(true);
        limpiarErrores();

        const data = await obtenerAlimentoPorId(Number(id));

        if (!componenteActivo) return;

        setFood(data);
      } catch (err) {
        if (!componenteActivo) return;

        manejarError(err);
        setFood(null);
      } finally {
        if (componenteActivo) {
          setCargando(false);
        }
      }
    };

    cargarAlimento();

    return () => {
      componenteActivo = false;
    };
  }, [
    id,
    location.key,
    intentoCarga,
    manejarError,
    limpiarErrores,
  ]);

  // Estado de carga.
  if (cargando) {
    return (
      <section className="mx-auto max-w-7xl py-12 text-center">
        <p className="text-sm text-content-muted">
          Cargando información del alimento...
        </p>
      </section>
    );
  }

  // Alimento inexistente o error en la petición.
  if (error || !food) {
    return (
      <section className="mx-auto max-w-3xl py-8">
        <Card className="py-12 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-food-50">
            <span className="text-2xl font-semibold text-food-600">
              !
            </span>
          </div>

          <h1 className="mt-4 text-xl font-bold text-content">
            Alimento no disponible
          </h1>

          <div className="mx-auto mt-2 max-w-md">
            <ApiError
              mensaje={
                error?.mensaje ||
                "No se encontró el alimento solicitado."
              }
            />
          </div>

          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Button
              variant="outline"
              onClick={() => navigate(-1)}
            >
              Volver
            </Button>

            {error && (
              <Button
                variant="health"
                onClick={() => setIntentoCarga((actual) => actual + 1)}
              >
                Reintentar
              </Button>
            )}
          </div>
        </Card>
      </section>
    );
  }

  // Datos relacionados recibidos directamente del backend.
  const grupo = food.grupo;
  const ingredientes = food.ingredientes ?? [];
  const creador = food.creador;

  const nombreNutricionista = creador?.nombre ?? "Usuario no disponible";

  // El creador y el jefe de nutrición pueden editar.
  const puedeEditar =
    Boolean(user) &&
    (
      user.id_usuario === food.id_creador ||
      user.rol === "jefe"
    );

  // Navega al formulario en modo edición.
  const handleEditar = () => {
    navigate(`/nutricionista/alimentos/${food.id_alimento}/editar`);
  };

  const handleEditarFicha = () => {
    navigate(`/nutricionista/alimentos/${food.id_alimento}/ficha`);
  };


  const handleEliminar = async () => {
  if (eliminando) return;

  try {
    setEliminando(true);
    limpiarErrorEliminar();

    await eliminarAlimento(food.id_alimento);

    const rutaBase =
      user.rol === "jefe" ? "/jefe" : "/nutricionista";

    navigate(`${rutaBase}/alimentos`, {
      replace: true,
      state: { actualizar: true },
    });

  } catch (err) {
    manejarErrorEliminar(err);
  } finally {
    setEliminando(false);
    setModalEliminarAbierto(false);
  }
};

  // Estado del alimento.
  const estilosEstado = {
    aprobado: "bg-status-approved/10 text-status-approved",
    pendiente: "bg-status-pending/10 text-status-pending",
    rechazado: "bg-status-rejected/10 text-status-rejected",
    borrador: "bg-status-draft/10 text-status-draft",
    guardado: "bg-health-50 text-health-700",
  };

  const estado = food.estado ?? "Sin estado";

  const estiloEstado =
    estilosEstado[food.estado] ?? "bg-gray-100 text-gray-700";

  const estadoFormateado =
    estado.charAt(0).toUpperCase() + estado.slice(1);

  const tipoAlimento =
    food.tipo_alimento === "compuesto" ? "Compuesto" : "Simple";

  return (
    <section className="mx-auto max-w-7xl space-y-6 pb-8">

      {/* Navegación y acciones */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Button
          variant="ghost"
          onClick={() => navigate(-1)}
          className="gap-2 px-2"
        >
          <span aria-hidden="true">←</span>
          Volver a alimentos
        </Button>

      {puedeEditar && (
  <div className="flex flex-wrap gap-3">

    <Button
      variant="outline"
      onClick={handleEditarFicha}
      disabled={eliminando}
    >
      {food.ficha?.informacion_nutricional
        ? "Editar ficha nutricional"
        : "Agregar ficha nutricional"}
    </Button>

    <Button
      variant="health"
      onClick={handleEditar}
      disabled={eliminando}
    >
      Editar alimento
    </Button>

  <Button
  variant="food"
  onClick={() => {
    limpiarErrorEliminar();
    setModalEliminarAbierto(true);
  }}
  disabled={eliminando}
>
  Eliminar alimento
</Button>

  </div>
)}
      </div>
{errorEliminar && (
  <div className="space-y-2">
    <ApiError mensaje={errorEliminar.mensaje} />

    {errorEliminar.codigo && (
      <p className="text-xs text-content-muted">
        Código: {errorEliminar.codigo}
      </p>
    )}
  </div>
)}
      {/* Encabezado principal */}
      <header className="rounded-2xl border border-gray-200 bg-surface p-6 shadow-soft sm:p-8">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">

          <div className="min-w-0 space-y-3">
            <p className="text-xs font-bold uppercase tracking-wide text-health-600">
              Catálogo de alimentos / Detalles
            </p>

            <div className="flex flex-wrap items-center gap-3">
              <h1 className="break-words text-2xl font-bold tracking-tight text-content sm:text-3xl">
                {food.nombre_alimento}
              </h1>

              <span
                className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ${estiloEstado}`}
              >
                {estadoFormateado}
              </span>
            </div>

            <p className="text-sm leading-6 text-content-muted">
              Consulta las características, los grupos nutricionales
              y la información de registro de este alimento.
            </p>
          </div>

          <div className="shrink-0 rounded-xl border border-gray-200 bg-background px-5 py-4 sm:min-w-32">
            <p className="text-xs font-medium text-content-muted">
              Identificador
            </p>

            <p className="mt-1 text-2xl font-bold text-content">
              #{food.id_alimento}
            </p>
          </div>

        </div>
      </header>

      {/* Información general */}
      <Card className="shadow-soft">
        <SectionHeading
          title="Información general"
          description="Características principales del alimento registrado."
        />

        <div className="grid grid-cols-1 gap-4 border-t border-gray-100 pt-5 sm:grid-cols-2 lg:grid-cols-4">

          <InfoItem
            label="Tipo de alimento"
            value={tipoAlimento}
          />

          <InfoItem
            label="Preparación"
            value={
              TIPOS_PREPARACION.find(
                (tipo) => tipo.value === food.tipo_preparacion
              )?.label ?? food.tipo_preparacion
            }
          />

          <InfoItem
            label="Nivel calórico"
            value={food.nivel_calorico || "No especificado"}
          />

          <InfoItem
            label="Fecha de creación"
            value={formatearFecha(food.fecha_creacion)}
          />

        </div>
      </Card>

      {/* Ingredientes de alimentos compuestos */}
      {food.tipo_alimento === "compuesto" && (
        <Card className="shadow-soft">
          <SectionHeading
            title="Ingredientes"
            description="Alimentos que componen este plato y sus cantidades."
          />

          {ingredientes.length === 0 ? (
            <div className="rounded-xl border border-dashed border-gray-300 px-5 py-8 text-center">
              <p className="font-medium text-content">
                Sin ingredientes registrados
              </p>

              <p className="mt-1 text-sm text-content-muted">
                Todavía no se han asociado ingredientes a este plato.
              </p>
            </div>
          ) : (
            <div className="overflow-hidden rounded-xl border border-gray-200">
              {ingredientes.map((ingrediente, index) => (
                <div
                  key={
                    ingrediente.id_alimento_ingrediente ??
                    ingrediente.id_alimento ??
                    index
                  }
                  className={`flex items-center justify-between gap-4 p-4 ${
                    index !== ingredientes.length - 1
                      ? "border-b border-gray-100"
                      : ""
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-health-50 text-health-700">
                      ◈
                    </div>

                    <h3 className="break-words font-medium text-content">
                      {ingrediente.nombre_alimento}
                    </h3>
                  </div>

                  <span className="shrink-0 rounded-lg bg-background px-3 py-2 text-sm font-semibold text-content">
                    {ingrediente.cantidad} {ingrediente.unidad_medida}
                  </span>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {/* Grupo nutricional */}
      <Card className="shadow-soft">
        <SectionHeading
          title="Grupo nutricional"
          description="Grupo al que pertenece este alimento."
        />

        {grupo ? (
          <div className="flex flex-col gap-4 rounded-xl border border-gray-200 bg-background p-5 sm:flex-row sm:items-center sm:justify-between">

            <div className="flex min-w-0 items-center gap-4">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-health-50 text-health-700">
                <span className="text-xl" aria-hidden="true">
                  ◈
                </span>
              </div>

              <div className="min-w-0">
                <h3 className="font-semibold text-content">
                  {grupo.nombre_grupo}
                </h3>

                <p className="mt-1 text-sm text-content-muted">
                  Grupo nutricional #{grupo.id_grupo_nutricional}
                </p>
              </div>
            </div>

            <Button
              variant="outline"
              onClick={() =>
                navigate(
                  `/nutricionista/grupos/${grupo.id_grupo_nutricional}`
                )
              }
            >
              Ver detalles
            </Button>

          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-gray-300 p-6 text-center">
            <p className="text-sm text-content-muted">
              Este alimento no tiene un grupo nutricional asociado.
            </p>
          </div>
        )}
      </Card>

      {/* Ficha nutricional */}
      <NutritionalInfoSections ficha={food.ficha} />

      {/* Registro del alimento */}
      <Card className="shadow-soft">
        <SectionHeading
          title="Registro del alimento"
          description="Información del profesional que creó el registro."
        />

        <div className="flex items-center gap-4 rounded-xl border border-gray-200 bg-background p-5">

          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-health-100 font-bold text-health-700">
            {creador?.nombre?.charAt(0)?.toUpperCase() ?? "N"}
          </div>

          <div className="min-w-0">
            <p className="text-xs font-medium uppercase tracking-wide text-content-muted">
              Nutricionista creador
            </p>

            <p className="mt-1 break-words font-semibold text-content">
              {nombreNutricionista}
            </p>

            <p className="mt-1 text-sm text-content-muted">
              ID de usuario: {food.id_creador ?? "—"}
            </p>
          </div>

        </div>
      </Card>
<ConfirmModal
  abierto={modalEliminarAbierto}
  titulo="Eliminar alimento"
  mensaje={`¿Estás segura de que deseas eliminar "${food.nombre_alimento}"? Esta acción no se puede deshacer.`}
  textoConfirmar="Eliminar alimento"
  textoCancelar="Cancelar"
  cargando={eliminando}
  peligro={true}
  onConfirmar={handleEliminar}
  onCancelar={() => setModalEliminarAbierto(false)}
/>
    </section>
  );
};
