import { UAParser } from "ua-parser-js";
import { formatDevice } from "#lib/utils/formatDevice";
import { pluralize } from "#lib/utils/pluralize";

export interface StoredDataSummaryProps {
  count: number;
}

export function StoredDataSummary({ count }: StoredDataSummaryProps) {
  if (count === 0) {
    return (
      <p>
        There are <strong>no form responses</strong> stored on this browser.
      </p>
    );
  }

  return (
    <p>
      There are{" "}
      <strong>
        {count} {pluralize(count, "response")}
      </strong>{" "}
      stored on this browser. Anyone else who visits Namesake on{" "}
      <strong>{formatDevice(UAParser(navigator.userAgent).device)}</strong> will
      be able to see your responses.
    </p>
  );
}
