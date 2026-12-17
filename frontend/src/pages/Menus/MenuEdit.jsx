
import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";

import { useAuth } from "../../hooks/useAuth";
import { useApiError } from "../../hooks/useApiError";

import { ROLES } from "../../data/roles";

import { obtenerDetallesMenu } from "../../services/facades/menusFacade";

import MenuManualEditForm from "../Menus/MenuManualEditForm";
import MenuAutomaticEditForm from "./MenuAutomaticEditForm";

import { Button } from "../../components/Button";
import ApiError from "../../components/ApiError";

export const MenuEdit = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [menu, setMenu] = useState(null);
  const [dieta, setDieta] = useState(null);

  const [cargando, setCargando] = useState(true);
  const [intentoCarga, setIntentoCarga] = useState(0);

  const {
    error,
    manejarError,
    limpiarErrores,
  } = useApiError();

  const esJefe = user?.rol === ROLES.JEFE;

  // Carga los detalles del menú.
  useEffect(() => {
    if (!user || !id) return;

    let componenteActivo = true;

    const cargarMenu = async () => {
      try {
        limpiarErrores();

        const resultado = await obtenerDetallesMenu(id);

        if (!componenteActivo) return;

        setMenu(resultado.menu);
        setDieta(resultado.dieta);
      } catch (err) {
        if (!componenteActivo) return;

        manejarError(err);
      } finally {
        if (componenteActivo) {
          setCargando(false);
        }
      }
    };

    setCargando(true);
    cargarMenu();

    return () => {
      componenteActivo = false;
    };
  }, [id, user, intentoCarga, manejarError, limpiarErrores]);

  const volverAlListado = () => {
    navigate(esJefe ? "/jefe/menus" : "/nutricionista/menus");
  };

  if (cargando) {
    return (
      <div className="py-12 text-center text-surface-muted">
        Cargando información del menú...
      </div>
    );
  }

  if (error || !menu) {
    return (
      <section className="max-w-3xl mx-auto space-y-4">
        {error ? (
          <ApiError
            mensaje={error.mensaje}
            onRetry={() => setIntentoCarga((actual) => actual + 1)}
          />
        ) : (
          <div className="rounded-xl border border-status-error/30 bg-status-error/10 p-5">
            <p className="text-status-error">
              No se encontró el menú solicitado.
            </p>
          </div>
        )}

        <Button variant="outline" onClick={volverAlListado}>
          Volver a los menús
        </Button>
      </section>
    );
  }

  // Identifica el origen del menú y los permisos de edición.
  const esManual = menu.origen === "manual";
  const esAutomatico = menu.origen === "automatico";

  const idCreador =
    menu.id_creador ??
    menu.id_usuario_creador ??
    menu.creador?.id_usuario;

  const idUsuario = user?.id_usuario ?? user?.id;

  const esCreador =
    Number(idCreador) === Number(idUsuario);

  const esBorrador = menu.estado === "borrador";
  const esRechazado = menu.estado === "rechazado";

  const estadoEditable = esBorrador || esRechazado;

  // El menú manual solo puede editarlo el jefe.
  // El automático puede editarlo el jefe o su creador.
  const tienePermiso = esManual
    ? esJefe
    : esAutomatico && (esJefe || esCreador);

  // Valida el origen, los permisos y el estado del menú.
  if (!esManual && !esAutomatico) {
    return (
      <section className="max-w-3xl mx-auto space-y-4">
        <div className="rounded-xl border border-status-error/30 bg-status-error/10 p-5">
          <p className="text-status-error">
            No se reconoce el origen de este menú.
          </p>
        </div>

        <Button variant="outline" onClick={volverAlListado}>
          Volver a los menús
        </Button>
      </section>
    );
  }

  if (!tienePermiso) {
    return (
      <section className="max-w-3xl mx-auto space-y-4">
        <div className="rounded-xl border border-status-error/30 bg-status-error/10 p-5">
          <p className="text-status-error">
            No tienes permisos para editar este menú.
          </p>
        </div>

        <Button variant="outline" onClick={volverAlListado}>
          Volver a los menús
        </Button>
      </section>
    );
  }

  if (!estadoEditable) {
    return (
      <section className="max-w-3xl mx-auto space-y-4">
        <div className="rounded-xl border border-status-warning/30 bg-status-warning/10 p-5">
          <p className="text-surface-primary">
            Este menú no se puede editar porque su estado actual es
            "{menu.estado}".
          </p>
        </div>

        <Button variant="outline" onClick={volverAlListado}>
          Volver a los menús
        </Button>
      </section>
    );
  }

  // Muestra el formulario correspondiente al origen del menú.
  if (esManual) {
    return (
      <MenuManualEditForm
        menu={menu}
        dieta={dieta}
      />
    );
  }

  return (
    <MenuAutomaticEditForm
      menu={menu}
      dieta={dieta}
    />
  );
};

export default MenuEdit;
