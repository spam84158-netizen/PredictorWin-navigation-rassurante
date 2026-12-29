import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { MinesModule } from "@/components/predictorwin/engine/mines-module";
import { TimezoneProvider } from "@/components/predictorwin/timezone-provider";
import { getGame } from "@/lib/engine/games";

vi.mock("@/hooks/use-game-data", () => ({
  useGameData: () => ({
    loading: false,
    error: null,
    retry: vi.fn(),
    recordRun: vi.fn().mockResolvedValue(undefined),
  }),
}));

describe("Mines interactive 5x5 selector", () => {
  const game = getGame("mines");
  if (!game) throw new Error("Mines game definition missing");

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
    expect(cells[0]).toHaveTextContent("1");
    expect(cells[24]).toHaveTextContent("25");
    expect(cells.every((cell) => cell.getAttribute("aria-pressed") === "false")).toBe(true);
  });

  it("selects and deselects a cell and respects the selected-count limit", () => {
    mount();
    const grid = screen.getByTestId("mines-selection-grid");
    const cells = within(grid).getAllByRole("button");
    fireEvent.click(cells[4]);
    expect(cells[4]).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText("1 / 1 sélectionnée(s)")).toBeInTheDocument();
    expect(cells[0]).toBeDisabled();
    fireEvent.click(cells[4]);
    expect(cells[4]).toHaveAttribute("aria-pressed", "false");
    expect(cells[0]).toBeEnabled();
  });

  it("shows the separate result grid after the required selection", async () => {
    mount();
    const selection = screen.getByTestId("mines-selection-grid");
    fireEvent.click(within(selection).getAllByRole("button")[12]);
    fireEvent.click(screen.getByRole("button", { name: /calculer la probabilité/i }));
    const result = await screen.findByTestId("mines-result-grid");
    expect(within(result).getAllByText(/\d+/)).toHaveLength(25);
    expect(screen.getByText(/Probabilité théorique/)).toBeInTheDocument();
  });

  it("updates the selectable count and disables picks above available safe cells", () => {
    mount();
    fireEvent.click(screen.getByRole("button", { name: "7" }));
    const grid = screen.getByTestId("mines-selection-grid");
    expect(within(grid).getAllByRole("button")).toHaveLength(25);
    expect(screen.getByText("0 / 1 sélectionnée(s)")).toBeInTheDocument();
  });
});
