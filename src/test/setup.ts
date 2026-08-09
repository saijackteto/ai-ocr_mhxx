import '@testing-library/jest-dom/vitest';

/**
 * jsdom has no real Canvas 2D rendering engine. This lightweight in-memory
 * mock backs drawImage/putImageData/getImageData/toDataURL with a plain
 * Uint8ClampedArray buffer so component-level tests can exercise the real
 * pipeline wiring without needing native canvas bindings. Pixel-accuracy of
 * the actual image processing math is covered separately by pure-function
 * unit tests in src/utils/imageProcessing.test.ts.
 */
class FakeCanvasRenderingContext2D {
  private buffer: Uint8ClampedArray;

  constructor(private canvas: HTMLCanvasElement) {
    this.buffer = new Uint8ClampedArray(Math.max(0, canvas.width * canvas.height * 4));
  }

  private ensureBuffer() {
    const needed = this.canvas.width * this.canvas.height * 4;
    if (this.buffer.length !== needed) {
      this.buffer = new Uint8ClampedArray(needed);
    }
  }

  drawImage(..._args: unknown[]) {
    this.ensureBuffer();
  }

  putImageData(imageData: ImageData, dx: number, dy: number) {
    this.ensureBuffer();
    const { data, width, height } = imageData;
    for (let row = 0; row < height; row++) {
      const srcStart = row * width * 4;
      const dstStart = ((dy + row) * this.canvas.width + dx) * 4;
      this.buffer.set(data.subarray(srcStart, srcStart + width * 4), dstStart);
    }
  }

  getImageData(sx: number, sy: number, sw: number, sh: number): ImageData {
    this.ensureBuffer();
    const data = new Uint8ClampedArray(sw * sh * 4);
    for (let row = 0; row < sh; row++) {
      const srcStart = ((sy + row) * this.canvas.width + sx) * 4;
      const dstStart = row * sw * 4;
      data.set(this.buffer.subarray(srcStart, srcStart + sw * 4), dstStart);
    }
    return { data, width: sw, height: sh, colorSpace: 'srgb' } as ImageData;
  }
}

HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string) {
  if (type !== '2d') return null;
  return new FakeCanvasRenderingContext2D(this) as unknown as CanvasRenderingContext2D;
} as typeof HTMLCanvasElement.prototype.getContext;

HTMLCanvasElement.prototype.toDataURL = function (this: HTMLCanvasElement) {
  return `data:image/png;base64,MOCK_${this.width}x${this.height}`;
};

/**
 * jsdom does not decode image bytes, so a real `new Image()` never fires
 * `onload`. This fake resolves deterministically so upload flows are testable.
 */
class FakeImage {
  width = 0;
  height = 0;
  naturalWidth = 8;
  naturalHeight = 8;
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  private _src = '';

  get src() {
    return this._src;
  }

  set src(value: string) {
    this._src = value;
    queueMicrotask(() => this.onload?.());
  }
}

// @ts-expect-error -- test-only global override to make image loading deterministic
global.Image = FakeImage;

if (typeof globalThis.ImageData === 'undefined') {
  class FakeImageData {
    data: Uint8ClampedArray;
    width: number;
    height: number;
    colorSpace: PredefinedColorSpace = 'srgb';

    constructor(dataOrWidth: Uint8ClampedArray | number, widthOrHeight: number, height?: number) {
      if (typeof dataOrWidth === 'number') {
        this.width = dataOrWidth;
        this.height = widthOrHeight;
        this.data = new Uint8ClampedArray(this.width * this.height * 4);
      } else {
        this.data = dataOrWidth;
        this.width = widthOrHeight;
        this.height = height as number;
      }
    }
  }
  // @ts-expect-error -- test-only ImageData polyfill for jsdom
  globalThis.ImageData = FakeImageData;
}

if (typeof URL.createObjectURL === 'undefined') {
  URL.createObjectURL = () => 'blob:mock';
}
if (typeof URL.revokeObjectURL === 'undefined') {
  URL.revokeObjectURL = () => {};
}
