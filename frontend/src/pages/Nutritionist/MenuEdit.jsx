
import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";

import { useAuth } from "../../hooks/useAuth";
import { ROLES } from "../../data/roles";

import { obtenerDetallesMenu } from "../../services/facades/menusFacade";

import MenuManualEditForm from "../Head/MenuManualEditForm";
import MenuAutomaticEditForm from "./MenuAutomaticEditForm";

import { Button } from "../../components/Button";

export const MenuEdit = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [menu, setMenu] = useState(null);
  const [dieta, setDieta] = useState(null);

  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");

  const esJefe = user?.rol === ROLES.JEFE;

  // ============================================================
  // CARGAR DETALLES DEL MENÚ
  // ============================================================

  useEffect(() => {
    if (!user || !id) return;

    let componenteActivo = true;

    const cargarMenu = async () => {
      try {
        setCargando(true);
        setError("");

        const resultado = await obtenerDetallesMenu(id);

        if (!componenteActivo) return;

        setMenu(resultado.menu);
        setDieta(resultado.dieta);
      } catch (err) {
        if (!componenteActivo) return;

        setError(
          err.response?.data?.mensaje ||
          err.response?.data?.detail ||
          "No se pudo cargar la información del menú."
        );
      } finally {
        if (componenteActivo) {
          setCargando(false);
        }
      }
    };

    cargarMenu();

    return () => {
      componenteActivo = false;
    };
  }, [id, user]);

  // ============================================================
  // ESTADOS DE CARGA Y ERROR
  // ============================================================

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
        <div className="rounded-xl border border-status-error/30 bg-status-error/10 p-5">
          <p className="text-status-error">
            {error || "No se encontró el menú solicitado."}
          </p>
        </div>

        <Button variant="secondary" onClick={volverAlListado}>
          Volver a los menús
        </Button>
      </section>
    );
  }

  // ============================================================
  // IDENTIFICAR TIPO DE MENÚ Y PERMISOS
  // ============================================================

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

  // ============================================================
  // VALIDAR PERMISOS Y ESTADO
  // ============================================================

  if (!esManual && !esAutomatico) {
    return (
      <section className="max-w-3xl mx-auto space-y-4">
        <div className="rounded-xl border border-status-error/30 bg-status-error/10 p-5">
          <p className="text-status-error">
            No se reconoce el origen de este menú.
          </p>
        </div>

        <Button variant="secondary" onClick={volverAlListado}>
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

        <Button variant="secondary" onClick={volverAlListado}>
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

        <Button variant="secondary" onClick={volverAlListado}>
          Volver a los menús
        </Button>
      </section>
    );
  }

  // ============================================================
  // MOSTRAR FORMULARIO SEGÚN EL ORIGEN
  // ============================================================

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
