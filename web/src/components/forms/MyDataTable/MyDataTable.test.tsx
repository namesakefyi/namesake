import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { Step } from "#constants/forms";
import { q } from "#lib/forms/questions";
import { MyDataTable } from "./MyDataTable";

vi.mock("#db/database", () => ({
  clearAllFields: vi.fn().mockResolvedValue(undefined),
  getAllFields: vi.fn().mockResolvedValue([
    { field: "unknownField", value: "Leftover" },
    { field: "phoneNumber", value: "(617) 555-0100" },
    { field: "oldFirstName", value: "Sylvia" },
    { field: "email", value: "sylvia@example.com" },
  ]),
}));

const nameStep: Step = {
  id: "legal-name",
  title: "Legal Name",
  questions: [
    q.shortText("oldFirstName", {
      label: "First name",
      reviewLabel: "Old first name",
    }),
  ],
};

const contactStep: Step = {
  id: "contact",
  title: "Contact",
  questions: [q.phone("phoneNumber"), q.email("email")],
};

const forms: Record<string, { title: string; steps: Step[] }> = {
  first: { title: "Court Order", steps: [nameStep, contactStep] },
  second: { title: "Passport", steps: [nameStep] },
};

vi.mock("#lib/forms/loadForm", () => ({
  formIds: ["first", "second"],
  loadFormDefinition: vi.fn((formId: string) =>
    Promise.resolve({ title: forms[formId].title }),
  ),
  loadFormSteps: vi.fn((formId: string) =>
    Promise.resolve(forms[formId].steps),
  ),
}));

const getSection = (name: string) => {
  const heading = screen.getByRole("heading", { name });
  return within(heading.closest("section") as HTMLElement);
};

describe("MyDataTable", () => {
  it("groups answers by the forms that use them", async () => {
    render(<MyDataTable />);

    await screen.findByRole("heading", { name: "Common answers" });

    const shared = getSection("Common answers");
    expect(shared.getByRole("rowheader")).toHaveTextContent("Old first name");
    expect(shared.getByRole("cell")).toHaveTextContent("Sylvia");

    const courtOrder = getSection("Court Order");
    const rowHeaders = courtOrder.getAllByRole("rowheader");
    expect(rowHeaders[0]).toHaveTextContent("Phone number");
    expect(courtOrder.getAllByRole("cell")[0]).toHaveTextContent(
      "(617) 555-0100",
    );
    expect(rowHeaders).toHaveLength(2);

    expect(screen.getByRole("link", { name: "Court Order" })).toHaveAttribute(
      "href",
      "/forms/first",
    );
    expect(
      screen.queryByRole("link", { name: "Common answers" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: "Passport" }),
    ).not.toBeInTheDocument();

    const other = getSection("Other answers");
    expect(other.getByRole("rowheader")).toHaveTextContent("unknownField");
    expect(other.getByRole("cell")).toHaveTextContent("Leftover");
  });

  it("empties the list after clearing all data", async () => {
    const user = userEvent.setup();
    render(<MyDataTable />);

    await user.click(
      await screen.findByRole("button", { name: /clear data/i }),
    );
    await user.click(screen.getByRole("button", { name: /clear all data/i }));

    await waitFor(() => {
      expect(screen.queryAllByRole("table")).toHaveLength(0);
    });
    expect(screen.getByText(/no form responses/i)).toBeInTheDocument();
    expect(screen.getByText(/as you fill out forms/i)).toBeInTheDocument();
    expect(screen.queryByText(/public computer/i)).not.toBeInTheDocument();
  });
});
