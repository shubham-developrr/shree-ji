import { parentPort, workerData } from "node:worker_threads";
import { PDFiumLibrary } from "@hyzyla/pdfium";
import sharp from "sharp";

// Render only. No viewer, external actions or document scripts.
const library = await PDFiumLibrary.init();
const doc = await library.loadDocument(workerData.bytes);
const pages = [];
if (doc.getPageCount() < 1 || doc.getPageCount() > workerData.limit)
  throw Error();
for (const page of doc.pages()) {
  const { originalWidth: w, originalHeight: h } = page.getOriginalSize();
  if (
    !Number.isFinite(w + h) ||
    Math.min(w, h) < 1 ||
    Math.max(w, h) > 50 * Math.min(w, h)
  )
    throw Error();
  const result = await page.render({
    scale: 1800 / Math.max(w, h),
    colorSpace: "RGBA",
    renderFormFields: true,
    render: async ({ data, width, height }) =>
      sharp(data, { raw: { width, height, channels: 4 } })
        .jpeg({ quality: 82 })
        .toBuffer(),
  });
  page.close();
  if (result.data.length > 600000) throw Error();
  pages.push(result.data);
}
doc.destroy();
library.destroy();
parentPort.postMessage(pages);
