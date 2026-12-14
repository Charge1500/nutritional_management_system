import { useEffect, useMemo, useState } from "react";

import { obtenerUsuarios } from "../../services/userService";

import { useNavigate } from "react-router-dom";

import { Card } from "../../components/Card";
import { Button } from "../../components/Button";
import { Input } from "../../components/Input";
import { Select } from "../../components/Select";
import { Table } from "../../components/Table";
import { Badge } from "../../components/Badge";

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

const COLUMNAS = [
  { campo: "id_usuario", titulo: "ID" },
  { campo: "nombre", titulo: "Nombre" },
  { campo: "email", titulo: "Correo electrónico" },
  { campo: "rol", titulo: "Rol" },
  { campo: "especialidad", titulo: "Especialidad" },
  { campo: "edad", titulo: "Edad" },
  { campo: "sala", titulo: "Sala" },
  { campo: "estado_cuenta", titulo: "Estado" },
];

// Normaliza el texto para facilitar búsquedas
// independientemente de mayúsculas y tildes.
const normalizarTexto = (valor) =>
  String(valor ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();

// Obtiene el valor mostrado para ordenar una columna.
const obtenerValorOrden = (usuario, campo) => {
  if (campo === "rol") {
    return NOMBRES_ROLES[usuario.rol] || usuario.rol;
  }

  return usuario[campo];
};

// Representa el estado de cuenta de los pacientes.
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
      <span className="inline-flex items-center rounded-full bg-green-100 px-2.5 py-0.5 text-xs font-medium text-status-approved">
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

  const [orden, setOrden] = useState({
    campo: "nombre",
    direccion: "asc",
  });

  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const [intentoCarga, setIntentoCarga] = useState(0);

  // Carga los usuarios registrados en el backend.
  useEffect(() => {
    let cancelado = false;

    const cargarUsuarios = async () => {
      try {
        setCargando(true);
        setError("");

        const datos = await obtenerUsuarios();

        if (!cancelado) {
          setUsuarios(datos);
        }
      } catch (error) {
        if (!cancelado) {
          setError(
            error.response?.data?.mensaje ||
              "No se pudieron cargar los usuarios."
          );
        }
      } finally {
        if (!cancelado) {
          setCargando(false);
        }
      }
    };

    cargarUsuarios();

    return () => {
      cancelado = true;
    };
  }, [intentoCarga]);

  // Filtra y ordena los usuarios sin modificar
  // el listado original obtenido del backend.
  const usuariosVisibles = useMemo(() => {
    const termino = normalizarTexto(busqueda);

    const resultado = usuarios.filter((usuario) => {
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
    });

    return resultado.sort((a, b) => {
      const valorA = obtenerValorOrden(a, orden.campo);
      const valorB = obtenerValorOrden(b, orden.campo);

      // Los valores ausentes se mantienen al final.
      if (valorA == null && valorB == null) return 0;
      if (valorA == null) return 1;
      if (valorB == null) return -1;

      let comparacion;

      if (
        orden.campo === "id_usuario" ||
        orden.campo === "edad"
      ) {
        comparacion = Number(valorA) - Number(valorB);
      } else {
        comparacion = String(valorA).localeCompare(
          String(valorB),
          "es",
          {
            sensitivity: "base",
            numeric: true,
          }
        );
      }

      return orden.direccion === "asc"
        ? comparacion
        : -comparacion;
    });
  }, [usuarios, busqueda, rol, estado, orden]);

  // Alterna el sentido del ordenamiento.
  const cambiarOrden = (campo) => {
    setOrden((anterior) => ({
      campo,
      direccion:
        anterior.campo === campo &&
        anterior.direccion === "asc"
          ? "desc"
          : "asc",
    }));
  };

  const limpiarFiltros = () => {
    setBusqueda("");
    setRol("todos");
    setEstado("todos");
  };

  const encabezados = COLUMNAS.map((columna) => {
    const seleccionado = orden.campo === columna.campo;

    return (
      <button
        type="button"
        onClick={() => cambiarOrden(columna.campo)}
        className="flex items-center gap-2 whitespace-nowrap text-left hover:text-health-700"
        aria-label={`Ordenar por ${columna.titulo}`}
      >
        {columna.titulo}

        <span
          aria-hidden="true"
          className={
            seleccionado
              ? "text-health-700"
              : "text-gray-400"
          }
        >
          {seleccionado
            ? orden.direccion === "asc"
              ? "↑"
              : "↓"
            : "↕"}
        </span>
      </button>
    );
  });

  return (
    <section className="space-y-6">
 {/* Encabezado */}
<header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
  <div>
    <h1 className="text-2xl font-bold text-health-700">
      Usuarios
    </h1>

    <p className="mt-1 text-sm text-content-muted">
      Consulta las cuentas registradas en el
      sistema nutricional.
    </p>
  </div>

<div className="flex flex-wrap gap-3">
  <Button
    variant="outline"
    onClick={() => navigate("/admin/usuarios/pendientes")}
  >
    Activar cuentas pendientes
  </Button>

  <Button
    variant="health"
    onClick={() => navigate("/admin/usuarios/nuevo")}
  >
    + Registrar usuario
  </Button>
</div>
</header>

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

        <div className="flex justify-end">
          <Button
            variant="outline"
            onClick={limpiarFiltros}
          >
            Limpiar filtros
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
            {usuariosVisibles.length}
          </p>

          <p className="text-xs text-content-muted">
            De {usuarios.length} usuarios registrados
          </p>
        </Card>
      )}

      {/* Listado de usuarios */}
      <div className="space-y-4">
        <h2 className="text-lg font-semibold text-content">
          Listado de usuarios
        </h2>

        {cargando ? (
          <Card className="p-8 text-center">
            <p className="text-content-muted">
              Cargando usuarios...
            </p>
          </Card>
        ) : error ? (
          <Card className="space-y-4 p-8 text-center">
            <p className="text-red-500">
              {error}
            </p>

            <Button
              variant="outline"
              onClick={() =>
                setIntentoCarga((valor) => valor + 1)
              }
            >
              Reintentar
            </Button>
          </Card>
        ) : usuariosVisibles.length === 0 ? (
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
            {usuariosVisibles.map((usuario) => (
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
              </tr>
            ))}
          </Table>
        )}
      </div>
    </section>
  );
};