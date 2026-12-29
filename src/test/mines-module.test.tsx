import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { MinesModule } from "@/components/predictorwin/engine/mines-module";
import { TimezoneProvider } from "@/components/predictorwin/timezone-provider";
import { getGame } from "@/lib/engine/games";

vi.mock("@tanstack/react-start", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@tanstack/react-start")>();
  return { ...actual, useServerFn: () => async () => ({ available: false, reason: "test" }) };
});

vi.mock("@/lib/engine/timing", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/engine/timing")>();
  return { ...actual, waitForAnalysisDuration: vi.fn().mockResolvedValue(undefined) };
});

vi.mock("@/hooks/use-game-data", () => ({
  useGameData: () => ({
    loading: false,
    error: null,
    retry: vi.fn(),
    recordRun: vi.fn().mockResolvedValue(undefined),
    runs: [],
  }),
}));

describe("Mines interactive 5x5 selector", () => {
  const game = getGame("mines")!;

  function mount() {
    return render(
      <TimezoneProvider userId={null}>
        <MinesModule game={game} />
      </TimezoneProvider>,
    );
  }

  it("renders 25 visible, numbered and accessible selection buttons", () => {
    mount();
    const grid = screen.getByTestId("mines-selection-grid");
    const cells = within(grid).getAllByRole("button");
    expect(cells).toHaveLength(25);
    expect(cells[0]!).toHaveTextContent("1");
    expect(cells[24]!).toHaveTextContent("25");
    expect(cells.every((cell) => cell.getAttribute("aria-pressed") === "false")).toBe(true);
  });

  it("selects and deselects a cell and respects the selected-count limit", () => {
    mount();
    const grid = screen.getByTestId("mines-selection-grid");
    const cells = within(grid).getAllByRole("button");
    fireEvent.click(cells[4]!);
    expect(cells[4]!).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText("1 / 1 choisie(s)")).toBeInTheDocument();
    expect(cells[0]!).toBeDisabled();
    fireEvent.click(cells[4]!);
    expect(cells[4]!).toHaveAttribute("aria-pressed", "false");
    expect(cells[0]!).toBeEnabled();
  });

  it("shows the separate result grid after the required selection", async () => {
    mount();
    const selection = screen.getByTestId("mines-selection-grid");
    fireEvent.click(within(selection).getAllByRole("button")[12]!);
    fireEvent.click(screen.getByRole("button", { name: /lancer l’analyse/i }));
    const result = await screen.findByTestId("mines-result-grid");
    expect(within(result).getAllByText(/\d+/)).toHaveLength(25);
    expect(result.querySelectorAll(".is-proposed")).toHaveLength(0);
    expect(screen.queryByText("SIMULATION déterministe")).not.toBeInTheDocument();
    expect(screen.getByText(/Probabilité théorique/)).toBeInTheDocument();
    expect(screen.queryByText("Historique des analyses")).not.toBeInTheDocument();
  });

  it("updates the maximum selectable picks to the number of remaining safe cells", () => {
    mount();
    const mineInput = screen.getByRole("spinbutton", { name: "Nombre de mines" });
    fireEvent.change(mineInput, { target: { value: "7" } });
    const grid = screen.getByTestId("mines-selection-grid");
    const pickInput = screen.getByRole("spinbutton", { name: "Nombre de cases à évaluer" });
    expect(within(grid).getAllByRole("button")).toHaveLength(25);
    expect(pickInput).toHaveAttribute("max", "18");
    expect(screen.getByText("0 / 1 choisie(s)")).toBeInTheDocument();
  });

  it("supports the full 1-to-24 mine range and clamps the safe-cell count", () => {
    mount();
    const mineInput = screen.getByRole("spinbutton", { name: "Nombre de mines" });
    fireEvent.change(mineInput, { target: { value: "24" } });
    expect(mineInput).toHaveAttribute("max", "24");
    expect(screen.getByText("0 / 1 choisie(s)")).toBeInTheDocument();
    expect(screen.getByRole("spinbutton", { name: "Nombre de cases à évaluer" })).toHaveAttribute("max", "1");
  });

  it.each([
    { mines: 1, picks: 1 },
    { mines: 1, picks: 5 },
    { mines: 7, picks: 18 },
    { mines: 12, picks: 10 },
    { mines: 24, picks: 1 },
  ])("completes the selection and result flow for $mines mines and $picks picks", async ({ mines, picks }) => {
    mount();
    const mineInput = screen.getByRole("spinbutton", { name: "Nombre de mines" });
    const pickInput = screen.getByRole("spinbutton", { name: "Nombre de cases à évaluer" });
    fireEvent.change(mineInput, { target: { value: String(mines) } });
    fireEvent.change(pickInput, { target: { value: String(picks) } });

    const grid = screen.getByTestId("mines-selection-grid");
    const cells = within(grid).getAllByRole("button");
    for (let index = 0; index < picks; index += 1) fireEvent.click(cells[index]!);

    expect(screen.getByText(`${picks} / ${picks} choisie(s)`)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /lancer l’analyse/i }));
    expect(await screen.findByTestId("mines-result-grid")).toBeInTheDocument();
    expect(screen.getByText(/Probabilité théorique/)).toBeInTheDocument();
    expect(await screen.findByText("Enregistré")).toBeInTheDocument();
  });
});
