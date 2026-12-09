
import { useState } from "react";

const fieldClass =
  "w-full rounded-lg border border-surface-300 bg-white px-3 py-2 text-sm outline-none focus:border-health-500";

export const NutritionalValueEditor = ({
  type,
  value,
  onChange,
}) => {
  const [newName, setNewName] = useState("");

  // Agregar un elemento a una lista.
  const handleAddItem = () => {
    onChange([...value, ""]);
  };

  const handleChangeItem = (index, newValue) => {
    const updatedList = value.map((item, currentIndex) =>
      currentIndex === index ? newValue : item
    );

    onChange(updatedList);
  };

  const handleRemoveItem = (index) => {
    onChange(value.filter((_, currentIndex) => currentIndex !== index));
  };

  // Agregar una propiedad a un objeto.
  const handleAddProperty = () => {
    const name = newName.trim();

    if (!name || Object.hasOwn(value, name)) return;

    onChange({
      ...value,
      [name]: "",
    });

    setNewName("");
  };

  const handleChangeProperty = (name, newValue) => {
    onChange({
      ...value,
      [name]: newValue,
    });
  };

  const handleRemoveProperty = (name) => {
    const updatedObject = { ...value };

    delete updatedObject[name];

    onChange(updatedObject);
  };

  // Editor de listas.
  if (type === "array") {
    return (
      <div className="space-y-3">
        {value.map((item, index) => (
          <div key={index} className="flex gap-2">
            <input
              type="text"
              value={item}
              onChange={(event) =>
                handleChangeItem(index, event.target.value)
              }
              placeholder={`Elemento ${index + 1}`}
              className={fieldClass}
            />

            <button
              type="button"
              onClick={() => handleRemoveItem(index)}
              className="text-sm text-red-600 hover:underline"
            >
              Eliminar
            </button>
          </div>
        ))}

        <button
          type="button"
          onClick={handleAddItem}
          className="text-sm font-medium text-health-600 hover:underline"
        >
          + Agregar elemento
        </button>
      </div>
    );
  }

  // Editor de objetos.
  if (type === "object") {
    return (
      <div className="space-y-3">
        {Object.entries(value).map(([name, propertyValue]) => (
          <div key={name} className="flex items-center gap-2">
            <div className="flex-1 space-y-1">
              <label className="text-xs font-medium text-surface-600">
                {name}
              </label>

              <input
                type="text"
                value={propertyValue ?? ""}
                onChange={(event) =>
                  handleChangeProperty(name, event.target.value)
                }
                className={fieldClass}
              />
            </div>

            <button
              type="button"
              onClick={() => handleRemoveProperty(name)}
              className="text-sm text-red-600 hover:underline"
            >
              Eliminar
            </button>
          </div>
        ))}

        <div className="flex gap-2">
          <input
            type="text"
            value={newName}
            onChange={(event) => setNewName(event.target.value)}
            placeholder="Nombre de la propiedad"
            className={fieldClass}
          />

          <button
            type="button"
            onClick={handleAddProperty}
            disabled={!newName.trim() || Object.hasOwn(value, newName.trim())}
            className="text-sm font-medium text-health-600 disabled:opacity-50"
          >
            Agregar
          </button>
        </div>
      </div>
    );
  }

  return null;
};
