
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";

import { ManualFoodSelector } from "../../components/menus/ManualFoodSelector";

import { Input } from "../../components/Input";
import { Select } from "../../components/Select";
import { Button } from "../../components/Button";
import { Card } from "../../components/Card";
import ApiError from "../../components/ApiError";
import FieldError from "../../components/FieldError";

import { useApiError } from "../../hooks/useApiError";

import {
  obtenerTodasLasDietas,
  obtenerDietaPorId,
} from "../../services/dietService";

import { obtenerAlimentos } from "../../services/foodService";
import { crearMenuManual } from "../../services/menuService";

const MenusManualForm = () => {
  const navigate = useNavigate();

  // Datos provenientes del backend.
  const [dietas, setDietas] = useState([]);
  const [alimentos, setAlimentos] = useState([]);
  const [dietaSeleccionada, setDietaSeleccionada] = useState(null);

  // Datos del formulario.
  const [nombreMenu, setNombreMenu] = useState("");
  const [idDieta, setIdDieta] = useState("");
  const [idsAlimentos, setIdsAlimentos] = useState([]);

  // Estados de las peticiones.
  const [cargando, setCargando] = useState(true);
  const [cargandoDieta, setCargandoDieta] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [intentoCarga, setIntentoCarga] = useState(0);

  // Control de consultas de dietas para evitar respuestas obsoletas.
  const consultaDietaRef = useRef(0);

  // Manejo de errores de la carga inicial.
  const {
    error: errorCarga,
    manejarError: manejarErrorCarga,
    limpiarErrores: limpiarErrorCarga,
  } = useApiError();

  // Manejo de errores al consultar las restricciones de una dieta.
  const {
    error: errorDieta,
    manejarError: manejarErrorDieta,
    limpiarErrores: limpiarErrorDieta,
  } = useApiError();

  // Manejo de errores al crear el menú.
  const {
    error: errorGuardar,
    erroresCampos,
    manejarError: manejarErrorGuardar,
    limpiarErrores: limpiarErrorGuardar,
    limpiarErrorCampo,
  } = useApiError();

  // Errores de validación local.
  const [erroresLocales, setErroresLocales] = useState({});

  // Cargar dietas y alimentos guardados.
  useEffect(() => {
    let componenteActivo = true;

    const cargarDatos = async () => {
      try {
        setCargando(true);
        limpiarErrorCarga();

        const [dietasData, alimentosData] = await Promise.all([
          obtenerTodasLasDietas("guardado"),
          obtenerAlimentos({ estado: "guardado" }),
        ]);

        if (!componenteActivo) return;

        setDietas(dietasData);
        setAlimentos(alimentosData);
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
  }, [intentoCarga, manejarErrorCarga, limpiarErrorCarga]);

  // Consultar el detalle de la dieta seleccionada.
  const handleDietaChange = async (nuevoIdDieta) => {
    const consultaActual = ++consultaDietaRef.current;

    setIdDieta(nuevoIdDieta);
    setDietaSeleccionada(null);
    setIdsAlimentos([]);

    limpiarErrorDieta();
    limpiarErrorGuardar();
    setErroresLocales({});

    if (!nuevoIdDieta) {
      setCargandoDieta(false);
      return;
    }

    try {
      setCargandoDieta(true);

      const dieta = await obtenerDietaPorId(Number(nuevoIdDieta));

      // Ignorar respuestas de consultas anteriores.
      if (consultaActual !== consultaDietaRef.current) return;

      setDietaSeleccionada(dieta);
    } catch (err) {
      if (consultaActual !== consultaDietaRef.current) return;
      manejarErrorDieta(err);
    } finally {
      if (consultaActual === consultaDietaRef.current) {
        setCargandoDieta(false);
      }
    }
  };

  // Validar los datos antes de crear el menú.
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

    const idsObligatorios = (
      dietaSeleccionada?.restricciones ?? []
    )
      .filter(
        (restriccion) => Number(restriccion.cantidad_minima) > 0
      )
      .map((restriccion) =>
        Number(
          restriccion.alimento?.id_alimento ??
          restriccion.id_alimento
        )
      );

    const idsSeleccionados = idsAlimentos.map(Number);

    const faltanObligatorios = idsObligatorios.some(
      (id) => !idsSeleccionados.includes(id)
    );

    if (faltanObligatorios) {
      nuevosErrores.idsAlimentos =
        "Debes incluir todos los alimentos obligatorios de la dieta.";
    }

    if (new Set(idsSeleccionados).size !== idsSeleccionados.length) {
      nuevosErrores.idsAlimentos =
        "No puedes agregar un mismo alimento más de una vez.";
    }

    setErroresLocales(nuevosErrores);

    return Object.keys(nuevosErrores).length === 0;
  };

  // Actualizar la selección de alimentos.
  const handleAlimentosChange = (nuevosIds) => {
    setIdsAlimentos(nuevosIds);

    setErroresLocales((prev) => ({
      ...prev,
      idsAlimentos: "",
    }));

    limpiarErrorCampo("ids_alimentos");
  };

  // Crear el menú manual.
  const handleSubmit = async (e) => {
    e.preventDefault();

    if (guardando || cargandoDieta) return;

    limpiarErrorGuardar();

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
    } catch (err) {
      manejarErrorGuardar(err);
    } finally {
      setGuardando(false);
    }
  };

  // Estado de carga inicial.
  if (cargando) {
    return (
      <div className="mx-auto max-w-4xl">
        <Card className="py-12 text-center">
          <p className="text-content-muted">
            Cargando información del formulario...
          </p>
        </Card>
      </div>
    );
  }

  // Error al cargar los datos iniciales.
  if (errorCarga) {
    return (
      <div className="mx-auto max-w-4xl">
        <Card className="space-y-4">
          <h2 className="text-lg font-semibold">
            No se pudo cargar el formulario
          </h2>

          <ApiError
            mensaje={errorCarga.mensaje}
            onRetry={() => setIntentoCarga((actual) => actual + 1)}
          />

          <Button
            type="button"
            variant="outline"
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

      {/* Encabezado */}
      <div>
        <h1 className="text-2xl font-bold text-content">
          Crear menú manual
        </h1>

        <p className="mt-1 text-sm text-content-muted">
          Selecciona una dieta y construye un menú respetando sus restricciones.
        </p>
      </div>

      {dietas.length === 0 ? (
        <Card className="space-y-3">
          <h2 className="font-semibold text-content">
            No hay dietas disponibles
          </h2>

          <p className="text-sm text-content-muted">
            No hay dietas guardadas disponibles para crear menús.
          </p>

          <Button
            type="button"
            variant="outline"
            onClick={() => navigate(-1)}
          >
            Volver
          </Button>
        </Card>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-6">

          {/* Información general */}
          <Card>
            <div className="space-y-5">
              <div>
                <h2 className="text-lg font-semibold text-content">
                  Información general
                </h2>

                <p className="mt-1 text-sm text-content-muted">
                  Define el nombre y la dieta a la que pertenecerá el menú.
                </p>
              </div>

              <div className="space-y-4">
                <div>
                  <Input
                    label="Nombre del menú"
                    name="nombreMenu"
                    value={nombreMenu}
                    onChange={(e) => {
                      setNombreMenu(e.target.value);
                      setErroresLocales((prev) => ({
                        ...prev,
                        nombreMenu: "",
                      }));
                      limpiarErrorCampo("nombre_menu");
                    }}
                    placeholder="Ej. Menú proteico especial"
                    error={
                      erroresLocales.nombreMenu ||
                      erroresCampos.nombre_menu
                    }
                  />

                  <FieldError mensaje={erroresCampos.nombre_menu} />
                </div>

                <div>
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
                    error={erroresLocales.idDieta}
                  />

                  <FieldError mensaje={erroresCampos.id_dieta} />
                </div>
              </div>

              {/* Restricciones de la dieta */}
              {cargandoDieta && (
                <p className="text-sm text-content-muted">
                  Consultando restricciones de la dieta...
                </p>
              )}

              <ApiError mensaje={errorDieta?.mensaje} />

              {dietaSeleccionada && !cargandoDieta && (
                <div className="space-y-3 rounded-lg bg-background p-4">
                  <div>
                    <h3 className="font-semibold text-content">
                      Restricciones de la dieta
                    </h3>

                    <p className="mt-1 text-sm text-content-muted">
                      Los alimentos con cantidad mínima mayor que cero
                      deben incluirse en el menú.
                    </p>
                  </div>

                  {dietaSeleccionada.restricciones?.length > 0 ? (
                    <div className="space-y-2">
                      {dietaSeleccionada.restricciones.map((restriccion) => {
                        const idAlimento =
                          restriccion.alimento?.id_alimento ??
                          restriccion.id_alimento;

                        const obligatorio =
                          Number(restriccion.cantidad_minima) > 0;

                        return (
                          <div
                            key={idAlimento}
                            className="flex items-center justify-between gap-3 rounded-lg border border-border bg-surface p-3"
                          >
                            <div>
                              <p className="font-medium text-content">
                                {restriccion.alimento?.nombre_alimento ??
                                  `Alimento ${idAlimento}`}
                              </p>

                              <p className="mt-1 text-xs text-content-muted">
                                Mínimo: {restriccion.cantidad_minima}
                                {" · "}
                                Máximo: {restriccion.cantidad_maxima}
                              </p>
                            </div>

                            <span
                              className={`shrink-0 text-xs font-medium ${
                                obligatorio
                                  ? "text-status-warning"
                                  : "text-content-muted"
                              }`}
                            >
                              {obligatorio ? "Obligatorio" : "Opcional"}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-sm text-content-muted">
                      Esta dieta no tiene restricciones de alimentos.
                    </p>
                  )}
                </div>
              )}
            </div>
          </Card>

          {/* Composición del menú */}
          <Card>
            <div className="space-y-4">
              <div>
                <h2 className="text-lg font-semibold text-content">
                  Composición del menú
                </h2>

                <p className="mt-1 text-sm text-content-muted">
                  Agrega los alimentos que formarán parte del menú.
                  Recuerda incluir los obligatorios de la dieta.
                </p>
              </div>

              {!idDieta ? (
                <p className="text-sm text-content-muted">
                  Primero debes seleccionar una dieta para consultar
                  sus alimentos obligatorios.
                </p>
              ) : cargandoDieta ? (
                <p className="text-sm text-content-muted">
                  Preparando el selector de alimentos...
                </p>
              ) : dietaSeleccionada ? (
                <ManualFoodSelector
                  alimentos={alimentos}
                  restricciones={dietaSeleccionada.restricciones ?? []}
                  idsSeleccionados={idsAlimentos}
                  onChange={handleAlimentosChange}
                />
              ) : null}

              {erroresLocales.idsAlimentos && (
                <p className="text-sm text-status-error" role="alert">
                  {erroresLocales.idsAlimentos}
                </p>
              )}

              <FieldError mensaje={erroresCampos.ids_alimentos} />
              <FieldError mensaje={erroresCampos.restricciones} />
            </div>
          </Card>

          {/* Errores generales de creación */}
          <ApiError mensaje={errorGuardar?.mensaje} />

          {/* Acciones */}
          <div className="flex flex-col-reverse gap-3 border-t border-border pt-5 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              onClick={() => navigate(-1)}
              disabled={guardando}
            >
              Cancelar
            </Button>

            <Button
              type="submit"
              disabled={guardando || cargandoDieta || !dietaSeleccionada}
            >
              {guardando ? "Creando menú..." : "Crear menú manual"}
            </Button>
          </div>
        </form>
      )}
    </div>
  );
};

export default MenusManualForm;
