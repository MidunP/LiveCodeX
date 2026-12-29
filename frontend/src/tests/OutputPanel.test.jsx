import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import OutputPanel from "../components/OutputPanel";

describe("OutputPanel", () => {
  it("renders Ready state initially", () => {
    render(<OutputPanel status="ready" result={null} />);
    expect(screen.getByTestId("execution-status-badge")).toHaveTextContent("Ready");
  });

  it("renders Accepted verdict with public & hidden test cases", () => {
    render(
      <OutputPanel
        status="accepted"
        lastMode="submit"
        result={{
          success: true,
          status: "accepted",
          passedTests: 2,
          totalTests: 2,
          executionTime: 18,
          memory: 4096,
          stdout: "",
          stderr: "",
          compileOutput: "",
          testResults: [
            {
              index: 0,
              isPublic: true,
              passed: true,
              input: "nums=[2,7], 9",
              expected: "[0,1]",
              actual: "[0,1]",
            },
            {
              index: 1,
              isPublic: false,
              passed: true,
              input: "Hidden test case",
              expected: "Hidden",
              actual: "Matched",
            },
          ],
        }}
      />
    );

    expect(screen.getByTestId("execution-status-badge")).toHaveTextContent("Accepted");
    expect(screen.getByText(/2 \/ 2 test cases passed/i)).toBeInTheDocument();
    expect(screen.getByText(/Hidden test case passed/i)).toBeInTheDocument();
  });

  it("renders Compilation Error and Service Unavailable clearly", () => {
    const { rerender } = render(
      <OutputPanel
        status="compilation_error"
        result={{
          success: false,
          status: "compilation_error",
          compileOutput: "Main.java:2: error: ';' expected",
          stderr: "",
          stdout: "",
          passedTests: 0,
          totalTests: 3,
          testResults: [],
        }}
      />
    );
    expect(screen.getByTestId("execution-status-badge")).toHaveTextContent("Compilation Error");
    expect(screen.getByText(/';' expected/)).toBeInTheDocument();

    rerender(
      <OutputPanel
        status="service_unavailable"
        result={{
          success: false,
          status: "service_unavailable",
          stderr: "Execution sandbox unreachable",
          compileOutput: "",
          stdout: "",
          passedTests: 0,
          totalTests: 0,
          testResults: [],
        }}
      />
    );
    expect(screen.getByTestId("execution-status-badge")).toHaveTextContent("Service Unavailable");
    expect(screen.getByText(/Execution sandbox unreachable/)).toBeInTheDocument();
  });

  it("allows editing custom stdin input", () => {
    const onCustomInputChange = vi.fn();
    render(
      <OutputPanel
        status="ready"
        result={null}
        customInput=""
        onCustomInputChange={onCustomInputChange}
      />
    );

    fireEvent.click(screen.getByRole("tab", { name: /Custom Input/i }));
    const textarea = screen.getByLabelText(/Custom standard input/i);
    fireEvent.change(textarea, { target: { value: "42\n" } });
    expect(onCustomInputChange).toHaveBeenCalledWith("42\n");
  });
});
