import { RiDeleteBin2Line } from "@remixicon/react";
import { useState } from "react";
import { clearAllData } from "#db/database";
import { pluralize } from "#lib/utils/pluralize";
import { Banner } from "../../common/Banner";
import { Button } from "../../common/Button";
import { Heading } from "../../common/Content";
import { Dialog, DialogTrigger } from "../../common/Dialog";
import { Modal } from "../../common/Modal";
import "./ClearDataButton.css";

export interface ClearDataButtonProps {
  count?: number;
  onClear?: () => void;
}

export function ClearDataButton({ count, onClear }: ClearDataButtonProps) {
  const [isDeleting, setIsDeleting] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleOpenChange = (open: boolean) => {
    if (open) setErrorMessage(null);
    setIsOpen(open);
  };

  const handleDelete = async () => {
    setErrorMessage(null);
    setIsDeleting(true);
    try {
      await clearAllData();
      setIsOpen(false);
      onClear?.();
    } catch (error) {
      setErrorMessage(`Failed to delete form data. Error: ${error}`);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <DialogTrigger isOpen={isOpen} onOpenChange={handleOpenChange}>
      <Button variant="secondary" icon={RiDeleteBin2Line}>
        Clear data
      </Button>
      <Modal isDismissable>
        <Dialog>
          <div className="clear-data-dialog">
            <Heading slot="title">Clear data?</Heading>
            <p className="clear-data-dialog-description">
              This will permanently delete{" "}
              {count === undefined ? (
                <strong>all form responses and progress</strong>
              ) : (
                <>
                  all{" "}
                  <strong>{`${count} form ${pluralize(count, "response")}`}</strong>{" "}
                  and form progress
                </>
              )}{" "}
              from this browser. You cannot undo this action.
            </p>
            {errorMessage && <Banner variant="error">{errorMessage}</Banner>}
            <div className="clear-data-dialog-actions">
              <Button slot="close" variant="secondary" isDisabled={isDeleting}>
                Cancel
              </Button>
              <Button
                variant="primary"
                icon={RiDeleteBin2Line}
                onPress={handleDelete}
                isPending={isDeleting}
              >
                {isDeleting ? "Deleting..." : "Clear all data"}
              </Button>
            </div>
          </div>
        </Dialog>
      </Modal>
    </DialogTrigger>
  );
}
