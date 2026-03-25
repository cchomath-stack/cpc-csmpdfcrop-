import { PDFDocument, rgb } from 'pdf-lib';
import fs from 'fs/promises';

async function createTestPdf() {
  const pdfDoc = await PDFDocument.create();
  
  for(let i = 1; i <= 20; i++) {
    const page = pdfDoc.addPage([500, 700]);
    page.drawText(`Page ${i}`, { x: 200, y: 350, size: 50, color: rgb(0, 0.53, 0.71) });
  }
  
  const pdfBytes = await pdfDoc.save();
  await fs.writeFile('test.pdf', pdfBytes);
  console.log('Test PDF created: test.pdf');
}

createTestPdf();
