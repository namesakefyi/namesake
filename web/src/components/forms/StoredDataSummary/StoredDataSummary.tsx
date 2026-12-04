import type { ReactNode } from "react";
import { UAParser } from "ua-parser-js";
import { formatDevice } from "#lib/utils/formatDevice";
import { pluralize } from "#lib/utils/pluralize";
import { Banner } from "../../common/Banner";
import { ClearDataButton } from "../ClearDataButton";

export interface StoredDataSummaryProps {
  count: number | null;
  hasError?: boolean;
  onClear: () => void;
  children: ReactNode;
}

export function StoredDataSummary({
  count,
  hasError = false,
  onClear,
  children,
}: StoredDataSummaryProps) {
  if (hasError) {
    return (
      <>
        <Banner variant="error">
          We couldn’t read the data stored on this browser. You can still clear
          it.
        </Banner>
        <ClearDataButton onClear={onClear} />
      </>
    );
  }

  if (count === null) return <p>Loading...</p>;

  if (count === 0) {
    return (
      <>
        <p>
          There are <strong>no form responses</strong> stored on this browser.
        </p>
        {children}
      </>
    );
  }

  return (
    <>
      <p>
        There are{" "}
        <strong>
          {count} {pluralize(count, "response")}
        </strong>{" "}
        stored on this browser. Anyone else who visits Namesake on{" "}
        <strong>{formatDevice(UAParser(navigator.userAgent).device)}</strong>{" "}
        will be able to see your responses.
      </p>
      <ClearDataButton count={count} onClear={onClear} />
    </>
  );
}
