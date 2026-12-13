
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import { useAuth } from "../../hooks/useAuth";

import { Input } from "../../components/Input";
import { Button } from "../../components/Button";
import { Card } from "../../components/Card";

import { MenuProportions } from "../../components/menus/MenusProportions";
import { MenuGroupSelector } from "../../components/menus/MenuGroupSelector";

import { obtenerGruposDeDietaParaMenu } from "../../services/facades/menusFacade";
import { actualizarMenu } from "../../services/menuService";

// ============================================================
// FUNCIONES AUXILIARES
// ============================================================

const PROPORCIONES_INICIALES = {
  entrante: "",
  plato_fuerte: "",
  postre: "",
  bebida: "",
};

// Normaliza las proporciones que devuelve el backend.
const normalizarProporciones = (proporciones) => {
  const resultado = { ...PROPORCIONES_INICIALES };

  if (Array.isArray(proporciones)) {
    proporciones.forEach((item) => {
      if (item.tipo_preparacion in resultado) {
        resultado[item.tipo_preparacion] = String(
          item.proporcion ?? ""
        );
      }
    });

    return resultado;
  }

  if (proporciones && typeof proporciones === "object") {
    Object.keys(resultado).forEach((tipo) => {
      resultado[tipo] =
        proporciones[tipo] !== undefined
          ? String(proporciones[tipo])
          : "";
    });
  }

  return resultado;
};

// Normaliza los grupos requeridos del menú.
const obtenerIdsGrupos = (grupos = []) =>
  grupos
    .map((grupo) =>
      Number(
        typeof grupo === "object"
          ? grupo.id_grupo_nutricional
          : grupo
      )
    )
    .filter(Number.isFinite);

// ============================================================
// COMPONENTE
// ============================================================

export const MenuAutomaticEditForm = ({ menu, dieta }) => {
  const navigate = useNavigate();
  const { user } = useAuth();

  // ============================================================
  // DATOS
  // ============================================================

  const [grupos, setGrupos] = useState([]);

  // ============================================================
  // CAMPOS DEL FORMULARIO
  // ============================================================

  const [nombreMenu, setNombreMenu] = useState(
    menu?.nombre_menu || ""
  );

  const [cantidadTotalAlimentos, setCantidadTotalAlimentos] =
    useState(
      String(menu?.cantidad_total_alimentos ?? "")
    );

  const [proporciones, setProporciones] = useState(() =>
    normalizarProporciones(menu?.proporciones)
  );

  const [gruposSeleccionados, setGruposSeleccionados] =
    useState(() =>
      obtenerIdsGrupos(menu?.grupos_requeridos)
    );

  // ============================================================
  // ESTADOS DE INTERFAZ
  // ============================================================

  const [cargandoGrupos, setCargandoGrupos] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");
  const [errores, setErrores] = useState({});

  const esJefe = user?.rol === "jefe";

  // ============================================================
  // CARGAR GRUPOS DE LA DIETA
  // ============================================================

  useEffect(() => {
    let componenteActivo = true;

    const cargarGrupos = async () => {
      try {
        setCargandoGrupos(true);
        setError("");

        const datosGrupos = await obtenerGruposDeDietaParaMenu(
          Number(menu.id_dieta)
        );

        if (!componenteActivo) return;

        setGrupos(datosGrupos || []);
      } catch (err) {
        if (!componenteActivo) return;

        setError(
          err.response?.data?.mensaje ||
          err.response?.data?.detail ||
          "No se pudieron cargar los grupos de la dieta."
        );
      } finally {
        if (componenteActivo) {
          setCargandoGrupos(false);
        }
      }
    };

    cargarGrupos();

    return () => {
      componenteActivo = false;
    };
  }, [menu.id_dieta]);

  // ============================================================
  // MANEJADORES
  // ============================================================

  const handleProporcionChange = (tipo, valor) => {
    setProporciones((actuales) => ({
      ...actuales,
      [tipo]: valor,
    }));
  };

  const handleGrupoChange = (idGrupo) => {
    const idNormalizado = Number(idGrupo);

    setGruposSeleccionados((actuales) =>
      actuales.includes(idNormalizado)
        ? actuales.filter((id) => id !== idNormalizado)
        : [...actuales, idNormalizado]
    );
  };

  // ============================================================
  // VALIDACIONES
  // ============================================================

  const validarFormulario = () => {
    const nuevosErrores = {};

    if (!nombreMenu.trim()) {
      nuevosErrores.nombreMenu =
        "El nombre del menú es obligatorio.";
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

    const proporcionesValidas = valoresProporciones.every(
      (valor) =>
        valor !== "" &&
        Number.isInteger(Number(valor)) &&
        Number(valor) >= 0 &&
        Number(valor) <= 100
    );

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

    // Evitar grupos repetidos.
    if (
      new Set(gruposSeleccionados).size !==
      gruposSeleccionados.length
    ) {
      nuevosErrores.grupos =
        "No puedes seleccionar un mismo grupo más de una vez.";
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
      cantidad_total_alimentos: Number(cantidadTotalAlimentos),
      proporciones: {
        entrante: Number(proporciones.entrante),
        plato_fuerte: Number(proporciones.plato_fuerte),
        postre: Number(proporciones.postre),
        bebida: Number(proporciones.bebida),
      },
      grupos_requeridos: gruposSeleccionados.map(Number),
    };

    try {
      setGuardando(true);

      await actualizarMenu(menu.id_menu, datosMenu);

      navigate(
        `${esJefe ? "/jefe" : "/nutricionista"}/menus`,
        { state: { actualizar: true } }
      );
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
          Editar menú automático
        </h1>

        <p className="text-sm text-surface-muted mt-1">
          Modifica los parámetros utilizados para generar el menú.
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
              Información general
            </h2>

            <Input
              label="Nombre del menú"
              name="nombreMenu"
              value={nombreMenu}
              onChange={(e) => setNombreMenu(e.target.value)}
              placeholder="Nombre del menú"
              error={errores.nombreMenu}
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
        <MenuProportions
          proporciones={proporciones}
          onChange={handleProporcionChange}
          error={errores.proporciones}
        />

        {/* Grupos nutricionales */}
        <Card>
          <div className="space-y-3">
            <h2 className="text-lg font-semibold text-surface-primary">
              Grupos nutricionales requeridos
            </h2>

            <MenuGroupSelector
              grupos={grupos}
              gruposSeleccionados={gruposSeleccionados}
              onChange={handleGrupoChange}
              idDieta={menu?.id_dieta}
              cargando={cargandoGrupos}
            />

            {errores.grupos && (
              <p className="text-sm text-status-error">
                {errores.grupos}
              </p>
            )}
          </div>
        </Card>

        {/* Información */}
        <Card>
          <p className="text-sm text-surface-muted">
            Al guardar, el sistema generará nuevamente la composición
            del menú utilizando la cantidad, las proporciones y los
            grupos seleccionados. No necesitas seleccionar alimentos
            individualmente.
          </p>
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
            disabled={guardando || cargandoGrupos}
          >
            {guardando ? "Guardando cambios..." : "Guardar cambios"}
          </Button>
        </div>

      </form>
    </div>
  );
};

export default MenuAutomaticEditForm;
