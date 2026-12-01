/** 元に戻す・やり直し（スナップショットを積む）。上限を超えたら古いものから捨てる */
export class History<T> {
  private past: T[] = [];
  private future: T[] = [];
  constructor(private limit = 100) {}

  /** 変更の前の状態を積む（やり直しは消える） */
  push(prev: T) {
    this.past.push(prev);
    if (this.past.length > this.limit) this.past.shift();
    this.future = [];
  }

  undo(current: T): T | null {
    const p = this.past.pop();
    if (p === undefined) return null;
    this.future.push(current);
    return p;
  }

  redo(current: T): T | null {
    const f = this.future.pop();
    if (f === undefined) return null;
    this.past.push(current);
    return f;
  }

  clear() {
    this.past = [];
    this.future = [];
  }

  get canUndo() {
    return this.past.length > 0;
  }
  get canRedo() {
    return this.future.length > 0;
  }
}
