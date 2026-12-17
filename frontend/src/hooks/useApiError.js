import { useState, useCallback } from "react";
import { normalizarError } from "../services/errorHandler";

export const useApiError = () => {
  const [error, setError] = useState(null);
  const [erroresCampos, setErroresCampos] = useState({});

  // Limpia todos los errores
  const limpiarErrores = useCallback(() => {
    setError(null);
    setErroresCampos({});
  }, []);

  // Procesa un error recibido de una petición
  const manejarError = useCallback((err) => {
    const errorNormalizado = normalizarError(err);

    if (errorNormalizado.tipo === "cancelacion") {
      return errorNormalizado;
    }

    setError(errorNormalizado);

    if (errorNormalizado.status === 422) {
      setErroresCampos(errorNormalizado.campos ?? {});
    }

    return errorNormalizado;
  }, []);

  // Limpia el error de un campo cuando se modifica
  const limpiarErrorCampo = useCallback((campo) => {
    setErroresCampos((actuales) => {
      const nuevos = { ...actuales };
      delete nuevos[campo];
      return nuevos;
    });
  }, []);

  return {
    error,
    erroresCampos,
    manejarError,
    limpiarErrores,
    limpiarErrorCampo,
  };
};