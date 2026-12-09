
import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../hooks/useAuth";
import { obtenerNutricionistas } from "../../services/userService";
import { crearSolicitud } from "../../services/menuService";
import { Card } from "../../components/Card";
import { Button } from "../../components/Button";

export const SolicitarRevalorizacion = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [idNutricionista, setIdNutricionista] = useState("");
  const [descripcion, setDescripcion] = useState("");
  const [mensaje, setMensaje] = useState(null);
  const [error, setError] = useState(null);

  // Estados para los nutricionistas obtenidos desde el backend.
  const [nutricionistas, setNutricionistas] = useState([]);
  const [cargandoNutricionistas, setCargandoNutricionistas] = useState(true);
  const [errorNutricionistas, setErrorNutricionistas] = useState(null);

  const idUsuario = user?.id_usuario;

  // Cargamos los nutricionistas desde FastAPI.
  useEffect(() => {
    if (!idUsuario) return;

    let activo = true;

    const cargarNutricionistas = async () => {
      setCargandoNutricionistas(true);
      setErrorNutricionistas(null);

      try {
        const datos = await obtenerNutricionistas();

        if (activo) {
          setNutricionistas(datos);
        }
      } catch (err) {
        if (activo) {
          setErrorNutricionistas(
            "No se pudieron cargar los nutricionistas disponibles."
          );
        }
      } finally {
        if (activo) {
          setCargandoNutricionistas(false);
        }
      }
    };

    cargarNutricionistas();

    return () => {
      activo = false;
    };
  }, [idUsuario]);

  // Si no hay usuario, mostramos un aviso.
  if (!user) {
    return (
      <Card>
        <p className="text-sm text-content-muted">
          No se encontró el usuario.
        </p>

        <Button onClick={() => navigate("/paciente")} className="mt-4">
          Volver al panel
        </Button>
      </Card>
    );
  }

  // Envío de la solicitud (temporalmente mediante mockData).
  const handleSubmit = (e) => {
    e.preventDefault();

    setError(null);
    setMensaje(null);

    if (!idNutricionista) {
      setError("Debes seleccionar un nutricionista.");
      return;
    }

    if (!descripcion.trim()) {
      setError("Debes escribir el motivo de la solicitud.");
      return;
    }

    const { solicitud, error: errorCrear } = crearSolicitud(
      user.id_usuario,
      Number(idNutricionista),
      descripcion.trim()
    );

    if (errorCrear) {
      setError(errorCrear);
      return;
    }

    setMensaje("Solicitud enviada correctamente.");

    setTimeout(() => navigate("/paciente"), 1500);
  };

  return (
    <section className="mx-auto max-w-2xl space-y-6">
      <header>
        <h1 className="text-2xl font-bold text-content">
          Solicitar revalorización
        </h1>

        <p className="mt-1 text-sm text-content-muted">
          Selecciona un nutricionista y explica el motivo de tu solicitud.
        </p>
      </header>

      <Card className="space-y-4">
        <form onSubmit={handleSubmit} className="space-y-4">

          {/* Selector de nutricionista */}
          <div>
            <label className="block text-sm font-medium text-content">
              Nutricionista
            </label>

            <select
              value={idNutricionista}
              onChange={(e) => setIdNutricionista(e.target.value)}
              disabled={
                cargandoNutricionistas ||
                !!errorNutricionistas ||
                nutricionistas.length === 0
              }
              className="mt-1 w-full rounded-md border px-3 py-2 text-sm"
            >
              <option value="">
                {cargandoNutricionistas
                  ? "Cargando nutricionistas..."
                  : errorNutricionistas
                    ? "Error al cargar nutricionistas"
                    : nutricionistas.length === 0
                      ? "No hay nutricionistas disponibles"
                      : "Selecciona un nutricionista"}
              </option>

              {nutricionistas.map((nutri) => (
                <option key={nutri.id_usuario} value={nutri.id_usuario}>
                  {nutri.nombre} — {
                    nutri.especialidad ||
                    (nutri.rol === "jefe" ? "Jefe" : "Sin especialidad")
                  }
                </option>
              ))}
            </select>

            {errorNutricionistas && (
              <p className="mt-2 text-sm text-red-600">
                {errorNutricionistas}
              </p>
            )}
          </div>

          {/* Motivo de la solicitud */}
          <div>
            <label className="block text-sm font-medium text-content">
              Motivo de la solicitud
            </label>

            <textarea
              value={descripcion}
              onChange={(e) => setDescripcion(e.target.value)}
              rows={4}
              className="mt-1 w-full rounded-md border px-3 py-2 text-sm"
              placeholder="Explica por qué solicitas una revalorización..."
            />
          </div>

          {/* Mensajes de error o éxito */}
          {error && (
            <p className="text-sm text-red-600">
              {error}
            </p>
          )}

          {mensaje && (
            <p className="text-sm text-green-600">
              {mensaje}
            </p>
          )}

          {/* Botones */}
          <div className="flex gap-3">
            <Button
              type="submit"
              variant="health"
              disabled={cargandoNutricionistas || !!errorNutricionistas || nutricionistas.length === 0}
            >
              Enviar solicitud
            </Button>

            <Button
              type="button"
              variant="outline"
              onClick={() => navigate("/paciente")}
            >
              Cancelar
            </Button>
          </div>

        </form>
      </Card>
    </section>
  );
};
