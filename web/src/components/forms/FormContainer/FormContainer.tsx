import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FormProvider } from "react-hook-form";
import type { FormDefinition, Step } from "#constants/forms";
import {
  createFormTracker,
  type Placement,
  placementOf,
  trackBlankDownload,
  trackStepsLoadFailed,
} from "#lib/analytics/formAnalytics";
import { downloadFormPacket } from "#lib/forms/downloadFormPacket";
import { loadFormDownload, loadFormSteps } from "#lib/forms/loadForm";
import { useFormData } from "#lib/forms/useFormData";
import {
  type PersistedSnapshot,
  useFormState,
  usePersistedSnapshot,
} from "#lib/forms/useFormState";
import { loadPdfLib } from "#lib/pdfs/loadPdfLib";
import { FormCompleteStep } from "../FormCompleteStep";
import { FormNavigation } from "../FormNavigation";
import { FormReviewStep } from "../FormReviewStep";
import { FormStep } from "../FormStep";
import {
  FormTitleStep,
  type FormTitleStepProps,
} from "../FormTitleStep/FormTitleStep";
import { FormStepContext } from "./FormStepContext";
import "./FormContainer.css";

export interface FormContainerProps {
  /** Worked out while pages build, so the title step needs no form code. */
  form: Pick<FormDefinition, "title" | "description" | "costs"> & {
    id: string;
    stepCount: number;
    pdfs: FormTitleStepProps["pdfs"];
  };

  /** Render inline within a page rather than as a full-page experience. */
  inline?: boolean;

  /** Optional content to render on the title step (e.g. a <Banner>). */
  children?: React.ReactNode;
}

function useFormSteps(
  formId: string,
  placement: Placement,
): readonly Step[] | undefined {
  const [loaded, setLoaded] = useState<readonly Step[]>();

  useEffect(() => {
    let isCurrent = true;
    setLoaded(undefined);
    loadFormSteps(formId)
      .then((formSteps) => {
        if (isCurrent) setLoaded(formSteps);
      })
      .catch((error) => {
        console.error(`Failed to load form "${formId}":`, error);
        trackStepsLoadFailed(formId, placement);
      });
    return () => {
      isCurrent = false;
    };
  }, [formId, placement]);

  return loaded;
}

const containerClass = (inline: boolean) =>
  inline ? "form-container not-content" : "form-container";

/**
 * Needs only `form`, so it renders on the server and works before the form's
 * steps and saved progress load.
 */
function TitleStep({
  form,
  inline = false,
  children,
  totalSteps = form.stepCount,
  onStart,
}: FormContainerProps & { totalSteps?: number; onStart?: () => void }) {
  const onDownloadBlank = useCallback(() => {
    trackBlankDownload(form.id, placementOf(inline));
    return downloadFormPacket(form.id);
  }, [form.id, inline]);
  return (
    <FormTitleStep
      title={form.title}
      description={form.description}
      pdfs={form.pdfs}
      totalSteps={totalSteps}
      onStart={onStart}
      onDownloadBlank={onDownloadBlank}
      headingLevel={inline ? 2 : 1}
    >
      {children}
    </FormTitleStep>
  );
}

function FormTitlePlaceholder(props: FormContainerProps) {
  const inline = props.inline ?? false;
  return (
    <section
      className={containerClass(inline)}
      data-inline={inline || undefined}
    >
      <div className="form-container-content">
        <TitleStep {...props} />
      </div>
    </section>
  );
}

export function FormContainer(props: FormContainerProps) {
  const steps = useFormSteps(props.form.id, placementOf(props.inline ?? false));
  const progress = usePersistedSnapshot(props.form.id);
  if (!steps || progress.isLoading) return <FormTitlePlaceholder {...props} />;
  return <LoadedFormContainer {...props} steps={steps} progress={progress} />;
}

