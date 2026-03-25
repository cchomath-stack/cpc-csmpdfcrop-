import { PdfViewer } from './pdf-viewer.js';
import { CropManager } from './crop-manager.js';
import { RuleManager } from './rule-manager.js';
import { Exporter } from './exporter.js';

let currentPdfFile = null;
let ruleManager = null;
let cropManager = null;
let pdfViewer = null;
let exporter = null;
let isExporting = false;

document.addEventListener('DOMContentLoaded', () => {
  // Elements
  const fileUploadBtn = document.getElementById('pdf-upload');
  const fileNameDisplay = document.getElementById('file-name');
  
  const prevBtn = document.getElementById('prev-page');
  const nextBtn = document.getElementById('next-page');
  const pageInput = document.getElementById('page-input');
  const applyAllCheck = document.getElementById('apply-all');
  
  const exportBtn = document.getElementById('export-btn');
  const progressContainer = document.getElementById('progress-container');
  const progressBar = document.getElementById('progress-bar');
  const progressText = document.getElementById('progress-text');

  // Initialize Modules
  ruleManager = new RuleManager('rules-tbody', 'add-rule-btn', 'validation-errors', 'total-pages');
  exporter = new Exporter((percent, text) => {
    progressBar.style.width = `${percent}%`;
    progressText.textContent = text;
  });

  cropManager = new CropManager('canvas-container', 'crop-overlay', (rect) => {
    // Only support global crop for now (apply-all checked)
  });

  pdfViewer = new PdfViewer('pdf-render-canvas', 'thumbnails-track', (num, viewport) => {
    // onPageChange callback
    pageInput.value = num;
    prevBtn.disabled = (num <= 1);
    nextBtn.disabled = (num >= pdfViewer.pdfDoc.numPages);
    cropManager.renderCrop();
  });

  const dragOverlay = document.getElementById('drag-overlay');

  async function loadPdfFile(file) {
    if(!file || file.type !== 'application/pdf') {
      alert('PDF 파일만 업로드할 수 있습니다.');
      return;
    }
    
    fileNameDisplay.textContent = file.name;
    fileNameDisplay.title = file.name;
    
    currentPdfFile = file;
    const arrayBuffer = await file.arrayBuffer();
    
    const numPages = await pdfViewer.loadDocument(arrayBuffer);
    
    pageInput.disabled = false;
    ruleManager.setTotalPages(numPages);
    
    // Auto-add first rule initially
    if(ruleManager.getRules().length === 0) {
        ruleManager.addRule(1, numPages, 'part_1');
    }
    
    setInterval(() => {
       if(!isExporting) {
         exportBtn.disabled = !ruleManager.validateRules();
       }
    }, 500);
  }

  // Event Listeners
  fileUploadBtn.addEventListener('change', async (e) => {
    const file = e.target.files[0];
    await loadPdfFile(file);
    e.target.value = ''; // Reset input to allow re-uploading same file
  });

  let dragCounter = 0;
  document.addEventListener('dragenter', (e) => {
    e.preventDefault();
    dragCounter++;
    dragOverlay.classList.remove('hidden');
  });

  document.addEventListener('dragleave', (e) => {
    e.preventDefault();
    dragCounter--;
    if (dragCounter === 0) {
      dragOverlay.classList.add('hidden');
    }
  });

  document.addEventListener('dragover', (e) => {
    e.preventDefault(); // Prevent default to allow drop
  });

  document.addEventListener('drop', async (e) => {
    e.preventDefault();
    dragCounter = 0;
    dragOverlay.classList.add('hidden');
    
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      const file = e.dataTransfer.files[0];
      await loadPdfFile(file);
    }
  });

  prevBtn.addEventListener('click', () => {
    pdfViewer.goToPage(pdfViewer.pageNum - 1);
  });
  
  nextBtn.addEventListener('click', () => {
    pdfViewer.goToPage(pdfViewer.pageNum + 1);
  });

  pageInput.addEventListener('change', (e) => {
    let val = parseInt(e.target.value, 10);
    if(isNaN(val)) val = 1;
    pdfViewer.goToPage(val);
  });

  exportBtn.addEventListener('click', async () => {
    if(!currentPdfFile || isExporting) return;
    
    const rules = ruleManager.getRules();
    const isValid = ruleManager.validateRules();
    if(!isValid) return;

    isExporting = true;
    exportBtn.disabled = true;
    exportBtn.textContent = '처리 중입니다...';
    progressContainer.classList.remove('hidden');
    
    const baseName = currentPdfFile.name.replace(/\.pdf$/i, '');
    const freshBuffer = await currentPdfFile.arrayBuffer();
    await exporter.exportPdfs(freshBuffer, rules, cropManager.cropRect, applyAllCheck.checked, baseName);
    
    setTimeout(() => {
        isExporting = false;
        progressContainer.classList.add('hidden');
        progressBar.style.width = '0%';
        exportBtn.textContent = 'ZIP으로 내보내기';
        exportBtn.disabled = !ruleManager.validateRules();
    }, 2000);
  });

  setInterval(() => {
      // Re-validate continuously to toggle export button
      if(currentPdfFile && !isExporting) {
        const isValid = ruleManager.validateRules();
        exportBtn.disabled = !isValid;
      }
  }, 1000);
});
