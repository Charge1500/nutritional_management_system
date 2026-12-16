
import { useEffect, useMemo, useState } from "react";

import { Card } from "../../components/Card";
import { DietSelect } from "../../components/diets/DietSelect"; 
import { PatientSelect } from "../../components/patient/PatientFiltro"; 
import ConsumoPacienteCard from "../../components/consumo/ConsumoPacienteCard";

import {
  obtenerMisPacientes,
  obtenerDietasAutorizadas,
} from "../../services/dietService";

import { obtenerConsumosDePaciente } from "../../services/asignacionService";

export const NutritionistPatientConsumption = () => {
  const [pacientes, setPacientes] = useState([]);
  const [dietas, setDietas] = useState([]);
  const [consumos, setConsumos] = useState([]);

  const [idDieta, setIdDieta] = useState("todas");
  const [idPaciente, setIdPaciente] = useState("");

  const [cargandoInicial, setCargandoInicial] = useState(true);
  const [cargandoConsumos, setCargandoConsumos] = useState(false);

  const [errorInicial, setErrorInicial] = useState("");
  const [errorConsumos, setErrorConsumos] = useState("");

  // Obtiene el mensaje devuelto por el backend.
  const obtenerMensajeError = (error) =>
    error.response?.data?.mensaje ||
    error.response?.data?.detail ||
    "Ha ocurrido un error. Inténtalo nuevamente.";

  // Carga los pacientes y las dietas disponibles.
  useEffect(() => {
    let componenteActivo = true;

    const cargarDatos = async () => {
      try {
        setCargandoInicial(true);
        setErrorInicial("");

        const [datosDietas, datosPacientes] = await Promise.all([
          obtenerDietasAutorizadas(),
          obtenerMisPacientes(),
        ]);

        if (componenteActivo) {
          setDietas(datosDietas);
          setPacientes(datosPacientes);
        }
      } catch (error) {
        if (componenteActivo) {
          setErrorInicial(obtenerMensajeError(error));
        }
      } finally {
        if (componenteActivo) {
          setCargandoInicial(false);
        }
      }
    };

    cargarDatos();

    return () => {
      componenteActivo = false;
    };
  }, []);

  // Filtra los pacientes según la dieta seleccionada.
  const pacientesFiltrados = useMemo(() => {
    if (idDieta === "todas") {
      return pacientes;
    }

    return pacientes.filter((paciente) =>
      paciente.ids_dietas?.includes(Number(idDieta))
    );
  }, [pacientes, idDieta]);

  // Cambia la dieta y limpia el paciente si ya no pertenece a ella.
  const handleCambiarDieta = (nuevaDieta) => {
    setIdDieta(nuevaDieta);

    if (
      idPaciente &&
      nuevaDieta !== "todas"
    ) {
      const pacientePertenece = pacientes.find(
        (paciente) =>
          String(paciente.id_usuario) === idPaciente &&
          paciente.ids_dietas?.includes(Number(nuevaDieta))
      );

      if (!pacientePertenece) {
        setIdPaciente("");
      }
    }
  };

  // Consulta los consumos del paciente seleccionado.
  useEffect(() => {
    if (!idPaciente) {
      setConsumos([]);
      setErrorConsumos("");
      return;
    }

    let componenteActivo = true;

    const cargarConsumos = async () => {
      try {
        setCargandoConsumos(true);
        setConsumos([]);
        setErrorConsumos("");

        const datos = await obtenerConsumosDePaciente(idPaciente);

        if (componenteActivo) {
          setConsumos(datos);
        }
      } catch (error) {
        if (componenteActivo) {
          setErrorConsumos(obtenerMensajeError(error));
        }
      } finally {
        if (componenteActivo) {
          setCargandoConsumos(false);
        }
      }
    };

    cargarConsumos();

    return () => {
      componenteActivo = false;
    };
  }, [idPaciente]);

  const pacienteSeleccionado = pacientes.find(
    (paciente) => String(paciente.id_usuario) === idPaciente
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-800">
          Consumos de pacientes
        </h1>
        <p className="mt-1 text-sm text-gray-500">
          Consulta el historial de alimentos consumidos por tus pacientes.
        </p>
      </div>

      {/* Filtros */}
      <Card className="space-y-4">
        <h2 className="text-lg font-semibold text-gray-800">
          Buscar paciente
        </h2>

        {errorInicial && (
          <div className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
            {errorInicial}
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <DietSelect
            dietas={dietas}
            value={idDieta}
            onChange={handleCambiarDieta}
            disabled={cargandoInicial}
            incluirTodas
          />

          <PatientSelect
            pacientes={pacientesFiltrados}
            value={idPaciente}
            onChange={setIdPaciente}
            disabled={cargandoInicial}
            cargando={cargandoInicial}
          />
        </div>

        {!cargandoInicial && !errorInicial && pacientesFiltrados.length === 0 && (
          <p className="text-sm text-gray-500">
            No tienes pacientes asociados a esta dieta.
          </p>
        )}
      </Card>

      {/* Información del paciente */}
      {pacienteSeleccionado && (
        <Card>
          <h2 className="text-lg font-semibold text-gray-800">
            {pacienteSeleccionado.nombre}
          </h2>

          <div className="mt-3 grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
            <p className="text-gray-600">
              <span className="font-medium">Correo:</span>{" "}
              {pacienteSeleccionado.email || "No disponible"}
            </p>

            <p className="text-gray-600">
              <span className="font-medium">Edad:</span>{" "}
              {pacienteSeleccionado.edad ?? "No disponible"}
            </p>

            <p className="text-gray-600">
              <span className="font-medium">Sala:</span>{" "}
              {pacienteSeleccionado.sala || "No disponible"}
            </p>
          </div>
        </Card>
      )}

      {/* Historial de consumos */}
      {!idPaciente ? (
        <Card>
          <div className="py-10 text-center">
            <p className="font-medium text-gray-700">
              Selecciona un paciente
            </p>
            <p className="mt-1 text-sm text-gray-500">
              Aquí podrás consultar su historial de consumos.
            </p>
          </div>
        </Card>
      ) : cargandoConsumos ? (
        <Card>
          <div className="py-10 text-center text-sm text-gray-500">
            Cargando historial de consumos...
          </div>
        </Card>
      ) : errorConsumos ? (
        <Card>
          <div className="rounded-lg bg-red-50 p-4 text-sm text-red-700">
            {errorConsumos}
          </div>
        </Card>
      ) : (
        <ConsumoPacienteCard consumos={consumos} />
      )}
    </div>
  );
};


