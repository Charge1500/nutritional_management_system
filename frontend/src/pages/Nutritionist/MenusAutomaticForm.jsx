import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import { Input } from "../../components/Input";
import { Select } from "../../components/Select";
import { Button } from "../../components/Button";
import { Card } from "../../components/Card";

import {
  obtenerDatosNuevoMenuAutomatico,
  obtenerGruposDeDietaParaMenu,
} from "../../services/facades/menusFacade";

import { crearMenuAutomatico } from "../../services/menuService";

const PROPORCIONES_INICIALES = {
  entrante: "0",
  plato_fuerte: "0",
  postre: "0",
  bebida: "0",
};

export const MenusAutomaticForm = () => {
  const navigate = useNavigate();

  // Datos que vienen del backend
  const [dietas, setDietas] = useState([]);
  const [grupos, setGrupos] = useState([]);

  // Datos del formulario
  const [nombreMenu, setNombreMenu] = useState("");
  const [idDieta, setIdDieta] = useState("");
  const [cantidadTotalAlimentos, setCantidadTotalAlimentos] = useState("6");
  const [proporciones, setProporciones] = useState(
    PROPORCIONES_INICIALES
  );
  const [gruposSeleccionados, setGruposSeleccionados] = useState([]);

  // Estados de la interfaz
  const [cargando, setCargando] = useState(true);
  const [cargandoGrupos, setCargandoGrupos] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");
  const [errores, setErrores] = useState({});

  // Cargar las dietas autorizadas
  useEffect(() => {
    let componenteActivo = true;

    const cargarDietas = async () => {
      try {
        setCargando(true);
        setError("");

        const datos = await obtenerDatosNuevoMenuAutomatico();

        if (!componenteActivo) return;

        setDietas(datos.dietas || []);
      } catch (error) {
        if (!componenteActivo) return;

        setError(
          error.response?.data?.mensaje ||
          error.response?.data?.detail ||
          "No se pudieron cargar las dietas autorizadas."
        );
      } finally {
        if (componenteActivo) {
          setCargando(false);
        }
      }
    };

    cargarDietas();

    return () => {
      componenteActivo = false;
    };
  }, []);

  // Obtener los grupos pertenecientes a la dieta seleccionada
  const handleDietaChange = async (nuevoIdDieta) => {
    setIdDieta(nuevoIdDieta);

    // Evitar conservar grupos de la dieta anterior
    setGrupos([]);
    setGruposSeleccionados([]);
    setError("");

    if (!nuevoIdDieta) return;

    try {
      setCargandoGrupos(true);

      const gruposDieta = await obtenerGruposDeDietaParaMenu(
        Number(nuevoIdDieta)
      );

      setGrupos(gruposDieta);
    } catch (error) {
      setError(
        error.response?.data?.mensaje ||
        error.response?.data?.detail ||
        "No se pudieron cargar los grupos de la dieta."
      );
    } finally {
      setCargandoGrupos(false);
    }
  };

  // Actualizar las proporciones
  const handleProporcionChange = (campo, valor) => {
    setProporciones((actuales) => ({
      ...actuales,
      [campo]: valor,
    }));
  };

  // Seleccionar o deseleccionar grupos
  const handleGrupoChange = (idGrupo) => {
    setGruposSeleccionados((actuales) => {
      const yaSeleccionado = actuales.includes(idGrupo);

      if (yaSeleccionado) {
        return actuales.filter((id) => id !== idGrupo);
      }

      return [...actuales, idGrupo];
    });
  };

  // Validaciones del formulario
  const validarFormulario = () => {
    const nuevosErrores = {};

    if (!nombreMenu.trim()) {
      nuevosErrores.nombreMenu = "El nombre del menú es obligatorio.";
    }

    if (!idDieta) {
      nuevosErrores.idDieta = "Debes seleccionar una dieta.";
    }

    const cantidad = Number(cantidadTotalAlimentos);

    if (
      !cantidadTotalAlimentos ||
      !Number.isInteger(cantidad) ||
      cantidad <= 0
    ) {
      nuevosErrores.cantidadTotalAlimentos =
        "Introduce una cantidad entera mayor que cero.";
    }

    const valoresProporciones = Object.values(proporciones);

    const proporcionesValidas = valoresProporciones.every((valor) => {
      if (valor === "") return false;

      const numero = Number(valor);

      return (
        Number.isInteger(numero) &&
        numero >= 0 &&
        numero <= 100
      );
    });

    if (!proporcionesValidas) {
      nuevosErrores.proporciones =
        "Todas las proporciones deben ser números enteros entre 0 y 100.";
    } else {
      const suma = valoresProporciones.reduce(
        (total, valor) => total + Number(valor),
        0
      );

      if (suma !== 100) {
        nuevosErrores.proporciones =
          `Las proporciones deben sumar 100%. Actualmente suman ${suma}%.`;
      }
    }

    setErrores(nuevosErrores);

    return Object.keys(nuevosErrores).length === 0;
  };

  // Crear menú automático
  const handleSubmit = async (e) => {
    e.preventDefault();

    setError("");

    if (!validarFormulario()) return;

    const datosMenu = {
      nombre_menu: nombreMenu.trim(),
      id_dieta: Number(idDieta),
      cantidad_total_alimentos: Number(cantidadTotalAlimentos),
      proporciones: {
        entrante: Number(proporciones.entrante),
        plato_fuerte: Number(proporciones.plato_fuerte),
        postre: Number(proporciones.postre),
        bebida: Number(proporciones.bebida),
      },
      grupos_requeridos: gruposSeleccionados,
    };

    try {
      setGuardando(true);

      await crearMenuAutomatico(datosMenu);

      // Volver al listado después de crear el menú
      navigate("/nutricionista/menus", {
        state: { actualizar: true },
      });
    } catch (error) {
      setError(
        error.response?.data?.mensaje ||
        error.response?.data?.detail ||
        "No se pudo generar el menú automático."
      );
    } finally {
      setGuardando(false);
    }
  };

  if (cargando) {
    return (
      <div className="flex justify-center items-center py-12">
        <p className="text-surface-muted">
          Cargando dietas autorizadas...
        </p>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">

      <div>
        <h1 className="text-2xl font-bold text-surface-primary">
          Generar menú automático
        </h1>

        <p className="text-surface-muted mt-1">
          Configura los parámetros para generar un menú según una dieta.
        </p>
      </div>

      {error && (
        <div className="p-4 rounded-lg bg-status-error/10 text-status-error">
          {error}
        </div>
      )}

      {dietas.length === 0 ? (
        <Card>
          <p className="text-surface-muted">
            No tienes dietas autorizadas disponibles para generar menús.
          </p>
        </Card>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-6">

          {/* Información general */}
          <Card>
            <div className="space-y-4">
              <h2 className="text-lg font-semibold text-surface-primary">
                Información general
              </h2>

              <Input
                label="Nombre del menú"
                name="nombreMenu"
                value={nombreMenu}
                onChange={(e) => setNombreMenu(e.target.value)}
                placeholder="Ej. Menú saludable semanal"
                error={errores.nombreMenu}
              />

              <Select
                label="Dieta"
                name="idDieta"
                value={idDieta}
                onChange={(e) => handleDietaChange(e.target.value)}
                options={[
                  { value: "", label: "Selecciona una dieta" },
                  ...dietas.map((dieta) => ({
                    value: dieta.id_dieta,
                    label: dieta.nombre_dieta,
                  })),
                ]}
                error={errores.idDieta}
              />

              <Input
                label="Cantidad total de alimentos"
                name="cantidadTotalAlimentos"
                type="number"
                min="1"
                step="1"
                value={cantidadTotalAlimentos}
                onChange={(e) =>
                  setCantidadTotalAlimentos(e.target.value)
                }
                error={errores.cantidadTotalAlimentos}
              />
            </div>
          </Card>

          {/* Proporciones */}
          <Card>
            <div className="space-y-4">
              <div>
                <h2 className="text-lg font-semibold text-surface-primary">
                  Distribución de alimentos
                </h2>

                <p className="text-sm text-surface-muted mt-1">
                  Define qué porcentaje del menú corresponderá a cada
                  tipo de preparación. La suma debe ser 100%.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label="Entrantes (%)"
                  type="number"
                  min="0"
                  max="100"
                  step="1"
                  value={proporciones.entrante}
                  onChange={(e) =>
                    handleProporcionChange("entrante", e.target.value)
                  }
                />

                <Input
                  label="Platos fuertes (%)"
                  type="number"
                  min="0"
                  max="100"
                  step="1"
                  value={proporciones.plato_fuerte}
                  onChange={(e) =>
                    handleProporcionChange(
                      "plato_fuerte",
                      e.target.value
                    )
                  }
                />

                <Input
                  label="Postres (%)"
                  type="number"
                  min="0"
                  max="100"
                  step="1"
                  value={proporciones.postre}
                  onChange={(e) =>
                    handleProporcionChange("postre", e.target.value)
                  }
                />

                <Input
                  label="Bebidas (%)"
                  type="number"
                  min="0"
                  max="100"
                  step="1"
                  value={proporciones.bebida}
                  onChange={(e) =>
                    handleProporcionChange("bebida", e.target.value)
                  }
                />
              </div>

              <div className="flex justify-between items-center p-3 rounded-lg bg-surface-secondary">
                <span className="text-sm text-surface-muted">
                  Total de proporciones
                </span>

                <span
                  className={`font-semibold ${
                    Object.values(proporciones).every((v) => v !== "") &&
                    Object.values(proporciones).reduce(
                      (total, valor) => total + Number(valor),
                      0
                    ) === 100
                      ? "text-status-success"
                      : "text-status-error"
                  }`}
                >
                  {Object.values(proporciones).reduce(
                    (total, valor) => total + (Number(valor) || 0),
                    0
                  )}%
                </span>
              </div>

              {errores.proporciones && (
                <p className="text-sm text-status-error">
                  {errores.proporciones}
                </p>
              )}
            </div>
          </Card>

          {/* Grupos nutricionales */}
          <Card>
            <div className="space-y-4">
              <div>
                <h2 className="text-lg font-semibold text-surface-primary">
                  Grupos nutricionales requeridos
                </h2>

                <p className="text-sm text-surface-muted mt-1">
                  Selecciona los grupos que deben considerarse al
                  generar el menú. Solo aparecen los grupos de la dieta
                  seleccionada.
                </p>
              </div>

              {!idDieta ? (
                <p className="text-sm text-surface-muted">
                  Primero debes seleccionar una dieta.
                </p>
              ) : cargandoGrupos ? (
                <p className="text-sm text-surface-muted">
                  Cargando grupos nutricionales...
                </p>
              ) : grupos.length === 0 ? (
                <p className="text-sm text-surface-muted">
                  Esta dieta no tiene grupos nutricionales asociados.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {grupos.map((grupo) => {
                    const idGrupo = grupo.id_grupo_nutricional;

                    return (
                      <label
                        key={idGrupo}
                        className="flex items-center gap-3 p-3 rounded-lg border border-surface-border cursor-pointer hover:bg-surface-secondary transition-colors"
                      >
                        <input
                          type="checkbox"
                          checked={gruposSeleccionados.includes(idGrupo)}
                          onChange={() => handleGrupoChange(idGrupo)}
                          className="accent-health-600"
                        />

                        <span className="text-sm text-surface-primary">
                          {grupo.nombre_grupo}
                        </span>
                      </label>
                    );
                  })}
                </div>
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
              disabled={guardando || cargandoGrupos}
            >
              {guardando ? "Generando menú..." : "Generar menú"}
            </Button>
          </div>

        </form>
      )}
    </div>
  );
};

