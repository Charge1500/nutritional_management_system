import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";

import {
  obtenerUsuarios,
  activarPaciente,
} from "../../services/userService";

import { Card } from "../../components/Card";
import { Button } from "../../components/Button";
import { Input } from "../../components/Input";
import { Table } from "../../components/Table";
import { Badge } from "../../components/Badge";
import ApiError from "../../components/ApiError";
import FieldError from "../../components/FieldError";

import { useApiError } from "../../hooks/useApiError";
import { useSortableData } from "../../hooks/useSortableData";
import { exportTableToPdf } from "../../utils/exportToPdf";

// Columnas utilizadas para visualizar, ordenar y exportar
// la información de los pacientes pendientes.
const COLUMNAS = [
  {
    key: "id_usuario",
    label: "ID",
    getText: (paciente) => String(paciente.id_usuario),
    sortValue: (paciente) => Number(paciente.id_usuario),
  },
  {
    key: "nombre",
    label: "Nombre",
    getText: (paciente) => paciente.nombre,
  },
  {
    key: "email",
    label: "Correo electrónico",
    getText: (paciente) => paciente.email || "—",
    sortValue: (paciente) => paciente.email,
  },
  {
    key: "edad",
    label: "Edad",
    getText: (paciente) =>
      paciente.edad == null ? "—" : String(paciente.edad),
    sortValue: (paciente) => paciente.edad,
  },
  {
    key: "sala",
    label: "Sala",
    getText: (paciente) => paciente.sala || "—",
    sortValue: (paciente) => paciente.sala,
  },
  {
    key: "estado_cuenta",
    label: "Estado",
    getText: () => "Pendiente",
  },
];

const FORMULARIO_VACIO = {
  email: "",
  contrasena: "",
  confirmarContrasena: "",
};

