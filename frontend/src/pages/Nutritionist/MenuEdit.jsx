
import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";

import { useAuth } from "../../hooks/useAuth";

import {
  obtenerDetallesMenu,
  obtenerDatosNuevoMenuManual,
} from "../../services/facades/menusFacade";

import { actualizarMenu } from "../../services/menuService";

import { ManualFoodSelector } from "../../components/menus/ManualFoodSelector"; 
import { MenuGroupSelector } from "../../components/menus/MenuGroupSelector";
import { MenuProportions } from "../../components/menus/MenusProportions"; 
import { Button } from "../../components/Button";

// ============================================================
// FUNCIONES AUXILIARES
// ============================================================

// Convierte las proporciones del backend al formato
// que necesita MenuProportions.
const normalizarProporciones = (proporciones) => {
  const resultado = {
    entrante: "",
    plato_fuerte: "",
    postre: "",
    bebida: "",
  };

  if (Array.isArray(proporciones)) {
    proporciones.forEach((item) => {
      if (item.tipo_preparacion in resultado) {
        resultado[item.tipo_preparacion] = String(item.proporcion ?? "");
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

// Obtiene los identificadores de los grupos del menú.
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

export const MenuEdit = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  // ============================================================
  // DATOS
  // ============================================================

  const [menu, setMenu] = useState(null);
  const [alimentos, setAlimentos] = useState([]);
  const [restricciones, setRestricciones] = useState([]);
  const [grupos, setGrupos] = useState([]);

  // ============================================================
  // CAMPOS DEL FORMULARIO
  // ============================================================

  const [nombreMenu, setNombreMenu] = useState("");
  const [cantidadTotalAlimentos, setCantidadTotalAlimentos] =
    useState("");

  const [idsAlimentos, setIdsAlimentos] = useState([]);
  const [gruposSeleccionados, setGruposSeleccionados] = useState([]);

  const [proporciones, setProporciones] = useState({
    entrante: "",
    plato_fuerte: "",
    postre: "",
    bebida: "",
  });

  // ============================================================
  // ESTADOS DE INTERFAZ
  // ============================================================

  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");
  const [errores, setErrores] = useState({});

  const esJefe = user?.rol === "jefe";

  // ============================================================
  // CARGAR INFORMACIÓN DEL MENÚ
  // ============================================================

  useEffect(() => {
    if (!user || !id) return;

    let componenteActivo = true;

    const cargarDatos = async () => {
      try {
        setCargando(true);
        setError("");

        const [datosDetalle, datosIniciales] = await Promise.all([
          obtenerDetallesMenu(id),
          obtenerDatosNuevoMenuManual(),
        ]);

        if (!componenteActivo) return;

        const { menu: menuObtenido, dieta } = datosDetalle;

        // Comprobar que el menú exista y que el usuario
        // tenga permiso para modificarlo.
        const esCreador =
          Number(menuObtenido.id_creador) ===
          Number(user.id_usuario);

        const puedeEditar =
          menuObtenido.estado === "borrador" &&
          (esJefe || esCreador);

        if (!puedeEditar) {
          setMenu(menuObtenido);
          setError(
            "No tienes permiso para editar este menú o ya no se encuentra en estado borrador."
          );
          return;
        }

        // Restricciones de la dieta.
        const restriccionesDieta = dieta.restricciones || [];

        // Grupos asociados a la dieta.
        const gruposDieta = dieta.grupos || [];

        // Alimentos del catálogo.
        const alimentosCatalogo = datosIniciales.alimentos || [];

        // Alimentos que ya pertenecen al menú.
        const alimentosDelMenu = menuObtenido.alimentos || [];

        // También incorporamos alimentos actuales del menú y
        // alimentos obligatorios que no aparezcan en el catálogo.
        // Así no desaparecen de la selección al editar.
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
            ].map((alimento) => [
              Number(alimento.id_alimento),
              alimento,
            ])
          ).values(),
        ];

        // IDs de alimentos que ya tiene el menú.
        const idsIniciales = alimentosDelMenu.map((alimento) =>
          Number(alimento.id_alimento)
        );

        // Los alimentos obligatorios deben estar incluidos.
        const idsObligatorios = restriccionesDieta
          .filter(
            (restriccion) =>
              Number(restriccion.cantidad_minima) > 0
          )
          .map((restriccion) =>
            Number(restriccion.alimento?.id_alimento)
          )
          .filter(Number.isFinite);

        const idsFinales = [
          ...new Set([...idsIniciales, ...idsObligatorios]),
        ];

        setMenu(menuObtenido);
        setAlimentos(alimentosCombinados);
        setRestricciones(restriccionesDieta);
        setGrupos(gruposDieta);

        setNombreMenu(menuObtenido.nombre_menu || "");
        setCantidadTotalAlimentos(
          String(menuObtenido.cantidad_total_alimentos ?? "")
        );

        setIdsAlimentos(idsFinales);

        setGruposSeleccionados(
          obtenerIdsGrupos(menuObtenido.grupos_requeridos)
        );

        setProporciones(
          normalizarProporciones(menuObtenido.proporciones)
        );
      } catch (err) {
        if (componenteActivo) {
          setError(
            err.response?.data?.mensaje ||
            err.response?.data?.detail ||
            "No se pudo cargar la información del menú."
          );
        }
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
  }, [id, user, esJefe]);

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
      !Number.isInteger(cantidad) ||
      cantidad <= 0
    ) {
      nuevosErrores.cantidadTotalAlimentos =
        "Introduce una cantidad entera mayor que cero.";
    }

    if (idsAlimentos.length === 0) {
      nuevosErrores.alimentos =
        "Debes seleccionar al menos un alimento.";
    }

    const valoresProporciones = Object.values(proporciones);

    const proporcionesCompletas = valoresProporciones.every(
      (valor) => valor !== ""
    );

    const proporcionesValidas = valoresProporciones.every(
      (valor) =>
        Number.isInteger(Number(valor)) &&
        Number(valor) >= 0 &&
        Number(valor) <= 100
    );

    const totalProporciones = valoresProporciones.reduce(
      (total, valor) => total + (Number(valor) || 0),
      0
    );

    if (
      !proporcionesCompletas ||
      !proporcionesValidas ||
      totalProporciones !== 100
    ) {
      nuevosErrores.proporciones =
        "Las proporciones deben ser números entre 0 y 100 y sumar exactamente 100%.";
    }

    // Verificar que los alimentos obligatorios sigan incluidos.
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
      nuevosErrores.alimentos =
        "Debes incluir todos los alimentos obligatorios de la dieta.";
    }

    setErrores(nuevosErrores);

    return Object.keys(nuevosErrores).length === 0;
  };

  // ============================================================
  // GUARDAR CAMBIOS
  // ============================================================

  const handleGuardar = async (e) => {
    e.preventDefault();

    if (!validarFormulario()) return;

    try {
      setGuardando(true);
      setError("");

      const datosMenu = {
        nombre_menu: nombreMenu.trim(),
        ids_alimentos: idsAlimentos.map(Number),
        cantidad_total_alimentos: Number(cantidadTotalAlimentos),
        proporciones: {
          entrante: Number(proporciones.entrante),
          plato_fuerte: Number(proporciones.plato_fuerte),
          postre: Number(proporciones.postre),
          bebida: Number(proporciones.bebida),
        },
        grupos_requeridos: gruposSeleccionados.map(Number),
      };

      await actualizarMenu(id, datosMenu);

      navigate("/nutricionista/menus", {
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
  // VOLVER
  // ============================================================

  const volver = () => {
    navigate(-1);
  };

  // ============================================================
  // INTERFAZ
  // ============================================================

  if (cargando) {
    return (
      <div className="py-12 text-center text-content-muted">
        Cargando información del menú...
      </div>
    );
  }

  if (error && !menu) {
    return (
      <section className="space-y-4">
        <div className="rounded-xl border border-red-200 bg-red-50 p-6">
          <p className="text-sm text-red-700">{error}</p>
        </div>

        <Button variant="secondary" onClick={volver}>
          Volver
        </Button>
      </section>
    );
  }

  if (error && menu && menu.estado !== "borrador") {
    return (
      <section className="space-y-4">
        <div className="rounded-xl border border-red-200 bg-red-50 p-6">
          <p className="text-sm text-red-700">{error}</p>
        </div>

        <Button variant="secondary" onClick={volver}>
          Volver
        </Button>
      </section>
    );
  }

  return (
    <section className="max-w-5xl mx-auto space-y-6">

      {/* Encabezado */}
      <div>
        <button
          type="button"
          onClick={volver}
          className="text-sm text-health-700 hover:underline mb-3"
        >
          ← Volver
        </button>

        <h1 className="text-2xl font-bold text-health-700">
          Editar menú
        </h1>

        <p className="mt-1 text-sm text-content-muted">
          Modifica la información y los alimentos del menú.
        </p>

        {menu && (
          <p className="mt-2 text-sm text-content-muted">
            Dieta: <strong>{menu.nombre_dieta || menu.id_dieta}</strong>
          </p>
        )}
      </div>

      <form onSubmit={handleGuardar} className="space-y-6">

        {/* Información básica */}
        <div className="rounded-xl border border-gray-100 bg-surface p-5 shadow-soft space-y-4">
          <h2 className="text-lg font-semibold text-content">
            Información del menú
          </h2>

          <div>
            <label
              htmlFor="nombreMenu"
              className="block text-sm font-medium text-content mb-1"
            >
              Nombre del menú
            </label>

            <input
              id="nombreMenu"
              type="text"
              value={nombreMenu}
              onChange={(e) => setNombreMenu(e.target.value)}
              className="w-full rounded-lg border border-gray-200 bg-surface px-3 py-2 text-sm text-content focus:outline-none focus:ring-2 focus:ring-health-500"
              placeholder="Nombre del menú"
            />

            {errores.nombreMenu && (
              <p className="mt-1 text-sm text-red-600">
                {errores.nombreMenu}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="cantidadTotal"
              className="block text-sm font-medium text-content mb-1"
            >
              Cantidad total de alimentos
            </label>

            <input
              id="cantidadTotal"
              type="number"
              min="1"
              step="1"
              value={cantidadTotalAlimentos}
              onChange={(e) =>
                setCantidadTotalAlimentos(e.target.value)
              }
              className="w-full rounded-lg border border-gray-200 bg-surface px-3 py-2 text-sm text-content focus:outline-none focus:ring-2 focus:ring-health-500"
            />

            {errores.cantidadTotalAlimentos && (
              <p className="mt-1 text-sm text-red-600">
                {errores.cantidadTotalAlimentos}
              </p>
            )}
          </div>
        </div>

        {/* Proporciones */}
        <MenuProportions
          proporciones={proporciones}
          onChange={handleProporcionChange}
          error={errores.proporciones}
        />

        {/* Grupos nutricionales */}
        <MenuGroupSelector
          grupos={grupos}
          gruposSeleccionados={gruposSeleccionados}
          onChange={handleGrupoChange}
          idDieta={menu?.id_dieta}
          cargando={false}
        />

        {/* Alimentos */}
        <div className="rounded-xl border border-gray-100 bg-surface p-5 shadow-soft space-y-3">
          <h2 className="text-lg font-semibold text-content">
            Alimentos del menú
          </h2>

          {errores.alimentos && (
            <p className="text-sm text-red-600">
              {errores.alimentos}
            </p>
          )}

          <ManualFoodSelector
            alimentos={alimentos}
            restricciones={restricciones}
            idsSeleccionados={idsAlimentos}
            onChange={setIdsAlimentos}
          />
        </div>

        {/* Error del backend */}
        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-4">
            <p className="text-sm text-red-700">{error}</p>
          </div>
        )}

        {/* Acciones */}
        <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-3">
          <Button
            type="button"
            variant="secondary"
            onClick={volver}
            disabled={guardando}
          >
            Cancelar
          </Button>

          <Button
            type="submit"
            variant="food"
            disabled={guardando}
          >
            {guardando ? "Guardando cambios..." : "Guardar cambios"}
          </Button>
        </div>
      </form>
    </section>
  );
};
