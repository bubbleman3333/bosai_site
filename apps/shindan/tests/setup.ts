// jsdom は Canvas 未実装なので、getContext は null を返すようにして警告を抑える
HTMLCanvasElement.prototype.getContext = (() => null) as unknown as HTMLCanvasElement['getContext'];
window.scrollTo = (() => {}) as typeof window.scrollTo;
