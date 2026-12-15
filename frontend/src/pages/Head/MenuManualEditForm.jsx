
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import { ManualFoodSelector } from "../../components/menus/ManualFoodSelector";
import { Input } from "../../components/Input";
import { Button } from "../../components/Button";
import { Card } from "../../components/Card";

import { obtenerAlimentos } from "../../services/foodService";
import { actualizarMenu } from "../../services/menuService";

import { useApiError } from "../../hooks/useApiError";
import ApiError from "../../components/ApiError";
import FieldError from "../../components/FieldError";

export const MenuManualEditForm = ({ menu, dieta }) => {
  const navigate = useNavigate();

  // Información necesaria para construir el formulario.
  const [alimentos, setAlimentos] = useState([]);
  const [restricciones, setRestricciones] = useState([]);

  // Valores editables del menú.
  const [nombreMenu, setNombreMenu] = useState(
    menu?.nombre_menu || ""
  );
  const [idsAlimentos, setIdsAlimentos] = useState([]);

  // Estados de carga y envío.
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [intentoCarga, setIntentoCarga] = useState(0);

  // Manejo independiente de errores al cargar alimentos.
  const {
    error: errorCarga,
    manejarError: manejarErrorCarga,
    limpiarErrores: limpiarErrorCarga,
  } = useApiError();

  // Manejo independiente de errores al actualizar el menú.
  const {
    error: errorGuardar,
    erroresCampos,
    manejarError: manejarErrorGuardar,
    limpiarErrores: limpiarErrorGuardar,
    limpiarErrorCampo,
  } = useApiError();

  // Errores de validación realizados en el frontend.
  const [erroresLocales, setErroresLocales] = useState({});

  // Cargar alimentos y preparar la composición inicial del menú.
  useEffect(() => {
    let componenteActivo = true;

    const cargarDatos = async () => {
      try {
        setCargando(true);
        limpiarErrorCarga();

        const alimentosCatalogo = await obtenerAlimentos({
          estado: "guardado",
        });

        if (!componenteActivo) return;

        const restriccionesDieta = dieta?.restricciones || [];
        const alimentosDelMenu = menu?.alimentos || [];

        // Combinar el catálogo con los alimentos actuales y obligatorios.
        // Así se conservan incluso si no aparecen en el catálogo.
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

        // Recuperar los alimentos que ya pertenecen al menú.
        const idsIniciales = alimentosDelMenu
          .map((alimento) => Number(alimento.id_alimento))
          .filter(Number.isFinite);

        // Identificar los alimentos que la dieta exige incluir.
        const idsObligatorios = restriccionesDieta
          .filter(
            (restriccion) =>
              Number(restriccion.cantidad_minima) > 0
          )
          .map((restriccion) =>
            Number(restriccion.alimento?.id_alimento)
          )
          .filter(Number.isFinite);

        // Mantener todos los alimentos actuales y añadir los obligatorios.
        const idsFinales = [
          ...new Set([...idsIniciales, ...idsObligatorios]),
        ];

        setAlimentos(alimentosCombinados);
        setRestricciones(restriccionesDieta);
        setIdsAlimentos(idsFinales);
      } catch (err) {
        if (!componenteActivo) return;

        manejarErrorCarga(err);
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
  }, [
    menu,
    dieta,
    intentoCarga,
    manejarErrorCarga,
    limpiarErrorCarga,
  ]);

 
  // Actualizar el nombre del menú.
  const handleNombreChange = (e) => {
    setNombreMenu(e.target.value);

    setErroresLocales((prev) => ({
      ...prev,
      nombreMenu: "",
    }));

    limpiarErrorCampo("nombre_menu");
  };

  // Actualizar los alimentos seleccionados.
  const handleAlimentosChange = (nuevosIds) => {
    setIdsAlimentos(nuevosIds);

    setErroresLocales((prev) => ({
      ...prev,
      idsAlimentos: "",
    }));

    limpiarErrorCampo("ids_alimentos");
    limpiarErrorCampo("restricciones");
  };

  // Comprobar los datos antes de enviar la actualización.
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

    // Comprobar que estén incluidos todos los alimentos obligatorios.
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
      (idAlimento) =>
        !idsAlimentos.map(Number).includes(idAlimento)
    );

    if (faltanObligatorios) {
      nuevosErrores.idsAlimentos =
        "Debes incluir todos los alimentos obligatorios de la dieta.";
    }

    // Evitar que un mismo alimento aparezca más de una vez.
    const idsNormalizados = idsAlimentos.map(Number);

    if (
      new Set(idsNormalizados).size !== idsNormalizados.length
    ) {
      nuevosErrores.idsAlimentos =
        "No puedes agregar un mismo alimento más de una vez.";
    }

    setErroresLocales(nuevosErrores);

    return Object.keys(nuevosErrores).length === 0;
  };

  // Enviar al backend los cambios del menú manual.
  const handleSubmit = async (e) => {
    e.preventDefault();

    if (guardando) return;

    limpiarErrorGuardar();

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
      manejarErrorGuardar(err);
    } finally {
      setGuardando(false);
    }
  };

  // Mostrar el estado de carga.
  if (cargando) {
    return (
      <div className="flex items-center justify-center py-12">
        <p className="text-surface-muted">
          Cargando información del menú...
        </p>
      </div>
    );
  }

  // Mostrar el error de carga con opción para reintentar.
  if (errorCarga) {
    return (
      <div className="mx-auto max-w-4xl">
        <Card className="space-y-4 p-6">
          <h2 className="text-lg font-semibold text-surface-primary">
            No se pudieron cargar los alimentos
          </h2>

          <ApiError
            mensaje={errorCarga.mensaje}
            onRetry={() =>
              setIntentoCarga((actual) => actual + 1)
            }
          />

          <Button
            type="button"
            variant="secondary"
            onClick={() => navigate(-1)}
          >
            Volver
          </Button>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">

      {/* Encabezado y navegación */}
      <div>
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="mb-3 text-sm text-health-700 hover:underline"
        >
          ← Volver
        </button>

        <h1 className="text-2xl font-bold text-surface-primary">
          Editar menú manual
        </h1>

        <p className="mt-1 text-sm text-surface-muted">
          Modifica el nombre y los alimentos que componen el menú.
        </p>

        <p className="mt-2 text-sm text-surface-muted">
          Dieta:{" "}
          <strong>
            {menu?.nombre_dieta ||
              dieta?.nombre_dieta ||
              menu?.id_dieta}
          </strong>
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">

        {/* Información general del menú */}
        <Card>
          <div className="space-y-4">
            <h2 className="text-lg font-semibold text-surface-primary">
              Información del menú
            </h2>

            <Input
              label="Nombre del menú"
              name="nombreMenu"
              value={nombreMenu}
              onChange={handleNombreChange}
              placeholder="Nombre del menú"
              error={
                erroresLocales.nombreMenu ||
                erroresCampos.nombre_menu
              }
            />
          </div>
        </Card>

        {/* Restricciones heredadas de la dieta */}
        <Card>
          <div className="space-y-3">
            <div>
              <h2 className="text-lg font-semibold text-surface-primary">
                Restricciones de la dieta
              </h2>

              <p className="mt-1 text-sm text-surface-muted">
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

                        <p className="mt-1 text-xs text-surface-muted">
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

        {/* Selección de alimentos que componen el menú */}
        <Card>
          <div className="space-y-4">
            <div>
              <h2 className="text-lg font-semibold text-surface-primary">
                Composición del menú
              </h2>

              <p className="mt-1 text-sm text-surface-muted">
                Selecciona los alimentos que formarán parte del menú.
              </p>
            </div>

            <ManualFoodSelector
              alimentos={alimentos}
              restricciones={restricciones}
              idsSeleccionados={idsAlimentos}
              onChange={handleAlimentosChange}
            />

            {erroresLocales.idsAlimentos && (
              <FieldError mensaje={erroresLocales.idsAlimentos} />
            )}

            <FieldError mensaje={erroresCampos.ids_alimentos} />
            <FieldError mensaje={erroresCampos.restricciones} />
          </div>
        </Card>

        {/* Errores generales devueltos por el backend */}
        <ApiError mensaje={errorGuardar?.mensaje} />

        {/* Acciones del formulario */}
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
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
            {guardando
              ? "Guardando cambios..."
              : "Guardar cambios"}
          </Button>
        </div>
      </form>
    </div>
  );
};

export default MenuManualEditForm;
