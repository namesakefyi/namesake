import { useEffect, useState } from "react";
import { getAllFields } from "#db/database";
import { getFormFields, type StepField } from "#lib/forms/getStepFields";
import {
  formIds,
  loadFormDefinition,
  loadFormSteps,
} from "#lib/forms/loadForm";
import type { FormData } from "#lib/forms/questions";
import { Heading } from "../../common/Content";
import { DeleteFormDataModal } from "../DeleteFormDataModal";
import {
  FormReviewList,
  type ReviewField,
  toReviewField,
} from "../FormReviewTable";
import "./MyDataTable.css";

interface DataGroup {
  title: string;
  rows: ReviewField[];
}

const loadForm = async (formId: string) => {
  const [definition, steps] = await Promise.all([
    loadFormDefinition(formId),
    loadFormSteps(formId),
  ]);
  return { title: definition.title, fields: getFormFields(steps) };
};

async function loadGroups(): Promise<DataGroup[]> {
  const [records, forms] = await Promise.all([
    getAllFields(),
    Promise.all(formIds.map(loadForm)),
  ]);
  const formData: FormData = Object.fromEntries(
    records.map((record) => [record.field, record.value]),
  );

  const usage = new Map<string, { field: StepField; titles: Set<string> }>();
  for (const form of forms) {
    for (const field of form.fields) {
      if (!Object.hasOwn(formData, field.id)) continue;
      const entry = usage.get(field.id) ?? { field, titles: new Set() };
      entry.titles.add(form.title);
      usage.set(field.id, entry);
    }
  }

  const shared: DataGroup = { title: "Used by multiple forms", rows: [] };
  const byForm = new Map<string, DataGroup>(
    forms.map((form) => [form.title, { title: form.title, rows: [] }]),
  );
  for (const { field, titles } of usage.values()) {
    const row = toReviewField(field, formData);
    if (row.value === undefined) continue;
    const group = titles.size > 1 ? shared : byForm.get([...titles][0]);
    group?.rows.push(row);
  }

  const other: DataGroup = {
    title: "Other answers",
    rows: records
      .filter((record) => !usage.has(record.field))
      .map((record) => ({
        id: record.field,
        label: record.field,
        value: String(record.value),
      })),
  };

  return [shared, ...byForm.values(), other].filter(
    (group) => group.rows.length > 0,
  );
}

export function MyDataTable() {
  const [groups, setGroups] = useState<DataGroup[] | null>(null);

  useEffect(() => {
    loadGroups()
      .then(setGroups)
      .catch((error) => {
        console.error("Failed to load stored data:", error);
        setGroups([]);
      });
  }, []);

  if (groups === null) return <p>Loading...</p>;

  return (
    <div className="form-review-sections my-data">
      <DeleteFormDataModal
        onDelete={() => setGroups([])}
        emptyMessage="As you fill out forms, data will appear on this page. Data is stored locally and is never sent to Namesake."
      />
      {groups.map((group) => (
        <section
          key={group.title}
          className="form-review-section my-data-section"
        >
          <Heading level={2} className="my-data-heading">
            {group.title}
          </Heading>
          <FormReviewList fields={group.rows} />
        </section>
      ))}
    </div>
  );
}
