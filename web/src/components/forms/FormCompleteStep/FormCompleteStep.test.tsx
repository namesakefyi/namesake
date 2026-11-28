import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  FormCompleteStep,
  type FormCompleteStepProps,
} from "./FormCompleteStep";

vi.mock("#db/database", () => ({
  clearFormProgress: vi.fn().mockResolvedValue(undefined),
  countFields: vi.fn().mockResolvedValue(0),
}));

vi.mock("../ClearDataButton", () => ({
  ClearDataButton: ({ onClear }: { onClear: () => void }) => (
    <button type="button" data-testid="clear-data-button" onClick={onClear}>
      Clear data
    </button>
  ),
}));

vi.mock("../StoredDataSummary", () => ({
  StoredDataSummary: () => <div data-testid="stored-data-summary" />,
}));

vi.mock("../FormFeedback/FormFeedback", () => ({
  FormFeedback: () => <div data-testid="form-feedback" />,
}));

describe("FormCompleteStep", () => {
  const defaultProps: FormCompleteStepProps = {
    title: "Massachusetts Court Order",
    formId: "ma/court-order",
    onRedownload: vi.fn(),
  };

  describe("rendering", () => {
    it("renders the completion heading", () => {
      render(<FormCompleteStep {...defaultProps} />);
      expect(
        screen.getByRole("heading", { name: "Form complete!" }),
      ).toBeInTheDocument();
    });

    it("renders the form title in the description", () => {
      render(<FormCompleteStep {...defaultProps} />);
      expect(screen.getByText(/Massachusetts Court Order/)).toBeInTheDocument();
    });

    it("renders a redownload button", () => {
      render(<FormCompleteStep {...defaultProps} />);
      expect(
        screen.getByRole("button", { name: /redownload/i }),
      ).toBeInTheDocument();
    });

    it("renders a restart button", () => {
      render(<FormCompleteStep {...defaultProps} />);
      expect(
        screen.getByRole("button", { name: /restart/i }),
      ).toBeInTheDocument();
    });

    it("renders the stored data summary without a clear button when empty", async () => {
      render(<FormCompleteStep {...defaultProps} />);
      expect(
        await screen.findByTestId("stored-data-summary"),
      ).toBeInTheDocument();
      expect(screen.queryByTestId("clear-data-button")).not.toBeInTheDocument();
      expect(screen.getByText(/public computer/i)).toBeInTheDocument();
    });

    it("renders the clear data button when data exists", async () => {
      const { countFields } = await import("#db/database");
      vi.mocked(countFields).mockResolvedValueOnce(1);
      render(<FormCompleteStep {...defaultProps} />);
      expect(
        await screen.findByTestId("clear-data-button"),
      ).toBeInTheDocument();
      expect(screen.queryByText(/public computer/i)).not.toBeInTheDocument();
    });

    it("shows the empty state after data is cleared", async () => {
      const user = userEvent.setup();
      const { countFields } = await import("#db/database");
      vi.mocked(countFields).mockResolvedValueOnce(1);
      render(<FormCompleteStep {...defaultProps} />);

      await user.click(await screen.findByTestId("clear-data-button"));

      expect(screen.queryByTestId("clear-data-button")).not.toBeInTheDocument();
      expect(screen.getByText(/public computer/i)).toBeInTheDocument();
    });

    it("shows a loading message while the response count loads", () => {
      render(<FormCompleteStep {...defaultProps} />);
      expect(screen.getByText(/loading/i)).toBeInTheDocument();
    });

    it("shows an error and the clear button when the response count fails to load", async () => {
      const consoleError = vi
        .spyOn(console, "error")
        .mockImplementation(() => {});
      const { countFields } = await import("#db/database");
      vi.mocked(countFields).mockRejectedValueOnce(new Error("IDB failed"));
      render(<FormCompleteStep {...defaultProps} />);

      expect(
        await screen.findByText(/couldn’t check the data/i),
      ).toBeInTheDocument();
      expect(screen.getByTestId("clear-data-button")).toBeInTheDocument();
      expect(
        screen.queryByTestId("stored-data-summary"),
      ).not.toBeInTheDocument();
      expect(consoleError).toHaveBeenCalled();
      consoleError.mockRestore();
    });

    it("renders the form feedback", () => {
      render(<FormCompleteStep {...defaultProps} />);
      expect(screen.getByTestId("form-feedback")).toBeInTheDocument();
    });
  });

  describe("body color", () => {
    beforeEach(() => {
      document.body.dataset.color = "white";
    });

    afterEach(() => {
      delete document.body.dataset.color;
    });

    it("sets body data-color to green on mount", () => {
      render(<FormCompleteStep {...defaultProps} />);
      expect(document.body.dataset.color).toBe("green");
    });

    it("restores the previous body data-color on unmount", () => {
      const { unmount } = render(<FormCompleteStep {...defaultProps} />);
      unmount();
      expect(document.body.dataset.color).toBe("white");
    });

    it("leaves body data-color unchanged when inline", () => {
      render(<FormCompleteStep {...defaultProps} inline />);
      expect(document.body.dataset.color).toBe("white");
    });
  });

  describe("redownload", () => {
    it("calls onRedownload when the redownload button is submitted", async () => {
      const user = userEvent.setup();
      const onRedownload = vi.fn();
      render(
        <FormCompleteStep {...defaultProps} onRedownload={onRedownload} />,
      );

      await user.click(screen.getByRole("button", { name: /redownload/i }));

      expect(onRedownload).toHaveBeenCalledOnce();
    });

    it("disables the redownload button while downloading", async () => {
      const user = userEvent.setup();
      let resolveDownload!: () => void;
      const onRedownload = vi.fn(
        () =>
          new Promise<void>((resolve) => {
            resolveDownload = resolve;
          }),
      );

      render(
        <FormCompleteStep {...defaultProps} onRedownload={onRedownload} />,
      );
      await user.click(screen.getByRole("button", { name: /redownload/i }));

      expect(
        screen.getByRole("button", { name: /redownload/i }),
      ).toBeDisabled();

      resolveDownload();
      await waitFor(() =>
        expect(
          screen.getByRole("button", { name: /redownload/i }),
        ).not.toBeDisabled(),
      );
    });
  });

  describe("redownload error handling", () => {
    it("logs the error and re-enables the button if onRedownload throws", async () => {
      const user = userEvent.setup();
      const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
      const error = new Error("Download failed");
      const onRedownload = vi.fn().mockRejectedValueOnce(error);

      render(
        <FormCompleteStep {...defaultProps} onRedownload={onRedownload} />,
      );
      await user.click(screen.getByRole("button", { name: /redownload/i }));

      await waitFor(() => {
        expect(errorSpy).toHaveBeenCalledWith("Re-download failed:", error);
        expect(
          screen.getByRole("button", { name: /redownload/i }),
        ).not.toBeDisabled();
      });

      errorSpy.mockRestore();
    });
  });

  describe("restart", () => {
    it("clears form progress and reloads the page", async () => {
      const user = userEvent.setup();
      const reloadSpy = vi.fn();
      vi.stubGlobal("location", { reload: reloadSpy });

      const { clearFormProgress } = await import("#db/database");

      render(<FormCompleteStep {...defaultProps} />);
      await user.click(screen.getByRole("button", { name: /restart/i }));

      await waitFor(() => {
        expect(clearFormProgress).toHaveBeenCalledWith("ma/court-order");
        expect(reloadSpy).toHaveBeenCalled();
      });
    });
  });
});
