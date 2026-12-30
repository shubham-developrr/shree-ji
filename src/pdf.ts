import { getDocument, GlobalWorkerOptions } from "pdfjs-dist";
import worker from "pdfjs-dist/build/pdf.worker.min.mjs?url";

export async function rasterize(file: File, remaining: number) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (String.fromCharCode(...bytes.subarray(0, 5)) !== "%PDF-") throw Error();
  GlobalWorkerOptions.workerSrc = worker;
  const task = getDocument({
    data: bytes,
    stopAtErrors: true,
    useWasm: false,
    useWorkerFetch: false,
    maxImageSize: 24000000,
    enableXfa: false,
  });
  const timeout = setTimeout(() => void task.destroy(), 30000);
  try {
    const doc = await task.promise;
    if (doc.numPages < 1 || doc.numPages > Math.min(remaining, 8))
      throw Error();
    const pages: string[] = [];
    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i);
      const size = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({
        scale: 1800 / Math.max(size.width, size.height),
      });
      const canvas = document.createElement("canvas");
      canvas.width = Math.floor(viewport.width);
      canvas.height = Math.floor(viewport.height);
      if (Math.min(canvas.width, canvas.height) < 32) throw Error();
      await page.render({ canvas, viewport, background: "white" }).promise;
      for (const quality of [0.9, 0.78, 0.65, 0.5]) {
        const data = canvas.toDataURL("image/jpeg", quality).split(",")[1];
        if (data && data.length <= 650000) {
          pages.push(data);
          break;
        }
      }
      if (pages.length !== i) throw Error();
      canvas.width = 0;
      page.cleanup();
    }
    return pages;
  } finally {
    clearTimeout(timeout);
    await task.destroy();
  }
}
