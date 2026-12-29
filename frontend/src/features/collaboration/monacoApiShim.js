/**
 * Lightweight Monaco API bridge for `y-monaco`.
 * `@monaco-editor/react` loads the canonical Monaco runtime dynamically; aliasing
 * `monaco-editor/esm/vs/editor/editor.api.js` here avoids bundling a duplicate ~4 MB
 * copy of Monaco while delegating Range, Selection, and SelectionDirection to the
 * active Monaco instance.
 */

/** @type {any} */
let activeMonaco = null;

/**
 * Register the live Monaco namespace from `@monaco-editor/react` onMount(editor, monaco).
 * @param {any} monacoInstance
 */
export function setMonacoInstance(monacoInstance) {
  activeMonaco = monacoInstance;
}

function getMonaco() {
  if (activeMonaco) return activeMonaco;
  if (typeof globalThis !== "undefined" && /** @type {any} */ (globalThis).monaco) {
    return /** @type {any} */ (globalThis).monaco;
  }
  return null;
}

export const SelectionDirection = {
  LTR: 0,
  RTL: 1,
};

export class Range {
  constructor(startLineNumber, startColumn, endLineNumber, endColumn) {
    const monaco = getMonaco();
    if (monaco?.Range) {
      return new monaco.Range(startLineNumber, startColumn, endLineNumber, endColumn);
    }
    this.startLineNumber = startLineNumber;
    this.startColumn = startColumn;
    this.endLineNumber = endLineNumber;
    this.endColumn = endColumn;
  }
}

export class Selection {
  constructor(selectionStartLineNumber, selectionStartColumn, positionLineNumber, positionColumn) {
    const monaco = getMonaco();
    if (monaco?.Selection) {
      return new monaco.Selection(
        selectionStartLineNumber,
        selectionStartColumn,
        positionLineNumber,
        positionColumn
      );
    }
    this.selectionStartLineNumber = selectionStartLineNumber;
    this.selectionStartColumn = selectionStartColumn;
    this.positionLineNumber = positionLineNumber;
    this.positionColumn = positionColumn;
    this.startLineNumber = Math.min(selectionStartLineNumber, positionLineNumber);
    this.endLineNumber = Math.max(selectionStartLineNumber, positionLineNumber);
    this.startColumn = selectionStartColumn;
    this.endColumn = positionColumn;
  }

  static createWithDirection(startLineNumber, startColumn, endLineNumber, endColumn, direction) {
    const monaco = getMonaco();
    if (monaco?.Selection?.createWithDirection) {
      return monaco.Selection.createWithDirection(
        startLineNumber,
        startColumn,
        endLineNumber,
        endColumn,
        direction
      );
    }
    if (direction === SelectionDirection.RTL) {
      return new Selection(endLineNumber, endColumn, startLineNumber, startColumn);
    }
    return new Selection(startLineNumber, startColumn, endLineNumber, endColumn);
  }
}
