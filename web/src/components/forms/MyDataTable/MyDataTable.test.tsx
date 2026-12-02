import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { Step } from "#constants/forms";
import { getAllFields } from "#db/database";
import { loadFormSteps } from "#lib/forms/loadForm";
import { q } from "#lib/forms/questions";
import { MyDataTable } from "./MyDataTable";

vi.mock("#db/database", () => ({
  clearAllData: vi.fn().mockResolvedValue(undefined),
  getAllFields: vi.fn().mockResolvedValue([
    { field: "unknownField", value: "Leftover" },
    { field: "phoneNumber", value: "(617) 555-0100" },
    { field: "oldFirstName", value: "Sylvia" },
    { field: "email", value: "sylvia@example.com" },
    { field: "newFirstName", value: "" },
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
    q.shortText("newFirstName", { label: "New first name" }),
    q.shortText("middleName", { label: "Middle name" }),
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
    expect(shared.getByRole("term")).toHaveTextContent("Old first name:");
    expect(shared.getByRole("definition")).toHaveTextContent("Sylvia");

    const courtOrder = getSection("Court Order");
    const terms = courtOrder.getAllByRole("term");
    expect(terms[0]).toHaveTextContent("Phone number:");
    expect(courtOrder.getAllByRole("definition")[0]).toHaveTextContent(
      "(617) 555-0100",
    );
    expect(terms).toHaveLength(2);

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
    expect(other.getByRole("term")).toHaveTextContent("unknownField:");
    expect(other.getByRole("definition")).toHaveTextContent("Leftover");

    expect(screen.getByText("4 responses")).toBeInTheDocument();
  });

  it("keeps related shared fields together instead of in discovery order", async () => {
    vi.mocked(getAllFields).mockResolvedValueOnce([
      { field: "oldFirstName", value: "Sylvia" },
      { field: "residenceStreetAddress", value: "1 Main St" },
      { field: "residenceStreetAddress2", value: "Apt 2" },
      { field: "residenceCity", value: "Boston" },
      { field: "newFirstName", value: "Sylvie" },
      { field: "mailingStreetAddress", value: "PO Box 1" },
      { field: "mailingStreetAddress2", value: "Suite 3" },
      { field: "mailingCity", value: "Worcester" },
    ] as never);

    const addressStep: Step = {
      id: "address",
      title: "Address",
      questions: [
        q.address("residence", { address2: true }),
        q.address("mailing", { address2: true }),
      ],
    };
    const scatteredNameStep: Step = {
      id: "legal-name",
      title: "Legal Name",
      questions: [
        q.shortText("oldFirstName", { label: "Old first name" }),
        q.shortText("newFirstName", { label: "New first name" }),
      ],
    };
    const originalFirst = forms.first;
    const originalSecond = forms.second;
    forms.first = {
      title: "Court Order",
      steps: [scatteredNameStep, addressStep],
    };
    forms.second = {
      title: "Passport",
      steps: [scatteredNameStep, addressStep],
    };

    try {
      render(<MyDataTable />);

      await screen.findByRole("heading", { name: "Common answers" });
      const shared = getSection("Common answers");
      const labels = shared
        .getAllByRole("term")
        .map((term) => term.textContent?.replace(/[:?]\s*$/, ""));

      expect(labels).toEqual([
        "New first name",
        "Old first name",
        "Residence street address",
        "Apartment, suite, unit, etc.",
        "Residence city",
        "Mailing street address",
        "Apartment, suite, unit, etc.",
        "Mailing city",
      ]);
    } finally {
      forms.first = originalFirst;
      forms.second = originalSecond;
    }
  });

  it("empties the list after clearing all data", async () => {
    const user = userEvent.setup();
    render(<MyDataTable />);

    await user.click(
      await screen.findByRole("button", { name: /clear data/i }),
    );
    await user.click(screen.getByRole("button", { name: /clear all data/i }));

    await waitFor(() => {
      expect(screen.queryAllByRole("term")).toHaveLength(0);
    });
    expect(screen.getByText(/no form responses/i)).toBeInTheDocument();
    expect(screen.getByText(/as you fill out forms/i)).toBeInTheDocument();
    expect(screen.queryByText(/public computer/i)).not.toBeInTheDocument();
  });

  it("shows the empty state when nothing is stored", async () => {
    vi.mocked(getAllFields).mockResolvedValueOnce([]);
    render(<MyDataTable />);

    expect(await screen.findByText(/no form responses/i)).toBeInTheDocument();
    expect(screen.getByText(/as you fill out forms/i)).toBeInTheDocument();
    expect(screen.queryAllByRole("heading", { level: 2 })).toHaveLength(0);
  });

  it("formats answers that no form defines", async () => {
    vi.mocked(getAllFields).mockResolvedValueOnce(
      [
        { field: "leftoverList", value: ["a", "", "b"] },
        { field: "leftoverFlag", value: true },
        { field: "leftoverNull", value: null },
      ].map((record) => ({ ...record, createdAt: 0, updatedAt: 0 })),
    );
    render(<MyDataTable />);

    const other = await screen.findByRole("heading", { name: "Other answers" });
    const definitions = within(
      other.closest("section") as HTMLElement,
    ).getAllByRole("definition");
    expect(definitions.map((definition) => definition.textContent)).toEqual([
      "a, b",
      "Yes",
    ]);
  });

  it("shows other forms' answers when one form fails to load", async () => {
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    vi.mocked(loadFormSteps).mockRejectedValueOnce(new Error("Import failed"));
    render(<MyDataTable />);

    expect(
      await screen.findByRole("heading", { name: "Passport" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /clear data/i })).toBeVisible();
    expect(consoleError).toHaveBeenCalled();
    consoleError.mockRestore();
  });

  it("shows an error and the clear button when stored data fails to load", async () => {
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    vi.mocked(getAllFields).mockRejectedValueOnce(new Error("IDB failed"));
    render(<MyDataTable />);

    expect(
      await screen.findByText(/couldn’t read the data/i),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /clear data/i }),
    ).toBeInTheDocument();
    expect(screen.queryByText(/no form responses/i)).not.toBeInTheDocument();
    expect(consoleError).toHaveBeenCalled();
    consoleError.mockRestore();
  });
});
