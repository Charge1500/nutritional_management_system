
import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../../hooks/useAuth";

import {
  obtenerMenusAsignados,
  obtenerAlimentosDeMenu,
  obtenerConsumosDePaciente,
  registrarConsumo,
} from "../../services/menuService";

import { Card } from "../../components/Card";
import { Button } from "../../components/Button";

export const RegistroConsumo = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const idAsignacion = searchParams.get("idAsignacion");

  const asignaciones = user
    ? obtenerMenusAsignados(user.id_usuario)
    : [];

  const asignacion = asignaciones.find(
    (a) => Number(a.id_asignacion) === Number(idAsignacion)
  );

  const alimentos = asignacion?.menu
    ? obtenerAlimentosDeMenu(asignacion.menu.id_menu)
    : [];

  const [resultados, setResultados] = useState({});
  const [mensaje, setMensaje] = useState(null);

  // Recuperamos los resultados que ya se habían registrado.
  useEffect(() => {
    if (!user || !idAsignacion) return;

    const consumos = obtenerConsumosDePaciente(user.id_usuario);

    const resultadosGuardados = Object.fromEntries(
      consumos
        .filter(
          (consumo) =>
            Number(consumo.id_menu_asignado) ===
            Number(idAsignacion)
        )
        .map((consumo) => [
          consumo.id_alimento,
          consumo.resultado,
        ])
    );

    setResultados(resultadosGuardados);
  }, [user?.id_usuario, idAsignacion]);

  // Actualizamos el resultado de un alimento.
  const cambiarResultado = (idAlimento, resultado) => {
    setResultados((prev) => ({
      ...prev,
      [idAlimento]: resultado,
    }));

    setMensaje(null);
  };

  // Guardamos los consumos individuales.
  const handleSubmit = (e) => {
    e.preventDefault();

    if (!alimentos.length) {
      setMensaje("Este menú no contiene alimentos registrados.");
      return;
    }

    const alimentosSinResultado = alimentos.filter(
      (alimento) =>
        !["aceptado", "rechazado"].includes(
          resultados[alimento.id_alimento]
        )
    );

    if (alimentosSinResultado.length > 0) {
      setMensaje(
        "Debes seleccionar un resultado para cada alimento."
      );
      return;
    }

    try {
      alimentos.forEach((alimento) => {
        registrarConsumo(
          idAsignacion,
          alimento.id_alimento,
          resultados[alimento.id_alimento]
        );
      });

      setMensaje("Todos los consumos se registraron correctamente.");

      setTimeout(() => {
        navigate("/paciente");
      }, 1200);
    } catch (error) {
      setMensaje(
        error.message || "No se pudieron registrar los consumos."
      );
    }
  };

  // Validamos la existencia del usuario y la asignación.
  if (!user || !idAsignacion) {
    return (
      <Card>
        <p className="text-sm text-content-muted">
          No se encontró la asignación a registrar.
        </p>

        <Button
          onClick={() => navigate("/paciente")}
          className="mt-4"
        >
          Volver al panel
        </Button>
      </Card>
    );
  }

  if (!asignacion || !asignacion.menu) {
    return (
      <Card>
        <p className="text-sm text-content-muted">
          Menú no encontrado.
        </p>

        <Button
          onClick={() => navigate("/paciente")}
          className="mt-4"
        >
          Volver al panel
        </Button>
      </Card>
    );
  }

  return (
    <section className="mx-auto max-w-3xl space-y-6">

      <header>
        <h1 className="text-2xl font-bold text-content">
          Registrar consumo
        </h1>

        <p className="mt-1 text-sm text-content-muted">
          {asignacion.menu.nombre_menu}
          {" — "}
          {asignacion.dieta?.nombre_dieta}
        </p>
      </header>

      <Card className="space-y-5">

        <div>
          <h2 className="text-sm font-semibold text-content">
            Evaluación individual de alimentos
          </h2>

          <p className="mt-1 text-sm text-content-muted">
            Indica el resultado correspondiente a cada alimento
            de tu menú.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">

          {alimentos.map((alimento) => (
            <div
              key={alimento.id_alimento}
              className="rounded-xl border border-gray-200 p-4 space-y-4"
            >
              <div>
                <h3 className="font-semibold text-content">
                  {alimento.nombre_alimento}
                </h3>

                <p className="text-sm text-content-muted">
                  {alimento.cantidad} {alimento.unidad_medida}
                </p>
              </div>

              <fieldset className="space-y-3">
                <legend className="text-sm font-medium text-content">
                  Resultado del consumo
                </legend>

                <div className="flex flex-wrap gap-4">

                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name={`resultado-${alimento.id_alimento}`}
                      value="aceptado"
                      checked={
                        resultados[alimento.id_alimento] === "aceptado"
                      }
                      onChange={() =>
                        cambiarResultado(
                          alimento.id_alimento,
                          "aceptado"
                        )
                      }
                      className="accent-green-600"
                    />

                    <span className="text-sm text-content">
                      Aceptado
                    </span>
                  </label>

                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name={`resultado-${alimento.id_alimento}`}
                      value="rechazado"
                      checked={
                        resultados[alimento.id_alimento] === "rechazado"
                      }
                      onChange={() =>
                        cambiarResultado(
                          alimento.id_alimento,
                          "rechazado"
                        )
                      }
                      className="accent-red-600"
                    />

                    <span className="text-sm text-content">
                      Rechazado
                    </span>
                  </label>

                </div>
              </fieldset>
            </div>
          ))}

          {mensaje && (
            <p
              role="status"
              className="text-sm text-health-600"
            >
              {mensaje}
            </p>
          )}

          <div className="flex flex-col gap-3 sm:flex-row">

            <Button
              type="submit"
              variant="health"
              disabled={alimentos.length === 0}
            >
              Guardar consumos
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
