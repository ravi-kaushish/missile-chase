export class EventLog {
  el: HTMLElement;
  events: string[] = [];
  maxEvents = 5;

  constructor() {
    this.el = document.getElementById('event-log')!;
  }

  add(message: string): void {
    this.events.push(message);
    if (this.events.length > this.maxEvents) {
      this.events.shift();
    }
    this.render();
  }

  clear(): void {
    this.events = [];
    this.render();
  }

  render(): void {
    this.el.innerHTML = this.events.map(e => `<div>${e}</div>`).join('');
  }
}
