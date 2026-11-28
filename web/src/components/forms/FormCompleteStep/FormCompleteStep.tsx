import { RiDownloadLine, RiRestartLine } from "@remixicon/react";
import { useEffect, useState } from "react";
import { clearFormProgress, countFields } from "#db/database";
import { Banner } from "../../common/Banner";
import { Button } from "../../common/Button";
import { Heading } from "../../common/Content/Content";
import { ClearDataButton } from "../ClearDataButton";
import { FormFeedback } from "../FormFeedback/FormFeedback";
import { StoredDataSummary } from "../StoredDataSummary";
import "./FormCompleteStep.css";

export interface FormCompleteStepProps {
  formId: string;
  title: string;
  onRedownload: () => Promise<void>;
  inline?: boolean;
  headingLevel?: 1 | 2 | 3;
}

export function FormCompleteStep({
  formId,
  title,
  onRedownload,
  inline = false,
  headingLevel = 1,
}: FormCompleteStepProps) {
  const [isDownloading, setIsDownloading] = useState(false);
  const [responseCount, setResponseCount] = useState<number | null>(null);
  const [hasCountError, setHasCountError] = useState(false);

  useEffect(() => {
    countFields()
      .then(setResponseCount)
      .catch((error) => {
        console.error("Failed to fetch response count:", error);
        setHasCountError(true);
      });
  }, []);

  const handleClear = () => {
    setHasCountError(false);
    setResponseCount(0);
  };

  const renderStoredData = () => {
    if (hasCountError) {
      return (
        <>
          <Banner variant="error">
            We couldn’t check the data stored on this browser. You can still
            clear it.
          </Banner>
          <ClearDataButton onClear={handleClear} />
        </>
      );
    }
    if (responseCount === null) return <p>Loading...</p>;
    return (
      <>
        <StoredDataSummary count={responseCount} />
        {responseCount > 0 ? (
          <ClearDataButton count={responseCount} onClear={handleClear} />
        ) : (
          <p>
            If you are using a public computer, remember to clean up any
            downloaded files when you are done!
          </p>
        )}
      </>
    );
  };

  useEffect(() => {
    if (inline) return;
    const previous = document.body.dataset.color;
    document.body.dataset.color = "green";
    return () => {
      document.body.dataset.color = previous ?? "";
    };
  }, [inline]);

  const handleSubmit = async (e: React.SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIsDownloading(true);
    try {
      await onRedownload();
    } catch (error) {
      console.error("Re-download failed:", error);
    } finally {
      setIsDownloading(false);
    }
  };

  const handleRestart = async () => {
    await clearFormProgress(formId);
    window.location.reload();
  };

  return (
    <section className="form-complete-step">
      <header className="form-complete-step-header">
        <Heading level={headingLevel} className="form-complete-step-heading">
          Form complete!
        </Heading>
        <p className="form-complete-step-description">
          Check your downloads for your <strong>{title}</strong> packet. Review,
          print, and follow steps for filing.
        </p>
      </header>
      <div className="form-complete-step-content">
        <FormFeedback formId={formId} />
        <div className="form-complete-step-data">{renderStoredData()}</div>
        <div className="form-complete-actions">
          <form onSubmit={handleSubmit}>
            <Button
              type="submit"
              variant="secondary"
              icon={RiDownloadLine}
              isPending={isDownloading}
              isDisabled={isDownloading}
            >
              Redownload form
            </Button>
          </form>
          <Button
            variant="secondary"
            icon={RiRestartLine}
            onPress={handleRestart}
          >
            Restart form
          </Button>
        </div>
      </div>
    </section>
  );
}
