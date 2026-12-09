
const TIPOS_PREPARACION = [
  { value: "entrante", label: "Entrante" },
  { value: "plato_fuerte", label: "Plato fuerte" },
  { value: "bebida", label: "Bebida" },
  { value: "postre", label: "Postre" },
];

const NIVELES_CALORICOS = [
  { value: "bajo", label: "Bajo" },
  { value: "medio", label: "Medio" },
  { value: "alto", label: "Alto" },
];

const  FoodBasicInfo = ({
  nombreAlimento,
  tipoPreparacion,
  nivelCalorico,
  onNombreChange,
  onTipoPreparacionChange,
  onNivelCaloricoChange,
}) => {
  return (
    <section className="space-y-5">
      <div>
        <h2 className="text-lg font-semibold text-content">
          Información básica
        </h2>
        <p className="mt-1 text-sm text-content-muted">
          Introduce los datos principales del alimento.
        </p>
      </div>

      {/* Nombre del alimento */}
      <div className="space-y-2">
        <label
          htmlFor="nombre_alimento"
          className="block text-sm font-medium text-content"
        >
          Nombre del alimento
        </label>

        <input
          id="nombre_alimento"
          type="text"
          value={nombreAlimento}
          onChange={(e) => onNombreChange(e.target.value)}
          placeholder="Ej. Ensalada de lechuga y tomate"
          className="w-full rounded-lg border border-slate-300 px-4 py-2.5 text-sm outline-none transition focus:border-health-500 focus:ring-2 focus:ring-health-100"
        />
      </div>

      {/* Tipo de preparación */}
      <div className="space-y-2">
        <label
          htmlFor="tipo_preparacion"
          className="block text-sm font-medium text-content"
        >
          Tipo de preparación
        </label>

        <select
          id="tipo_preparacion"
          value={tipoPreparacion}
          onChange={(e) => onTipoPreparacionChange(e.target.value)}
          className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm outline-none transition focus:border-health-500 focus:ring-2 focus:ring-health-100"
        >
          <option value="">Selecciona un tipo de preparación</option>

          {TIPOS_PREPARACION.map((tipo) => (
            <option key={tipo.value} value={tipo.value}>
              {tipo.label}
            </option>
          ))}
        </select>
      </div>

      {/* Nivel calórico */}
      <div className="space-y-2">
        <label
          htmlFor="nivel_calorico"
          className="block text-sm font-medium text-content"
        >
          Nivel calórico
        </label>

        <select
          id="nivel_calorico"
          value={nivelCalorico}
          onChange={(e) => onNivelCaloricoChange(e.target.value)}
          className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm outline-none transition focus:border-health-500 focus:ring-2 focus:ring-health-100"
        >
          <option value="">Selecciona un nivel calórico</option>

          {NIVELES_CALORICOS.map((nivel) => (
            <option key={nivel.value} value={nivel.value}>
              {nivel.label}
            </option>
          ))}
        </select>
      </div>
    </section>
  );
};

export default FoodBasicInfo;
