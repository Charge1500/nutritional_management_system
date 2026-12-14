import html2canvas from "html2canvas";
import { jsPDF } from "jspdf";

// Exporta un gráfico visible, conservando sus proporciones.
export async function exportChartToPdf({
  element,
  title,
  subtitle,
  fileName,
}) {
  if (
    !element ||
    !element.clientWidth ||
    !element.clientHeight
  ) {
    throw new Error(
      "El gráfico no está disponible para exportar."
    );
  }

  const canvas = await html2canvas(element, {
    scale: 2,
    backgroundColor: "#ffffff",
    logging: false,
  });

  const doc = new jsPDF({
    orientation: "landscape",
    unit: "pt",
    format: "a4",
  });

  const width = doc.internal.pageSize.getWidth();
  const height = doc.internal.pageSize.getHeight();
  const margin = 40;

  // Título del documento.
  doc.setFontSize(16);
  doc.text(title, margin, margin);

  let top = 60;

  // Subtítulo opcional.
  if (subtitle) {
    doc.setFontSize(10);

    const lines = doc.splitTextToSize(
      subtitle,
      width - 2 * margin
    );

    doc.text(lines, margin, top);

    top += lines.length * 12 + 12;
  }

  // Ajusta el gráfico al espacio disponible.
  const scale = Math.min(
    (width - 2 * margin) / canvas.width,
    (height - top - margin) / canvas.height
  );

  if (!(scale > 0)) {
    throw new Error(
      "No se pudo generar el gráfico."
    );
  }

  const imageWidth = canvas.width * scale;
  const imageHeight = canvas.height * scale;

  doc.addImage(
    canvas.toDataURL("image/png"),
    "PNG",
    (width - imageWidth) / 2,
    top,
    imageWidth,
    imageHeight
  );

  // Numeración de página.
  doc.setFontSize(8);

  doc.text(
    "Página 1 de 1",
    width - margin,
    height - 20,
    { align: "right" }
  );

  // Normaliza el nombre del archivo.
  const safeName = String(fileName).replace(
    /[^a-zA-Z0-9_-]/g,
    "_"
  );

  doc.save(`${safeName}.pdf`);
}