function LoadedFormContainer({
  steps,
  progress,
  form: formProp,
  inline = false,
  children,
}: FormContainerProps & {
  steps: readonly Step[];
  progress: PersistedSnapshot;
}) {
  const { id: formId, title, description, costs } = formProp;
  const form = useFormData(steps);
  const { getValues } = form;
  const tracker = useMemo(
    () =>
      createFormTracker({
        formId,
        steps,
        placement: placementOf(inline),
      }),
    [formId, steps, inline],
  );
  useEffect(() => tracker.connect(), [tracker]);
  const onSubmit = useCallback(
    () => downloadFormPacket(formId, { steps, data: getValues() }),
    [formId, steps, getValues],
  );

  const {
    phase,
    send,
    activeStep,
    currentStepIndex,
    totalSteps,
    goNext,
    goBack,
  } = useFormState(formId, steps, form.getValues, progress, tracker);

  // Warm the download's code while the person fills the form in.
  const isFilling = phase !== "title";
  useEffect(() => {
    if (!isFilling) return;
    Promise.all([
      loadFormDownload(formId),
      import("#lib/pdfs/downloadPdfPacket"),
      loadPdfLib(),
    ]).catch((error) => {
      console.error(`Failed to preload downloads for "${formId}":`, error);
    });
  }, [isFilling, formId]);

  const containerRef = useRef<HTMLDivElement>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const scrollToFormTop = useCallback(() => {
    const el = containerRef.current;
    if (!el) return;
    if (inline) {
      if (el.getBoundingClientRect().top < 0) {
        el.scrollIntoView({ block: "start" });
      }
      return;
    }
    el.scrollIntoView({ block: "start" });
  }, [inline]);

  const focusStepContent = useCallback(() => {
    requestAnimationFrame(() => {
      const stepForm = containerRef.current?.querySelector(
        ".form-step",
      ) as HTMLElement | null;

      if (stepForm) {
        stepForm.focus({ preventScroll: true });
      }
    });
  }, []);

  const onStart = useCallback(() => {
    send({ type: "START" });
    scrollToFormTop();
    focusStepContent();
  }, [send, scrollToFormTop, focusStepContent]);

  const onNext = useCallback(() => {
    goNext();
    scrollToFormTop();
    focusStepContent();
  }, [goNext, scrollToFormTop, focusStepContent]);

  const onBack = useCallback(() => {
    goBack();
    scrollToFormTop();
    focusStepContent();
  }, [goBack, scrollToFormTop, focusStepContent]);

  const onEditStep = useCallback(
    (stepId: string) => {
      send({ type: "EDIT_STEP", stepId });
      scrollToFormTop();
      focusStepContent();
    },
    [send, scrollToFormTop, focusStepContent],
  );

  const handleFormSubmit = useCallback(
    async (e: React.SubmitEvent<HTMLFormElement>) => {
      e.preventDefault();

      switch (phase) {
        case "editing":
          send({ type: "SAVE_EDIT" });
          scrollToFormTop();
          focusStepContent();
          return;
        case "review":
          setSubmitError(null);
          send({ type: "DOWNLOAD" });
          try {
            await onSubmit();
            send({ type: "DOWNLOAD_DONE" });
            scrollToFormTop();
          } catch (error) {
            console.error("Form submission failed:", error);
            send({ type: "DOWNLOAD_ERROR" });
            setSubmitError(
              "Something went wrong while generating your download. Please try again.",
            );
          }
          return;
        default:
          onNext();
      }
    },
    [phase, send, onSubmit, onNext, scrollToFormTop, focusStepContent],
  );

  const onRedownload = useCallback(async () => {
    try {
      await onSubmit();
    } catch (error) {
      tracker.trackError("redownload_failed");
      throw error;
    }
  }, [onSubmit, tracker]);

  const onValidationError = useCallback(
    (field?: string) => tracker.trackError("validation", field),
    [tracker],
  );

  const currentStepComponent = useMemo(() => {
    switch (phase) {
      case "title":
        return (
          <TitleStep
            form={formProp}
            inline={inline}
            totalSteps={totalSteps}
            onStart={onStart}
          >
            {children}
          </TitleStep>
        );
      case "filling":
      case "editing": {
        if (!activeStep) return null;
        return <FormStep key={activeStep.id} step={activeStep} />;
      }
      case "review":
      case "downloading":
        return <FormReviewStep steps={steps} />;
      case "complete":
        return (
          <FormCompleteStep
            getAttemptSummary={tracker.getSummary}
            title={title}
            formId={formId}
            onRedownload={onRedownload}
            inline={inline}
            headingLevel={inline ? 2 : 1}
          />
        );
      default:
        return null;
    }
  }, [
    phase,
    steps,
    activeStep,
    formProp,
    children,
    title,
    formId,
    totalSteps,
    onStart,
    onRedownload,
    inline,
    tracker,
  ]);

  const showNavigation = !["title", "complete"].includes(phase);

  const stepContextValue = useMemo(
    () => ({
      onNext,
      onBack,
      formTitle: title,
      formDescription: description,
      currentStepIndex,
      totalSteps,
      phase,
      onSubmit: handleFormSubmit,
      onEditStep,
      submitError,
      costs,
      onValidationError,
    }),
    [
      onNext,
      onBack,
      title,
      description,
      currentStepIndex,
      totalSteps,
      phase,
      handleFormSubmit,
      onEditStep,
      submitError,
      costs,
      onValidationError,
    ],
  );

  return (
    <FormProvider {...form}>
      <FormStepContext.Provider value={stepContextValue}>
        <section
          className={containerClass(inline)}
          data-inline={inline || undefined}
          ref={containerRef}
        >
          {showNavigation && <FormNavigation />}
          <div className="form-container-content">{currentStepComponent}</div>
        </section>
      </FormStepContext.Provider>
    </FormProvider>
  );
}
