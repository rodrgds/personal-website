// Small runtime caches, so work done for a note is not redone while the
// note has not changed.

/** One value per id, kept while the inputs it was computed from (`deps`,
 * compared with Object.is) stay the same. */
export class Memo<V> {
  private readonly entries = new Map<
    string,
    { deps: readonly unknown[]; value: V }
  >();

  get(id: string, deps: readonly unknown[], compute: () => V): V {
    const entry = this.entries.get(id);
    if (entry && this.has(id, deps)) return entry.value;
    const value = compute();
    this.entries.set(id, { deps, value });
    return value;
  }

  /** Whether `get(id, deps, ...)` would reuse the kept value. */
  has(id: string, deps: readonly unknown[]): boolean {
    const entry = this.entries.get(id);
    return (
      !!entry &&
      entry.deps.length === deps.length &&
      entry.deps.every((dep, index) => Object.is(dep, deps[index]))
    );
  }

  delete(id: string): void {
    this.entries.delete(id);
  }

  clear(): void {
    this.entries.clear();
  }
}
