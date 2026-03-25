import { PDFDocument } from 'pdf-lib';
import JSZip from 'jszip';

export class Exporter {
  constructor(onProgress) {
    this.onProgress = onProgress || (() => {});
  }

  sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  async exportPdfs(originalBuffer, rules, cropRect, applyAll, originalFileName = 'document') {
    try {
      this.onProgress(10, '원본 문서 로딩 중...');
      const sourcePdf = await PDFDocument.load(originalBuffer);
      const sourcePages = sourcePdf.getPages();
      
      const zip = new JSZip();
      let generatedFiles = [];
      
      for(let i = 0; i < rules.length; i++) {
        const rule = rules[i];
        this.onProgress(20 + (i / rules.length) * 60, `문서 분할 중... (${i + 1}/${rules.length})`);
        await this.sleep(30); // Allow browser to repaint progress bar
        
        const newPdf = await PDFDocument.create();
        
        // pdf-lib's page indices are 0-based
        const pageIndices = [];
        for (let j = rule.start; j <= rule.end; j++) {
          if (j - 1 < sourcePages.length && j - 1 >= 0) {
            pageIndices.push(j - 1);
          }
        }
        
        if (pageIndices.length === 0) continue;
        
        const copiedPages = await newPdf.copyPages(sourcePdf, pageIndices);
        
        copiedPages.forEach((page) => {
          // Cropbox setting
          if (cropRect) {
            const { width, height } = page.getSize(); // Returns width/height in points
            
            // Calculate absolute crop box
            // Note: pdf-lib uses coordinate system where origin (0,0) is BOTTOM-LEFT
            // Browser canvas uses TOP-LEFT. We need to invert Y.
            const absWidth = cropRect.width * width;
            const absHeight = cropRect.height * height;
            
            const x = cropRect.x * width;
            const y = height - (cropRect.y * height) - absHeight;
            
            page.setCropBox(x, y, absWidth, absHeight);
          }
          newPdf.addPage(page);
        });
        
        const pdfBytes = await newPdf.save();
        generatedFiles.push({ name: `${rule.name}.pdf`, bytes: pdfBytes });
      }
      
      this.onProgress(85, 'ZIP 파일로 압축 중...');
      await this.sleep(50); // Allow browser to repaint before heavy ZIP operation
      
      if (generatedFiles.length === 1) {
        // Single file download
        this.downloadFile(generatedFiles[0].bytes, generatedFiles[0].name, 'application/pdf');
      } else {
        // Zip download
        generatedFiles.forEach(f => {
          zip.file(f.name, f.bytes);
        });
        const zipContent = await zip.generateAsync({ type: 'blob' });
        this.downloadBlob(zipContent, `${originalFileName}_분할.zip`);
      }
      
      this.onProgress(100, '완료되었습니다!');
    } catch (e) {
      console.error(e);
      alert('오류가 발생했습니다: ' + e.message);
      this.onProgress(0, '오류 발생');
    }
  }

  downloadFile(data, filename, type) {
    const blob = new Blob([data], { type });
    this.downloadBlob(blob, filename);
  }
  
  async downloadBlob(blob, filename) {
    // 1. 최신 브라우저의 네이티브 파일 저장 다이얼로그 API 시도
    if (window.showSaveFilePicker) {
      try {
        const handle = await window.showSaveFilePicker({
          suggestedName: filename,
          types: [{
            description: 'ZIP 압축 파일',
            accept: {'application/zip': ['.zip']},
          }],
        });
        const writable = await handle.createWritable();
        await writable.write(blob);
        await writable.close();
        return; // 정상 저장 시 여기서 종료
      } catch (err) {
        // 사용자가 취소(AbortError)한 경우 그냥 종료
        if (err.name === 'AbortError') return;
        console.warn('showSaveFilePicker failed, falling back to legacy download:', err);
      }
    }

    // 2. 레거시(Fallback) 다운로드 방식
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    
    // 브라우저가 대용량 파일을 디스크에 쓰는 데 시간이 오래 걸릴 수 있으므로
    // 다운로드가 도중에 끊기거나 이름이 소실되지 않도록 충분한 시간 대기 후 해제합니다.
    setTimeout(() => {
      URL.revokeObjectURL(url);
    }, 60000);
  }
}
