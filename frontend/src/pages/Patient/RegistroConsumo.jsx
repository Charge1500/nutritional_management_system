import { useEffect, useMemo, useRef, useState } from "react";

import {
  useNavigate,
  useSearchParams,
} from "react-router-dom";

import { useAuth } from "../../hooks/useAuth";
import { useApiError } from "../../hooks/useApiError";
import { useSortableData } from "../../hooks/useSortableData";

import {
  obtenerMenusAsignados,
  obtenerAsignacionPorId,
  registrarConsumo,
} from "../../services/asignacionService";

import { Card } from "../../components/Card";
import { Button } from "../../components/Button";
import { ReportTable } from "../../components/ReportTable";
import ApiError from "../../components/ApiError";
import FieldError from "../../components/FieldError";

import { formatearFecha } from "../../utils/dateUtils";
import { exportTableToPdf } from "../../utils/exportToPdf";

// Etiquetas de los tipos de preparación.
const TIPOS_PREPARACION = {
  entrante: "Entrante",
  plato_fuerte: "Plato fuerte",
  postre: "Postre",
  bebida: "Bebida",
};

// Etiquetas de los resultados de consumo.
const ETIQUETAS_RESULTADO = {
  aceptado: "Aceptado",
  rechazado: "Rechazado",
  pendiente: "Pendiente",
};

// Resultados permitidos por el backend.
const RESULTADOS_VALIDOS = [
  "aceptado",
  "rechazado",
];

// Arreglo vacío estable para los datos aún no cargados.
const DATOS_VACIOS = [];

// Formatea la fecha de una asignación.
const formatearFechaAsignacion = (fecha) =>
  formatearFecha(
    fecha?.length === 10
      ? `${fecha}T00:00:00`
      : fecha
  );

// Ordena los consumos del más reciente al más antiguo.
const ordenarConsumos = (consumos = []) =>
  [...consumos].sort(
    (a, b) =>
      new Date(b.fecha_hora) -
        new Date(a.fecha_hora) ||
      Number(b.id_consumo) -
        Number(a.id_consumo)
  );

// Obtiene el último consumo registrado de cada alimento.
const obtenerUltimosConsumos = (consumos = []) => {
  const ultimos = {};

  ordenarConsumos(consumos).forEach((consumo) => {
    const idAlimento = consumo.id_alimento;

    if (!ultimos[idAlimento]) {
      ultimos[idAlimento] = consumo;
    }
  });

  return ultimos;
};

// Etiqueta visual del resultado de un consumo.
const EstadoConsumo = ({ resultado }) => {
  const estados = {
    aceptado: {
      texto: "Aceptado",
      clase: "bg-green-100 text-green-700",
    },

    rechazado: {
      texto: "Rechazado",
      clase: "bg-red-100 text-red-700",
    },

    pendiente: {
      texto: "Pendiente",
      clase: "bg-yellow-100 text-yellow-700",
    },
  };

  const estado =
    estados[resultado] ?? estados.pendiente;

  return (
    <span
      className={`rounded-full px-3 py-1 text-xs font-medium ${estado.clase}`}
    >
      {estado.texto}
    </span>
  );
};

// Columnas compartidas por la tabla del historial
// y su exportación a PDF.
const COLUMNAS_HISTORIAL = [
  {
    key: "nombre_alimento",
    label: "Alimento",

    getText: (consumo) =>
      consumo.nombre_alimento,
  },

  {
    key: "fecha_hora",
    label: "Fecha y hora",

    getText: (consumo) =>
      formatearFecha(consumo.fecha_hora),

    sortValue: (consumo) =>
      new Date(consumo.fecha_hora).getTime(),
  },

  {
    key: "resultado",
    label: "Resultado",

    getText: (consumo) =>
      ETIQUETAS_RESULTADO[consumo.resultado] ??
      consumo.resultado,

    render: (consumo) => (
      <EstadoConsumo
        resultado={consumo.resultado}
      />
    ),
  },
];

