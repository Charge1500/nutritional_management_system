
import { Modal } from "../Modal";
import { ValoracionForm } from "./ValoracionForm";

export const ValoracionModal = ({
  isOpen,
  onClose,
  puntuacion,
  onChangePuntuacion,
  observaciones,
  onChangeObservaciones,
  onSubmit,
  guardando = false,
  erroresCampos = {},
  limpiarErrorCampo,
}) => {
  const handleCerrar = () => {
    if (guardando) return;
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleCerrar}
      title="Valorar asignación"
    >
      <ValoracionForm
        puntuacion={puntuacion}
        onChangePuntuacion={(event) => {
          onChangePuntuacion(event);
          limpiarErrorCampo?.("puntuacion");
        }}
        observaciones={observaciones}
        onChangeObservaciones={(event) => {
          onChangeObservaciones(event);
          limpiarErrorCampo?.("observaciones");
        }}
        onSubmit={onSubmit}
        guardando={guardando}
        disabled={guardando}
        textoBoton="Registrar valoración"
        errorPuntuacion={erroresCampos.puntuacion}
        errorObservaciones={erroresCampos.observaciones}
      />
    </Modal>
  );
};

