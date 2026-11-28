import { useEffect, useState } from "react";
import type { FieldType } from "#constants/fields";
import { getAllFields } from "#db/database";
import { getFormFields, type StepField } from "#lib/forms/getStepFields";
import {
  formIds,
  loadFormDefinition,
  loadFormSteps,
} from "#lib/forms/loadForm";
import type { FormData } from "#lib/forms/questions";
import { type ReviewField, toReviewField } from "#lib/forms/toReviewField";
import { formatFieldValue } from "#lib/utils/formatFieldValue";
import { Banner } from "../../common/Banner";
import { Heading } from "../../common/Content";
import { ClearDataButton } from "../ClearDataButton";
import { FormReviewList } from "../FormReviewTable";
import { StoredDataSummary } from "../StoredDataSummary";
import "./MyDataTable.css";

interface DataGroup {
  id: string;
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

const inferType = (value: unknown): FieldType => {
  if (Array.isArray(value)) return "list";
  if (typeof value === "boolean") return "bool";
  return "text";
};

const formatUnknownValue = (value: unknown) => {
  if (typeof value === "object" && value !== null && !Array.isArray(value)) {
    return JSON.stringify(value);
  }
  return formatFieldValue(inferType(value), value);
};

const loadForms = async () => {
  const results = await Promise.allSettled(formIds.map(loadForm));
  return results.flatMap((result, index) => {
    if (result.status === "fulfilled") return [result.value];
    console.error(`Failed to load form ${formIds[index]}:`, result.reason);
    return [];
  });
};

async function loadStoredData(): Promise<StoredData> {
  const records = await getAllFields();
  if (records.length === 0) return emptyData;

  const forms = await loadForms();
  const formData: FormData = Object.fromEntries(
    records.map((record) => [record.field, record.value]),
  );

  const shared: DataGroup = { id: "shared", title: "Common answers", rows: [] };
  const formGroups: DataGroup[] = [];
  const usage = new Map<string, { field: StepField; groups: Set<DataGroup> }>();
  for (const form of forms) {
    const formGroup: DataGroup = {
      id: `form-${form.id}`,
      title: form.title,
      href: `/forms/${form.id}`,
      rows: [],
    };
    formGroups.push(formGroup);
    for (const field of form.fields) {
      if (!Object.hasOwn(formData, field.id)) continue;
      const entry = usage.get(field.id);
      if (entry) {
        entry.field = {
          ...entry.field,
          options: entry.field.options ?? field.options,
          currency: entry.field.currency ?? field.currency,
        };
        entry.groups.add(formGroup);
      } else {
        usage.set(field.id, { field, groups: new Set([formGroup]) });
      }
    }
  }

  for (const { field, groups } of usage.values()) {
    const row = toReviewField(field, formData);
    if (row.value === undefined) continue;
    const group = groups.size > 1 ? shared : [...groups][0];
    group.rows.push(row);
  }

  const other: DataGroup = {
    id: "other",
    title: "Other answers",
    rows: records
      .filter((record) => !usage.has(record.field))
      .map((record) => ({
        id: record.field,
        label: record.field,
        value: formatUnknownValue(record.value),
      }))
      .filter((row) => row.value !== undefined),
  };

  const groups = [shared, ...formGroups, other].filter(
    (group) => group.rows.length > 0,
  );
  return {
    groups,
    count: groups.reduce((total, group) => total + group.rows.length, 0),
  };
}

export function MyDataTable() {
  const [data, setData] = useState<StoredData | null>(null);
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    loadStoredData()
      .then(setData)
      .catch((error) => {
        console.error("Failed to load stored data:", error);
        setHasError(true);
      });
  }, []);

  if (hasError) {
    return (
      <div className="my-data">
        <div className="my-data-summary">
          <Banner variant="error">
            We couldn’t read the data stored on this browser. You can still
            clear it.
          </Banner>
          <ClearDataButton
            onClear={() => {
              setHasError(false);
              setData(emptyData);
            }}
          />
        </div>
      </div>
    );
  }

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
        <section key={group.id} className="my-data-section">
          <Heading level={2} className="my-data-heading">
            {group.href ? <a href={group.href}>{group.title}</a> : group.title}
          </Heading>
          <FormReviewList fields={group.rows} />
        </section>
      ))}
    </div>
  );
}