// Formulario de registro de una asignación concreta.
const FormularioConsumo = ({
  idAsignacion,
  idPaciente,
}) => {
  const navigate = useNavigate();

  const [asignacion, setAsignacion] =
    useState(null);

  const [cargando, setCargando] =
    useState(true);

  const [guardando, setGuardando] =
    useState(false);

  const [intentoCarga, setIntentoCarga] =
    useState(0);

  // Solo contiene los nuevos consumos seleccionados.
  const [resultados, setResultados] =
    useState({});

  const [mensaje, setMensaje] =
    useState("");

  const [aviso, setAviso] =
    useState("");

  const [
    mostrarHistorial,
    setMostrarHistorial,
  ] = useState(false);

  // Estado independiente de errores de exportación.
  const [
    errorExportacion,
    setErrorExportacion,
  ] = useState("");

  // Evita peticiones de guardado simultáneas.
  const guardadoEnCurso = useRef(false);

  // Controla si el formulario continúa montado.
  const montado = useRef(true);

  // Errores independientes para carga y guardado.
  const {
    error: errorCarga,
    manejarError: manejarErrorCarga,
    limpiarErrores: limpiarErroresCarga,
  } = useApiError();

  const {
    error: errorGuardado,
    erroresCampos,
    manejarError: manejarErrorGuardado,
    limpiarErrores: limpiarErroresGuardado,
  } = useApiError();

  useEffect(() => {
    montado.current = true;

    return () => {
      montado.current = false;
    };
  }, []);

  // Carga el detalle real de la asignación.
  useEffect(() => {
    let activo = true;

    const cargarAsignacion = async () => {
      try {
        setCargando(true);

        limpiarErroresCarga();
        limpiarErroresGuardado();

        setAsignacion(null);
        setResultados({});
        setMensaje("");
        setAviso("");
        setErrorExportacion("");

        const datos =
          await obtenerAsignacionPorId(
            idAsignacion
          );

        // Comprobación adicional de pertenencia.
        if (
          Number(datos.id_paciente) !==
          Number(idPaciente)
        ) {
          throw new Error(
            "Esta asignación no pertenece al paciente autenticado."
          );
        }

        if (activo) {
          setAsignacion(datos);
        }
      } catch (err) {
        if (activo) {
          manejarErrorCarga(err);
        }
      } finally {
        if (activo) {
          setCargando(false);
        }
      }
    };

    cargarAsignacion();

    return () => {
      activo = false;
    };
  }, [
    idAsignacion,
    idPaciente,
    intentoCarga,
    manejarErrorCarga,
    limpiarErroresCarga,
    limpiarErroresGuardado,
  ]);

  const alimentos =
    asignacion?.alimentos ?? DATOS_VACIOS;

  const consumos =
    asignacion?.consumos ?? DATOS_VACIOS;

  // Último consumo registrado de cada alimento.
  const ultimosConsumos = useMemo(
    () => obtenerUltimosConsumos(consumos),
    [consumos]
  );

  // Historial completo en orden cronológico descendente.
  const historial = useMemo(
    () => ordenarConsumos(consumos),
    [consumos]
  );

  // Enriquece las filas con el nombre del alimento.
  // Se utiliza un identificador único por consumo.
  const filasHistorial = useMemo(() => {
    const nombresAlimentos = new Map(
      alimentos.map((alimento) => [
        Number(alimento.id_alimento),
        alimento.nombre_alimento,
      ])
    );

    return historial.map((consumo) => ({
      ...consumo,

      id: consumo.id_consumo,

      nombre_alimento:
        nombresAlimentos.get(
          Number(consumo.id_alimento)
        ) ??
        `Alimento #${consumo.id_alimento}`,
    }));
  }, [historial, alimentos]);

  // Ordenamiento dinámico mediante el hook compartido.
  // Cumple el requisito RI-08.
  const {
    sortedRows,
    sortConfig,
    requestSort,
  } = useSortableData(
    filasHistorial,
    COLUMNAS_HISTORIAL
  );

  // Calcula los alimentos con consumo previo.
  const totalRegistrados = alimentos.filter(
    (alimento) =>
      RESULTADOS_VALIDOS.includes(
        ultimosConsumos[alimento.id_alimento]
          ?.resultado
      )
  ).length;

  const totalPendientes =
    alimentos.length - totalRegistrados;

  const totalAceptados = alimentos.filter(
    (alimento) =>
      ultimosConsumos[alimento.id_alimento]
        ?.resultado === "aceptado"
  ).length;

  const totalRechazados = alimentos.filter(
    (alimento) =>
      ultimosConsumos[alimento.id_alimento]
        ?.resultado === "rechazado"
  ).length;

  const totalSeleccionados = Object.values(
    resultados
  ).filter((resultado) =>
    RESULTADOS_VALIDOS.includes(resultado)
  ).length;

  // Determina si el historial se puede exportar.
  const puedeExportar =
    !!asignacion &&
    !cargando &&
    !guardando &&
    !errorCarga &&
    sortedRows.length > 0;

  // Exporta los consumos confirmados por el servidor.
  // Respeta el orden actual de la tabla.
  // Cumple el requisito RI-07.
  const exportarHistorial = () => {
    if (
      !puedeExportar ||
      guardadoEnCurso.current
    ) {
      return;
    }

    setErrorExportacion("");

    try {
      const dieta =
        asignacion.dieta?.nombre_dieta ??
        "No disponible";

      exportTableToPdf({
        title: "Historial de consumos",

        subtitle:
          `${asignacion.menu.nombre_menu} - ` +
          `Dieta: ${dieta} - ` +
          `Asignación #${idAsignacion} - ` +
          `Registros: ${sortedRows.length} - ` +
          `Generado el ${new Date().toLocaleDateString(
            "es-ES"
          )}`,

        columns: COLUMNAS_HISTORIAL,

        rows: sortedRows,

        fileName:
          `historial-consumos-${idAsignacion}`,
      });
    } catch (err) {
      console.error(
        "Error al exportar el historial de consumos:",
        err
      );

      setErrorExportacion(
        "No se pudo exportar el historial de consumos. Inténtalo nuevamente."
      );
    }
  };

  // Selecciona un nuevo resultado de consumo.
  const cambiarResultado = (
    idAlimento,
    resultado
  ) => {
    setResultados((actuales) => ({
      ...actuales,
      [idAlimento]: resultado,
    }));

    setMensaje("");
    setAviso("");
    limpiarErroresGuardado();
  };

  // Elimina una selección sin modificar el historial.
  const quitarSeleccion = (idAlimento) => {
    setResultados((actuales) => {
      const nuevos = { ...actuales };

      delete nuevos[idAlimento];

      return nuevos;
    });

    setMensaje("");
    setAviso("");
    limpiarErroresGuardado();
  };

  // Consulta nuevamente el detalle de la asignación.
  const actualizarAsignacion = () => {
    if (guardadoEnCurso.current) return;

    setIntentoCarga(
      (anterior) => anterior + 1
    );
  };

  // Registra únicamente los consumos seleccionados.
  const handleSubmit = async (event) => {
    event.preventDefault();

    if (
      guardadoEnCurso.current ||
      !asignacion
    ) {
      return;
    }

    setMensaje("");
    setAviso("");
    limpiarErroresGuardado();

    const alimentosSeleccionados =
      alimentos.filter((alimento) =>
        RESULTADOS_VALIDOS.includes(
          resultados[alimento.id_alimento]
        )
      );

    if (
      alimentosSeleccionados.length === 0
    ) {
      setAviso(
        "Selecciona al menos un alimento para registrar un consumo."
      );

      return;
    }

    guardadoEnCurso.current = true;
    setGuardando(true);

    let cantidadGuardada = 0;

    try {
      // Las peticiones se realizan secuencialmente.
      for (
        const alimento of alimentosSeleccionados
      ) {
        if (!montado.current) break;

        const idAlimento =
          alimento.id_alimento;

        const nuevoConsumo =
          await registrarConsumo(
            idAsignacion,
            idAlimento,
            resultados[idAlimento]
          );

        cantidadGuardada += 1;

        if (!montado.current) break;

        // Incorpora el registro devuelto por el servidor.
        setAsignacion((actual) => ({
          ...actual,

          consumos: [
            ...(actual.consumos ?? []),
            nuevoConsumo,
          ],
        }));

        // Elimina únicamente la selección guardada.
        setResultados((actuales) => {
          const nuevos = { ...actuales };

          delete nuevos[idAlimento];

          return nuevos;
        });
      }

      if (montado.current) {
        setMensaje(
          `${cantidadGuardada} ${
            cantidadGuardada === 1
              ? "consumo registrado correctamente."
              : "consumos registrados correctamente."
          }`
        );
      }
    } catch (err) {
      if (montado.current) {
        const errorNormalizado =
          manejarErrorGuardado(err);

        if (cantidadGuardada > 0) {
          setAviso(
            `Se confirmaron ${cantidadGuardada} de ${alimentosSeleccionados.length} registros antes de producirse el error.`
          );
        }

        // Una pérdida de conexión puede ocurrir después
        // de que el servidor haya guardado el consumo.
        if (
          errorNormalizado.tipo === "red" ||
          errorNormalizado.tipo === "cancelacion" ||
          errorNormalizado.tipo === "inesperado" ||
          errorNormalizado.status >= 500
        ) {
          setAviso(
            `Se confirmaron ${cantidadGuardada} registros. No se pudo confirmar el resultado de la última petición. Actualiza la asignación y revisa el historial antes de volver a registrar.`
          );

          // Evita reenviar automáticamente una petición
          // cuyo resultado no ha podido confirmarse.
          setResultados({});
        }
      }
    } finally {
      guardadoEnCurso.current = false;

      if (montado.current) {
        setGuardando(false);
      }
    }
  };

  // Estado de carga.
  if (cargando) {
    return (
      <Card className="py-10 text-center">
        <p className="text-sm text-content-muted">
          Cargando información de la asignación...
        </p>
      </Card>
    );
  }

  // Error al obtener la asignación.
  if (errorCarga) {
    return (
      <Card className="space-y-4">
        <ApiError
          mensaje={errorCarga.mensaje}
          onRetry={actualizarAsignacion}
        />

        <Button
          variant="outline"
          onClick={() =>
            navigate("/paciente/consumo")
          }
        >
          Seleccionar otro menú
        </Button>
      </Card>
    );
  }

  // Asignación inexistente o no disponible.
  if (!asignacion || !asignacion.menu) {
    return (
      <Card className="space-y-4">
        <p className="text-sm text-content-muted">
          No se encontró el menú asignado.
        </p>

        <Button
          variant="outline"
          onClick={() =>
            navigate("/paciente/consumo")
          }
        >
          Seleccionar otro menú
        </Button>
      </Card>
    );
  }

  const progreso =
    alimentos.length > 0
      ? (
          totalRegistrados /
          alimentos.length
        ) * 100
      : 0;

  return (
    <div className="space-y-6">

      {/* Información de la asignación */}
      <Card className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-content">
              {asignacion.menu.nombre_menu}
            </h2>

            <p className="mt-1 text-sm text-content-muted">
              Dieta:{" "}
              {asignacion.dieta?.nombre_dieta}
            </p>

            <p className="mt-1 text-sm text-content-muted">
              Asignado el{" "}
              {formatearFechaAsignacion(
                asignacion.fecha_asignacion
              )}
            </p>

            <p className="mt-1 text-xs text-content-muted">
              Asignación #{idAsignacion}
            </p>
          </div>

          <Button
            variant="outline"
            disabled={guardando}
            onClick={actualizarAsignacion}
          >
            Actualizar
          </Button>
        </div>

        {/* Progreso actual */}
        <div className="space-y-2">
          <div className="flex justify-between text-sm text-content-muted">
            <span>
              Progreso del registro
            </span>

            <span>
              {totalRegistrados}/
              {alimentos.length}
            </span>
          </div>

          <div
            role="progressbar"
            aria-label="Progreso del registro de consumo"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={
              Math.round(progreso)
            }
            className="h-2 overflow-hidden rounded-full bg-gray-100"
          >
            <div
              className="h-full rounded-full bg-health-500 transition-all"
              style={{
                width: `${progreso}%`,
              }}
            />
          </div>

          <div className="flex flex-wrap gap-4 text-xs">
            <span className="text-green-700">
              {totalAceptados} aceptados
            </span>

            <span className="text-red-700">
              {totalRechazados} rechazados
            </span>

            <span className="text-yellow-700">
              {totalPendientes} pendientes
            </span>
          </div>
        </div>
      </Card>

      {/* Formulario de nuevos consumos */}
      <Card className="space-y-5">
        <div>
          <h2 className="font-semibold text-content">
            Evaluación individual de alimentos
          </h2>

          <p className="mt-1 text-sm text-content-muted">
            Selecciona los alimentos cuyo consumo
            deseas registrar.
          </p>

          <p className="mt-2 text-xs text-content-muted">
            Cada nuevo consumo se añade al historial.
            Los registros anteriores no se modifican.
          </p>
        </div>

        {alimentos.length === 0 ? (
          <p className="py-6 text-center text-sm text-content-muted">
            Este menú no contiene alimentos registrados.
          </p>
        ) : (
          <form
            onSubmit={handleSubmit}
            className="space-y-5"
          >
            {alimentos.map((alimento) => {
              const idAlimento =
                alimento.id_alimento;

              const ultimoConsumo =
                ultimosConsumos[idAlimento];

              const resultadoSeleccionado =
                resultados[idAlimento];

              return (
                <div
                  key={idAlimento}
                  className="space-y-4 rounded-xl border border-gray-200 p-4"
                >

                  {/* Información del alimento */}
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h3 className="font-semibold text-content">
                        {alimento.nombre_alimento}
                      </h3>

                      <p className="mt-1 text-sm text-content-muted">
                        {TIPOS_PREPARACION[
                          alimento.tipo_preparacion
                        ] ??
                          alimento.tipo_preparacion}

                        {" — Nivel calórico: "}

                        {alimento.nivel_calorico}
                      </p>
                    </div>

                    <EstadoConsumo
                      resultado={
                        ultimoConsumo?.resultado
                      }
                    />
                  </div>

                  {/* Último consumo registrado */}
                  {ultimoConsumo ? (
                    <div className="rounded-lg bg-gray-50 p-3">
                      <p className="text-xs font-medium text-content-muted">
                        Último consumo registrado
                      </p>

                      <p className="mt-1 text-sm text-content">
                        {formatearFecha(
                          ultimoConsumo.fecha_hora
                        )}
                      </p>
                    </div>
                  ) : (
                    <p className="text-xs text-content-muted">
                      Todavía no se ha registrado
                      el consumo de este alimento.
                    </p>
                  )}

                  {/* Selección del nuevo consumo */}
                  <fieldset
                    disabled={guardando}
                    className="space-y-3"
                  >
                    <legend className="text-sm font-medium text-content">
                      Nuevo resultado de consumo
                    </legend>

                    <div className="flex flex-wrap items-center gap-4">

                      {/* Aceptado */}
                      <label className="flex cursor-pointer items-center gap-2">
                        <input
                          type="radio"
                          name={`resultado-${idAlimento}`}
                          value="aceptado"
                          checked={
                            resultadoSeleccionado ===
                            "aceptado"
                          }
                          onChange={() =>
                            cambiarResultado(
                              idAlimento,
                              "aceptado"
                            )
                          }
                          className="accent-green-600"
                        />

                        <span className="text-sm text-content">
                          Aceptado
                        </span>
                      </label>

                      {/* Rechazado */}
                      <label className="flex cursor-pointer items-center gap-2">
                        <input
                          type="radio"
                          name={`resultado-${idAlimento}`}
                          value="rechazado"
                          checked={
                            resultadoSeleccionado ===
                            "rechazado"
                          }
                          onChange={() =>
                            cambiarResultado(
                              idAlimento,
                              "rechazado"
                            )
                          }
                          className="accent-red-600"
                        />

                        <span className="text-sm text-content">
                          Rechazado
                        </span>
                      </label>

                      {/* Eliminar selección */}
                      {resultadoSeleccionado && (
                        <button
                          type="button"
                          disabled={guardando}
                          onClick={() =>
                            quitarSeleccion(
                              idAlimento
                            )
                          }
                          className="text-xs font-medium text-content-muted underline"
                        >
                          Quitar selección
                        </button>
                      )}
                    </div>
                  </fieldset>
                </div>
              );
            })}

            {/* Errores del backend */}
            {errorGuardado && (
              <div className="space-y-2">
                <ApiError
                  mensaje={
                    errorGuardado.mensaje
                  }
                />

                {Object.entries(
                  erroresCampos
                ).map(
                  ([campo, mensajeCampo]) => (
                    <FieldError
                      key={campo}
                      mensaje={mensajeCampo}
                    />
                  )
                )}
              </div>
            )}

            {/* Advertencias */}
            {aviso && (
              <div
                role="alert"
                className="rounded-lg border border-yellow-200 bg-yellow-50 p-3 text-sm text-yellow-800"
              >
                {aviso}
              </div>
            )}

            {/* Confirmación de guardado */}
            {mensaje && (
              <div
                role="status"
                className="rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-700"
              >
                {mensaje}
              </div>
            )}

            {/* Acciones del formulario */}
            <div className="space-y-3 border-t border-gray-100 pt-4">
              <p className="text-sm text-content-muted">
                Nuevos consumos seleccionados:{" "}

                <strong>
                  {totalSeleccionados}
                </strong>
              </p>

              <div className="flex flex-wrap gap-3">

                {/* Guardar consumos */}
                <Button
                  type="submit"
                  variant="health"
                  disabled={
                    guardando ||
                    totalSeleccionados === 0
                  }
                >
                  {guardando
                    ? "Guardando consumos..."
                    : "Guardar consumos"}
                </Button>

                {/* Limpiar selección */}
                <Button
                  type="button"
                  variant="outline"
                  disabled={
                    guardando ||
                    totalSeleccionados === 0
                  }
                  onClick={() => {
                    setResultados({});
                    setMensaje("");
                    setAviso("");
                    limpiarErroresGuardado();
                  }}
                >
                  Limpiar selección
                </Button>

                {/* Volver a mis menús */}
                <Button
                  type="button"
                  variant="outline"
                  disabled={guardando}
                  onClick={() =>
                    navigate("/paciente/menus")
                  }
                >
                  Volver a mis menús
                </Button>
              </div>
            </div>
          </form>
        )}
      </Card>

      {/* Historial completo de la asignación */}
      <Card className="space-y-4">

        {/* Cabecera del historial */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-semibold text-content">
              Historial de consumos
            </h2>

            <p className="mt-1 text-sm text-content-muted">
              {historial.length} registros de consumo.
            </p>
          </div>

          <button
            type="button"
            aria-expanded={mostrarHistorial}
            onClick={() =>
              setMostrarHistorial(
                (anterior) => !anterior
              )
            }
            className="text-sm font-medium text-health-600"
          >
            {mostrarHistorial
              ? "Ocultar historial ▲"
              : "Ver historial ▼"}
          </button>
        </div>

        {/* Error durante la exportación */}
        {errorExportacion && (
          <ApiError
            mensaje={errorExportacion}
          />
        )}

        {/* Contenido del historial */}
        {mostrarHistorial && (
          historial.length === 0 ? (
            <p className="py-4 text-sm text-content-muted">
              No existen consumos registrados.
            </p>
          ) : (
            <div className="space-y-4">

              {/* Acciones del historial */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-sm text-content-muted">
                    Pulsa sobre una columna
                    para ordenar sus resultados.
                  </p>

                  <p className="mt-1 text-xs text-content-muted">
                    El PDF contiene únicamente
                    los consumos registrados.
                  </p>
                </div>

                <Button
                  type="button"
                  variant="outline"
                  disabled={!puedeExportar}
                  onClick={exportarHistorial}
                >
                  Exportar historial a PDF
                </Button>
              </div>

              {/* Tabla compartida con ordenamiento */}
              <ReportTable
                columns={COLUMNAS_HISTORIAL}
                rows={sortedRows}
                sortConfig={sortConfig}
                onSort={requestSort}
                emptyMessage="No existen consumos registrados."
              />

              <p className="text-xs text-content-muted">
                Se muestran todos los registros
                históricos de consumo asociados
                a esta asignación.
              </p>
            </div>
          )
        )}
      </Card>
    </div>
  );
};

// Selector de menús cuando no se indica una asignación.
const SelectorAsignacion = ({
  idPaciente,
}) => {
  const navigate = useNavigate();

  const [asignaciones, setAsignaciones] =
    useState([]);

  const [seleccion, setSeleccion] =
    useState("");

  const [cargando, setCargando] =
    useState(true);

  const [intentoCarga, setIntentoCarga] =
    useState(0);

  const {
    error,
    manejarError,
    limpiarErrores,
  } = useApiError();

  useEffect(() => {
    let activo = true;

    const cargarAsignaciones = async () => {
      try {
        setCargando(true);
        limpiarErrores();
        setAsignaciones([]);
        setSeleccion("");

        const datos =
          await obtenerMenusAsignados(
            idPaciente
          );

        if (activo) {
          setAsignaciones(datos);
        }
      } catch (err) {
        if (activo) {
          manejarError(err);
        }
      } finally {
        if (activo) {
          setCargando(false);
        }
      }
    };

    cargarAsignaciones();

    return () => {
      activo = false;
    };
  }, [
    idPaciente,
    intentoCarga,
    manejarError,
    limpiarErrores,
  ]);

  const actualizar = () => {
    setIntentoCarga(
      (anterior) => anterior + 1
    );
  };

  return (
    <Card className="space-y-5">
      <div>
        <h2 className="font-semibold text-content">
          Seleccionar menú asignado
        </h2>

        <p className="mt-1 text-sm text-content-muted">
          Elige la asignación en la que deseas
          registrar o consultar consumos.
        </p>
      </div>

      {cargando ? (
        <p className="py-6 text-center text-sm text-content-muted">
          Cargando menús asignados...
        </p>
      ) : error ? (
        <ApiError
          mensaje={error.mensaje}
          onRetry={actualizar}
        />
      ) : asignaciones.length === 0 ? (
        <p className="py-6 text-center text-sm text-content-muted">
          Todavía no tienes menús asignados.
        </p>
      ) : (
        <>
          <div className="space-y-2">
            <label
              htmlFor="asignacion"
              className="block text-sm font-medium text-content"
            >
              Menú asignado
            </label>

            <select
              id="asignacion"
              value={seleccion}
              onChange={(event) =>
                setSeleccion(
                  event.target.value
                )
              }
              className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-content focus:border-health-500 focus:outline-none"
            >
              <option value="">
                Selecciona un menú
              </option>

              {asignaciones.map(
                (asignacion) => (
                  <option
                    key={
                      asignacion.id_menu_asignado
                    }
                    value={String(
                      asignacion.id_menu_asignado
                    )}
                  >
                    {asignacion.menu?.nombre_menu}

                    {" — "}

                    {asignacion.fecha_asignacion}

                    {" — #"}

                    {asignacion.id_menu_asignado}
                  </option>
                )
              )}
            </select>
          </div>

          <div className="flex flex-wrap gap-3">
            <Button
              variant="health"
              disabled={!seleccion}
              onClick={() =>
                navigate(
                  `/paciente/consumo?idAsignacion=${seleccion}`
                )
              }
            >
              Continuar
            </Button>

            <Button
              variant="outline"
              onClick={actualizar}
            >
              Actualizar listado
            </Button>
          </div>
        </>
      )}

      <Button
        variant="outline"
        onClick={() =>
          navigate("/paciente/menus")
        }
      >
        Volver a mis menús
      </Button>
    </Card>
  );
};

// Página principal de registro de consumo.
export const RegistroConsumo = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [searchParams] =
    useSearchParams();

  const idAsignacion =
    searchParams.get("idAsignacion");

  const idPaciente =
    user?.id_usuario;

  if (!idPaciente) {
    return (
      <Card>
        <p className="text-sm text-content-muted">
          No se encontró el usuario autenticado.
        </p>

        <Button
          className="mt-4"
          onClick={() =>
            navigate("/paciente")
          }
        >
          Volver al panel
        </Button>
      </Card>
    );
  }

  const idValido =
    idAsignacion !== null &&
    /^\d+$/.test(idAsignacion) &&
    Number.isSafeInteger(
      Number(idAsignacion)
    ) &&
    Number(idAsignacion) > 0;

  return (
    <section className="mx-auto max-w-3xl space-y-6">

      {/* Cabecera */}
      <header>
        <h1 className="text-2xl font-bold text-content">
          Registrar consumo
        </h1>

        <p className="mt-1 text-sm text-content-muted">
          Registra y consulta el consumo individual
          de los alimentos de tus menús asignados.
        </p>
      </header>

      {!idAsignacion ? (
        <SelectorAsignacion
          key={idPaciente}
          idPaciente={idPaciente}
        />
      ) : !idValido ? (
        <Card className="space-y-4">
          <p
            role="alert"
            className="text-sm text-red-600"
          >
            El identificador de la asignación
            no es válido.
          </p>

          <Button
            variant="outline"
            onClick={() =>
              navigate("/paciente/consumo")
            }
          >
            Seleccionar menú
          </Button>
        </Card>
      ) : (
        <FormularioConsumo
          key={`${idPaciente}-${idAsignacion}`}
          idAsignacion={Number(idAsignacion)}
          idPaciente={idPaciente}
        />
      )}
    </section>
  );
};