// Normaliza los valores para permitir búsquedas
// independientes de mayúsculas y tildes.
const normalizarTexto = (valor) =>
  String(valor ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();

export const AdminPendingAccounts = () => {
  const navigate = useNavigate();

  // Información obtenida del backend.
  const [pacientes, setPacientes] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [intentoCarga, setIntentoCarga] = useState(0);

  // Filtros.
  const [busqueda, setBusqueda] = useState("");

  // Formulario de activación.
  const [pacienteSeleccionado, setPacienteSeleccionado] =
    useState(null);

  const [formulario, setFormulario] = useState(
    FORMULARIO_VACIO
  );

  const [erroresLocales, setErroresLocales] = useState({});
  const [activando, setActivando] = useState(false);
  const [mostrarContrasenas, setMostrarContrasenas] =
    useState(false);

  // Mensajes y control de operaciones.
  const [mensajeExito, setMensajeExito] = useState("");
  const [errorExportacion, setErrorExportacion] =
    useState("");

  const [requiereActualizar, setRequiereActualizar] =
    useState(false);

  const operacionEnCurso = useRef(false);
  const componenteActivo = useRef(true);

  // Manejo independiente de errores de consulta.
  const {
    error: errorCarga,
    manejarError: manejarErrorCarga,
    limpiarErrores: limpiarErroresCarga,
  } = useApiError();

  // Manejo independiente de errores de activación.
  const {
    error: errorActivacion,
    erroresCampos,
    manejarError: manejarErrorActivacion,
    limpiarErrores: limpiarErroresActivacion,
    limpiarErrorCampo,
  } = useApiError();

  useEffect(() => {
    componenteActivo.current = true;

    return () => {
      componenteActivo.current = false;
    };
  }, []);

  // Carga todos los pacientes para obtener tanto
  // las cuentas pendientes como las estadísticas.
  useEffect(() => {
    let activo = true;

    const cargarPacientes = async () => {
      setCargando(true);
      limpiarErroresCarga();

      try {
        const datos = await obtenerUsuarios({
          rol: "paciente",
        });

        if (!Array.isArray(datos)) {
          throw new Error(
            "La respuesta de pacientes no es válida."
          );
        }

        if (activo) {
          setPacientes(datos);
          setRequiereActualizar(false);
        }
      } catch (error) {
        if (activo) {
          manejarErrorCarga(error);
        }
      } finally {
        if (activo) {
          setCargando(false);
        }
      }
    };

    cargarPacientes();

    return () => {
      activo = false;
    };
  }, [
    intentoCarga,
    limpiarErroresCarga,
    manejarErrorCarga,
  ]);

  // Separa los pacientes según el estado de su cuenta.
  const pacientesPendientes = useMemo(
    () =>
      pacientes.filter(
        (paciente) =>
          paciente.estado_cuenta === "pendiente"
      ),
    [pacientes]
  );

  const pacientesActivos = useMemo(
    () =>
      pacientes.filter(
        (paciente) =>
          paciente.estado_cuenta === "activa"
      ),
    [pacientes]
  );

  // Aplica el filtro de búsqueda.
  const pacientesFiltrados = useMemo(() => {
    const termino = normalizarTexto(busqueda);

    if (!termino) {
      return pacientesPendientes;
    }

    return pacientesPendientes.filter((paciente) =>
      [
        paciente.id_usuario,
        paciente.nombre,
        paciente.email,
        paciente.sala,
      ].some((valor) =>
        normalizarTexto(valor).includes(termino)
      )
    );
  }, [pacientesPendientes, busqueda]);

  // Ordenamiento centralizado de tablas.
  const {
    sortedRows,
    sortConfig,
    requestSort,
  } = useSortableData(
    pacientesFiltrados,
    COLUMNAS
  );

  // Restablece completamente el formulario.
  const reiniciarFormulario = () => {
    setPacienteSeleccionado(null);
    setFormulario(FORMULARIO_VACIO);
    setErroresLocales({});
    setMostrarContrasenas(false);
    limpiarErroresActivacion();
  };

  // Actualiza el listado desde el backend.
  const actualizarListado = () => {
    if (operacionEnCurso.current) {
      return;
    }

    reiniciarFormulario();
    setErrorExportacion("");
    setCargando(true);
    setIntentoCarga((valor) => valor + 1);
  };

  // Abre el formulario para el paciente seleccionado.
  const seleccionarPaciente = (paciente) => {
    if (
      operacionEnCurso.current ||
      requiereActualizar ||
      cargando ||
      paciente.estado_cuenta !== "pendiente"
    ) {
      return;
    }

    setPacienteSeleccionado(paciente);

    setFormulario({
      email: paciente.email || "",
      contrasena: "",
      confirmarContrasena: "",
    });

    setErroresLocales({});
    setMostrarContrasenas(false);
    setMensajeExito("");
    limpiarErroresActivacion();
  };

  // Cancela la activación sin modificar la cuenta.
  const cancelarActivacion = () => {
    if (operacionEnCurso.current) {
      return;
    }

    reiniciarFormulario();
  };

  // Actualiza un campo y elimina sus errores anteriores.
  const cambiarCampo = (campo, valor) => {
    setFormulario((anterior) => ({
      ...anterior,
      [campo]: valor,
    }));

    setErroresLocales((anteriores) => {
      const nuevos = { ...anteriores };

      delete nuevos[campo];

      if (campo === "contrasena") {
        delete nuevos.confirmarContrasena;
      }

      return nuevos;
    });

    limpiarErrorCampo(campo);
  };

  // Valida los datos antes de enviarlos al backend.
  const validarFormulario = () => {
    const errores = {};

    const email = formulario.email.trim();
    const contrasena = formulario.contrasena;
    const confirmar = formulario.confirmarContrasena;

    if (
      email &&
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    ) {
      errores.email =
        "Introduce un correo electrónico válido.";
    }

    if (!contrasena.trim()) {
      errores.contrasena =
        "Debes introducir una contraseña.";
    } else if (contrasena.length < 6) {
      errores.contrasena =
        "La contraseña debe tener al menos 6 caracteres.";
    }

    if (!confirmar) {
      errores.confirmarContrasena =
        "Debes confirmar la contraseña.";
    } else if (contrasena !== confirmar) {
      errores.confirmarContrasena =
        "Las contraseñas no coinciden.";
    }

    setErroresLocales(errores);

    return Object.keys(errores).length === 0;
  };

  // Envía la activación al backend.
  const confirmarActivacion = async (event) => {
    event.preventDefault();

    if (
      operacionEnCurso.current ||
      !pacienteSeleccionado ||
      requiereActualizar ||
      cargando
    ) {
      return;
    }

    limpiarErroresActivacion();
    setMensajeExito("");

    if (!validarFormulario()) {
      return;
    }

    operacionEnCurso.current = true;
    setActivando(true);

    try {
      const datosActivacion = {
        contrasena: formulario.contrasena,
      };

      const email = formulario.email.trim();

      // Solo se envía el correo si ha sido modificado.
      // Si se deja vacío, se conserva el correo existente.
      if (
        email &&
        email !== pacienteSeleccionado.email
      ) {
        datosActivacion.email = email;
      }

      const pacienteActivado = await activarPaciente(
        pacienteSeleccionado.id_usuario,
        datosActivacion
      );

      // Comprueba que el backend confirmó la activación.
      if (
        !pacienteActivado ||
        pacienteActivado.estado_cuenta !== "activa" ||
        Number(pacienteActivado.id_usuario) !==
          Number(pacienteSeleccionado.id_usuario)
      ) {
        throw new Error(
          "El servidor no devolvió una activación válida."
        );
      }

      if (!componenteActivo.current) {
        return;
      }

      // Actualiza el usuario sin repetir toda la consulta.
      setPacientes((anteriores) =>
        anteriores.map((paciente) =>
          Number(paciente.id_usuario) ===
          Number(pacienteActivado.id_usuario)
            ? pacienteActivado
            : paciente
        )
      );

      setMensajeExito(
        `La cuenta de ${pacienteActivado.nombre} fue activada correctamente.`
      );

      reiniciarFormulario();
    } catch (error) {
      if (!componenteActivo.current) {
        return;
      }

      const errorNormalizado =
        manejarErrorActivacion(error);

      // Si la cuenta ya fue activada por otro administrador,
      // el listado debe actualizarse antes de continuar.
      const estadoDesactualizado =
        errorNormalizado?.codigo ===
          "CUENTA_NO_PENDIENTE" ||
        errorNormalizado?.status === 404;

      // Ante fallos de conexión o respuestas inesperadas,
      // no se puede garantizar que la operación no se ejecutó.
      const resultadoIncierto =
        errorNormalizado?.tipo === "red" ||
        errorNormalizado?.tipo === "inesperado" ||
        errorNormalizado?.tipo === "cancelacion" ||
        errorNormalizado?.status >= 500;

      if (estadoDesactualizado || resultadoIncierto) {
        setRequiereActualizar(true);

        // No conserva contraseñas cuando el resultado
        // de la operación es incierto.
        setFormulario((anterior) => ({
          ...anterior,
          contrasena: "",
          confirmarContrasena: "",
        }));

        setMostrarContrasenas(false);
      }
    } finally {
      operacionEnCurso.current = false;

      if (componenteActivo.current) {
        setActivando(false);
      }
    }
  };

  // Exporta únicamente los pacientes visibles,
  // respetando los filtros y el orden seleccionado.
  const exportarPdf = () => {
    if (
      cargando ||
      activando ||
      errorCarga ||
      requiereActualizar ||
      sortedRows.length === 0
    ) {
      return;
    }

    setErrorExportacion("");

    try {
      exportTableToPdf({
        title: "Pacientes pendientes de activación",
        subtitle:
          `${sortedRows.length} pacientes pendientes`,
        columns: COLUMNAS,
        rows: sortedRows,
        fileName: "pacientes-pendientes-activacion",
      });
    } catch {
      setErrorExportacion(
        "No se pudo generar el documento PDF."
      );
    }
  };

  // Construye los encabezados ordenables.
  const encabezados = [
    ...COLUMNAS.map((columna) => {
      const seleccionada =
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
              seleccionada
                ? "text-health-700"
                : "text-gray-400"
            }
          >
            {seleccionada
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
            Activación de cuentas
          </h1>

          <p className="mt-1 text-sm text-content-muted">
            Consulta y activa las cuentas pendientes
            de los pacientes registrados.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            disabled={activando}
            onClick={() => navigate("/admin/usuarios")}
          >
            Volver a usuarios
          </Button>

          <Button
            variant="health"
            disabled={cargando || activando}
            onClick={actualizarListado}
          >
            Actualizar listado
          </Button>
        </div>
      </header>

      {/* Confirmación de activación */}
      {mensajeExito && (
        <div
          role="status"
          className="flex items-start justify-between gap-4 rounded-lg border border-green-200 bg-green-50 p-4"
        >
          <div>
            <p className="font-semibold text-green-800">
              Cuenta activada correctamente
            </p>

            <p className="mt-1 text-sm text-green-700">
              {mensajeExito}
            </p>

            <p className="mt-1 text-sm text-green-700">
              El paciente ya puede iniciar sesión con
              su identificador o correo y su contraseña.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setMensajeExito("")}
            className="text-green-800 hover:text-green-950"
            aria-label="Cerrar mensaje"
          >
            ✕
          </button>
        </div>
      )}

      {/* Advertencia de información desactualizada */}
      {requiereActualizar && (
        <div
          role="alert"
          className="space-y-3 rounded-lg border border-amber-200 bg-amber-50 p-4"
        >
          <p className="text-sm font-medium text-amber-800">
            Es necesario actualizar el listado antes
            de realizar otra activación.
          </p>

          <p className="text-sm text-amber-700">
            El estado de la cuenta puede haber cambiado
            o no haberse confirmado correctamente.
          </p>

          <Button
            variant="outline"
            disabled={cargando || activando}
            onClick={actualizarListado}
          >
            Comprobar estado de las cuentas
          </Button>
        </div>
      )}

      {/* Estadísticas */}
      {!cargando && !errorCarga && !requiereActualizar && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Card className="space-y-2">
            <p className="text-sm text-content-muted">
              Pacientes registrados
            </p>

            <p className="text-3xl font-bold text-health-700">
              {pacientes.length}
            </p>

            <p className="text-xs text-content-muted">
              Total de pacientes del sistema
            </p>
          </Card>

          <Card className="space-y-2">
            <p className="text-sm text-content-muted">
              Cuentas pendientes
            </p>

            <p className="text-3xl font-bold text-amber-600">
              {pacientesPendientes.length}
            </p>

            <p className="text-xs text-content-muted">
              Requieren activación administrativa
            </p>
          </Card>

          <Card className="space-y-2">
            <p className="text-sm text-content-muted">
              Cuentas activas
            </p>

            <p className="text-3xl font-bold text-green-700">
              {pacientesActivos.length}
            </p>

            <p className="text-xs text-content-muted">
              Pacientes habilitados
            </p>
          </Card>
        </div>
      )}

      {/* Filtros de búsqueda */}
      <Card className="space-y-4">
        <h2 className="text-lg font-semibold text-content">
          Filtros de búsqueda
        </h2>

        <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
          <div className="flex-1">
            <Input
              id="buscar-paciente-pendiente"
              label="Buscar paciente"
              placeholder="Nombre, correo, sala o ID"
              value={busqueda}
              onChange={(event) =>
                setBusqueda(event.target.value)
              }
            />
          </div>

          <Button
            variant="outline"
            onClick={() => setBusqueda("")}
          >
            Limpiar filtros
          </Button>
        </div>

        {!cargando && !errorCarga && !requiereActualizar && (
          <p className="text-sm text-content-muted">
            {sortedRows.length} de{" "}
            {pacientesPendientes.length} pacientes
            pendientes encontrados.
          </p>
        )}
      </Card>

      {/* Listado de pacientes pendientes */}
      <div className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-lg font-semibold text-content">
            Pacientes pendientes de activación
          </h2>

          <Button
            variant="outline"
            onClick={exportarPdf}
            disabled={
              cargando ||
              activando ||
              Boolean(errorCarga) ||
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
              Cargando pacientes registrados...
            </p>
          </Card>
        ) : errorCarga ? (
          <ApiError
            mensaje={errorCarga.mensaje}
            onRetry={actualizarListado}
          />
        ) : pacientesPendientes.length === 0 ? (
          <Card className="space-y-3 p-8 text-center">
            <h3 className="font-semibold text-content">
              No hay pacientes pendientes
            </h3>

            <p className="text-sm text-content-muted">
              No existen cuentas que requieran
              activación en este momento.
            </p>

            <Button
              variant="outline"
              onClick={() => navigate("/admin/usuarios")}
            >
              Ver usuarios registrados
            </Button>
          </Card>
        ) : sortedRows.length === 0 ? (
          <Card className="space-y-3 p-8 text-center">
            <h3 className="font-semibold text-content">
              No se encontraron pacientes
            </h3>

            <p className="text-sm text-content-muted">
              Prueba modificando el término de búsqueda.
            </p>

            <Button
              variant="outline"
              onClick={() => setBusqueda("")}
            >
              Limpiar filtros
            </Button>
          </Card>
        ) : (
          <Table headers={encabezados}>
            {sortedRows.map((paciente) => (
              <tr
                key={paciente.id_usuario}
                className="transition-colors hover:bg-gray-50"
              >
                <td className="whitespace-nowrap px-6 py-4 text-content-muted">
                  {paciente.id_usuario}
                </td>

                <td className="whitespace-nowrap px-6 py-4 font-medium text-content">
                  {paciente.nombre}
                </td>

                <td className="whitespace-nowrap px-6 py-4 text-content">
                  {paciente.email || "—"}
                </td>

                <td className="whitespace-nowrap px-6 py-4 text-content-muted">
                  {paciente.edad ?? "—"}
                </td>

                <td className="whitespace-nowrap px-6 py-4 text-content-muted">
                  {paciente.sala || "—"}
                </td>

                <td className="whitespace-nowrap px-6 py-4">
                  <Badge status="pendiente" />
                </td>

                <td className="whitespace-nowrap px-6 py-4">
                  <Button
                    variant="health"
                    disabled={
                      activando ||
                      requiereActualizar ||
                      Boolean(pacienteSeleccionado)
                    }
                    onClick={() =>
                      seleccionarPaciente(paciente)
                    }
                  >
                    Activar cuenta
                  </Button>
                </td>
              </tr>
            ))}
          </Table>
        )}
      </div>

      {/* Formulario de activación */}
      {pacienteSeleccionado && (
        <Card className="space-y-6">
          <div>
            <h2 className="text-xl font-semibold text-health-700">
              Activar cuenta del paciente
            </h2>

            <p className="mt-1 text-sm text-content-muted">
              Configura las credenciales iniciales
              del paciente seleccionado.
            </p>
          </div>

          {/* Información del paciente */}
          <div className="grid grid-cols-1 gap-4 rounded-lg bg-background p-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <p className="text-xs text-content-muted">
                Identificador
              </p>

              <p className="mt-1 font-medium text-content">
                {pacienteSeleccionado.id_usuario}
              </p>
            </div>

            <div>
              <p className="text-xs text-content-muted">
                Nombre
              </p>

              <p className="mt-1 font-medium text-content">
                {pacienteSeleccionado.nombre}
              </p>
            </div>

            <div>
              <p className="text-xs text-content-muted">
                Edad
              </p>

              <p className="mt-1 font-medium text-content">
                {pacienteSeleccionado.edad ?? "—"}
              </p>
            </div>

            <div>
              <p className="text-xs text-content-muted">
                Sala
              </p>

              <p className="mt-1 font-medium text-content">
                {pacienteSeleccionado.sala || "—"}
              </p>
            </div>
          </div>

          {errorActivacion && (
            <ApiError mensaje={errorActivacion.mensaje} />
          )}

          <form
            onSubmit={confirmarActivacion}
            noValidate
            className="space-y-6"
          >
            <div className="space-y-2">
              <Input
                id="activacion-email"
                label="Correo electrónico (opcional)"
                type="email"
                value={formulario.email}
                disabled={
                  activando || requiereActualizar
                }
                onChange={(event) =>
                  cambiarCampo(
                    "email",
                    event.target.value
                  )
                }
              />

              <FieldError
                mensaje={
                  erroresLocales.email ||
                  erroresCampos.email
                }
              />

              <p className="text-xs text-content-muted">
                Puedes conservar el correo actual
                o establecer uno diferente.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Input
                  id="activacion-contrasena"
                  label="Contraseña inicial"
                  type={
                    mostrarContrasenas
                      ? "text"
                      : "password"
                  }
                  value={formulario.contrasena}
                  autoComplete="new-password"
                  disabled={
                    activando || requiereActualizar
                  }
                  onChange={(event) =>
                    cambiarCampo(
                      "contrasena",
                      event.target.value
                    )
                  }
                />

                <FieldError
                  mensaje={
                    erroresLocales.contrasena ||
                    erroresCampos.contrasena
                  }
                />

                <p className="text-xs text-content-muted">
                  Mínimo 6 caracteres.
                </p>
              </div>

              <div className="space-y-2">
                <Input
                  id="confirmar-contrasena-activacion"
                  label="Confirmar contraseña"
                  type={
                    mostrarContrasenas
                      ? "text"
                      : "password"
                  }
                  value={
                    formulario.confirmarContrasena
                  }
                  autoComplete="new-password"
                  disabled={
                    activando || requiereActualizar
                  }
                  onChange={(event) =>
                    cambiarCampo(
                      "confirmarContrasena",
                      event.target.value
                    )
                  }
                />

                <FieldError
                  mensaje={
                    erroresLocales.confirmarContrasena
                  }
                />
              </div>
            </div>

            <label className="flex items-center gap-2 text-sm text-content-muted">
              <input
                type="checkbox"
                checked={mostrarContrasenas}
                disabled={
                  activando || requiereActualizar
                }
                onChange={(event) =>
                  setMostrarContrasenas(
                    event.target.checked
                  )
                }
                className="rounded border-gray-300"
              />

              Mostrar contraseñas
            </label>

            <div className="rounded-lg border border-blue-200 bg-blue-50 p-4">
              <h3 className="text-sm font-semibold text-blue-800">
                Información importante
              </h3>

              <p className="mt-1 text-sm text-blue-700">
                Una vez activada la cuenta, el paciente
                podrá iniciar sesión en el sistema.
                Debes comunicarle sus credenciales
                iniciales de forma segura.
              </p>

              <p className="mt-2 text-sm text-blue-700">
                La contraseña no se mostrará nuevamente
                después de completar la activación.
              </p>
            </div>

            {/* Acciones del formulario */}
            <div className="flex flex-wrap justify-end gap-3 border-t border-gray-100 pt-4">
              <Button
                type="button"
                variant="outline"
                disabled={activando}
                onClick={cancelarActivacion}
              >
                Cancelar
              </Button>

              <Button
                type="submit"
                variant="health"
                disabled={
                  activando ||
                  cargando ||
                  requiereActualizar
                }
              >
                {activando
                  ? "Activando cuenta..."
                  : "Confirmar activación"}
              </Button>
            </div>
          </form>
        </Card>
      )}
    </section>
  );
};