// Synthetic PDF with binary bytes, mixed line endings and an exact cross-reference table.
export function samplePdf() {
  let body = "%PDF-1.7\r\n%\xff\xec\xf0\xf1\n";
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 150 100] /Resources << >> /Contents 4 0 R >>",
    "<< /Length 4 >>\nstream\nq Q\nendstream",
  ];
  let table = "xref\n0 5\n0000000000 65535 f \n";
  for (const [i, obj] of objects.entries()) {
    table += String(body.length).padStart(10, "0") + " 00000 n \n";
    body += i + 1 + " 0 obj\n" + obj + "\nendobj\n";
  }
  return Buffer.from(
    body +
      table +
      "trailer\n<< /Size 5 /Root 1 0 R >>\nstartxref\n" +
      body.length +
      "\n%%EOF\r\n",
    "latin1",
  );
}
