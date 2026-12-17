import {
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { useNavigate } from "react-router-dom";

import {
  obtenerUsuarios,
  eliminarUsuario,
} from "../../services/userService";

import { Card } from "../../components/Card";
import { Button } from "../../components/Button";
import { Input } from "../../components/Input";
import { Select } from "../../components/Select";
import { Table } from "../../components/Table";
import { Badge } from "../../components/Badge";
import ApiError from "../../components/ApiError";

import { useApiError } from "../../hooks/useApiError";
import { useSortableData } from "../../hooks/useSortableData";
import { exportTableToPdf } from "../../utils/exportToPdf";

const NOMBRES_ROLES = {
  paciente: "Paciente",
  nutricionista: "Nutricionista",
  jefe: "Jefe de nutrición",
  admin: "Administrador",
};

const OPCIONES_ROLES = [
  { value: "todos", label: "Todos los roles" },
  { value: "paciente", label: "Pacientes" },
  { value: "nutricionista", label: "Nutricionistas" },
  { value: "jefe", label: "Jefe de nutrición" },
  { value: "admin", label: "Administradores" },
];

const OPCIONES_ESTADOS = [
  { value: "todos", label: "Todos los estados" },
  { value: "activa", label: "Activas" },
  { value: "pendiente", label: "Pendientes" },
];

// Obtiene el texto correspondiente al estado de cuenta.
const obtenerEstadoCuenta = (usuario) => {
  if (usuario.rol !== "paciente") {
    return "No aplica";
  }

  if (usuario.estado_cuenta === "activa") {
    return "Activa";
  }

  if (usuario.estado_cuenta === "pendiente") {
    return "Pendiente";
  }

  return "Sin información";
};

// Columnas compartidas por la tabla y la exportación.
const COLUMNAS = [
  {
    key: "id_usuario",
    label: "ID",
    getText: (usuario) => String(usuario.id_usuario),
    sortValue: (usuario) => Number(usuario.id_usuario),
  },
  {
    key: "nombre",
    label: "Nombre",
    getText: (usuario) => usuario.nombre || "—",
    sortValue: (usuario) => usuario.nombre,
  },
  {
    key: "email",
    label: "Correo electrónico",
    getText: (usuario) => usuario.email || "—",
    sortValue: (usuario) => usuario.email,
  },
  {
    key: "rol",
    label: "Rol",
    getText: (usuario) =>
      NOMBRES_ROLES[usuario.rol] ||
      usuario.rol ||
      "—",
  },
  {
    key: "especialidad",
    label: "Especialidad",
    getText: (usuario) => usuario.especialidad || "—",
    sortValue: (usuario) => usuario.especialidad,
  },
  {
    key: "edad",
    label: "Edad",
    getText: (usuario) =>
      usuario.edad == null
        ? "—"
        : String(usuario.edad),
    sortValue: (usuario) => usuario.edad,
  },
  {
    key: "sala",
    label: "Sala",
    getText: (usuario) => usuario.sala || "—",
    sortValue: (usuario) => usuario.sala,
  },
  {
    key: "estado_cuenta",
    label: "Estado",
    getText: obtenerEstadoCuenta,
    sortValue: (usuario) =>
      usuario.rol === "paciente"
        ? usuario.estado_cuenta
        : null,
  },
];

// Normaliza el texto para facilitar las búsquedas.
const normalizarTexto = (valor) =>
  String(valor ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();

// Representación visual del estado de cuenta.
const EstadoCuenta = ({ usuario }) => {
  if (usuario.rol !== "paciente") {
    return (
      <span className="text-content-muted">
        No aplica
      </span>
    );
  }

  if (usuario.estado_cuenta === "activa") {
    return (
      <span className="inline-flex items-center rounded-full bg-green-100 px-2.5 py-0.5 text-xs font-medium text-green-700">
        Activa
      </span>
    );
  }

  if (usuario.estado_cuenta === "pendiente") {
    return <Badge status="pendiente" />;
  }

  return (
    <span className="text-content-muted">
      Sin información
    </span>
  );
};

// Ventana de confirmación de eliminación.
const ConfirmarEliminacion = ({
  usuario,
  eliminando,
  error,
  onCancelar,
  onConfirmar,
}) => {
  const dialogRef = useRef(null);
  const cancelarRef = useRef(null);

  useEffect(() => {
    const dialogo = dialogRef.current;

    if (dialogo && !dialogo.open) {
      dialogo.showModal();
      cancelarRef.current?.focus();
    }

    return () => {
      if (dialogo?.open) {
        dialogo.close();
      }
    };
  }, []);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="titulo-eliminacion"
      aria-describedby="descripcion-eliminacion"
      className="m-auto max-h-[90vh] w-[calc(100%-2rem)] max-w-lg overflow-y-auto rounded-xl bg-white p-6 shadow-xl backdrop:bg-black/50"
      onCancel={(event) => {
        event.preventDefault();

        if (!eliminando) {
          onCancelar();
        }
      }}
    >
      <div className="space-y-5">
        {/* Encabezado */}
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-red-100 text-xl font-bold text-red-600">
            !
          </div>

          <div>
            <h2
              id="titulo-eliminacion"
              className="text-xl font-bold text-content"
            >
              Eliminar usuario
            </h2>

            <p
              id="descripcion-eliminacion"
              className="mt-1 text-sm text-content-muted"
            >
              Confirma que deseas eliminar
              permanentemente esta cuenta.
            </p>
          </div>
        </div>

        {/* Información del usuario */}
        <div className="space-y-3 rounded-lg bg-gray-50 p-4">
          <p className="text-sm text-content">
            <strong>Identificador:</strong>{" "}
            {usuario.id_usuario}
          </p>

          <p className="text-sm text-content">
            <strong>Nombre:</strong>{" "}
            {usuario.nombre}
          </p>

          <p className="break-all text-sm text-content">
            <strong>Correo electrónico:</strong>{" "}
            {usuario.email || "No disponible"}
          </p>

          <p className="text-sm text-content">
            <strong>Rol:</strong>{" "}
            {NOMBRES_ROLES[usuario.rol] ||
              usuario.rol}
          </p>

          {usuario.rol === "paciente" && (
            <p className="text-sm text-content">
              <strong>Estado de cuenta:</strong>{" "}
              {obtenerEstadoCuenta(usuario)}
            </p>
          )}
        </div>

        {/* Advertencias */}
        <div className="space-y-2 rounded-lg border border-red-200 bg-red-50 p-4">
          <p className="text-sm font-semibold text-red-700">
            Esta acción es irreversible.
          </p>

          <p className="text-sm text-red-700">
            El usuario perderá su cuenta y no podrá
            acceder al sistema con sus credenciales.
          </p>

          <p className="text-sm text-red-700">
            Si tiene información asociada que impide
            su eliminación, el servidor rechazará
            la operación.
          </p>
        </div>

        {/* Error de eliminación */}
        {error && (
          <ApiError
            mensaje={
              error.codigo === "USUARIO_EN_USO"
                ? "No se puede eliminar este usuario porque tiene información asociada o está protegido por el sistema."
                : error.mensaje
            }
          />
        )}

        {/* Acciones */}
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <button
            ref={cancelarRef}
            type="button"
            disabled={eliminando}
            onClick={onCancelar}
            className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-content transition-colors hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Cancelar
          </button>

          <button
            type="button"
            disabled={eliminando}
            onClick={onConfirmar}
            className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {eliminando
              ? "Eliminando..."
              : "Eliminar definitivamente"}
          </button>
        </div>
      </div>
    </dialog>
  );
};

export const AdminUsers = () => {
  const navigate = useNavigate();

  const [usuarios, setUsuarios] = useState([]);

  const [busqueda, setBusqueda] = useState("");
  const [rol, setRol] = useState("todos");
  const [estado, setEstado] = useState("todos");

  const [cargando, setCargando] = useState(true);
  const [intentoCarga, setIntentoCarga] = useState(0);

  const [errorExportacion, setErrorExportacion] =
    useState("");

  // Estados relacionados con la eliminación.
  const [usuarioSeleccionado, setUsuarioSeleccionado] =
    useState(null);

  const [eliminando, setEliminando] = useState(false);

  const [mensajeExito, setMensajeExito] =
    useState("");

  const [avisoEliminacion, setAvisoEliminacion] =
    useState("");

  const [requiereActualizar, setRequiereActualizar] =
    useState(false);

  const operacionEnCurso = useRef(false);
  const componenteActivo = useRef(true);

  // Manejo independiente de errores de consulta.
  const {
    error,
    manejarError,
    limpiarErrores,
  } = useApiError();

  // Manejo independiente de errores de eliminación.
  const {
    error: errorEliminacion,
    manejarError: manejarErrorEliminacion,
    limpiarErrores: limpiarErroresEliminacion,
  } = useApiError();

  useEffect(() => {
    componenteActivo.current = true;

    return () => {
      componenteActivo.current = false;
    };
  }, []);

  // Consulta los usuarios mediante el backend real.
  useEffect(() => {
    let activo = true;

    const cargarUsuarios = async () => {
      setCargando(true);
      limpiarErrores();

      try {
        const datos = await obtenerUsuarios();

        if (!Array.isArray(datos)) {
          throw new Error(
            "La respuesta del listado de usuarios no es válida."
          );
        }

        if (activo) {
          setUsuarios(datos);
          setRequiereActualizar(false);
          setAvisoEliminacion("");
        }
      } catch (error) {
        if (activo) {
          manejarError(error);
        }
      } finally {
        if (activo) {
          setCargando(false);
        }
      }
    };

    cargarUsuarios();

    return () => {
      activo = false;
    };
  }, [
    intentoCarga,
    limpiarErrores,
    manejarError,
  ]);

  // Aplica los filtros sin modificar los datos originales.
  const usuariosFiltrados = useMemo(() => {
    const termino = normalizarTexto(busqueda);

    return usuarios
      .filter((usuario) => {
        const coincideBusqueda =
          !termino ||
          [
            usuario.id_usuario,
            usuario.nombre,
            usuario.email,
          ].some((valor) =>
            normalizarTexto(valor).includes(termino)
          );

        const coincideRol =
          rol === "todos" || usuario.rol === rol;

        const coincideEstado =
          estado === "todos" ||
          usuario.estado_cuenta === estado;

        return (
          coincideBusqueda &&
          coincideRol &&
          coincideEstado
        );
      })
      .sort((a, b) =>
        String(a.nombre ?? "").localeCompare(
          String(b.nombre ?? ""),
          "es",
          {
            sensitivity: "base",
            numeric: true,
          }
        )
      );
  }, [usuarios, busqueda, rol, estado]);

  // Ordenamiento reutilizado del resto del proyecto.
  const {
    sortedRows,
    sortConfig,
    requestSort,
  } = useSortableData(
    usuariosFiltrados,
    COLUMNAS
  );

  // Estadísticas calculadas a partir del listado.
  const estadisticas = useMemo(() => {
    const pacientes = usuarios.filter(
      (usuario) => usuario.rol === "paciente"
    );

    return {
      total: usuarios.length,

      pacientes: pacientes.length,

      nutricionistas: usuarios.filter(
        (usuario) =>
          usuario.rol === "nutricionista" ||
          usuario.rol === "jefe"
      ).length,

      pendientes: pacientes.filter(
        (usuario) =>
          usuario.estado_cuenta === "pendiente"
      ).length,
    };
  }, [usuarios]);

  const limpiarFiltros = () => {
    setBusqueda("");
    setRol("todos");
    setEstado("todos");
    setErrorExportacion("");
  };

  // Recarga el listado desde el servidor.
  const actualizarListado = () => {
    if (operacionEnCurso.current) return;

    setErrorExportacion("");
    setCargando(true);
    setIntentoCarga((valor) => valor + 1);
  };

  // Navega al formulario de edición.
  const editarUsuario = (usuario) => {
    if (
      eliminando ||
      requiereActualizar
    ) {
      return;
    }

    navigate(
      `/admin/usuarios/${usuario.id_usuario}/editar`
    );
  };

  // Abre la ventana de confirmación.
  const solicitarEliminacion = (usuario) => {
    if (
      operacionEnCurso.current ||
      cargando ||
      error ||
      requiereActualizar ||
      usuario.rol === "jefe"
    ) {
      return;
    }

    limpiarErroresEliminacion();
    setMensajeExito("");
    setAvisoEliminacion("");
    setUsuarioSeleccionado(usuario);
  };

  // Cierra la confirmación sin eliminar.
  const cancelarEliminacion = () => {
    if (operacionEnCurso.current) return;

    setUsuarioSeleccionado(null);
    limpiarErroresEliminacion();
  };

  // Ejecuta la eliminación mediante el backend real.
  const confirmarEliminacion = async () => {
    if (
      !usuarioSeleccionado ||
      operacionEnCurso.current ||
      requiereActualizar ||
      usuarioSeleccionado.rol === "jefe"
    ) {
      return;
    }

    const usuario = usuarioSeleccionado;

    operacionEnCurso.current = true;

    setEliminando(true);
    setMensajeExito("");
    limpiarErroresEliminacion();

    try {
      await eliminarUsuario(usuario.id_usuario);

      if (!componenteActivo.current) return;

      // Solo se modifica el listado después
      // de que el servidor confirme la eliminación.
      setUsuarios((anteriores) =>
        anteriores.filter(
          (elemento) =>
            String(elemento.id_usuario) !==
            String(usuario.id_usuario)
        )
      );

      setUsuarioSeleccionado(null);

      setMensajeExito(
        `El usuario ${usuario.nombre} fue eliminado correctamente.`
      );
    } catch (error) {
      if (!componenteActivo.current) return;

      const errorNormalizado =
        manejarErrorEliminacion(error);

      // Ante un resultado incierto no se debe repetir
      // la eliminación sin consultar nuevamente el servidor.
      const resultadoIncierto =
        errorNormalizado?.tipo === "red" ||
        errorNormalizado?.tipo === "cancelacion" ||
        errorNormalizado?.tipo === "inesperado" ||
        errorNormalizado?.status >= 500;

      if (
        resultadoIncierto ||
        errorNormalizado?.status === 404
      ) {
        setUsuarioSeleccionado(null);
        setRequiereActualizar(true);

        setAvisoEliminacion(
          "No se pudo confirmar el estado actual del usuario. Actualiza el listado antes de realizar otra operación."
        );
      }
    } finally {
      operacionEnCurso.current = false;

      if (componenteActivo.current) {
        setEliminando(false);
      }
    }
  };

  // Exporta exclusivamente los usuarios visibles.
  const exportarPdf = () => {
    if (
      cargando ||
      error ||
      eliminando ||
      requiereActualizar ||
      sortedRows.length === 0
    ) {
      return;
    }

    setErrorExportacion("");

    try {
      const filtroRol =
        OPCIONES_ROLES.find(
          (opcion) => opcion.value === rol
        )?.label || "Todos los roles";

      const filtroEstado =
        OPCIONES_ESTADOS.find(
          (opcion) => opcion.value === estado
        )?.label || "Todos los estados";

      exportTableToPdf({
        title: "Listado de usuarios",
        subtitle:
          `${sortedRows.length} usuarios | ` +
          `${filtroRol} | ${filtroEstado}`,
        columns: COLUMNAS,
        rows: sortedRows,
        fileName: "listado-usuarios",
      });
    } catch {
      setErrorExportacion(
        "No se pudo generar el documento PDF."
      );
    }
  };

  // Encabezados ordenables, excluyendo las acciones.
  const encabezados = [
    ...COLUMNAS.map((columna) => {
      const seleccionado =
        sortConfig.key === columna.key;

      return (
        <button
          key={columna.key}
          type="button"
          onClick={() => requestSort(columna.key)}
          className="flex items-center gap-2 whitespace-nowrap text-left hover:text-health-700"
          aria-label={`Ordenar por ${columna.label}`}
        >
          {columna.label}

          <span
            aria-hidden="true"
            className={
              seleccionado
                ? "text-health-700"
                : "text-gray-400"
            }
          >
            {seleccionado
              ? sortConfig.direction === "asc"
                ? "↑"
                : "↓"
              : "↕"}
          </span>
        </button>
      );
    }),
    "Acciones",
  ];

  return (
    <section className="space-y-6">
      {/* Encabezado */}
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-health-700">
            Usuarios
          </h1>

          <p className="mt-1 text-sm text-content-muted">
            Consulta y gestiona las cuentas registradas
            en el sistema nutricional.
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <Button
            variant="outline"
            disabled={eliminando}
            onClick={() =>
              navigate("/admin/usuarios/pendientes")
            }
          >
            Activar cuentas pendientes
          </Button>

          <Button
            variant="health"
            disabled={eliminando}
            onClick={() =>
              navigate("/admin/usuarios/nuevo")
            }
          >
            + Registrar usuario
          </Button>
        </div>
      </header>

      {/* Confirmación de eliminación exitosa */}
      {mensajeExito && (
        <div
          role="status"
          className="flex items-start justify-between gap-4 rounded-lg border border-green-200 bg-green-50 p-4"
        >
          <div>
            <p className="font-semibold text-green-700">
              Usuario eliminado correctamente
            </p>

            <p className="mt-1 text-sm text-green-700">
              {mensajeExito}
            </p>

            <p className="mt-1 text-xs text-green-700">
              El listado y las estadísticas se han
              actualizado.
            </p>
          </div>

          <button
            type="button"
            aria-label="Cerrar mensaje"
            onClick={() => setMensajeExito("")}
            className="text-green-700 hover:text-green-900"
          >
            ✕
          </button>
        </div>
      )}

      {/* Aviso de listado desactualizado */}
      {requiereActualizar && (
        <div
          role="alert"
          className="space-y-3 rounded-lg border border-amber-200 bg-amber-50 p-4"
        >
          <p className="font-semibold text-amber-800">
            Es necesario actualizar el listado
          </p>

          <p className="text-sm text-amber-700">
            {avisoEliminacion}
          </p>

          <Button
            variant="outline"
            disabled={cargando || eliminando}
            onClick={actualizarListado}
          >
            Actualizar listado
          </Button>
        </div>
      )}

      {/* Estadísticas */}
      {!cargando && !error && !requiereActualizar && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Card className="space-y-2">
            <p className="text-sm text-content-muted">
              Usuarios registrados
            </p>

            <p className="text-3xl font-bold text-health-700">
              {estadisticas.total}
            </p>
          </Card>

          <Card className="space-y-2">
            <p className="text-sm text-content-muted">
              Pacientes
            </p>

            <p className="text-3xl font-bold text-health-700">
              {estadisticas.pacientes}
            </p>
          </Card>

          <Card className="space-y-2">
            <p className="text-sm text-content-muted">
              Personal de nutrición
            </p>

            <p className="text-3xl font-bold text-health-700">
              {estadisticas.nutricionistas}
            </p>

            <p className="text-xs text-content-muted">
              Nutricionistas y jefe de nutrición
            </p>
          </Card>

          <Card className="space-y-2">
            <p className="text-sm text-content-muted">
              Cuentas pendientes
            </p>

            <p className="text-3xl font-bold text-amber-600">
              {estadisticas.pendientes}
            </p>
          </Card>
        </div>
      )}

      {/* Filtros */}
      <Card className="space-y-4">
        <h2 className="text-lg font-semibold text-content">
          Filtros de búsqueda
        </h2>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <Input
            id="buscar-usuario"
            label="Buscar usuario"
            placeholder="Nombre, correo o ID"
            value={busqueda}
            onChange={(event) =>
              setBusqueda(event.target.value)
            }
          />

          <Select
            id="filtro-rol"
            label="Rol"
            options={OPCIONES_ROLES}
            value={rol}
            onChange={(event) =>
              setRol(event.target.value)
            }
          />

          <Select
            id="filtro-estado"
            label="Estado de cuenta"
            options={OPCIONES_ESTADOS}
            value={estado}
            onChange={(event) =>
              setEstado(event.target.value)
            }
          />
        </div>

        <div className="flex flex-wrap justify-end gap-3">
          <Button
            variant="outline"
            onClick={limpiarFiltros}
          >
            Limpiar filtros
          </Button>

          <Button
            variant="outline"
            disabled={cargando || eliminando}
            onClick={actualizarListado}
          >
            Actualizar listado
          </Button>
        </div>
      </Card>

      {/* Resumen de resultados */}
      {!cargando && !error && !requiereActualizar && (
        <Card className="space-y-2">
          <p className="text-sm text-content-muted">
            Usuarios encontrados
          </p>

          <p className="text-2xl font-bold text-health-700">
            {sortedRows.length}
          </p>

          <p className="text-xs text-content-muted">
            De {usuarios.length} usuarios registrados
          </p>
        </Card>
      )}

      {/* Listado de usuarios */}
      <div className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-lg font-semibold text-content">
            Listado de usuarios
          </h2>

          <Button
            variant="outline"
            onClick={exportarPdf}
            disabled={
              cargando ||
              Boolean(error) ||
              eliminando ||
              requiereActualizar ||
              sortedRows.length === 0
            }
          >
            Exportar PDF
          </Button>
        </div>

        {errorExportacion && (
          <ApiError mensaje={errorExportacion} />
        )}

        {cargando ? (
          <Card className="p-8 text-center">
            <p className="text-content-muted">
              Cargando usuarios...
            </p>
          </Card>
        ) : error ? (
          <ApiError
            mensaje={error.mensaje}
            onRetry={actualizarListado}
          />
        ) : requiereActualizar ? (
          <Card className="p-8 text-center">
            <p className="text-content-muted">
              Actualiza el listado para consultar
              el estado real de los usuarios.
            </p>
          </Card>
        ) : sortedRows.length === 0 ? (
          <Card className="space-y-3 p-8 text-center">
            <h3 className="font-semibold text-content">
              No se encontraron usuarios
            </h3>

            <p className="text-sm text-content-muted">
              Prueba modificando los criterios de búsqueda.
            </p>

            <Button
              variant="outline"
              onClick={limpiarFiltros}
            >
              Limpiar filtros
            </Button>
          </Card>
        ) : (
          <Table headers={encabezados}>
            {sortedRows.map((usuario) => (
              <tr
                key={usuario.id_usuario}
                className="transition-colors hover:bg-gray-50"
              >
                <td className="whitespace-nowrap px-6 py-4 text-content-muted">
                  {usuario.id_usuario}
                </td>

                <td className="whitespace-nowrap px-6 py-4 font-medium text-content">
                  {usuario.nombre}
                </td>

                <td className="whitespace-nowrap px-6 py-4 text-content">
                  {usuario.email || "—"}
                </td>

                <td className="whitespace-nowrap px-6 py-4 text-content">
                  {NOMBRES_ROLES[usuario.rol] ||
                    usuario.rol}
                </td>

                <td className="whitespace-nowrap px-6 py-4 text-content-muted">
                  {usuario.especialidad || "—"}
                </td>

                <td className="whitespace-nowrap px-6 py-4 text-content-muted">
                  {usuario.edad ?? "—"}
                </td>

                <td className="whitespace-nowrap px-6 py-4 text-content-muted">
                  {usuario.sala || "—"}
                </td>

                <td className="whitespace-nowrap px-6 py-4">
                  <EstadoCuenta usuario={usuario} />
                </td>

                {/* Acciones administrativas */}
                <td className="whitespace-nowrap px-6 py-4">
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      disabled={
                        eliminando ||
                        requiereActualizar
                      }
                      onClick={() =>
                        editarUsuario(usuario)
                      }
                      aria-label={`Editar usuario ${usuario.nombre}`}
                    >
                      Editar
                    </Button>

                    <button
                      type="button"
                      disabled={
                        eliminando ||
                        requiereActualizar ||
                        usuario.rol === "jefe"
                      }
                      onClick={() =>
                        solicitarEliminacion(usuario)
                      }
                      aria-label={`Eliminar usuario ${usuario.nombre}`}
                      title={
                        usuario.rol === "jefe"
                          ? "El jefe de nutrición no puede eliminarse."
                          : "Eliminar usuario"
                      }
                      className="rounded-lg border border-red-200 px-3 py-2 text-sm font-medium text-red-600 transition-colors hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      Eliminar
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </Table>
        )}
      </div>

      {/* Ventana de confirmación */}
      {usuarioSeleccionado && (
        <ConfirmarEliminacion
          usuario={usuarioSeleccionado}
          eliminando={eliminando}
          error={errorEliminacion}
          onCancelar={cancelarEliminacion}
          onConfirmar={confirmarEliminacion}
        />
      )}
    </section>
  );
};