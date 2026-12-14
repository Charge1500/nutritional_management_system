const FieldError = ({ mensaje }) => {
  if (!mensaje) return null;

  return (
    <p className="mt-1 text-sm text-red-600" role="alert">
      {mensaje}
    </p>
  );
};

export default FieldError;