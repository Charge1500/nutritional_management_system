import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";

import { obtenerUsuarios } from "../../services/userService";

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

// Columnas compartidas por el listado y la exportación.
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
      usuario.edad == null ? "—" : String(usuario.edad),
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

  const {
    error,
    manejarError,
    limpiarErrores,
  } = useApiError();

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

  // Estadísticas del listado general.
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

  const actualizarListado = () => {
    setErrorExportacion("");
    setCargando(true);
    setIntentoCarga((valor) => valor + 1);
  };

  // Navega al formulario en modo edición.
  const editarUsuario = (usuario) => {
    navigate(
      `/admin/usuarios/${usuario.id_usuario}/editar`
    );
  };

  // Exporta exclusivamente los usuarios visibles.
  const exportarPdf = () => {
    if (
      cargando ||
      error ||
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
            onClick={() =>
              navigate("/admin/usuarios/pendientes")
            }
          >
            Activar cuentas pendientes
          </Button>

          <Button
            variant="health"
            onClick={() =>
              navigate("/admin/usuarios/nuevo")
            }
          >
            + Registrar usuario
          </Button>
        </div>
      </header>

      {/* Estadísticas */}
      {!cargando && !error && (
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
            disabled={cargando}
            onClick={actualizarListado}
          >
            Actualizar listado
          </Button>
        </div>
      </Card>

      {/* Resumen de resultados */}
      {!cargando && !error && (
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

                <td className="whitespace-nowrap px-6 py-4">
                  <Button
                    variant="outline"
                    onClick={() => editarUsuario(usuario)}
                    aria-label={`Editar usuario ${usuario.nombre}`}
                  >
                    Editar
                  </Button>
                </td>
              </tr>
            ))}
          </Table>
        )}
      </div>
    </section>
  );
};