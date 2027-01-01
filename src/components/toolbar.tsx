import { open } from "@tauri-apps/plugin-dialog";
import { revealItemInDir } from "@tauri-apps/plugin-opener";
import {
  Button,
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@heroui/react";
import {
  CornerRightUpIcon,
  FolderIcon,
  PaintbrushVerticalIcon,
  SettingsIcon,
  TrashIcon,
} from "lucide-react";

type ToolbarProps = {
  appName: string;
  directory: string | null | undefined;
  remaining: number;
  removed: string[];
  totalUnsavedChanges: number;
  isProcessing: boolean;
  onOpenSettings: () => void;
  onOpenExplorer: () => void;
  onOpenDirectory: (dir: string) => void;
  onApplyEdits: () => void;
};

export function Toolbar({
  appName,
  directory,
  remaining,
  removed,
  totalUnsavedChanges,
  isProcessing,
  onOpenSettings,
  onOpenExplorer,
  onOpenDirectory,
  onApplyEdits,
}: ToolbarProps) {
  return (
    <div className="flex items-center p-3 shrink-0 border-t border-default-50 gap-3">
      <Button radius="sm" variant="flat" isIconOnly onPress={onOpenSettings}>
        <SettingsIcon className="text-lg" />
      </Button>

      {directory && (
        <Button radius="sm" variant="flat" onPress={onOpenExplorer}>
          <CornerRightUpIcon className="text-lg" /> Show Explorer (Ctrl + b)
        </Button>
      )}

      <Button
        radius="sm"
        color="warning"
        onPress={async () => {
          const dir = await open({ directory: true });
          if (dir) onOpenDirectory(dir);
        }}
      >
        <FolderIcon className="text-lg" /> Open
      </Button>

      {directory && (
        <>
          <div className="text-default-500 text-small font-mono">
            {directory}
          </div>
          <div className="ml-auto text-default-500 text-small">
            {remaining > 0 && `${remaining} remaining . . .`}
          </div>

          <Button
            radius="sm"
            color="success"
            isDisabled={!totalUnsavedChanges}
            isLoading={isProcessing}
            onPress={onApplyEdits}
          >
            <PaintbrushVerticalIcon className="text-lg" /> Apply edits
            {totalUnsavedChanges > 0 && ` to ${totalUnsavedChanges} item(s)`}
          </Button>

          <Popover size="lg" radius="sm" offset={24}>
            <PopoverTrigger>
              <Button radius="sm" variant="flat" isDisabled={!removed.length}>
                <TrashIcon className="text-lg" /> Trash ({removed.length})
              </Button>
            </PopoverTrigger>

            <PopoverContent className="bg-background border border-default-50 p-0 overflow-hidden">
              <div className="p-3 h-200 w-150 flex flex-col overflow-auto border border-default-50">
                {removed.map((it) => (
                  <div key={it} className="text-small p-2 text-default-500">
                    {it}
                  </div>
                ))}
              </div>

              <div className="p-3 w-full">
                <Button
                  fullWidth
                  radius="sm"
                  variant="flat"
                  className="shrink-0"
                  onPress={() => revealItemInDir(`${directory}/${appName}-trash`)}
                >
                  <FolderIcon className="text-lg" /> Locate Trash
                </Button>
              </div>
            </PopoverContent>
          </Popover>
        </>
      )}
    </div>
  );
}
