
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import { ManualFoodSelector } from "../../components/menus/ManualFoodSelector"; 
import { Input } from "../../components/Input";
import { Button } from "../../components/Button";
import { Card } from "../../components/Card";

import { obtenerAlimentos } from "../../services/foodService";
import { actualizarMenu } from "../../services/menuService";

export const MenuManualEditForm = ({ menu, dieta }) => {
  const navigate = useNavigate();

  // ============================================================
  // DATOS
  // ============================================================

  const [alimentos, setAlimentos] = useState([]);
  const [restricciones, setRestricciones] = useState([]);

  // ============================================================
  // CAMPOS DEL FORMULARIO
  // ============================================================

  const [nombreMenu, setNombreMenu] = useState(
    menu?.nombre_menu || ""
  );

  const [idsAlimentos, setIdsAlimentos] = useState([]);

  // ============================================================
  // ESTADOS DE INTERFAZ
  // ============================================================

  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");
  const [errores, setErrores] = useState({});

  // ============================================================
  // CARGAR ALIMENTOS Y PREPARAR FORMULARIO
  // ============================================================

  useEffect(() => {
    let componenteActivo = true;

    const cargarDatos = async () => {
      try {
        setCargando(true);
        setError("");

        const alimentosCatalogo = await obtenerAlimentos({
          estado: "guardado",
        });

        if (!componenteActivo) return;

        const restriccionesDieta = dieta?.restricciones || [];
        const alimentosDelMenu = menu?.alimentos || [];

        // Incorporar también los alimentos actuales y obligatorios.
        // Esto evita que desaparezcan si no están en el catálogo.
        const alimentosCombinados = [
          ...new Map(
            [
              ...alimentosCatalogo,
              ...alimentosDelMenu,
              ...restriccionesDieta
                .filter(
                  (restriccion) =>
                    Number(restriccion.cantidad_minima) > 0
                )
                .map((restriccion) => restriccion.alimento)
                .filter(Boolean),
            ]
              .filter(Boolean)
              .map((alimento) => [
                Number(alimento.id_alimento),
                alimento,
              ])
          ).values(),
        ];

        // IDs de los alimentos que ya tiene el menú.
        const idsIniciales = alimentosDelMenu
          .map((alimento) => Number(alimento.id_alimento))
          .filter(Number.isFinite);

        // IDs de los alimentos obligatorios de la dieta.
        const idsObligatorios = restriccionesDieta
          .filter(
            (restriccion) =>
              Number(restriccion.cantidad_minima) > 0
          )
          .map((restriccion) =>
            Number(restriccion.alimento?.id_alimento)
          )
          .filter(Number.isFinite);

        // El menú debe conservar sus alimentos y los obligatorios.
        const idsFinales = [
          ...new Set([...idsIniciales, ...idsObligatorios]),
        ];

        setAlimentos(alimentosCombinados);
        setRestricciones(restriccionesDieta);
        setIdsAlimentos(idsFinales);
      } catch (err) {
        if (!componenteActivo) return;

        setError(
          err.response?.data?.mensaje ||
          err.response?.data?.detail ||
          "No se pudieron cargar los alimentos del menú."
        );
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
  }, [menu, dieta]);

  // ============================================================
  // VALIDACIONES
  // ============================================================

  const validarFormulario = () => {
    const nuevosErrores = {};

    if (!nombreMenu.trim()) {
      nuevosErrores.nombreMenu =
        "El nombre del menú es obligatorio.";
    }

    if (idsAlimentos.length === 0) {
      nuevosErrores.idsAlimentos =
        "Debes seleccionar al menos un alimento.";
    }

    // Comprobar alimentos obligatorios.
    const idsObligatorios = restricciones
      .filter(
        (restriccion) =>
          Number(restriccion.cantidad_minima) > 0
      )
      .map((restriccion) =>
        Number(restriccion.alimento?.id_alimento)
      )
      .filter(Number.isFinite);

    const faltanObligatorios = idsObligatorios.some(
      (idAlimento) => !idsAlimentos.includes(idAlimento)
    );

    if (faltanObligatorios) {
      nuevosErrores.idsAlimentos =
        "Debes incluir todos los alimentos obligatorios de la dieta.";
    }

    // Evitar IDs repetidos.
    if (new Set(idsAlimentos).size !== idsAlimentos.length) {
      nuevosErrores.idsAlimentos =
        "No puedes agregar un mismo alimento más de una vez.";
    }

    setErrores(nuevosErrores);

    return Object.keys(nuevosErrores).length === 0;
  };

  // ============================================================
  // GUARDAR CAMBIOS
  // ============================================================

  const handleSubmit = async (e) => {
    e.preventDefault();

    setError("");

    if (!validarFormulario()) return;

    const datosMenu = {
      nombre_menu: nombreMenu.trim(),
      ids_alimentos: idsAlimentos.map(Number),
    };

    try {
      setGuardando(true);

      await actualizarMenu(menu.id_menu, datosMenu);

      navigate("/jefe/menus", {
        state: { actualizar: true },
      });
    } catch (err) {
      setError(
        err.response?.data?.mensaje ||
        err.response?.data?.detail ||
        "No se pudieron guardar los cambios del menú."
      );
    } finally {
      setGuardando(false);
    }
  };

  // ============================================================
  // INTERFAZ
  // ============================================================

  if (cargando) {
    return (
      <div className="flex justify-center items-center py-12">
        <p className="text-surface-muted">
          Cargando información del menú...
        </p>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">

      {/* Encabezado */}
      <div>
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="text-sm text-health-700 hover:underline mb-3"
        >
          ← Volver
        </button>

        <h1 className="text-2xl font-bold text-surface-primary">
          Editar menú manual
        </h1>

        <p className="text-sm text-surface-muted mt-1">
          Modifica el nombre y los alimentos que componen el menú.
        </p>

        <p className="text-sm text-surface-muted mt-2">
          Dieta:{" "}
          <strong>
            {menu?.nombre_dieta || dieta?.nombre_dieta || menu?.id_dieta}
          </strong>
        </p>
      </div>

      {/* Error general */}
      {error && (
        <div className="p-4 rounded-lg bg-status-error/10 text-status-error">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">

        {/* Información general */}
        <Card>
          <div className="space-y-4">
            <h2 className="text-lg font-semibold text-surface-primary">
              Información del menú
            </h2>

            <Input
              label="Nombre del menú"
              name="nombreMenu"
              value={nombreMenu}
              onChange={(e) => setNombreMenu(e.target.value)}
              placeholder="Nombre del menú"
              error={errores.nombreMenu}
            />
          </div>
        </Card>

        {/* Restricciones de la dieta */}
        <Card>
          <div className="space-y-3">
            <div>
              <h2 className="text-lg font-semibold text-surface-primary">
                Restricciones de la dieta
              </h2>

              <p className="text-sm text-surface-muted mt-1">
                Los alimentos con cantidad mínima mayor que cero
                deben permanecer en el menú.
              </p>
            </div>

            {restricciones.length > 0 ? (
              <div className="space-y-2">
                {restricciones.map((restriccion) => {
                  const obligatorio =
                    Number(restriccion.cantidad_minima) > 0;

                  return (
                    <div
                      key={restriccion.alimento?.id_alimento}
                      className="flex items-center justify-between gap-3 rounded-lg bg-surface-secondary p-3"
                    >
                      <div>
                        <p className="font-medium text-surface-primary">
                          {restriccion.alimento?.nombre_alimento}
                        </p>

                        <p className="text-xs text-surface-muted mt-1">
                          Mínimo: {restriccion.cantidad_minima}
                          {" · "}
                          Máximo: {restriccion.cantidad_maxima}
                        </p>
                      </div>

                      <span
                        className={`text-xs font-medium ${
                          obligatorio
                            ? "text-status-warning"
                            : "text-surface-muted"
                        }`}
                      >
                        {obligatorio ? "Obligatorio" : "Opcional"}
                      </span>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-sm text-surface-muted">
                Esta dieta no tiene restricciones de alimentos.
              </p>
            )}
          </div>
        </Card>

        {/* Selector de alimentos */}
        <Card>
          <div className="space-y-4">
            <div>
              <h2 className="text-lg font-semibold text-surface-primary">
                Composición del menú
              </h2>

              <p className="text-sm text-surface-muted mt-1">
                Selecciona los alimentos que formarán parte del menú.
              </p>
            </div>

            <ManualFoodSelector
              alimentos={alimentos}
              restricciones={restricciones}
              idsSeleccionados={idsAlimentos}
              onChange={setIdsAlimentos}
            />

            {errores.idsAlimentos && (
              <p className="text-sm text-status-error">
                {errores.idsAlimentos}
              </p>
            )}
          </div>
        </Card>

        {/* Acciones */}
        <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-3">
          <Button
            type="button"
            variant="secondary"
            onClick={() => navigate(-1)}
            disabled={guardando}
          >
            Cancelar
          </Button>

          <Button
            type="submit"
            disabled={guardando}
          >
            {guardando ? "Guardando cambios..." : "Guardar cambios"}
          </Button>
        </div>

      </form>
    </div>
  );
};

export default MenuManualEditForm;
