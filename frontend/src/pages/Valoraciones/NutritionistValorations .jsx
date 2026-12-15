
import { useCallback, useEffect, useMemo, useState } from "react";

import { useAuth } from "../../hooks/useAuth"; 
import { ROLES } from "../../data/roles"; 

import {
  obtenerValoraciones,
} from "../../services/valoracionService";

import {
  obtenerDietasAutorizadas,
  obtenerPacientesDeDieta,
} from "../../services/dietService";

import { Select } from "../../components/Select";
import { ValoracionCard } from "../../components/valoraciones/ValoracionesCard"; 

// Obtiene un mensaje comprensible a partir de los errores de la API.
const obtenerMensajeError = (error) => {
  return (
    error?.response?.data?.mensaje ||
    error?.response?.data?.detail ||
    error?.message ||
    "Ha ocurrido un error al cargar la información."
  );
};

// Normaliza la respuesta de pacientes para trabajar con una estructura común.
const normalizarPaciente = (paciente) => {
  const datos = paciente?.paciente || paciente;

  return {
    id_usuario: datos?.id_usuario,
    nombre: datos?.nombre || datos?.nombre_completo || "Paciente sin nombre",
  };
};

export const NutritionistValorations = () => {
  const { user } = useAuth();

  const esJefe = user?.rol === ROLES.JEFE;

  // Datos principales.
  const [valoraciones, setValoraciones] = useState([]);
  const [dietas, setDietas] = useState([]);

  // Pacientes agrupados por dieta.
  const [pacientesPorDieta, setPacientesPorDieta] = useState({});

  // Filtros.
  const [filtroDieta, setFiltroDieta] = useState("");
  const [filtroPaciente, setFiltroPaciente] = useState("");

  // Estados de carga.
  const [cargando, setCargando] = useState(true);
  const [cargandoValoraciones, setCargandoValoraciones] = useState(false);
  const [cargandoPacientes, setCargandoPacientes] = useState(false);

  // Errores.
  const [error, setError] = useState("");

  // Obtiene las dietas correspondientes al rol y sus valoraciones.
  useEffect(() => {
    let componenteActivo = true;

    const cargarDatosIniciales = async () => {
      try {
        setCargando(true);
        setError("");

        const [dietasData, valoracionesData] = await Promise.all([
         obtenerDietasAutorizadas(),
          obtenerValoraciones(),
        ]);

        if (!componenteActivo) return;

        setDietas(dietasData);
        setValoraciones(valoracionesData);

        // Obtiene los pacientes de cada dieta disponible.
        setCargandoPacientes(true);

        const resultadosPacientes = await Promise.all(
          dietasData.map(async (dieta) => {
            const pacientes = await obtenerPacientesDeDieta(
              dieta.id_dieta
            );

            return {
              id_dieta: String(dieta.id_dieta),
              pacientes: pacientes.map(normalizarPaciente),
            };
          })
        );

        if (!componenteActivo) return;

        const pacientesAgrupados = {};

        resultadosPacientes.forEach(({ id_dieta, pacientes }) => {
          // Elimina pacientes repetidos dentro de cada dieta.
          const pacientesUnicos = new Map();

          pacientes.forEach((paciente) => {
            if (paciente.id_usuario != null) {
              pacientesUnicos.set(
                paciente.id_usuario,
                paciente
              );
            }
          });

          pacientesAgrupados[id_dieta] = Array.from(
            pacientesUnicos.values()
          );
        });

        setPacientesPorDieta(pacientesAgrupados);
      } catch (error) {
        if (componenteActivo) {
          setError(obtenerMensajeError(error));
        }
      } finally {
        if (componenteActivo) {
          setCargando(false);
          setCargandoPacientes(false);
        }
      }
    };

    cargarDatosIniciales();

    return () => {
      componenteActivo = false;
    };
  }, [esJefe]);

  // Obtiene todos los pacientes disponibles sin repetirlos.
  const todosLosPacientes = useMemo(() => {
    const pacientesUnicos = new Map();

    Object.values(pacientesPorDieta).forEach((pacientes) => {
      pacientes.forEach((paciente) => {
        pacientesUnicos.set(paciente.id_usuario, paciente);
      });
    });

    return Array.from(pacientesUnicos.values()).sort((a, b) =>
      a.nombre.localeCompare(b.nombre, "es")
    );
  }, [pacientesPorDieta]);

  // Si se selecciona una dieta, el selector muestra solamente
  // los pacientes asociados a esa dieta.
  const pacientesDisponibles = useMemo(() => {
    if (!filtroDieta) {
      return todosLosPacientes;
    }

    return pacientesPorDieta[filtroDieta] || [];
  }, [filtroDieta, pacientesPorDieta, todosLosPacientes]);

  // Opciones de los selectores.
  const opcionesDietas = useMemo(
    () =>
      dietas.map((dieta) => ({
        value: String(dieta.id_dieta),
        label: dieta.nombre_dieta,
      })),
    [dietas]
  );

  const opcionesPacientes = useMemo(
    () =>
      pacientesDisponibles.map((paciente) => ({
        value: String(paciente.id_usuario),
        label: paciente.nombre,
      })),
    [pacientesDisponibles]
  );

  // Carga las valoraciones aplicando los filtros seleccionados.
  const buscarValoraciones = useCallback(
    async (filtros = {}) => {
      try {
        setCargandoValoraciones(true);
        setError("");

        const resultados = await obtenerValoraciones({
          id_dieta: filtros.id_dieta || undefined,
          id_paciente: filtros.id_paciente || undefined,
        });

        setValoraciones(resultados);
      } catch (error) {
        setError(obtenerMensajeError(error));
      } finally {
        setCargandoValoraciones(false);
      }
    },
    []
  );

  // Aplica los filtros.
  const handleBuscar = async (event) => {
    event.preventDefault();

    await buscarValoraciones({
      id_dieta: filtroDieta,
      id_paciente: filtroPaciente,
    });
  };

  // Limpia los filtros y vuelve a consultar todas las valoraciones.
  const handleLimpiar = async () => {
    setFiltroDieta("");
    setFiltroPaciente("");

    await buscarValoraciones();
  };

  // Cuando cambia la dieta, se comprueba si el paciente seleccionado
  // sigue perteneciendo a ella.
  const handleCambioDieta = (idDieta) => {
    setFiltroDieta(idDieta);

    if (!idDieta) {
      setFiltroPaciente("");
      return;
    }

    const pacientesDeLaDieta =
      pacientesPorDieta[idDieta] || [];

    const pacienteSigueDisponible = pacientesDeLaDieta.some(
      (paciente) =>
        String(paciente.id_usuario) === filtroPaciente
    );

    if (!pacienteSigueDisponible) {
      setFiltroPaciente("");
    }
  };

  if (cargando) {
    return (
      <div className="flex justify-center items-center py-16">
        <div className="text-center">
          <div className="w-10 h-10 border-4 border-health-500 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-content-secondary mt-3 text-sm">
            Cargando valoraciones...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Encabezado */}
      <div>
        <h1 className="text-2xl font-bold text-content">
          Valoraciones
        </h1>

        <p className="text-content-secondary mt-1">
          Consulta y revisa las valoraciones realizadas a los pacientes.
        </p>
      </div>

      {/* Filtros */}
      <form
        onSubmit={handleBuscar}
        className="bg-surface rounded-xl border border-gray-100 shadow-soft p-5"
      >
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-4">
          <h2 className="text-base font-semibold text-content">
            Filtrar valoraciones
          </h2>

          <span className="text-xs text-content-secondary">
            Puedes combinar ambos filtros.
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Select
            id="filtro-dieta"
            label="Dieta"
            value={filtroDieta}
            onChange={(event) =>
              handleCambioDieta(event.target.value)
            }
            options={opcionesDietas}
            disabled={dietas.length === 0}
          />

          <Select
            id="filtro-paciente"
            label="Paciente"
            value={filtroPaciente}
            onChange={(event) =>
              setFiltroPaciente(event.target.value)
            }
            options={opcionesPacientes}
            disabled={
              cargandoPacientes || pacientesDisponibles.length === 0
            }
          />
        </div>

        {cargandoPacientes && (
          <p className="text-xs text-content-secondary mt-2">
            Cargando pacientes...
          </p>
        )}

        <div className="flex flex-col-reverse sm:flex-row justify-end gap-3 mt-5">
          <button
            type="button"
            onClick={handleLimpiar}
            disabled={cargandoValoraciones}
            className="px-4 py-2 rounded-lg border border-gray-300 text-content-secondary hover:bg-gray-50 transition-colors disabled:opacity-50"
          >
            Limpiar filtros
          </button>

          <button
            type="submit"
            disabled={cargandoValoraciones}
            className="px-5 py-2 rounded-lg bg-health-600 text-white font-medium hover:bg-health-700 transition-colors disabled:opacity-50"
          >
            {cargandoValoraciones ? "Buscando..." : "Buscar"}
          </button>
        </div>
      </form>

      {/* Error */}
      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 rounded-lg p-4 text-sm">
          {error}
        </div>
      )}

      {/* Resultados */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <h2 className="text-lg font-semibold text-content">
            Resultados
          </h2>

          <span className="text-sm text-content-secondary">
            {valoraciones.length}{" "}
            {valoraciones.length === 1
              ? "valoración encontrada"
              : "valoraciones encontradas"}
          </span>
        </div>

        {cargandoValoraciones ? (
          <div className="text-center py-10">
            <div className="w-8 h-8 border-4 border-health-500 border-t-transparent rounded-full animate-spin mx-auto" />
            <p className="text-sm text-content-secondary mt-3">
              Buscando valoraciones...
            </p>
          </div>
        ) : valoraciones.length === 0 ? (
          <div className="bg-surface rounded-xl border border-gray-100 p-10 text-center">
            <p className="text-content font-medium">
              No se encontraron valoraciones.
            </p>

            <p className="text-sm text-content-secondary mt-2">
              Prueba cambiando los filtros o limpiándolos para consultar
              todas las valoraciones disponibles.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4">
            {valoraciones.map((valoracion) => (
              <ValoracionCard
                key={valoracion.id_valoracion}
                valoracion={valoracion}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
