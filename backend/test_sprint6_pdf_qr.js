const fs = require('fs');
const jsQR = require('jsqr');
const { createCanvas, Image } = require('canvas');

// Workaround for canvas in pdfjs-dist
global.window = global;
global.Canvas = createCanvas;
global.Image = Image;

const pdfjsLib = require('pdfjs-dist');

async function verifyPDF(pdfPath) {
  console.log(`\n--- 3. PDF VERIFICATION ---`);
  
  if (!fs.existsSync(pdfPath)) {
    console.log(`FAILED: PDF file does not exist at ${pdfPath}`);
    return;
  }
  
  console.log(`SUCCESS: File ${pdfPath} exists.`);
  
  const data = new Uint8Array(fs.readFileSync(pdfPath));
  let pdf;
  try {
    pdf = await pdfjsLib.getDocument({ data }).promise;
    console.log(`SUCCESS: PDF is valid and has ${pdf.numPages} pages.`);
  } catch (e) {
    console.log(`FAILED: Could not parse PDF:`, e.message);
    return;
  }
  
  const page = await pdf.getPage(1);
  const viewport = page.getViewport({ scale: 2.0 });
  const canvas = createCanvas(viewport.width, viewport.height);
  const ctx = canvas.getContext('2d');
  
  await page.render({
    canvasContext: ctx,
    viewport: viewport
  }).promise;
  
  console.log(`SUCCESS: PDF rendered to canvas.`);
  
  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const code = jsQR(imageData.data, imageData.width, imageData.height);
  
  if (code) {
    console.log(`SUCCESS: QR Code decoded successfully!`);
    console.log(`QR Payload: ${code.data}`);
  } else {
    console.log(`FAILED: No QR code found on the page!`);
  }
}

const docId = process.argv[2]; // pass the document id
if (docId) {
  verifyPDF(`uploads/pdfs/dokumen-${docId}.pdf`);
} else {
  console.log("Please provide a document ID");
}
