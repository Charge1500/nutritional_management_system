
import { Card } from "../../../components/Card";
import { Input } from "../../../components/Input";
import FieldError from "../../../components/FieldError";

export const DietGeneralInfo = ({
  formData,
  onChange,
  erroresCampos = {},
}) => {
  return (
    <Card className="space-y-5">
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-health-50 text-health-700">
          <span className="text-lg font-bold">01</span>
        </div>

        <div>
          <h2 className="font-semibold text-content">
            Información general
          </h2>
          <p className="mt-1 text-sm text-content-muted">
            Identifica la dieta y el programa al que pertenece.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 border-t border-border pt-5 md:grid-cols-2">
        <div>
          <Input
            label="Nombre de la dieta"
            name="nombre_dieta"
            value={formData.nombre_dieta}
            onChange={onChange}
            required
          />
          <FieldError mensaje={erroresCampos.nombre_dieta} />
        </div>

        <div>
          <Input
            label="Programa"
            name="programa"
            value={formData.programa}
            onChange={onChange}
          />
          <FieldError mensaje={erroresCampos.programa} />
        </div>
      </div>
    </Card>
  );
};

