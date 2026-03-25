export class CropManager {
  constructor(canvasContainerId, overlayId, onCropChange) {
    this.container = document.getElementById(canvasContainerId);
    this.overlay = document.getElementById(overlayId);
    this.onCropChange = onCropChange;
    
    this.isDragging = false;
    this.startX = 0;
    this.startY = 0;
    
    // Crop percentages: 0 to 1 relative to the page
    this.cropRect = null; 
    
    this.initEvents();
  }

  initEvents() {
    this.container.addEventListener('mousedown', (e) => {
      this.isDragging = true;
      const rect = this.container.getBoundingClientRect();
      this.startX = e.clientX - rect.left;
      this.startY = e.clientY - rect.top;
      
      this.overlay.style.left = `${this.startX}px`;
      this.overlay.style.top = `${this.startY}px`;
      this.overlay.style.width = '0px';
      this.overlay.style.height = '0px';
      this.overlay.classList.remove('hidden');
    });

    window.addEventListener('mousemove', (e) => {
      if (!this.isDragging) return;
      
      const rect = this.container.getBoundingClientRect();
      let currentX = e.clientX - rect.left;
      let currentY = e.clientY - rect.top;
      
      // Clamp to container bounds
      currentX = Math.max(0, Math.min(currentX, rect.width));
      currentY = Math.max(0, Math.min(currentY, rect.height));

      const width = Math.abs(currentX - this.startX);
      const height = Math.abs(currentY - this.startY);
      const left = Math.min(currentX, this.startX);
      const top = Math.min(currentY, this.startY);

      this.overlay.style.left = `${left}px`;
      this.overlay.style.top = `${top}px`;
      this.overlay.style.width = `${width}px`;
      this.overlay.style.height = `${height}px`;
    });

    window.addEventListener('mouseup', (e) => {
      if (!this.isDragging) return;
      this.isDragging = false;
      
      const rect = this.container.getBoundingClientRect();
      
      let endX = e.clientX - rect.left;
      let endY = e.clientY - rect.top;
      
      endX = Math.max(0, Math.min(endX, rect.width));
      endY = Math.max(0, Math.min(endY, rect.height));
      
      const left = Math.min(this.startX, endX);
      const top = Math.min(this.startY, endY);
      const width = Math.abs(endX - this.startX);
      const height = Math.abs(endY - this.startY);
      
      if (width > 10 && height > 10) {
        // Store relative crop percentages
        this.cropRect = {
          x: left / rect.width,
          y: top / rect.height,
          width: width / rect.width,
          height: height / rect.height
        };
        if(this.onCropChange) this.onCropChange(this.cropRect);
      } else {
        // Clear crop if drag was too small
        this.clearCrop();
      }
    });
  }

  clearCrop() {
    this.cropRect = null;
    this.overlay.classList.add('hidden');
    if(this.onCropChange) this.onCropChange(null);
  }

  // Restore crop visually upon page change
  renderCrop() {
    if(!this.cropRect) {
        this.overlay.classList.add('hidden');
        return;
    }
    const rect = this.container.getBoundingClientRect();
    this.overlay.style.left = `${this.cropRect.x * rect.width}px`;
    this.overlay.style.top = `${this.cropRect.y * rect.height}px`;
    this.overlay.style.width = `${this.cropRect.width * rect.width}px`;
    this.overlay.style.height = `${this.cropRect.height * rect.height}px`;
    this.overlay.classList.remove('hidden');
  }
}
