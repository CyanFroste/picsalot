import { Button, Input, Select, SelectItem } from "@heroui/react";
import {
  FlipHorizontal2Icon,
  FlipVertical2Icon,
  RotateCcwIcon,
  ScanTextIcon,
  TrashIcon,
  XIcon,
} from "lucide-react";
import { ASPECT_RATIOS, getExtension, validateFileName } from "@/pictures";
import type { PartialExcept, Picture } from "@/types";

type EditorSidebarProps = {
  current: Picture | null;
  currentEdit: Picture | null;
  isCurrentChanged: boolean;
  ocrResult: string;
  isTrashing: boolean;
  isScanningOcr: boolean;
  onEdit: (items: PartialExcept<Picture, "path">[]) => void;
  onTrash: (path: string) => void;
  onReset: () => void;
  onAspectRatioChange: (ratio: number) => void;
  onFlipHorizontal: () => void;
  onFlipVertical: () => void;
  onScanOcr: (path: string) => void;
};

export function EditorSidebar({
  current,
  currentEdit,
  isCurrentChanged,
  ocrResult,
  isTrashing,
  isScanningOcr,
  onEdit,
  onTrash,
  onReset,
  onAspectRatioChange,
  onFlipHorizontal,
  onFlipVertical,
  onScanOcr,
}: EditorSidebarProps) {
  const fileName = currentEdit?.name ?? current?.name ?? "";
  const nameError = current ? validateFileName(fileName) : null;

  return (
    <div className="w-150 border-l border-default-50 flex flex-col overflow-auto h-full">
      {current && (
        <>
          <div className="p-3 flex flex-col gap-2 border-b border-default-50 break-all">
            <Input
              radius="sm"
              label="File Name"
              value={fileName}
              isInvalid={!!nameError}
              errorMessage={nameError ?? undefined}
              onValueChange={(value) =>
                onEdit([{ path: current.path, name: value }])
              }
              endContent={
                <span className="text-default-400 text-small font-mono shrink-0">
                  {getExtension(current.path)}
                </span>
              }
            />

            <div className="flex flex-col gap-2 py-3">
              <div className="text-default-500 text-small font-mono">
                {current.path}
              </div>

              <div className="flex items-center gap-1">
                {current.w}
                <XIcon className="text-default-500" />
                {current.h}
              </div>
            </div>

            <div className="flex items-center">
              <Button
                radius="sm"
                variant="flat"
                color="danger"
                isLoading={isTrashing}
                onPress={() => onTrash(current.path)}
              >
                <TrashIcon className="text-lg" /> Move to Trash (Del)
              </Button>

              <Button
                radius="sm"
                variant="flat"
                color="warning"
                className="ml-auto"
                isDisabled={!isCurrentChanged}
                onPress={onReset}
              >
                <RotateCcwIcon className="text-lg" /> Reset changes
              </Button>
            </div>
          </div>

          <div className="p-3 flex gap-3 items-center border-b border-default-50">
            <Select
              radius="sm"
              label="Aspect Ratio"
              selectedKeys={[(currentEdit?.aspectRatio ?? 0).toString()]}
              onSelectionChange={(value) =>
                onAspectRatioChange(+value.currentKey!)
              }
            >
              {ASPECT_RATIOS.map((it) => (
                <SelectItem key={it.value}>{it.label}</SelectItem>
              ))}
            </Select>

            <Button
              size="lg"
              radius="sm"
              isIconOnly
              variant="flat"
              color={currentEdit?.flipH ? "warning" : "default"}
              onPress={onFlipHorizontal}
            >
              <FlipHorizontal2Icon className="text-lg" />
            </Button>

            <Button
              size="lg"
              radius="sm"
              isIconOnly
              variant="flat"
              color={currentEdit?.flipV ? "warning" : "default"}
              onPress={onFlipVertical}
            >
              <FlipVertical2Icon className="text-lg" />
            </Button>
          </div>

          <div className="p-3 flex gap-3 items-center border-b border-default-50">
            <Input
              type="number"
              radius="sm"
              label="Resize Width"
              value={(currentEdit?.resizeW ?? current.resizeW).toString()}
              onValueChange={(value) =>
                onEdit([{ path: current.path, resizeW: +value }])
              }
            />

            <XIcon className="text-lg text-default-500 shrink-0" />

            <Input
              type="number"
              radius="sm"
              label="Resize Height"
              value={(currentEdit?.resizeH ?? current.resizeH).toString()}
              onValueChange={(value) =>
                onEdit([{ path: current.path, resizeH: +value }])
              }
            />
          </div>

          <div className="p-3 flex items-center gap-3">
            <Button
              radius="sm"
              variant="flat"
              isLoading={isScanningOcr}
              onPress={() => onScanOcr(current.path)}
            >
              <ScanTextIcon className="text-lg" /> Scan for Text
            </Button>
          </div>

          {ocrResult && (
            <div className="p-3 flex h-full overflow-hidden border-t border-default-50">
              <div className="size-full p-3 rounded-small border border-default-50 overflow-auto font-mono whitespace-pre-wrap select-text">
                {ocrResult}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
