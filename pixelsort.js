class PixelSorter {
    constructor() {
        this.canvas = document.getElementById('canvas');
        this.ctx = this.canvas.getContext('2d', { willReadFrequently: true });
        this.img = null;
        this.originalImageData = null;
        this.imageData = null;

        // Parameters
        this.mode = 2;
        this.loops = 1;
        this.whiteValue = -12345678;
        this.blackValue = -3456789;
        this.brightValue = 127;
        this.darkValue = 223;

        this.row = 0;
        this.column = 0;
        this.isSorting = false;

        this.initEventListeners();
    }

    initEventListeners() {
        const imageUpload = document.getElementById('imageUpload');
        const sortBtn = document.getElementById('sortBtn');
        const resetBtn = document.getElementById('resetBtn');
        const downloadBtn = document.getElementById('downloadBtn');
        const modeSelect = document.getElementById('mode');
        const loopsInput = document.getElementById('loops');
        const brightValue = document.getElementById('brightValue');
        const darkValue = document.getElementById('darkValue');
        const whiteValueInput = document.getElementById('whiteValue');
        const blackValueInput = document.getElementById('blackValue');

        imageUpload.addEventListener('change', (e) => this.loadImage(e));
        sortBtn.addEventListener('click', () => this.startSort());
        resetBtn.addEventListener('click', () => this.reset());
        downloadBtn.addEventListener('click', () => this.download());

        modeSelect.addEventListener('change', (e) => {
            this.mode = parseInt(e.target.value);
        });

        loopsInput.addEventListener('change', (e) => {
            this.loops = parseInt(e.target.value);
        });

        brightValue.addEventListener('input', (e) => {
            this.brightValue = parseInt(e.target.value);
            document.getElementById('brightValueDisplay').textContent = e.target.value;
        });

        darkValue.addEventListener('input', (e) => {
            this.darkValue = parseInt(e.target.value);
            document.getElementById('darkValueDisplay').textContent = e.target.value;
        });

        whiteValueInput.addEventListener('change', (e) => {
            this.whiteValue = parseInt(e.target.value);
        });

        blackValueInput.addEventListener('change', (e) => {
            this.blackValue = parseInt(e.target.value);
        });
    }

    loadImage(e) {
        const file = e.target.files[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = (event) => {
            this.img = new Image();
            this.img.onload = () => {
                this.canvas.width = this.img.width;
                this.canvas.height = this.img.height;
                this.ctx.drawImage(this.img, 0, 0);
                this.originalImageData = this.ctx.getImageData(0, 0, this.canvas.width, this.canvas.height);
                this.imageData = this.ctx.getImageData(0, 0, this.canvas.width, this.canvas.height);

                document.getElementById('sortBtn').disabled = false;
                document.getElementById('resetBtn').disabled = false;
                this.updateStatus('Image loaded. Ready to sort.');
            };
            this.img.src = event.target.result;
        };
        reader.readAsDataURL(file);
    }

    reset() {
        if (!this.originalImageData) return;
        this.imageData = new ImageData(
            new Uint8ClampedArray(this.originalImageData.data),
            this.originalImageData.width,
            this.originalImageData.height
        );
        this.ctx.putImageData(this.imageData, 0, 0);
        this.row = 0;
        this.column = 0;
        document.getElementById('sortBtn').disabled = false;
        document.getElementById('downloadBtn').disabled = false;
        this.updateStatus('Image reset to original.');
    }

    async startSort() {
        if (this.isSorting) return;

        this.isSorting = true;
        this.row = 0;
        this.column = 0;

        document.body.classList.add('sorting');
        document.getElementById('sortBtn').disabled = true;
        document.getElementById('resetBtn').disabled = true;

        for (let loop = 0; loop < this.loops; loop++) {
            this.updateStatus(`Loop ${loop + 1}/${this.loops} - Sorting columns...`);

            // Sort columns
            this.column = 0;
            while (this.column < this.canvas.width - 1) {
                this.sortColumn();
                this.column++;

                // Update display periodically
                if (this.column % 10 === 0) {
                    this.ctx.putImageData(this.imageData, 0, 0);
                    await this.sleep(0);
                }
            }

            this.ctx.putImageData(this.imageData, 0, 0);
            this.updateStatus(`Loop ${loop + 1}/${this.loops} - Sorting rows...`);

            // Sort rows
            this.row = 0;
            while (this.row < this.canvas.height - 1) {
                this.sortRow();
                this.row++;

                // Update display periodically
                if (this.row % 10 === 0) {
                    this.ctx.putImageData(this.imageData, 0, 0);
                    await this.sleep(0);
                }
            }

            this.ctx.putImageData(this.imageData, 0, 0);
        }

        this.isSorting = false;
        document.body.classList.remove('sorting');
        document.getElementById('resetBtn').disabled = false;
        document.getElementById('downloadBtn').disabled = false;
        this.updateStatus('Sorting complete!');
    }

    sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    updateStatus(message) {
        document.getElementById('status').textContent = message;
    }

    sortRow() {
        const y = this.row;
        let x = 0;
        let xEnd = 0;

        while (xEnd < this.canvas.width - 1) {
            switch (this.mode) {
                case 0:
                    x = this.getFirstNoneWhiteX(x, y);
                    xEnd = this.getNextWhiteX(x, y);
                    break;
                case 1:
                    x = this.getFirstNoneBlackX(x, y);
                    xEnd = this.getNextBlackX(x, y);
                    break;
                case 2:
                    x = this.getFirstNoneBrightX(x, y);
                    xEnd = this.getNextBrightX(x, y);
                    break;
                case 3:
                    x = this.getFirstNoneDarkX(x, y);
                    xEnd = this.getNextDarkX(x, y);
                    break;
            }

            if (x < 0) break;

            const sortingLength = xEnd - x;
            const unsorted = [];

            for (let i = 0; i < sortingLength; i++) {
                const idx = (x + i + y * this.canvas.width) * 4;
                unsorted.push({
                    r: this.imageData.data[idx],
                    g: this.imageData.data[idx + 1],
                    b: this.imageData.data[idx + 2],
                    a: this.imageData.data[idx + 3]
                });
            }

            // Sort by color value (Processing's sort on color array)
            unsorted.sort((a, b) => {
                const aVal = (a.r << 16) | (a.g << 8) | a.b;
                const bVal = (b.r << 16) | (b.g << 8) | b.b;
                return aVal - bVal;
            });

            for (let i = 0; i < sortingLength; i++) {
                const idx = (x + i + y * this.canvas.width) * 4;
                this.imageData.data[idx] = unsorted[i].r;
                this.imageData.data[idx + 1] = unsorted[i].g;
                this.imageData.data[idx + 2] = unsorted[i].b;
                this.imageData.data[idx + 3] = unsorted[i].a;
            }

            x = xEnd + 1;
        }
    }

    sortColumn() {
        const x = this.column;
        let y = 0;
        let yEnd = 0;

        while (yEnd < this.canvas.height - 1) {
            switch (this.mode) {
                case 0:
                    y = this.getFirstNoneWhiteY(x, y);
                    yEnd = this.getNextWhiteY(x, y);
                    break;
                case 1:
                    y = this.getFirstNoneBlackY(x, y);
                    yEnd = this.getNextBlackY(x, y);
                    break;
                case 2:
                    y = this.getFirstNoneBrightY(x, y);
                    yEnd = this.getNextBrightY(x, y);
                    break;
                case 3:
                    y = this.getFirstNoneDarkY(x, y);
                    yEnd = this.getNextDarkY(x, y);
                    break;
            }

            if (y < 0) break;

            const sortingLength = yEnd - y;
            const unsorted = [];

            for (let i = 0; i < sortingLength; i++) {
                const idx = (x + (y + i) * this.canvas.width) * 4;
                unsorted.push({
                    r: this.imageData.data[idx],
                    g: this.imageData.data[idx + 1],
                    b: this.imageData.data[idx + 2],
                    a: this.imageData.data[idx + 3]
                });
            }

            // Sort by color value
            unsorted.sort((a, b) => {
                const aVal = (a.r << 16) | (a.g << 8) | a.b;
                const bVal = (b.r << 16) | (b.g << 8) | b.b;
                return aVal - bVal;
            });

            for (let i = 0; i < sortingLength; i++) {
                const idx = (x + (y + i) * this.canvas.width) * 4;
                this.imageData.data[idx] = unsorted[i].r;
                this.imageData.data[idx + 1] = unsorted[i].g;
                this.imageData.data[idx + 2] = unsorted[i].b;
                this.imageData.data[idx + 3] = unsorted[i].a;
            }

            y = yEnd + 1;
        }
    }

    getPixelValue(x, y) {
        const idx = (x + y * this.canvas.width) * 4;
        const r = this.imageData.data[idx];
        const g = this.imageData.data[idx + 1];
        const b = this.imageData.data[idx + 2];
        // Calculate as signed 32-bit integer to match Processing behavior
        return -(r * g * b);
    }

    brightness(x, y) {
        const idx = (x + y * this.canvas.width) * 4;
        const r = this.imageData.data[idx];
        const g = this.imageData.data[idx + 1];
        const b = this.imageData.data[idx + 2];
        return (r + g + b) / 3;
    }

    // White X methods
    getFirstNoneWhiteX(x, y) {
        while (this.getPixelValue(x, y) < this.whiteValue) {
            x++;
            if (x >= this.canvas.width) return -1;
        }
        return x;
    }

    getNextWhiteX(x, y) {
        x++;
        while (this.getPixelValue(x, y) > this.whiteValue) {
            x++;
            if (x >= this.canvas.width) return this.canvas.width - 1;
        }
        return x - 1;
    }

    // Black X methods
    getFirstNoneBlackX(x, y) {
        while (this.getPixelValue(x, y) > this.blackValue) {
            x++;
            if (x >= this.canvas.width) return -1;
        }
        return x;
    }

    getNextBlackX(x, y) {
        x++;
        while (this.getPixelValue(x, y) < this.blackValue) {
            x++;
            if (x >= this.canvas.width) return this.canvas.width - 1;
        }
        return x - 1;
    }

    // Bright X methods
    getFirstNoneBrightX(x, y) {
        while (this.brightness(x, y) < this.brightValue) {
            x++;
            if (x >= this.canvas.width) return -1;
        }
        return x;
    }

    getNextBrightX(x, y) {
        x++;
        while (this.brightness(x, y) > this.brightValue) {
            x++;
            if (x >= this.canvas.width) return this.canvas.width - 1;
        }
        return x - 1;
    }

    // Dark X methods
    getFirstNoneDarkX(x, y) {
        while (this.brightness(x, y) > this.darkValue) {
            x++;
            if (x >= this.canvas.width) return -1;
        }
        return x;
    }

    getNextDarkX(x, y) {
        x++;
        while (this.brightness(x, y) < this.darkValue) {
            x++;
            if (x >= this.canvas.width) return this.canvas.width - 1;
        }
        return x - 1;
    }

    // White Y methods
    getFirstNoneWhiteY(x, y) {
        if (y < this.canvas.height) {
            while (this.getPixelValue(x, y) < this.whiteValue) {
                y++;
                if (y >= this.canvas.height) return -1;
            }
        }
        return y;
    }

    getNextWhiteY(x, y) {
        y++;
        if (y < this.canvas.height) {
            while (this.getPixelValue(x, y) > this.whiteValue) {
                y++;
                if (y >= this.canvas.height) return this.canvas.height - 1;
            }
        }
        return y - 1;
    }

    // Black Y methods
    getFirstNoneBlackY(x, y) {
        if (y < this.canvas.height) {
            while (this.getPixelValue(x, y) > this.blackValue) {
                y++;
                if (y >= this.canvas.height) return -1;
            }
        }
        return y;
    }

    getNextBlackY(x, y) {
        y++;
        if (y < this.canvas.height) {
            while (this.getPixelValue(x, y) < this.blackValue) {
                y++;
                if (y >= this.canvas.height) return this.canvas.height - 1;
            }
        }
        return y - 1;
    }

    // Bright Y methods
    getFirstNoneBrightY(x, y) {
        if (y < this.canvas.height) {
            while (this.brightness(x, y) < this.brightValue) {
                y++;
                if (y >= this.canvas.height) return -1;
            }
        }
        return y;
    }

    getNextBrightY(x, y) {
        y++;
        if (y < this.canvas.height) {
            while (this.brightness(x, y) > this.brightValue) {
                y++;
                if (y >= this.canvas.height) return this.canvas.height - 1;
            }
        }
        return y - 1;
    }

    // Dark Y methods
    getFirstNoneDarkY(x, y) {
        if (y < this.canvas.height) {
            while (this.brightness(x, y) > this.darkValue) {
                y++;
                if (y >= this.canvas.height) return -1;
            }
        }
        return y;
    }

    getNextDarkY(x, y) {
        y++;
        if (y < this.canvas.height) {
            while (this.brightness(x, y) < this.darkValue) {
                y++;
                if (y >= this.canvas.height) return this.canvas.height - 1;
            }
        }
        return y - 1;
    }

    download() {
        const link = document.createElement('a');
        const modeNames = ['white', 'black', 'bright', 'dark'];
        link.download = `pixelsort_${modeNames[this.mode]}_${Date.now()}.png`;
        link.href = this.canvas.toDataURL();
        link.click();
    }
}

// Initialize when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    new PixelSorter();
});
