import {
  obtenerFichaNutricionalPorAlimentoId,
} from "../services/nutritionalInfoService";

const ficha = obtenerFichaNutricionalPorAlimentoId(1);

console.log(ficha);