
import { useEffect, useState } from 'react';

import { useApiError } from './useApiError';

import {
  getDietOptions,
  DEFAULT_MIN_CONSUMPTIONS,
} from '../services/reportService';

const EMPTY_ROWS = [];

const DEFAULT_MINIMUM =
  String(DEFAULT_MIN_CONSUMPTIONS);

function isValidMinimum(value) {
  if (String(value).trim() === '') {
    return false;
  }

  const numericValue = Number(value);

  return (
    Number.isSafeInteger(numericValue) &&
    numericValue >= 1
  );
}

export function useReport6Data(
  fetcher,
  withMinimum = false
) {

  // Opciones y filtros.

  const [diets, setDiets] = useState([]);

  const [dietId, setDietId] = useState('');

  const [minimum, setMinimum] =
    useState(DEFAULT_MINIMUM);

  // Resultados.

  const [rows, setRows] = useState([]);

  const [loadedKey, setLoadedKey] =
    useState(null);

  // Estados de carga.

  const [loadingOptions, setLoadingOptions] =
    useState(true);

  const [loadingReport, setLoadingReport] =
    useState(false);

  // Contadores para reintentos y actualización.

  const [optionsAttempt, setOptionsAttempt] =
    useState(0);

  const [reportAttempt, setReportAttempt] =
    useState(0);

  // Manejo independiente de errores.

  const {
    error: optionsError,
    manejarError: handleOptionsError,
    limpiarErrores: clearOptionsError,
  } = useApiError();

  const {
    error: reportError,
    manejarError: handleReportError,
    limpiarErrores: clearReportError,
  } = useApiError();

  // Validación de los filtros.

  const validMinimum =
    !withMinimum || isValidMinimum(minimum);

  const numericMinimum = withMinimum
    ? Number(minimum)
    : DEFAULT_MIN_CONSUMPTIONS;

  const canQuery =
    !loadingOptions &&
    !optionsError &&
    validMinimum;

  const reportKey = JSON.stringify([
    dietId,
    numericMinimum,
    reportAttempt,
  ]);

  const isReportLoading =
    canQuery &&
    (
      loadingReport ||
      loadedKey !== reportKey
    );

  const visibleRows =
    canQuery &&
    !isReportLoading &&
    !reportError &&
    loadedKey === reportKey
      ? rows
      : EMPTY_ROWS;

  // ==========================================================
  // CARGAR LAS DIETAS DISPONIBLES
  // ==========================================================

  useEffect(() => {
    let active = true;

    async function loadOptions() {

      setLoadingOptions(true);
      setDiets([]);
      setDietId('');

      clearOptionsError();

      try {

        const result =
          await getDietOptions();

        if (!active) return;

        setDiets(result);

      } catch (err) {

        if (active) {
          handleOptionsError(err);
        }

      } finally {

        if (active) {
          setLoadingOptions(false);
        }

      }
    }

    loadOptions();

    return () => {
      active = false;
    };

  }, [
    optionsAttempt,
    clearOptionsError,
    handleOptionsError,
  ]);

  // ==========================================================
  // CARGAR LOS RESULTADOS DEL SUBREPORTE
  // ==========================================================

  useEffect(() => {
    let active = true;

    async function loadReport() {

      setRows([]);
      setLoadedKey(null);

      clearReportError();

      if (!canQuery) {

        setLoadingReport(false);

        return;
      }

      setLoadingReport(true);

      try {

        const result = withMinimum
          ? await fetcher(dietId, numericMinimum)
          : await fetcher(dietId);

        if (!active) return;

        setRows(result);
        setLoadedKey(reportKey);

      } catch (err) {

        if (active) {

          handleReportError(err);

          setLoadedKey(reportKey);

        }

      } finally {

        if (active) {
          setLoadingReport(false);
        }

      }
    }

    loadReport();

    return () => {
      active = false;
    };

  }, [
    canQuery,
    dietId,
    numericMinimum,
    reportKey,
    withMinimum,
    fetcher,
    clearReportError,
    handleReportError,
  ]);

  // ==========================================================
  // ACCIONES
  // ==========================================================

  function reloadOptions() {
    setOptionsAttempt(
      (current) => current + 1
    );
  }

  function reloadReport() {

    if (!canQuery) return;

    setReportAttempt(
      (current) => current + 1
    );
  }

  function clearFilters() {

    setDietId('');

    setMinimum(DEFAULT_MINIMUM);

  }

  const selectedDietName =
    diets.find(
      (diet) => diet.id === dietId
    )?.name ?? 'Todas las dietas';

  const filtersChanged =
    dietId !== '' ||
    (
      withMinimum &&
      minimum !== DEFAULT_MINIMUM
    );

  const reportReady =
    canQuery &&
    !isReportLoading &&
    !reportError &&
    loadedKey === reportKey;

  return {
    diets,
    dietId,
    setDietId,

    minimum,
    setMinimum,
    numericMinimum,
    validMinimum,

    rows: visibleRows,

    loadingOptions,
    loadingReport: isReportLoading,

    optionsError,
    reportError,

    reloadOptions,
    reloadReport,
    clearFilters,

    canQuery,
    reportReady,
    filtersChanged,
    selectedDietName,
  };
}
