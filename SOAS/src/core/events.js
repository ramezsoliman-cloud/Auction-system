// Observer pattern: a tiny synchronous event bus. Services publish domain events;
// the NotificationService (and the audit log) subscribe without the publisher knowing about them.
export class EventBus {
  #handlers = new Map();
  on(event, handler) {
    if (!this.#handlers.has(event)) this.#handlers.set(event, []);
    this.#handlers.get(event).push(handler);
    return this;
  }
  emit(event, payload = {}) {
    for (const handler of this.#handlers.get(event) ?? []) handler(payload);
  }
}
