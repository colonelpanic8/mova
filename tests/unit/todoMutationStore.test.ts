import {
  MUTATION_COMPLETING,
  MUTATION_DELETING,
  MUTATION_UPDATING,
  TodoMutationStore,
} from "@/utils/todoMutationStore";

describe("TodoMutationStore", () => {
  it("notifies only listeners subscribed to the mutated key", () => {
    const store = new TodoMutationStore();
    const listenerA = jest.fn();
    const listenerB = jest.fn();
    const globalListener = jest.fn();

    const unsubA = store.subscribeKey("todo-a", listenerA);
    const unsubB = store.subscribeKey("todo-b", listenerB);
    const unsubAll = store.subscribeAll(globalListener);

    store.add("completing", "todo-a");
    expect(listenerA).toHaveBeenCalledTimes(1);
    expect(listenerB).not.toHaveBeenCalled();
    expect(globalListener).toHaveBeenCalledTimes(1);
    expect(store.getKeyMask("todo-a")).toBe(MUTATION_COMPLETING);
    expect(store.getKeyMask("todo-b")).toBe(0);

    // Duplicate add is a no-op
    store.add("completing", "todo-a");
    expect(listenerA).toHaveBeenCalledTimes(1);

    // Multiple kinds combine into bitmask
    store.add("updating", "todo-a");
    store.add("deleting", "todo-a");
    expect(store.getKeyMask("todo-a")).toBe(
      MUTATION_COMPLETING | MUTATION_UPDATING | MUTATION_DELETING,
    );
    expect(listenerB).not.toHaveBeenCalled();

    store.remove("completing", "todo-a");
    expect(store.getKeyMask("todo-a")).toBe(
      MUTATION_UPDATING | MUTATION_DELETING,
    );

    // Unsubscribe cleans up cleanly
    unsubA();
    unsubB();
    unsubAll();
    store.remove("updating", "todo-a");
    expect(listenerA).toHaveBeenCalledTimes(4);
  });
});
