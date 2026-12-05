sap.ui.define([], function () {
  "use strict";

  /**
   * Sizing scenarios shared by the CellGrid and BasicCellGrid playgrounds. Each
   * is a merge-patch over the playground model: track distribution
   * (`cellWidth` / `cellHeight`), container size (`width` / `height`), and
   * `columns` / `rows` where it changes the picture.
   */
  const sizingScenarios = {
    fluid: {
      columns: 4,
      rows: 3,
      cellWidth: "1fr",
      cellHeight: "5rem",
      width: "",
      height: ""
    },
    pegboard: {
      columns: 4,
      rows: 3,
      cellWidth: "8rem",
      cellHeight: "5rem",
      width: "",
      height: ""
    },
    fluidInFixed: {
      columns: 4,
      rows: 3,
      cellWidth: "1fr",
      cellHeight: "1fr",
      width: "40rem",
      height: "15rem"
    },
    fixedInFixed: {
      columns: 4,
      rows: 3,
      cellWidth: "8rem",
      cellHeight: "5rem",
      width: "40rem",
      height: "15rem"
    },
    // The tracks shrink to fit (the grid wraps them in minmax(0, ...)), and the
    // layout keeps its own columns and rows.
    narrowBox: {
      cellWidth: "10rem",
      cellHeight: "5rem",
      width: "20rem",
      height: ""
    },
    autoCells: {
      columns: 4,
      rows: 3,
      cellWidth: "auto",
      cellHeight: "auto",
      width: "",
      height: ""
    },
    largeGrid: {
      columns: 10,
      rows: 10,
      cellWidth: "3rem",
      cellHeight: "3rem",
      width: "",
      height: ""
    }
  };
  return sizingScenarios;
});
//# sourceMappingURL=sizingScenarios-dbg.js.map
