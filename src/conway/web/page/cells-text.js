// The cells text panel. Its box shows the cells on the grid: it is filled when the panel
// opens and after each change to the grid, but not during a run until it pauses or ends.
// Text typed into the box stays until it is applied or the panel is opened again. "Open
// file" puts a file's cells on the grid, "Apply to grid" the box's, and the two saves
// write the cells on the grid and the starting cells to a file. The server reads and
// writes the text, so its messages are the command's own. They are written in the
// panel's own `note`, which the open panel cannot cover, or under the grid once the
// panel is closed.
//
// It is given what it touches: `state()` returns the state shown, `show(state)` shows a
// new one, `say(text)` puts a message under the grid and clears `note`, `editable()` says
// whether edits are allowed now, `readCells(width, height, text)` and
// `writeCells(cells)` are the server's requests, and `download(name, text)` saves a
// file. A failed request is reported with the server's message; this covers the normal
// ways one goes wrong (text that is not cells, a server that stopped), not an
// adversarial setting.
import { cellList, replaceCells } from "./grid-state.js";

// How the message starts when the box could not be filled.
const NOT_SHOWN = "The cells could not be shown";

/** Return what went wrong, from an Error thrown by a request. */
function reason(error) {
  return error instanceof Error ? error.message : String(error);
}

// Save the text as a file through the browser's download.
export function downloadText(name, text) {
  const url = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

// Connect the panel, its box and its buttons, each an element of `elements`, to the page.
export function createCellsText(elements, page) {
  const { panel, box, file, open, apply, saveFile, saveStart, note } = elements;

  // Whether the box holds text of the user's that is not on the grid, perhaps typed
  // before the page had started.
  let typed = panel.open && box.value !== "";
  // The version of the cells the box shows, null when it shows none, and whether a
  // request to fill it is out.
  let filledVersion = null;
  let filling = false;
  // Counts the Applies sent, so only the newest one's answer is shown.
  let appliesSent = 0;
  // Counts the user's inputs to the box (typing, a file chosen, an Apply), so a file
  // read that ends after a newer one is dropped.
  let inputsMade = 0;

  /** Say what failed: in the panel, leaving the message under the grid, which may say
   * why a run stopped, or under the grid when the panel is closed. */
  function sayFailure(text) {
    if (panel.open) note.textContent = text;
    else page.say(text);
  }

  /** Return whether the box may be applied: no run is going, and it holds the user's
   * text or the newest cells. Applying older cells would undo the last change. */
  function canApply() {
    return page.editable() && (typed || filledVersion === page.state().version);
  }

  /** Enable Apply to grid only when a click on it would do something. */
  function updateApply() {
    apply.disabled = !canApply();
  }

  /** Keep the user's text in the box until it is applied or the panel closes. */
  function keepText() {
    inputsMade++;
    typed = true;
    filledVersion = null;
    updateApply();
  }

  /** Return whether the box should be filled with the cells on the grid. */
  function outOfDate() {
    return panel.open && !typed && filledVersion !== page.state().version;
  }

  /** Fill the box with the cells on the grid, again if they change meanwhile. */
  async function fillBox() {
    if (filling) return;
    filling = true;
    let sent;
    do {
      sent = page.state();
      try {
        const { text } = await page.writeCells(cellList(sent));
        // Cells edited since are asked for again; a run's are not until it stops.
        const current = page.state().version === sent.version || !page.editable();
        if (!typed && current) {
          box.value = text;
          filledVersion = sent.version;
          updateApply();
        }
        if (note.textContent.startsWith(NOT_SHOWN)) note.textContent = "";
      } catch (error) {
        if (outOfDate()) note.textContent = `${NOT_SHOWN}: ${reason(error)}`;
      }
      // After a failure, the same cells are asked for again only at the next refresh.
    } while (outOfDate() && page.editable() && page.state().version !== sent.version);
    filling = false;
  }

  /** Fill the box when the panel opens; forget typed text and the message when it
   * closes. The browser may report the opening late, after the user has typed. */
  function openOrClose() {
    if (panel.open) {
      if (outOfDate()) fillBox();
    } else {
      typed = false;
      updateApply();
      note.textContent = "";
    }
  }

  /** Return whether an answer for the `sent` state may still change the page: the
   * cells have not changed since, no run has started, and no later Apply was sent. */
  function mayShowAnswer(sent, thisApply) {
    const current = page.state().version === sent.version && page.editable();
    return current && thisApply === appliesSent;
  }

  /** Replace the grid's cells with the box's text, unless the cells change meanwhile.
   * The new cells go on the state shown when the answer arrives, so a change to N made
   * meanwhile stays. */
  async function applyText() {
    if (!canApply()) return;
    inputsMade++;
    const sent = page.state();
    const text = box.value;
    const thisApply = ++appliesSent;
    page.say("");
    try {
      const { cells } = await page.readCells(sent.width, sent.height, text);
      if (!mayShowAnswer(sent, thisApply)) return;
      // Text typed since the request is not on the grid, so it stays in the box.
      if (box.value === text) typed = false;
      page.show(replaceCells(page.state(), cells));
    } catch (error) {
      if (mayShowAnswer(sent, thisApply))
        sayFailure(`Nothing was applied: ${reason(error)}`);
    }
  }

  /** Read the chosen file into the box and apply it, unless the user has typed, chosen
   * another file or pressed Apply to grid before the read ends. */
  async function openFile() {
    const chosen = file.files?.[0];
    if (!chosen) return;
    // Cleared now, so choosing the same file again later fires another change.
    file.value = "";
    const thisInput = ++inputsMade;
    page.say("");
    try {
      const text = await chosen.text();
      if (thisInput !== inputsMade) return;
      box.value = text;
    } catch (error) {
      if (thisInput === inputsMade)
        sayFailure(`The file could not be read: ${reason(error)}`);
      return;
    }
    keepText();
    await applyText();
  }

  /** Save the cells, a set of the state's, as a file with the name given. */
  async function save(name, cells) {
    page.say("");
    try {
      page.download(name, (await page.writeCells(cellList({ cells }))).text);
    } catch (error) {
      sayFailure(`The cells could not be saved: ${reason(error)}`);
    }
  }

  panel.addEventListener("toggle", openOrClose);
  box.addEventListener("input", keepText);
  open.addEventListener("click", () => file.click());
  file.addEventListener("change", openFile);
  apply.addEventListener("click", applyText);
  saveFile.addEventListener("click", () => save("cells.txt", page.state().cells));
  saveStart.addEventListener("click", () => save("cells-start.txt", page.state().start));

  return {
    /** Allow Open file, or not, as while a run is going, and update Apply to grid. */
    setEnabled(enabled) {
      open.disabled = !enabled;
      updateApply();
    },
    /** Bring the box up to date with the grid, unless a run is going. */
    refresh() {
      if (page.editable() && outOfDate()) fillBox();
    },
  };
}
