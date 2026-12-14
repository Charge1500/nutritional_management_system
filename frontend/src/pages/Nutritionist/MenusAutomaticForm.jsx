
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import { Input } from "../../components/Input";
import { Select } from "../../components/Select";
import { Button } from "../../components/Button";
import { Card } from "../../components/Card";
import ApiError from "../../components/ApiError";

import { useApiError } from "../../hooks/useApiError";

import { MenuProportions } from "../../components/menus/MenusProportions";
import { MenuGroupSelector } from "../../components/menus/MenuGroupSelector";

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

  const { error, manejarError, limpiarErrores } = useApiError();

  // Datos disponibles para configurar el menú.
  const [dietas, setDietas] = useState([]);
  const [grupos, setGrupos] = useState([]);

  // Valores del formulario.
  const [nombreMenu, setNombreMenu] = useState("");
  const [idDieta, setIdDieta] = useState("");
  const [cantidadTotalAlimentos, setCantidadTotalAlimentos] = useState("6");
  const [proporciones, setProporciones] = useState(PROPORCIONES_INICIALES);
  const [gruposSeleccionados, setGruposSeleccionados] = useState([]);

  // Estados de carga y validación.
  const [cargando, setCargando] = useState(true);
  const [cargandoGrupos, setCargandoGrupos] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [errores, setErrores] = useState({});

  useEffect(() => {
    let componenteActivo = true;

    const cargarDietas = async () => {
      try {
        limpiarErrores();

        const datos = await obtenerDatosNuevoMenuAutomatico();

        if (!componenteActivo) return;

        setDietas(datos.dietas || []);
      } catch (err) {
        if (!componenteActivo) return;

        manejarError(err);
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
  }, [manejarError, limpiarErrores]);

  // Actualiza la dieta y carga los grupos asociados.
  const handleDietaChange = async (nuevoIdDieta) => {
    setIdDieta(nuevoIdDieta);
    setGrupos([]);
    setGruposSeleccionados([]);
    setErrores((actuales) => ({ ...actuales, idDieta: undefined }));
    limpiarErrores();

    if (!nuevoIdDieta) return;

    try {
      setCargandoGrupos(true);

      const gruposDieta = await obtenerGruposDeDietaParaMenu(
        Number(nuevoIdDieta)
      );

      setGrupos(gruposDieta);
    } catch (err) {
      manejarError(err);
    } finally {
      setCargandoGrupos(false);
    }
  };

  const handleProporcionChange = (campo, valor) => {
    setProporciones((actuales) => ({
      ...actuales,
      [campo]: valor,
    }));
  };

  const handleGrupoChange = (idGrupo) => {
    setGruposSeleccionados((actuales) => {
      const yaSeleccionado = actuales.includes(idGrupo);

      return yaSeleccionado
        ? actuales.filter((id) => id !== idGrupo)
        : [...actuales, idGrupo];
    });
  };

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

      return Number.isInteger(numero) && numero >= 0 && numero <= 100;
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

  const handleSubmit = async (e) => {
    e.preventDefault();

    limpiarErrores();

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
      grupos_requeridos: gruposSeleccionados.map(Number),
    };

    try {
      setGuardando(true);

      await crearMenuAutomatico(datosMenu);

      navigate("/nutricionista/menus", {
        state: { actualizar: true },
      });
    } catch (err) {
      manejarError(err);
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



      {dietas.length === 0 ? (
        <Card>
          <p className="text-surface-muted">
            No tienes dietas autorizadas disponibles para generar menús.
          </p>
        </Card>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-6">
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

          <MenuProportions
            proporciones={proporciones}
            onChange={handleProporcionChange}
            error={errores.proporciones}
          />

          <MenuGroupSelector
            grupos={grupos}
            gruposSeleccionados={gruposSeleccionados}
            onChange={handleGrupoChange}
            idDieta={idDieta}
            cargando={cargandoGrupos}
          />
          <ApiError mensaje={error?.mensaje} />
          <div className="flex justify-end gap-3">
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
