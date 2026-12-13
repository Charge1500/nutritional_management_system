import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import { ManualFoodSelector } from "../../components/menus/ManualFoodSelector"; 

import { Input } from "../../components/Input";
import { Select } from "../../components/Select";
import { Button } from "../../components/Button";
import { Card } from "../../components/Card";

import {
  obtenerTodasLasDietas,
  obtenerDietaPorId,
} from "../../services/dietService";

import { obtenerAlimentos} from "../../services/foodService";
import { crearMenuManual } from "../../services/menuService";

const MenusManualForm = () => {
  const navigate = useNavigate();

  // Datos provenientes del backend
  const [dietas, setDietas] = useState([]);
  const [alimentos, setAlimentos] = useState([]);
  const [dietaSeleccionada, setDietaSeleccionada] = useState(null);

  // Datos del formulario
  const [nombreMenu, setNombreMenu] = useState("");
  const [idDieta, setIdDieta] = useState("");
  const [idsAlimentos, setIdsAlimentos] = useState([]);

  // Estados de la interfaz
  const [cargando, setCargando] = useState(true);
  const [cargandoDieta, setCargandoDieta] = useState(false);
  const [guardando, setGuardando] = useState(false);

  const [error, setError] = useState("");
  const [errores, setErrores] = useState({});

  // Cargar dietas y alimentos guardados
  useEffect(() => {
    let componenteActivo = true;

    const cargarDatos = async () => {
      try {
        setCargando(true);
        setError("");

        const [dietasData, alimentosData] = await Promise.all([
          obtenerTodasLasDietas("guardado"),
          obtenerAlimentos({ estado: "guardado" }),
        ]);

        if (!componenteActivo) return;

        setDietas(dietasData);
        setAlimentos(alimentosData);
      } catch (error) {
        if (!componenteActivo) return;

        setError(
          error.response?.data?.mensaje ||
          error.response?.data?.detail ||
          "No se pudieron cargar los datos del formulario."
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
  }, []);

  // Consultar detalle de la dieta seleccionada
  const handleDietaChange = async (nuevoIdDieta) => {
    setIdDieta(nuevoIdDieta);
    setDietaSeleccionada(null);

    // Los alimentos elegidos para una dieta anterior
    // no deben conservarse al cambiar de dieta.
    setIdsAlimentos([]);

    setError("");

    if (!nuevoIdDieta) return;

    try {
      setCargandoDieta(true);

      const dieta = await obtenerDietaPorId(Number(nuevoIdDieta));

      setDietaSeleccionada(dieta);
    } catch (error) {
      setError(
        error.response?.data?.mensaje ||
        error.response?.data?.detail ||
        "No se pudo obtener la información de la dieta."
      );
    } finally {
      setCargandoDieta(false);
    }
  };

  // Validar formulario
  const validarFormulario = () => {
    const nuevosErrores = {};

    if (!nombreMenu.trim()) {
      nuevosErrores.nombreMenu = "El nombre del menú es obligatorio.";
    }

    if (!idDieta) {
      nuevosErrores.idDieta = "Debes seleccionar una dieta.";
    }

    if (idsAlimentos.length === 0) {
      nuevosErrores.idsAlimentos =
        "Debes seleccionar al menos un alimento.";
    }

    // Comprobar que estén incluidos los alimentos obligatorios.
    const idsObligatorios = (
      dietaSeleccionada?.restricciones || []
    )
      .filter(
        (restriccion) =>
          Number(restriccion.cantidad_minima) > 0
      )
      .map(
        (restriccion) => restriccion.alimento.id_alimento
      );

    const faltanObligatorios = idsObligatorios.filter(
      (id) => !idsAlimentos.includes(id)
    );

    if (faltanObligatorios.length > 0) {
      nuevosErrores.idsAlimentos =
        "Debes incluir todos los alimentos obligatorios de la dieta.";
    }

    // Comprobar que no existan IDs repetidos.
    if (new Set(idsAlimentos).size !== idsAlimentos.length) {
      nuevosErrores.idsAlimentos =
        "No puedes agregar un mismo alimento más de una vez.";
    }

    setErrores(nuevosErrores);

    return Object.keys(nuevosErrores).length === 0;
  };

  // Crear menú manual
  const handleSubmit = async (e) => {
    e.preventDefault();

    setError("");

    if (!validarFormulario()) return;

    const datosMenu = {
      nombre_menu: nombreMenu.trim(),
      id_dieta: Number(idDieta),
      ids_alimentos: idsAlimentos.map(Number),
    };

    try {
      setGuardando(true);

      await crearMenuManual(datosMenu);

      navigate("/nutricionista/menus", {
        state: { actualizar: true },
      });
    } catch (error) {
      setError(
        error.response?.data?.mensaje ||
        error.response?.data?.detail ||
        "No se pudo crear el menú manual."
      );
    } finally {
      setGuardando(false);
    }
  };

  if (cargando) {
    return (
      <div className="flex justify-center items-center py-12">
        <p className="text-surface-muted">
          Cargando información...
        </p>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">

      {/* Encabezado */}
      <div>
        <h1 className="text-2xl font-bold text-surface-primary">
          Crear menú manual
        </h1>

        <p className="text-surface-muted mt-1">
          Selecciona una dieta y construye un menú respetando
          sus restricciones.
        </p>
      </div>

      {/* Error general */}
      {error && (
        <div className="p-4 rounded-lg bg-status-error/10 text-status-error">
          {error}
        </div>
      )}

      {dietas.length === 0 ? (
        <Card>
          <p className="text-surface-muted">
            No hay dietas guardadas disponibles para crear menús.
          </p>
        </Card>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-6">

          {/* Información general */}
          <Card>
            <div className="space-y-4">

              <div>
                <h2 className="text-lg font-semibold text-surface-primary">
                  Información general
                </h2>

                <p className="text-sm text-surface-muted mt-1">
                  Define el nombre y la dieta a la que pertenecerá
                  el menú.
                </p>
              </div>

              <Input
                label="Nombre del menú"
                name="nombreMenu"
                value={nombreMenu}
                onChange={(e) => setNombreMenu(e.target.value)}
                placeholder="Ej. Menú proteico especial"
                error={errores.nombreMenu}
              />

              <Select
                label="Dieta"
                name="idDieta"
                value={idDieta}
                onChange={(e) => handleDietaChange(e.target.value)}
                options={[
                  {
                    value: "",
                    label: "Selecciona una dieta",
                  },
                  ...dietas.map((dieta) => ({
                    value: dieta.id_dieta,
                    label: dieta.nombre_dieta,
                  })),
                ]}
                error={errores.idDieta}
              />

              {/* Restricciones de la dieta */}
              {cargandoDieta ? (
                <p className="text-sm text-surface-muted">
                  Consultando restricciones de la dieta...
                </p>
              ) : dietaSeleccionada ? (
                <div className="rounded-lg bg-surface-secondary p-4 space-y-3">

                  <div>
                    <h3 className="font-semibold text-surface-primary">
                      Restricciones de la dieta
                    </h3>

                    <p className="text-sm text-surface-muted">
                      Estos alimentos deben incluirse en el menú
                      cuando su cantidad mínima sea mayor que cero.
                    </p>
                  </div>

                  {dietaSeleccionada.restricciones?.length > 0 ? (
                    <div className="space-y-2">
                      {dietaSeleccionada.restricciones.map(
                        (restriccion) => {
                          const obligatorio =
                            Number(restriccion.cantidad_minima) > 0;

                          return (
                            <div
                              key={restriccion.alimento.id_alimento}
                              className="flex items-center justify-between gap-3 p-3 rounded-lg bg-background"
                            >
                              <div>
                                <p className="font-medium text-surface-primary">
                                  {restriccion.alimento.nombre_alimento}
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
                                {obligatorio
                                  ? "Obligatorio"
                                  : "Opcional"}
                              </span>
                            </div>
                          );
                        }
                      )}
                    </div>
                  ) : (
                    <p className="text-sm text-surface-muted">
                      Esta dieta no tiene restricciones de alimentos.
                    </p>
                  )}
                </div>
              ) : null}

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
                  Agrega los alimentos que formarán parte del menú.
                  Recuerda incluir los obligatorios de la dieta.
                </p>
              </div>

              {!idDieta ? (
                <p className="text-sm text-surface-muted">
                  Primero debes seleccionar una dieta para
                  consultar sus alimentos obligatorios.
                </p>
              ) : cargandoDieta ? (
                <p className="text-sm text-surface-muted">
                  Preparando el selector de alimentos...
                </p>
              ) : (
                <ManualFoodSelector
                  alimentos={alimentos}
                  restricciones={
                    dietaSeleccionada?.restricciones || []
                  }
                  idsSeleccionados={idsAlimentos}
                  onChange={setIdsAlimentos}
                />
              )}

              {errores.idsAlimentos && (
                <p className="text-sm text-status-error">
                  {errores.idsAlimentos}
                </p>
              )}

            </div>
          </Card>

          {/* Acciones */}
          <div className="flex justify-end gap-3">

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
              disabled={guardando || cargandoDieta}
            >
              {guardando
                ? "Creando menú..."
                : "Crear menú manual"}
            </Button>

          </div>
        </form>
      )}
    </div>
  );
};

export default MenusManualForm;