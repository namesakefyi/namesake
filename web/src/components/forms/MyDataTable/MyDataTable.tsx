import { useEffect, useState } from "react";
import { getAllFields } from "#db/database";
import { getFormFields, type StepField } from "#lib/forms/getStepFields";
import {
  formIds,
  loadFormDefinition,
  loadFormSteps,
} from "#lib/forms/loadForm";
import type { FormData } from "#lib/forms/questions";
import { type ReviewField, toReviewField } from "#lib/forms/toReviewField";
import { Heading } from "../../common/Content";
import { ClearDataButton } from "../ClearDataButton";
import { StoredDataSummary } from "../StoredDataSummary";
import "./MyDataTable.css";

interface DataGroup {
  title: string;
  href?: string;
  rows: ReviewField[];
}

interface StoredData {
  groups: DataGroup[];
  count: number;
}

const emptyData: StoredData = { groups: [], count: 0 };

const loadForm = async (formId: string) => {
  const [definition, steps] = await Promise.all([
    loadFormDefinition(formId),
    loadFormSteps(formId),
  ]);
  return {
    id: formId,
    title: definition.title,
    fields: getFormFields(steps),
  };
};

async function loadStoredData(): Promise<StoredData> {
  const records = await getAllFields();
  if (records.length === 0) return emptyData;

  const forms = await Promise.all(formIds.map(loadForm));
  const formData: FormData = Object.fromEntries(
    records.map((record) => [record.field, record.value]),
  );

  const shared: DataGroup = { title: "Common answers", rows: [] };
  const formGroups: DataGroup[] = [];
  const usage = new Map<string, { field: StepField; groups: Set<DataGroup> }>();
  for (const form of forms) {
    const formGroup: DataGroup = {
      title: form.title,
      href: `/forms/${form.id}`,
      rows: [],
    };
    formGroups.push(formGroup);
    for (const field of form.fields) {
      if (!Object.hasOwn(formData, field.id)) continue;
      const entry = usage.get(field.id) ?? { field, groups: new Set() };
      entry.groups.add(formGroup);
      usage.set(field.id, entry);
    }
  }

  for (const { field, groups } of usage.values()) {
    const row = toReviewField(field, formData);
    if (row.value === undefined) continue;
    const group = groups.size > 1 ? shared : [...groups][0];
    group.rows.push(row);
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

  return {
    groups: [shared, ...formGroups, other].filter(
      (group) => group.rows.length > 0,
    ),
    count: records.length,
  };
}

export function MyDataTable() {
  const [data, setData] = useState<StoredData | null>(null);

  useEffect(() => {
    loadStoredData()
      .then(setData)
      .catch((error) => {
        console.error("Failed to load stored data:", error);
        setData(emptyData);
      });
  }, []);

  if (data === null) return <p>Loading...</p>;

  return (
    <div className="my-data">
      <div className="my-data-summary">
        <StoredDataSummary count={data.count} />
        {data.count > 0 ? (
          <ClearDataButton
            count={data.count}
            onClear={() => setData(emptyData)}
          />
        ) : (
          <p>
            As you fill out forms, data will appear on this page. Data is stored
            locally and is never sent to Namesake.
          </p>
        )}
      </div>
      {data.groups.map((group) => (
        <section key={group.title} className="my-data-section">
          <Heading level={2} className="my-data-heading">
            {group.href ? <a href={group.href}>{group.title}</a> : group.title}
          </Heading>
          <table className="my-data-table">
            <thead className="visually-hidden">
              <tr>
                <th scope="col">Question</th>
                <th scope="col">Answer</th>
              </tr>
            </thead>
            <tbody>
              {group.rows.map((row) => (
                <tr key={row.id}>
                  <th scope="row">{row.label}</th>
                  <td>{row.value}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ))}
    </div>
  );
}
