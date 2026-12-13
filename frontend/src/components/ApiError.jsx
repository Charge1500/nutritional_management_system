const ApiError = ({ mensaje, onRetry }) => {
  if (!mensaje) return null;

  return (
    <div
      role="alert"
      className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
    >
      <div className="flex items-start justify-between gap-3">
        <p>{mensaje}</p>

        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="shrink-0 font-medium underline"
          >
            Reintentar
          </button>
        )}
      </div>
    </div>
  );
};

export default ApiError;