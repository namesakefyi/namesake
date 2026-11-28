import { RiArrowRightLine } from "@remixicon/react";
import { Heading } from "react-aria-components";
import { useWatch } from "react-hook-form";
import type { Step } from "#constants/forms";
import type { FormData } from "#lib/forms/questions";
import { resolveText } from "#lib/forms/resolveText";
import { slugify } from "#lib/utils/slugify";
import { smartquotes } from "#lib/utils/smartquotes";
import { Button } from "../../common/Button";
import { useFormStep } from "../FormContainer/FormStepContext";
import { FormStepQuestions } from "./FormStepQuestions";
import "./FormStep.css";
import clsx from "clsx";
import { useId, useRef } from "react";

export interface FormStepProps {
  step: Step;

  /**
   * Optional styles for the container.
   */
  className?: string;
}

const VALIDITY_CHECKS = [
  "valueMissing",
  "typeMismatch",
  "patternMismatch",
  "tooLong",
  "tooShort",
  "rangeUnderflow",
  "rangeOverflow",
  "stepMismatch",
  "badInput",
  "customError",
] as const satisfies readonly (keyof ValidityState)[];

export function FormStep({ step, className }: FormStepProps) {
  const data = useWatch() as FormData;
  const title = resolveText(step.title, data);
  const description = resolveText(step.description, data);
  const titleId = slugify(title);
  const descriptionId = useId();
  const { onSubmit, phase, onValidationError } = useFormStep();
  const isReportingInvalid = useRef(false);

  const handleSubmit = (e: React.SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    onSubmit(e);
  };

  const handleInvalid = (e: React.InvalidEvent<HTMLFormElement>) => {
    if (isReportingInvalid.current) return;
    isReportingInvalid.current = true;
    setTimeout(() => {
      isReportingInvalid.current = false;
    });
    const { name, validity } = e.target as Partial<HTMLInputElement>;
    const failedChecks = VALIDITY_CHECKS.filter((check) => validity?.[check]);
    onValidationError?.(
      `${name || "unnamed field"}: ${failedChecks.join(", ")}`,
    );
  };

  return (
    <form
      className={clsx("form-step", className)}
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
      onSubmit={handleSubmit}
      onInvalidCapture={handleInvalid}
      tabIndex={-1}
    >
      <header>
        <Heading className="form-step-title" id={titleId}>
          {smartquotes(title)}
        </Heading>
        {description && (
          <p id={descriptionId} className="form-step-description">
            {smartquotes(description)}
          </p>
        )}
      </header>
      <div className="form-step-content">
        <FormStepQuestions step={step} data={data} />
      </div>
      <Button
        type="submit"
        variant="primary"
        endIcon={RiArrowRightLine}
        className="form-step-button"
      >
        {phase === "editing" ? "Save Changes" : "Continue"}
      </Button>
    </form>
  );
}
