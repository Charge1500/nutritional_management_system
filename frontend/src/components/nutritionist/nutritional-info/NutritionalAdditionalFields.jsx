
import { useState } from "react";

import { Button } from "../../Button";
import { Input } from "../../Input";
import { Modal } from "../../Modal";
import { NutritionalField } from "./ NutritionalField";

// Campos que ya se muestran en NutritionalCommonFields.
const COMMON_FIELDS = [
  "descripcion",
  "porcion",
  "unidad",
  "calorias",
  "proteinas",
  "carbohidratos",
  "grasas",
  "alergenos",
];

export const NutritionalAdditionalFields = ({
  data,
  onAddField,
  onRenameField,
  onRemoveField,
  onChangeField,
}) => {
  const [modalAbierto, setModalAbierto] = useState(false);
  const [nombreNuevo, setNombreNuevo] = useState("");
  const [errorNombre, setErrorNombre] = useState("");

  // Obtenemos únicamente los atributos personalizados.
  const additionalFields = Object.entries(data).filter(
    ([name]) => !COMMON_FIELDS.includes(name)
  );

  const cerrarModal = () => {
    setModalAbierto(false);
    setNombreNuevo("");
    setErrorNombre("");
  };

  const abrirModal = () => {
    setNombreNuevo("");
    setErrorNombre("");
    setModalAbierto(true);
  };

  // Validar y agregar el nuevo atributo.
  const handleAddAttribute = () => {
    const nombreLimpio = nombreNuevo.trim();

    // Validar que el nombre no esté vacío.
    if (!nombreLimpio) {
      setErrorNombre("El nombre del atributo es obligatorio.");
      return;
    }

    // Comprobar si ya existe, ignorando mayúsculas y minúsculas.
    const yaExiste = Object.keys(data).some(
      (nombre) =>
        nombre.trim().toLowerCase() === nombreLimpio.toLowerCase()
    );

    if (yaExiste) {
      setErrorNombre("Ya existe un atributo con ese nombre.");
      return;
    }

    // Enviar el nombre al componente padre.
    onAddField(nombreLimpio);

    cerrarModal();
  };

  return (
    <section className="space-y-4 rounded-xl border border-border bg-surface p-5">
      {/* Encabezado y botón para agregar */}
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-content">
            Información adicional
          </h2>

          <p className="mt-1 text-sm text-content-muted">
            Agrega otros datos nutricionales que necesites registrar.
          </p>
        </div>

        <Button
          type="button"
          variant="outline"
          onClick={abrirModal}
        >
          + Agregar atributo
        </Button>
      </div>

      {/* Modal para introducir el nombre del atributo */}
      <Modal
        isOpen={modalAbierto}
        onClose={cerrarModal}
        title="Agregar atributo"
      >
        <div className="space-y-5">
          <p className="text-sm text-content-muted">
            Introduce el nombre del nuevo dato nutricional que deseas registrar.
          </p>

          <Input
            id="nombre-atributo"
            label="Nombre del atributo"
            placeholder="Ej. Fibra, sodio, calcio..."
            value={nombreNuevo}
            onChange={(e) => {
              setNombreNuevo(e.target.value);
              setErrorNombre("");
            }}
            error={errorNombre}
            autoFocus
            maxLength={50}
          />

          <div className="flex justify-end gap-3">
            <Button
              type="button"
              variant="outline"
              onClick={cerrarModal}
            >
              Cancelar
            </Button>

            <Button
              type="button"
              onClick={handleAddAttribute}
            >
              Agregar atributo
            </Button>
          </div>
        </div>
      </Modal>

      {/* Lista de atributos personalizados */}
      {additionalFields.map(([name, value]) => (
        <div
          key={name}
          className="space-y-3 rounded-lg border border-border p-4"
        >
          <div className="flex items-center justify-between gap-3">
            <h3 className="font-medium text-content">{name}</h3>

            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => onRenameField(name)}
                className="text-sm text-health-600 hover:underline"
              >
                Renombrar
              </button>

              <button
                type="button"
                onClick={() => onRemoveField(name)}
                className="text-sm text-red-600 hover:underline"
              >
                Eliminar
              </button>
            </div>
          </div>

          <NutritionalField
            name={name}
            value={value}
            allowTypeChange
            onChange={(nextValue) =>
              onChangeField(name, nextValue)
            }
          />
        </div>
      ))}

      {/* Estado vacío */}
      {additionalFields.length === 0 && (
        <p className="text-sm text-content-muted">
          Todavía no has agregado información adicional.
        </p>
      )}
    </section>
  );
};
