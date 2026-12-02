import { obtenerMenus } from "../menuService";

import {
  obtenerTodasLasDietas,
  obtenerDietaPorId,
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