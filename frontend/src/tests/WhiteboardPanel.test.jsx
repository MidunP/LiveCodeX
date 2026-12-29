import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import WhiteboardPanel from "../components/WhiteboardPanel";

describe("WhiteboardPanel", () => {
  it("renders drawing tools, allows switching tools and triggering undo/clear when strokes exist", () => {
    const onUndoStroke = vi.fn();
    const onRequestClear = vi.fn();

    render(
      <WhiteboardPanel
        strokes={[
          {
            id: "s1",
            tool: "rect",
            color: "#22c55e",
            width: 2,
            points: [
              [10, 10],
              [120, 80],
            ],
          },
        ]}
        onUndoStroke={onUndoStroke}
        onRequestClear={onRequestClear}
      />
    );

    expect(screen.getByLabelText(/Collaborative system design whiteboard/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Box" }));
    fireEvent.click(screen.getByRole("button", { name: "Arrow" }));
    fireEvent.click(screen.getByRole("button", { name: /Color Sky/i }));

    fireEvent.click(screen.getByRole("button", { name: /Undo stroke/i }));
    expect(onUndoStroke).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("button", { name: /Clear whiteboard/i }));
    expect(onRequestClear).toHaveBeenCalledTimes(1);
  });

  it("displays read-only badge and disables editing controls when session is read-only", () => {
    render(<WhiteboardPanel strokes={[]} isReadOnly />);

    expect(screen.getByText(/Read-only/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Pen" })).toBeDisabled();
    expect(screen.queryByRole("button", { name: /Clear whiteboard/i })).not.toBeInTheDocument();
  });
});
