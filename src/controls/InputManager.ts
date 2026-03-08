export type KeyCallback = () => void;

export class InputManager {
  keysDown = new Set<string>();
  keyCallbacks = new Map<string, KeyCallback[]>();
  mouseCallbacks: ((event: MouseEvent) => void)[] = [];

  constructor() {
    window.addEventListener('keydown', (e) => {
      this.keysDown.add(e.key);
      const cbs = this.keyCallbacks.get(e.key);
      if (cbs) {
        for (const cb of cbs) cb();
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keysDown.delete(e.key);
    });
  }

  onKey(key: string, callback: KeyCallback): void {
    const existing = this.keyCallbacks.get(key) ?? [];
    existing.push(callback);
    this.keyCallbacks.set(key, existing);
  }

  onClick(domElement: HTMLElement, callback: (event: MouseEvent) => void): void {
    domElement.addEventListener('click', callback);
    this.mouseCallbacks.push(callback);
  }

  isDown(key: string): boolean {
    return this.keysDown.has(key);
  }
}
