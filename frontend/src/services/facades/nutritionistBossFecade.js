import { obtenerMenus } from "../menuService";

import {
  obtenerTodasLasDietas,
  obtenerDietaPorId,
  crearDieta,
  actualizarDieta,
  eliminarDieta
} from "../dietService";

import { obtenerAlimentos } from "../foodService";
import { obtenerGruposNutricionales } from "../nutritionalGroupService";

// ===============================
// Información general
// ===============================

export const obtenerResumenJefeNutricion = async () => {
  const [
    menus,
    dietas,
    grupos,
    alimentos,
  ] = await Promise.all([
    obtenerMenus(),
    obtenerTodasLasDietas(),
    obtenerGruposNutricionales(),
    obtenerAlimentos(),
  ]);

  const pendientes = menus.filter(
    (menu) => menu.estado_menu === "pendiente"
  );

  const aprobados = menus.filter(
    (menu) => menu.estado_menu === "aprobado"
  );

  const rechazados = menus.filter(
    (menu) => menu.estado_menu === "rechazado"
  );

  return {
    menus,
    dietas,
    grupos,
    alimentos,
    pendientes,
    aprobados,
    rechazados,
  };
};

// ===============================
// Gestión de dietas
// ===============================

export const obtenerDatosFormularioDieta = async (idDieta) => {
  const id = Number(idDieta);

  const [
    dieta,
    gruposDisponibles,
    alimentosDisponibles,
  ] = await Promise.all([
    obtenerDietaPorId(id),
    obtenerGruposNutricionales(),
    obtenerAlimentos(),
  ]);

  if (!dieta) {
    return null;
  }

  return {
    dieta,
    grupos: dieta.grupos,
    restricciones: dieta.restricciones,
    gruposDisponibles,
    alimentosDisponibles,
  };
};

// ===============================
// Datos para crear una dieta
// ===============================

export const obtenerDatosNuevaDieta = async () => {
  const [
    gruposDisponibles,
    alimentosDisponibles,
  ] = await Promise.all([
    obtenerGruposNutricionales(),
    obtenerAlimentos(),
  ]);

  return {
    gruposDisponibles,
    alimentosDisponibles,
  };
};


// ===============================
// Gestión de dietas
// ===============================

// Crea una dieta nueva o actualiza una existente.
export const guardarDieta = async (idDieta, datosDieta) => {
  if (idDieta !== null && idDieta !== undefined) {
    return actualizarDieta(idDieta, datosDieta);
  }

  return crearDieta(datosDieta);
};

// Elimina una dieta.
// El backend valida si puede eliminarse.
export const eliminarDietaJefe = async (idDieta) => {
  return eliminarDieta(idDieta);
};