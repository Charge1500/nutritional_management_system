
import { Card } from "../Card";

// Etiquetas conocidas. Los campos desconocidos se muestran con su nombre legible.
const nutrientLabels = {
  calorias: "Calorías",
  proteinas: "Proteínas",
  carbohidratos: "Carbohidratos",
  grasas: "Grasas",
  fibra: "Fibra",
  azucares: "Azúcares",
  sodio: "Sodio",
  calcio: "Calcio",
  hierro: "Hierro",
  alergenos: "Alérgenos",
};

// Unidades de los nutrientes conocidos.
const nutrientUnits = {
  calorias: "kcal",
  proteinas: "g",
  carbohidratos: "g",
  grasas: "g",
  fibra: "g",
  azucares: "g",
  sodio: "mg",
  calcio: "mg",
  hierro: "mg",
};

// Propiedades que se muestran en una sección independiente.
const headerProperties = ["descripcion", "porcion", "unidad"];

// Comprueba si un valor es un objeto simple y no un array.
const isPlainObject = (value) =>
  value !== null &&
  typeof value === "object" &&
  !Array.isArray(value);

// Comprueba si un valor contiene una estructura compleja.
const isComplex = (value) =>
  Array.isArray(value) || isPlainObject(value);

// Comprueba si un valor tiene contenido, conservando 0 y false.
const hasContent = (value) => {
  if (value === null || value === undefined) return false;

  if (typeof value === "string") {
    return value.trim() !== "";
  }

  if (Array.isArray(value)) {
    return value.some(hasContent);
  }

  if (isPlainObject(value)) {
    return Object.values(value).some(hasContent);
  }

  return true;
};

// Convierte nombres técnicos en etiquetas legibles.
const formatLabel = (name) => {
  if (nutrientLabels[name]) return nutrientLabels[name];

  const text = name.replaceAll("_", " ").trim();

  return text.charAt(0).toUpperCase() + text.slice(1);
};

// Convierte valores booleanos en texto.
const formatScalar = (value) => {
  if (typeof value === "boolean") {
    return value ? "Sí" : "No";
  }

  return String(value);
};

// Título de la sección.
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

// Muestra la descripción y la porción del alimento.
const NutritionalDescription = ({ descripcion, porcion, unidad }) => {
  const hasDescription = hasContent(descripcion);
  const hasPortion = hasContent(porcion);

  if (!hasDescription && !hasPortion) return null;

  return (
    <div className="mb-5 rounded-xl border border-gray-100 bg-gray-50 p-4">
      {hasDescription && (
        <p className="text-sm leading-6 text-content">
          {descripcion}
        </p>
      )}

      {hasPortion && (
        <p
          className={`text-sm font-semibold text-content ${
            hasDescription ? "mt-3" : ""
          }`}
        >
          Porción: {porcion}
          {unidad ? ` ${unidad}` : ""}
        </p>
      )}
    </div>
  );
};

// Representa un nutriente individual.
const ScalarCard = ({ nombre, valor }) => {
  const unidad =
    typeof valor === "number" ? nutrientUnits[nombre] : undefined;

  return (
    <div className="rounded-xl border border-gray-100 bg-gray-50 p-4">
      <p className="text-xs font-medium uppercase tracking-wide text-content-muted">
        {formatLabel(nombre)}
      </p>

      <p className="mt-2 break-words text-xl font-bold text-content">
        {formatScalar(valor)}
        {unidad && (
          <span className="ml-1 text-sm font-medium text-content-muted">
            {unidad}
          </span>
        )}
      </p>
    </div>
  );
};

// Representa listas de valores sencillos mediante etiquetas.
const Chips = ({ items, highlight }) => (
  <div className="mt-3 flex flex-wrap gap-2">
    {items.map((item, index) => (
      <span
        key={`${item}-${index}`}
        className={`rounded-full border px-3 py-1.5 text-sm font-medium ${
          highlight
            ? "border-amber-200 bg-amber-50 text-amber-800"
            : "border-gray-200 bg-gray-50 text-content"
        }`}
      >
        {formatScalar(item)}
      </span>
    ))}
  </div>
);

// Representa información que contiene listas u objetos.
const ComplexBlock = ({ nombre, valor, nested }) => {
  const wrapperClass = nested
    ? "rounded-xl border border-gray-100 p-4"
    : "border-t border-gray-100 pt-5";

  let body;

  if (Array.isArray(valor)) {
    const items = valor.filter(hasContent);
    const allSimple = items.every((item) => !isComplex(item));

    body = allSimple ? (
      <Chips items={items} highlight={nombre === "alergenos"} />
    ) : (
      <div className="mt-3 space-y-3">
        {items.map((item, index) =>
          isPlainObject(item) ? (
            <div
              key={index}
              className="rounded-xl border border-gray-100 bg-gray-50 p-4"
            >
              <EntryGroup informacion={item} nested />
            </div>
          ) : Array.isArray(item) ? (
            <ComplexBlock
              key={index}
              nombre={nombre}
              valor={item}
              nested
            />
          ) : (
            <Chips key={index} items={[item]} />
          )
        )}
      </div>
    );
  } else {
    body = (
      <div className="mt-3">
        <EntryGroup informacion={valor} nested />
      </div>
    );
  }

  return (
    <div className={wrapperClass}>
      <h3 className="text-sm font-bold text-content">
        {formatLabel(nombre)}
      </h3>

      {body}
    </div>
  );
};

// Organiza los datos sencillos y complejos.
const EntryGroup = ({ informacion, excluded = [], nested = false }) => {
  const entries = Object.entries(informacion).filter(
    ([nombre, valor]) =>
      !excluded.includes(nombre) && hasContent(valor)
  );

  const simples = entries.filter(([, valor]) => !isComplex(valor));
  const complejos = entries.filter(([, valor]) => isComplex(valor));

  if (entries.length === 0) return null;

  return (
    <div className={nested ? "space-y-4" : "space-y-6"}>
      {simples.length > 0 && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {simples.map(([nombre, valor]) => (
            <ScalarCard
              key={nombre}
              nombre={nombre}
              valor={valor}
            />
          ))}
        </div>
      )}

      {complejos.map(([nombre, valor]) => (
        <ComplexBlock
          key={nombre}
          nombre={nombre}
          valor={valor}
          nested={nested}
        />
      ))}
    </div>
  );
};

// Componente de visualización de la ficha nutricional.
export const NutritionalInfoSections = ({ ficha }) => {
  // La API devuelve la información dentro de ficha.
  const informacion = isPlainObject(ficha?.informacion_nutricional)
    ? ficha.informacion_nutricional
    : {};

  const hasVisibleData = Object.values(informacion).some(hasContent);

  if (!ficha || !hasVisibleData) {
    return (
      <Card className="border border-gray-200 shadow-sm">
        <SectionHeading
          title="Información nutricional"
          description="Composición nutricional del alimento."
        />

        <div className="rounded-xl border border-dashed border-gray-300 px-5 py-8 text-center">
          <p className="font-medium text-content">
            Sin información nutricional
          </p>

          <p className="mt-1 text-sm text-content-muted">
            Todavía no se ha registrado una ficha nutricional
            para este alimento.
          </p>
        </div>
      </Card>
    );
  }

  return (
    <Card className="border border-gray-200 shadow-sm">
      <SectionHeading
        title="Información nutricional"
        description="Composición nutricional registrada para este alimento."
      />

      <NutritionalDescription
        descripcion={informacion.descripcion}
        porcion={informacion.porcion}
        unidad={informacion.unidad}
      />

      <EntryGroup
        informacion={informacion}
        excluded={headerProperties}
      />
    </Card>
  );
};
