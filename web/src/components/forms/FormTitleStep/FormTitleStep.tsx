import {
  type RemixiconComponentType,
  RiArrowRightLine,
  RiFileCheckLine,
  RiShieldKeyholeLine,
  RiTimerLine,
} from "@remixicon/react";
import { useEffect, useState } from "react";
import { type IBrowser, type IDevice, UAParser } from "ua-parser-js";
import type { PdfDefinition } from "#constants/pdf";
import { formatBrowser } from "#lib/utils/formatBrowser";
import { formatDevice } from "#lib/utils/formatDevice";
import { formatTimeEstimate } from "#lib/utils/formatTimeEstimate";
import { pluralize } from "#lib/utils/pluralize";
import { smartquotes } from "#lib/utils/smartquotes";
import { Button } from "../../common/Button";
import { Heading } from "../../common/Content/Content";
import "./FormTitleStep.css";
import { Banner } from "#components/common/Banner";

function FormInfo({ children }: { children: React.ReactNode }) {
  return <ul className="form-info">{children}</ul>;
}

function FormInfoItemTitle({ children }: { children: React.ReactNode }) {
  return <span className="form-info-title">{children}</span>;
}

function FormInfoItemDescription({ children }: { children: React.ReactNode }) {
  return <div className="form-info-description">{children}</div>;
}

interface FormInfoItemProps {
  icon: RemixiconComponentType;
  children: React.ReactNode;
}

function FormInfoItem({ icon: Icon, children }: FormInfoItemProps) {
  return (
    <li>
      <Icon />
      {children}
    </li>
  );
}

export interface FormTitleStepProps {
  title: string;
  description?: string | null;
  children?: React.ReactNode;
  /** Leave out while the form loads, which disables Start. */
  onStart?: () => void;
  onDownloadBlank: () => Promise<void>;
  pdfs: readonly (Pick<PdfDefinition, "title" | "code" | "file"> & {
    isOptional?: boolean;
  })[];
  totalSteps: number;
  headingLevel?: 1 | 2 | 3;
}

export function FormTitleStep({
  title,
  description,
  children,
  onStart,
  onDownloadBlank,
  pdfs,
  totalSteps,
  headingLevel = 1,
}: FormTitleStepProps) {
  const [device, setDevice] = useState<IDevice | null>(null);
  const [browser, setBrowser] = useState<IBrowser | null>(null);
  const [isDownloading, setIsDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const timeEstimate = formatTimeEstimate(totalSteps);

  const handleDownloadBlank = async () => {
    setIsDownloading(true);
    setDownloadError(null);
    try {
      await onDownloadBlank();
    } catch (error) {
      console.error("Form download failed:", error);
      setDownloadError("Download failed. Please try again.");
    } finally {
      setIsDownloading(false);
    }
  };

  useEffect(() => {
    if (typeof navigator !== "undefined") {
      setDevice(UAParser(navigator.userAgent).device);
      setBrowser(UAParser(navigator.userAgent).browser);
    }
  }, []);

  return (
    <section className="form-title-step">
      <header className="form-title-step-header">
        <Heading level={headingLevel} className="form-title-step-heading">
          {smartquotes(title)}
        </Heading>
        {description && (
          <p className="form-title-step-description">
            {smartquotes(description)}
          </p>
        )}
      </header>
      {children}
      {downloadError && <Banner variant="error">{downloadError}</Banner>}
      <FormInfo>
        {pdfs.length > 0 && (
          <FormInfoItem icon={RiFileCheckLine}>
            <FormInfoItemTitle>
              Helps fill out{" "}
              <strong>
                {pdfs.length} {pluralize(pdfs.length, "document")}.
              </strong>{" "}
              <button
                type="button"
                className="button-as-link"
                disabled={isDownloading}
                onClick={handleDownloadBlank}
              >
                {isDownloading ? "Downloading…" : "Download all, blank"}
              </button>
            </FormInfoItemTitle>
            <FormInfoItemDescription>
              <ul className="form-info-pdf-list">
                {pdfs.map((pdf) => (
                  <li key={pdf.file}>
                    <a href={pdf.file}>
                      {pdf.title}
                      {pdf.code && ` (${pdf.code})`}
                    </a>
                    {pdf.isOptional && " (Optional)"}
                  </li>
                ))}
              </ul>
            </FormInfoItemDescription>
          </FormInfoItem>
        )}
        {timeEstimate && (
          <FormInfoItem icon={RiTimerLine}>
            <FormInfoItemTitle>
              Takes about <strong>{timeEstimate}</strong>.
            </FormInfoItemTitle>
            <FormInfoItemDescription>
              We’ll provide guidance for common questions.
            </FormInfoItemDescription>
          </FormInfoItem>
        )}
        <FormInfoItem icon={RiShieldKeyholeLine}>
          <FormInfoItemTitle>
            Responses are securely stored in{" "}
            <strong>{formatBrowser(browser)}</strong> on{" "}
            <strong>{formatDevice(device)}</strong>.
          </FormInfoItemTitle>
          <FormInfoItemDescription>
            Your information never leaves this device.
          </FormInfoItemDescription>
        </FormInfoItem>
      </FormInfo>
      <footer className="form-title-step-footer">
        <Button
          onPress={onStart}
          variant="primary"
          size="large"
          endIcon={RiArrowRightLine}
          className="form-title-step-button"
          isDisabled={!onStart || isDownloading}
        >
          Start
        </Button>
      </footer>
    </section>
  );
}
