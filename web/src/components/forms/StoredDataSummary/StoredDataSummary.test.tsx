import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { StoredDataSummary } from "./StoredDataSummary";

describe("StoredDataSummary", () => {
  it("shows the response count when data exists", () => {
    render(<StoredDataSummary count={2} />);
    expect(screen.getByText(/2 responses/i)).toBeInTheDocument();
  });

  it("shows a single response without pluralizing", () => {
    render(<StoredDataSummary count={1} />);
    expect(screen.getByText(/1 response$/i)).toBeInTheDocument();
  });

  it("shows that nothing is stored when there is no data", () => {
    render(<StoredDataSummary count={0} />);
    expect(screen.getByText(/no form responses/i)).toBeInTheDocument();
  });
});
