
import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";

import { Button } from "../../components/Button";
import {
  obtenerFichaNutricional,
  guardarFichaNutricional,
} from "../../services/foodService";

import { NutritionalCommonFields } from "../../components/nutritionist/nutritional-info/NutritionalCommonFields";
import { NutritionalField } from "../../components/nutritionist/nutritional-info/ NutritionalField"; 



const NutritionalInfoForm = () => {
  const { id } = useParams();
  const navigate = useNavigate();

  const [data, setData] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Cargar la ficha nutricional del alimento.
  useEffect(() => {
    let componenteActivo = true;

    const cargarFicha = async () => {
      try {
        setLoading(true);
        setError("");

        const respuesta = await obtenerFichaNutricional(id);

        if (componenteActivo) {
          setData(respuesta.informacion_nutricional ?? {});
        }
      } catch (error) {
        if (!componenteActivo) return;

        const codigo = error.response?.data?.codigo;

        // Si el alimento todavía no tiene ficha,
        // iniciamos el formulario vacío.
        if (codigo === "NO_ENCONTRADO") {
          setData({});
        } else {
          setError(
            error.response?.data?.mensaje ||
              "No se pudo cargar la ficha nutricional."
          );
        }
      } finally {
        if (componenteActivo) {
          setLoading(false);
        }
      }
    };

    cargarFicha();

    return () => {
      componenteActivo = false;
    };
  }, [id]);

  // Agregar un atributo personalizado.
  const handleAddField = () => {
    const nombre = prompt("Nombre del nuevo atributo:");

    if (!nombre || !nombre.trim()) return;

    const nombreLimpio = nombre.trim();

    if (Object.hasOwn(data, nombreLimpio)) {
      setError("Ya existe un atributo con ese nombre.");
      return;
    }

    setData((prev) => ({
      ...prev,
      [nombreLimpio]: "",
    }));

    setError("");
  };

  // Actualizar el valor de un atributo personalizado.
  const handleChangeField = (name, value) => {
    setData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  // Cambiar el nombre de un atributo personalizado.
  const handleRenameField = (oldName) => {
    const newName = prompt("Nuevo nombre del atributo:", oldName);

    if (!newName || !newName.trim()) return;

    const name = newName.trim();

    if (name !== oldName && Object.hasOwn(data, name)) {
      setError("Ya existe un atributo con ese nombre.");
      return;
    }

    setData((prev) => {
      const next = {};
      Object.entries(prev).forEach(([key, value]) => {
        next[key === oldName ? name : key] = value;
      });
      return next;
    });

    setError("");
  };

  // Eliminar un atributo personalizado.
  const handleRemoveField = (name) => {
    setData((prev) => {
      const next = { ...prev };
      delete next[name];
      return next;
    });
  };

  // Guardar la ficha nutricional.
 const handleSubmit = async (event) => {
  event.preventDefault();

  try {
    setSaving(true);
    setError("");

    await guardarFichaNutricional(id, {
      informacion_nutricional: data,
    });

    navigate(-1);
  } catch (error) {
    setError(
      error.response?.data?.mensaje ||
        "No se pudo guardar la ficha nutricional."
    );
  } finally {
    setSaving(false);
  }
};

  if (loading) {
    return (
      <div className="flex justify-center py-12">
        <p className="text-content-muted">
          Cargando ficha nutricional...
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6 p-6">
      {/* Encabezado */}
      <div>
        <button
          type="button"
          onClick={() => navigate(`/nutricionista/alimentos/${id}`)}
          className="mb-3 text-sm font-medium text-health-600 hover:underline"
        >
          ← Regresar al alimento
        </button>

        <h1 className="text-2xl font-bold text-content">
          Ficha nutricional
        </h1>

        <p className="mt-1 text-sm text-content-muted">
          Registra y modifica la información nutricional del alimento.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Campos habituales */}
        <section className="rounded-xl border border-border bg-surface p-5">
          <NutritionalCommonFields
            value={data}
            onChange={setData}
          />
        </section>

        {/* Atributos personalizados */}
        <section className="space-y-4 rounded-xl border border-border bg-surface p-5">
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
              onClick={handleAddField}
            >
              + Agregar atributo
            </Button>
          </div>

          {Object.entries(data)
            .filter(
              ([name]) =>
                ![
                  "descripcion",
                  "porcion",
                  "unidad",
                  "calorias",
                  "proteinas",
                  "carbohidratos",
                  "grasas",
                  "alergenos",
                ].includes(name)
            )
            .map(([name, value]) => (
              <div
                key={name}
                className="space-y-3 rounded-lg border border-border p-4"
              >
                <div className="flex items-center justify-between gap-3">
                  <h3 className="font-medium text-content">
                    {name}
                  </h3>

                  <div className="flex gap-3">
                    <button
                      type="button"
                      onClick={() => handleRenameField(name)}
                      className="text-sm text-health-600 hover:underline"
                    >
                      Renombrar
                    </button>

                    <button
                      type="button"
                      onClick={() => handleRemoveField(name)}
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
                    handleChangeField(name, nextValue)
                  }
                />
              </div>
            ))}

          {Object.keys(data).filter(
            (name) =>
              ![
                "descripcion",
                "porcion",
                "unidad",
                "calorias",
                "proteinas",
                "carbohidratos",
                "grasas",
                "alergenos",
              ].includes(name)
          ).length === 0 && (
            <p className="text-sm text-content-muted">
              Todavía no has agregado información adicional.
            </p>
          )}
        </section>

        {/* Mensajes */}
        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {success && (
          <div className="rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-700">
            {success}
          </div>
        )}

        {/* Acciones */}
        <div className="flex justify-end gap-3">
          <Button
            type="button"
            variant="outline"
            disabled={saving}
            onClick={() => navigate(`/nutricionista/alimentos/${id}`)}
          >
            Cancelar
          </Button>

          <Button type="submit" disabled={saving}>
            {saving ? "Guardando..." : "Guardar ficha"}
          </Button>
        </div>
      </form>
    </div>
  );
};

export default NutritionalInfoForm;
