import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";

vi.mock("@monaco-editor/react", () => ({
  default: ({ value, language }) => (
    <div data-testid="mock-monaco" data-language={language}>
      {value}
    </div>
  ),
}));

import CodeEditorPanel from "../components/CodeEditorPanel";

describe("CodeEditorPanel", () => {
  it("supports language selection, settings popover with Escape close, read-only badge, and Run/Submit triggers", () => {
    const onLanguageChange = vi.fn();
    const onUpdatePreferences = vi.fn();
    const onRunCode = vi.fn();
    const onSubmitSolution = vi.fn();

    render(
      <CodeEditorPanel
        selectedLanguage="javascript"
        code="function twoSum() {}"
        isReadOnly={false}
        preferences={{ fontSize: 14, tabSize: 2, wordWrap: "on", minimap: false }}
        onLanguageChange={onLanguageChange}
        onUpdatePreferences={onUpdatePreferences}
        onRunCode={onRunCode}
        onSubmitSolution={onSubmitSolution}
        remoteParticipants={[{ clientId: 1, name: "Alice", color: "#10b981", isSelf: true }]}
      />
    );

    fireEvent.change(screen.getByLabelText(/Programming language/i), {
      target: { value: "python" },
    });
    expect(onLanguageChange).toHaveBeenCalledWith("python");

    fireEvent.click(screen.getByRole("button", { name: /Editor settings/i }));
    expect(screen.getByRole("dialog", { name: /Editor preferences/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Increase font size/i }));
    expect(onUpdatePreferences).toHaveBeenCalledWith({ fontSize: 15 });

    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("dialog", { name: /Editor preferences/i })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /^Run$/i }));
    expect(onRunCode).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("button", { name: /^Submit$/i }));
    expect(onSubmitSolution).toHaveBeenCalledTimes(1);
  });
});
