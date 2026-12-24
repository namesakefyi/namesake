import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { FormStepContext } from "../FormContainer/FormStepContext";
import { FormTitleStep } from "./FormTitleStep";

// Test wrapper that provides FormStepContext
function TestWrapper({ children }: { children: ReactNode }) {
  return (
    <FormStepContext.Provider
      value={{
        onNext: vi.fn(),
        onBack: vi.fn(),
        formTitle: "Test Form",
        formDescription: "Test Description",
        currentStepIndex: 0, // Title step
        totalSteps: 5, // 5 actual steps
        phase: "title" as const,
        onSubmit: vi.fn(),
        onEditStep: vi.fn(),
        submitError: null,
      }}
    >
      {children}
    </FormStepContext.Provider>
  );
}

describe("FormTitleStep", () => {
  const formTitleStep = {
    title: "Test Form",
    pdfs: [],
    totalSteps: 5,
    onStart: vi.fn(),
    onDownloadBlank: vi.fn().mockResolvedValue(undefined),
    updatedAt: "2025-01-01",
  };

  it("renders title", () => {
    render(<FormTitleStep {...formTitleStep} />, { wrapper: TestWrapper });

    const titleElement = screen.getByText("Test Form");
    expect(titleElement).toBeInTheDocument();
    expect(titleElement).toHaveClass("form-title-step-heading");
  });

  it("renders Start button", () => {
    render(<FormTitleStep {...formTitleStep} />, { wrapper: TestWrapper });

    const startButton = screen.getByRole("button", { name: /start/i });
    expect(startButton).toBeInTheDocument();
  });

  it("calls onStart when Start button is clicked", async () => {
    const user = userEvent.setup();
    const onStart = vi.fn();

    render(<FormTitleStep {...formTitleStep} onStart={onStart} />, {
      wrapper: TestWrapper,
    });

    const startButton = screen.getByRole("button", { name: /start/i });
    await user.click(startButton);

    expect(onStart).toHaveBeenCalledTimes(1);
  });

  it("renders time estimate when totalSteps is provided", () => {
    render(<FormTitleStep {...formTitleStep} />, { wrapper: TestWrapper });

    const timeEstimateElement = screen.getByText(/\d+–\d+ minutes/);
    expect(timeEstimateElement).toBeInTheDocument();
  });

  it("does not render children when not provided", () => {
    render(<FormTitleStep {...formTitleStep} />, { wrapper: TestWrapper });

    const contentDiv = document.querySelector(".form-title-step-content");
    expect(contentDiv).toBeNull();
  });

  it("renders PDF titles in the list", () => {
    render(
      <FormTitleStep
        {...formTitleStep}
        pdfs={[
          {
            title: "Petition for Name Change",
            file: "test-1.pdf",
          },
          {
            title: "Civil Cover Sheet",
            file: "test-2.pdf",
          },
        ]}
      />,
      { wrapper: TestWrapper },
    );

    expect(screen.getByText("Petition for Name Change")).toBeInTheDocument();
    expect(screen.getByText("Civil Cover Sheet")).toBeInTheDocument();
  });

  it("appends the PDF code in parentheses when provided", () => {
    render(
      <FormTitleStep
        {...formTitleStep}
        pdfs={[
          {
            title: "Petition",
            code: "CJD 400",
            file: "test-1.pdf",
          },
        ]}
      />,
      { wrapper: TestWrapper },
    );

    expect(screen.getByText("Petition (CJD 400)")).toBeInTheDocument();
  });

  it("marks optional PDFs", () => {
    render(
      <FormTitleStep
        {...formTitleStep}
        pdfs={[
          { title: "Petition", file: "test-1.pdf" },
          { title: "Fee Waiver", file: "test-2.pdf", isOptional: true },
        ]}
      />,
      { wrapper: TestWrapper },
    );

    expect(
      screen.getByRole("link", { name: "Petition" }).closest("li"),
    ).toHaveTextContent(/^Petition$/);
    expect(
      screen.getByRole("link", { name: "Fee Waiver" }).closest("li"),
    ).toHaveTextContent("Fee Waiver (Optional)");
  });

  it("renders a download all button when PDFs are present", () => {
    render(
      <FormTitleStep
        {...formTitleStep}
        pdfs={[{ title: "Petition", file: "test-1.pdf" }]}
      />,
      { wrapper: TestWrapper },
    );

    expect(
      screen.getByRole("button", { name: /download all, blank/i }),
    ).toBeInTheDocument();
  });

  it("does not render a download all button when no PDFs are present", () => {
    render(<FormTitleStep {...formTitleStep} pdfs={[]} />, {
      wrapper: TestWrapper,
    });

    expect(
      screen.queryByRole("button", { name: /download all, blank/i }),
    ).not.toBeInTheDocument();
  });

  it("calls onDownloadBlank when the download all button is clicked", async () => {
    const user = userEvent.setup();
    const onDownloadBlank = vi.fn().mockResolvedValue(undefined);

    render(
      <FormTitleStep
        {...formTitleStep}
        onDownloadBlank={onDownloadBlank}
        pdfs={[{ title: "Petition", file: "test-1.pdf" }]}
      />,
      { wrapper: TestWrapper },
    );

    const downloadButton = screen.getByRole("button", {
      name: /download all, blank/i,
    });
    await user.click(downloadButton);

    expect(onDownloadBlank).toHaveBeenCalledTimes(1);
  });

  it("disables the download all button while downloading", async () => {
    const user = userEvent.setup();
    let resolveDownload: () => void = () => {};
    const onDownloadBlank = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          resolveDownload = resolve;
        }),
    );

    render(
      <FormTitleStep
        {...formTitleStep}
        onDownloadBlank={onDownloadBlank}
        pdfs={[{ title: "Petition", file: "test-1.pdf" }]}
      />,
      { wrapper: TestWrapper },
    );

    const downloadButton = screen.getByRole("button", {
      name: /download all, blank/i,
    });
    await user.click(downloadButton);

    expect(downloadButton).toBeDisabled();

    const startButton = screen.getByRole("button", { name: /start/i });
    expect(startButton).toBeDisabled();

    resolveDownload();
  });

  it("shows an inline error and re-enables the buttons when onDownloadBlank rejects", async () => {
    const user = userEvent.setup();
    const consoleErrorSpy = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    const error = new Error("Download failed");
    const onDownloadBlank = vi.fn().mockRejectedValue(error);

    render(
      <FormTitleStep
        {...formTitleStep}
        onDownloadBlank={onDownloadBlank}
        pdfs={[{ title: "Petition", file: "test-1.pdf" }]}
      />,
      { wrapper: TestWrapper },
    );

    const downloadButton = screen.getByRole("button", {
      name: /download all, blank/i,
    });
    await user.click(downloadButton);

    expect(consoleErrorSpy).toHaveBeenCalledWith(
      "Form download failed:",
      error,
    );
    expect(screen.getByText(/download failed/i)).toBeInTheDocument();
    expect(downloadButton).not.toBeDisabled();
    expect(screen.getByRole("button", { name: /start/i })).not.toBeDisabled();

    consoleErrorSpy.mockRestore();
  });
});
