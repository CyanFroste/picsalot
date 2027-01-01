import { useEffect, useState } from "react";
import { Button, Checkbox, Modal, ModalContent } from "@heroui/react";
import { CheckIcon } from "lucide-react";

type ConfirmEditModalProps = {
  isOpen: boolean;
  directory: string | null | undefined;
  invalidNameCount: number;
  onClose: () => void;
  onConfirm: (discardAfterEdit: boolean) => void;
};

export function ConfirmEditModal({
  isOpen,
  directory,
  invalidNameCount,
  onClose,
  onConfirm,
}: ConfirmEditModalProps) {
  const [discardAfterEdit, setDiscardAfterEdit] = useState(false);

  useEffect(() => {
    if (!isOpen) setDiscardAfterEdit(false);
  }, [isOpen]);

  return (
    <Modal
      size="2xl"
      radius="sm"
      hideCloseButton
      isOpen={isOpen}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) onClose();
      }}
    >
      <ModalContent className="bg-background border border-default-50">
        <div className="p-6 text-2xl font-semibold">Confirm Edit</div>

        <div className="px-6 flex flex-col gap-4">
          <div>
            Are you sure you want to apply these edits? The changes will be
            saved to folder{" "}
            <span className="font-mono mx-2 text-warning-500">
              picsalot-output
            </span>{" "}
            inside{" "}
            <span className="font-mono mx-2 text-warning-500">
              {directory}
            </span>{" "}
          </div>

          {invalidNameCount > 0 && (
            <div className="text-danger text-small">
              {invalidNameCount} edited item(s) have an invalid file name. Fix
              them before applying edits.
            </div>
          )}

          <Checkbox
            radius="sm"
            color="danger"
            isSelected={discardAfterEdit}
            onValueChange={setDiscardAfterEdit}
          >
            Move original files to Trash after editing
          </Checkbox>
        </div>

        <div className="w-full p-6 flex gap-3 border-t border-default-50 mt-6 justify-end">
          <Button radius="sm" variant="flat" onPress={onClose}>
            Cancel
          </Button>

          <Button
            radius="sm"
            color="success"
            isDisabled={invalidNameCount > 0}
            onPress={() => onConfirm(discardAfterEdit)}
          >
            <CheckIcon className="text-lg" /> Confirm
          </Button>
        </div>
      </ModalContent>
    </Modal>
  );
}
