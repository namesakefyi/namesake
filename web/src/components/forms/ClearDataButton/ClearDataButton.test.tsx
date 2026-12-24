import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { clearAllData } from "#db/database";
import { ClearDataButton } from "./ClearDataButton";

vi.mock("#db/database", () => ({
  clearAllData: vi.fn().mockResolvedValue(undefined),
}));

const openDialog = async () => {
  const user = userEvent.setup();
  await user.click(screen.getByRole("button", { name: /clear data/i }));
  return user;
};

describe("ClearDataButton", () => {
  it("opens a confirmation dialog with the response count", async () => {
    render(<ClearDataButton count={2} />);
    await openDialog();

    expect(
      screen.getByRole("heading", { name: /clear data/i }),
    ).toBeInTheDocument();
    expect(screen.getByText(/permanently delete all/i)).toBeInTheDocument();
    expect(screen.getByText(/2 form responses/i)).toBeInTheDocument();
  });

  it("closes the dialog when cancel is clicked", async () => {
    render(<ClearDataButton count={2} />);
    const user = await openDialog();

    await user.click(screen.getByRole("button", { name: /cancel/i }));

    expect(
      screen.queryByRole("heading", { name: /clear data/i }),
    ).not.toBeInTheDocument();
  });

  it("shows an error and keeps the dialog open when clearing fails", async () => {
    vi.mocked(clearAllData).mockRejectedValueOnce(new Error("IDB failed"));
    const onClear = vi.fn();
    render(<ClearDataButton count={2} onClear={onClear} />);
    const user = await openDialog();

    await user.click(screen.getByRole("button", { name: /clear all data/i }));

    expect(
      await screen.findByText(/failed to delete form data/i),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: /clear data/i }),
    ).toBeInTheDocument();
    expect(onClear).not.toHaveBeenCalled();
  });

  it("clears all fields and calls onClear", async () => {
    const onClear = vi.fn();
    render(<ClearDataButton count={2} onClear={onClear} />);
    const user = await openDialog();

    await user.click(screen.getByRole("button", { name: /clear all data/i }));

    expect(clearAllData).toHaveBeenCalled();
    await waitFor(() => {
      expect(onClear).toHaveBeenCalled();
    });
  });

  it("clears the error when the dialog is reopened", async () => {
    vi.mocked(clearAllData).mockRejectedValueOnce(new Error("IDB failed"));
    render(<ClearDataButton count={2} />);
    const user = await openDialog();

    await user.click(screen.getByRole("button", { name: /clear all data/i }));
    await screen.findByText(/failed to delete form data/i);
    await user.click(screen.getByRole("button", { name: /cancel/i }));
    await user.click(screen.getByRole("button", { name: /clear data/i }));

    expect(
      screen.queryByText(/failed to delete form data/i),
    ).not.toBeInTheDocument();
  });

  it("describes all data when the count is unknown", async () => {
    render(<ClearDataButton />);
    await openDialog();

    expect(
      screen.getByText(/all form responses and progress/i),
    ).toBeInTheDocument();
  });
});
