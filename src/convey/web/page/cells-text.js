// The cells text box and its buttons: "Open file" reads a file into the box and loads
// it, "Load" replaces the grid's cells with the box's text, "Save" writes the cells
// shown into the box, and "Download" saves the box as cells.txt. The server reads and
// writes the text, so its messages are the command's own.
//
// It is given what it touches: `state()` returns the state shown, `show(state)` shows a
// new one, `say(text)` puts a message on the page, `editable()` says whether edits are
// allowed now, and `readCells(width, height, text)` and `writeCells(cells)` are the
// server's requests. A failed request is reported with the server's message; this
// covers the normal ways one goes wrong (text that is not cells, a server that
// stopped), not an adversarial setting.
import { cellList, replaceCells } from "./grid-state.js";

/** Return what went wrong, from an Error thrown by a request. */
function reason(error) {
  return error instanceof Error ? error.message : String(error);
}

// Connect the box and the buttons, each an element of `elements`, to the page.
export function createCellsText(elements, page) {
  const { box, file, open, load, save, download } = elements;

  /** Return whether an answer for the `sent` state may still change the page: the
   * cells have not changed since, and no run has started. */
  function mayShowAnswer(sent) {
    return page.state().version === sent.version && page.editable();
  }

  /** Replace the grid's cells with the box's text, unless the cells change meanwhile. */
  async function loadText() {
    if (!page.editable()) return;
    const sent = page.state();
    page.say("");
    try {
      const { cells } = await page.readCells(sent.width, sent.height, box.value);
      if (mayShowAnswer(sent)) page.show(replaceCells(sent, cells));
    } catch (error) {
      if (mayShowAnswer(sent)) {
        page.say(`Nothing was loaded: ${reason(error)}`);
      }
    }
  }

  /** Write the cells shown into the box. */
  async function saveText() {
    page.say("");
    try {
      box.value = (await page.writeCells(cellList(page.state()))).text;
    } catch (error) {
      page.say(`The cells could not be saved: ${reason(error)}`);
    }
  }

  /** Read the chosen file into the box and load it. */
  async function openFile() {
    const chosen = file.files?.[0];
    if (!chosen) return;
    // Cleared now, so choosing the same file again later fires another change.
    file.value = "";
    try {
      box.value = await chosen.text();
    } catch (error) {
      page.say(`The file could not be read: ${reason(error)}`);
      return;
    }
    await loadText();
  }

  /** Save the box's text as cells.txt through the browser's download. */
  function downloadText() {
    const url = URL.createObjectURL(new Blob([box.value], { type: "text/plain" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "cells.txt";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 0);
  }

  open.addEventListener("click", () => file.click());
  file.addEventListener("change", openFile);
  load.addEventListener("click", loadText);
  save.addEventListener("click", saveText);
  download.addEventListener("click", downloadText);

  return {
    /** Allow Open file and Load, or not, as while a run is going. */
    setEnabled(enabled) {
      open.disabled = !enabled;
      load.disabled = !enabled;
    },
  };
}
