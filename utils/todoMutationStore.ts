/**
 * Lightweight per-key subscription store for in-flight todo mutations.
 *
 * Allows list rows to subscribe only to their own todo key via
 * `useSyncExternalStore` (using a primitive bitmask snapshot), so mutating one
 * item re-renders only that row instead of the entire list.
 */

export type TodoMutationKind = "completing" | "updating" | "deleting";

export const MUTATION_COMPLETING = 1;
export const MUTATION_UPDATING = 2;
export const MUTATION_DELETING = 4;

export interface TodoMutationSetsSnapshot {
  completingIds: Set<string>;
  updatingIds: Set<string>;
  deletingIds: Set<string>;
}

export class TodoMutationStore {
  private completing = new Set<string>();
  private updating = new Set<string>();
  private deleting = new Set<string>();
  private snapshot: TodoMutationSetsSnapshot = {
    completingIds: this.completing,
    updatingIds: this.updating,
    deletingIds: this.deleting,
  };
  private keyListeners = new Map<string, Set<() => void>>();
  private globalListeners = new Set<() => void>();

  private getSet(kind: TodoMutationKind): Set<string> {
    switch (kind) {
      case "completing":
        return this.completing;
      case "updating":
        return this.updating;
      case "deleting":
        return this.deleting;
    }
  }

  private setSet(kind: TodoMutationKind, next: Set<string>): void {
    switch (kind) {
      case "completing":
        this.completing = next;
        break;
      case "updating":
        this.updating = next;
        break;
      case "deleting":
        this.deleting = next;
        break;
    }
    this.snapshot = {
      completingIds: this.completing,
      updatingIds: this.updating,
      deletingIds: this.deleting,
    };
  }

  private notify(key: string): void {
    const listeners = this.keyListeners.get(key);
    if (listeners) {
      listeners.forEach((listener) => listener());
    }
    this.globalListeners.forEach((listener) => listener());
  }

  add(kind: TodoMutationKind, key: string): void {
    const current = this.getSet(kind);
    if (current.has(key)) return;
    const next = new Set(current);
    next.add(key);
    this.setSet(kind, next);
    this.notify(key);
  }

  remove(kind: TodoMutationKind, key: string): void {
    const current = this.getSet(kind);
    if (!current.has(key)) return;
    const next = new Set(current);
    next.delete(key);
    this.setSet(kind, next);
    this.notify(key);
  }

  getKeyMask(key: string): number {
    let mask = 0;
    if (this.completing.has(key)) mask |= MUTATION_COMPLETING;
    if (this.updating.has(key)) mask |= MUTATION_UPDATING;
    if (this.deleting.has(key)) mask |= MUTATION_DELETING;
    return mask;
  }

  getSetsSnapshot = (): TodoMutationSetsSnapshot => this.snapshot;

  subscribeKey(key: string, listener: () => void): () => void {
    let set = this.keyListeners.get(key);
    if (!set) {
      set = new Set();
      this.keyListeners.set(key, set);
    }
    set.add(listener);
    return () => {
      const current = this.keyListeners.get(key);
      if (!current) return;
      current.delete(listener);
      if (current.size === 0) {
        this.keyListeners.delete(key);
      }
    };
  }

  subscribeAll = (listener: () => void): (() => void) => {
    this.globalListeners.add(listener);
    return () => {
      this.globalListeners.delete(listener);
    };
  };
}
