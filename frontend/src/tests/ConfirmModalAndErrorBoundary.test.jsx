import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import ConfirmModal from "../components/common/ConfirmModal";
import ErrorBoundary from "../components/common/ErrorBoundary";

function Boom() {
  throw new Error("Simulated crash");
}

describe("ConfirmModal & ErrorBoundary", () => {
  it("closes ConfirmModal on Escape key and invokes onConfirm on button click", () => {
    const onCancel = vi.fn();
    const onConfirm = vi.fn();

    render(
      <ConfirmModal
        isOpen
        title="Reset shared code?"
        description="This replaces code for all participants."
        confirmLabel="Reset"
        onCancel={onCancel}
        onConfirm={onConfirm}
      />
    );

    expect(screen.getByRole("dialog")).toBeInTheDocument();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(onCancel).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("button", { name: "Reset" }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it("ErrorBoundary catches render errors and displays accessible recovery alert", () => {
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const onReset = vi.fn();

    render(
      <ErrorBoundary onReset={onReset}>
        <Boom />
      </ErrorBoundary>
    );

    expect(screen.getByRole("alert")).toBeInTheDocument();
    expect(screen.getByText(/Simulated crash/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Reload Application/i }));
    expect(onReset).toHaveBeenCalledTimes(1);

    consoleSpy.mockRestore();
  });
});
