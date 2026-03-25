import * as pdfjsLib from 'pdfjs-dist';

// Initialize embedded worker directly
pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.mjs',
  import.meta.url
).toString();

export class PdfViewer {
  constructor(canvasId, thumbnailsId, onPageChange) {
    this.canvas = document.getElementById(canvasId);
    this.ctx = this.canvas.getContext('2d');
    this.thumbnailsTrack = document.getElementById(thumbnailsId);
    this.onPageChange = onPageChange;
    
    this.pdfDoc = null;
    this.pageNum = 1;
    this.pageRendering = false;
    this.pageNumPending = null;
    this.lastViewport = null;
    this.loadingIndicator = document.getElementById('loading-indicator');
  }

  async loadDocument(arrayBuffer) {
    const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
    this.pdfDoc = await loadingTask.promise;
    this.pageNum = 1;
    this.thumbnailsTrack.innerHTML = '';
    
    await this.renderPage(this.pageNum);
    this.renderThumbnails();
    
    return this.pdfDoc.numPages;
  }

  async renderPage(num) {
    this.pageRendering = true;
    if(this.loadingIndicator) this.loadingIndicator.classList.remove('hidden');
    
    const page = await this.pdfDoc.getPage(num);
    const unscaledViewport = page.getViewport({ scale: 1.0 });
    
    const container = this.canvas.parentElement.parentElement;
    const maxWidth = container.clientWidth - 48;
    const maxHeight = container.clientHeight - 48;
    
    let scale = Math.min(maxWidth / unscaledViewport.width, maxHeight / unscaledViewport.height);
    if(scale > 2) scale = 2; // Prevent excessive scaling
    
    const viewport = page.getViewport({ scale });
    this.lastViewport = viewport;
    
    this.canvas.height = viewport.height;
    this.canvas.width = viewport.width;
    
    const renderContext = {
      canvasContext: this.ctx,
      viewport: viewport
    };
    
    await page.render(renderContext).promise;
    this.pageRendering = false;
    if(this.loadingIndicator) this.loadingIndicator.classList.add('hidden');
    
    if (this.pageNumPending !== null) {
      this.renderPage(this.pageNumPending);
      this.pageNumPending = null;
    } else {
      if(this.onPageChange) this.onPageChange(num, viewport, page.getViewport({scale: 1.0}));
    }
  }

  queueRenderPage(num) {
    if (this.pageRendering) {
      this.pageNumPending = num;
    } else {
      this.renderPage(num);
    }
  }

  async renderThumbnails() {
    // Canvas IntersectionObserver for true lazy loading
    const observer = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          const thumbDiv = entry.target;
          const pageNum = parseInt(thumbDiv.dataset.pageNum, 10);
          const canvas = thumbDiv.querySelector('canvas');
          
          if (!canvas.dataset.rendered) {
            canvas.dataset.rendered = "true";
            this.pdfDoc.getPage(pageNum).then(page => {
              const viewport = page.getViewport({ scale: 0.15 });
              canvas.width = viewport.width;
              canvas.height = viewport.height;
              // Reduce quality/scale to keep it lightweight
              page.render({
                canvasContext: canvas.getContext('2d', { alpha: false }),
                viewport: viewport
              });
            }).catch(e => console.error("Thumbnail render error", e));
          }
        }
      });
    }, {
      root: this.thumbnailsTrack,
      rootMargin: '100px', // start loading right before it comes into view
      threshold: 0.1
    });

    for(let i = 1; i <= this.pdfDoc.numPages; i++) {
        const thumbDiv = document.createElement('div');
        thumbDiv.className = 'thumbnail';
        thumbDiv.id = `thumb-${i}`;
        thumbDiv.dataset.pageNum = i;
        if(i === 1) thumbDiv.classList.add('active');
        
        const canvas = document.createElement('canvas');
        // Give base size to prevent observer from firing all at once
        canvas.style.minWidth = "60px";
        canvas.style.height = "100%";
        thumbDiv.appendChild(canvas);
        this.thumbnailsTrack.appendChild(thumbDiv);
        
        thumbDiv.onclick = () => {
            this.pageNum = i;
            this.updateActiveThumbnail();
            this.queueRenderPage(this.pageNum);
        };
        
        observer.observe(thumbDiv);
    }
  }

  updateActiveThumbnail() {
      document.querySelectorAll('.thumbnail').forEach(el => el.classList.remove('active'));
      const active = document.getElementById(`thumb-${this.pageNum}`);
      if(active) {
          active.classList.add('active');
          active.scrollIntoView({ behavior: 'smooth', inline: 'center' });
      }
  }

  goToPage(num) {
    if(num >= 1 && num <= this.pdfDoc.numPages) {
        this.pageNum = num;
        this.updateActiveThumbnail();
        this.queueRenderPage(this.pageNum);
    }
  }
}
