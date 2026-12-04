import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { StoredDataSummary } from "./StoredDataSummary";

vi.mock("../ClearDataButton", () => ({
  ClearDataButton: () => <button type="button">Clear data</button>,
}));

const renderSummary = (count: number | null, hasError = false) =>
  render(
    <StoredDataSummary count={count} hasError={hasError} onClear={vi.fn()}>
      <p>Empty message</p>
    </StoredDataSummary>,
  );

describe("StoredDataSummary", () => {
  it("shows a loading message until the count loads", () => {
    renderSummary(null);
    expect(screen.getByText(/loading/i)).toBeInTheDocument();
  });

  it("shows the response count and a clear button when data exists", () => {
    renderSummary(2);
    expect(screen.getByText(/2 responses/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /clear data/i })).toBeVisible();
    expect(screen.queryByText("Empty message")).not.toBeInTheDocument();
  });

  it("shows the empty message without a clear button when nothing is stored", () => {
    renderSummary(0);
    expect(screen.getByText(/no form responses/i)).toBeInTheDocument();
    expect(screen.getByText("Empty message")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /clear data/i }),
    ).not.toBeInTheDocument();
  });

  it("shows an error and a clear button when the data can't be read", () => {
    renderSummary(null, true);
    expect(screen.getByText(/couldn’t read the data/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /clear data/i })).toBeVisible();
  });
});
