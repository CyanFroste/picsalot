import { memo, useEffect, useMemo, useRef, useState } from "react";
import { convertFileSrc } from "@tauri-apps/api/core";
import chunk from "lodash.chunk";
import {
  cn,
  Button,
  Checkbox,
  Chip,
  Drawer,
  DrawerContent,
  Image,
  Input,
  ScrollShadow,
  Spinner,
} from "@heroui/react";
import {
  CheckCheckIcon,
  CheckCircleIcon,
  PaintbrushVerticalIcon,
  RotateCcwIcon,
  TrashIcon,
  XIcon,
} from "lucide-react";
import { isChanged } from "@/pictures";
import { useSelection } from "@/utils";
import { VirtualList } from "@/components/lists";
import type {
  ContainerProps as ListContainerProps,
  HeaderProps as ListHeaderProps,
  FooterProps as ListFooterProps,
  Handle as ListHandle,
} from "@/components/lists";
import type { PartialExcept, Picture } from "@/types";

type ExplorerDrawerProps = {
  isOpen: boolean;
  mustKeepOpen: boolean;
  directory: string | null | undefined;
  pictures: Picture[] | undefined;
  isLoading: boolean;
  current: Picture | null;
  edits: Map<string, Picture>;
  totalUnsavedChanges: number;
  isTrashing: boolean;
  onOpen: () => void;
  onClose: () => void;
  onSelectPicture: (picture: Picture) => void;
  onEdit: (items: PartialExcept<Picture, "path">[]) => void;
  onTrash: (paths: string[]) => void;
};

export function ExplorerDrawer({
  isOpen,
  mustKeepOpen,
  directory,
  pictures,
  isLoading,
  current,
  edits,
  totalUnsavedChanges,
  isTrashing,
  onOpen,
  onClose,
  onSelectPicture,
  onEdit,
  onTrash,
}: ExplorerDrawerProps) {
  const listRef = useRef<ListHandle>(null);
  const [isSelecting, setIsSelecting] = useState(false);
  const [batchResizeWidth, setBatchResizeWidth] = useState(512);
  const [batchResizeHeight, setBatchResizeHeight] = useState(512);
  const selection = useSelection<Picture>((a, b) => a.path === b.path);

  const chunkSize = isSelecting ? 6 : 7;
  const chunked = useMemo(
    () => (pictures ? chunk(pictures, chunkSize) : []),
    [pictures, chunkSize],
  );

  // Reset selection mode and scroll to the active item whenever the drawer opens
  useEffect(() => {
    if (!isOpen) return;

    setIsSelecting(false);
    selection.clear();

    const timer = setTimeout(() => {
      const index = chunked.findIndex((items) =>
        items.some((it) => it.path === current?.path),
      );
      if (index !== -1) listRef.current?.scrollToIndex(index);
    }, 100);

    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  return (
    <Drawer
      size="4xl"
      radius="none"
      hideCloseButton
      placement="bottom"
      isDismissable={!mustKeepOpen}
      isKeyboardDismissDisabled={mustKeepOpen}
      isOpen={isOpen}
      onOpenChange={(nextOpen) => {
        if (!nextOpen && mustKeepOpen) return;
        if (nextOpen) onOpen();
        else onClose();
      }}
    >
      <DrawerContent className="bg-background/90 backdrop-blur-lg size-full border-t border-default-50">
        {!!pictures?.length && (
          <div className="flex flex-col size-full">
            <div className="flex items-center gap-3 border-b border-default-50 p-3">
              {isSelecting ? (
                <>
                  <Button
                    radius="sm"
                    variant="flat"
                    onPress={() => {
                      setIsSelecting(false);
                      selection.clear();
                    }}
                  >
                    <XIcon className="text-lg" /> Cancel
                  </Button>

                  <Button
                    radius="sm"
                    color="primary"
                    isDisabled={selection.values.length === pictures.length}
                    onPress={() => selection.set(pictures)}
                  >
                    <CheckCheckIcon className="text-lg" /> Select all
                  </Button>

                  <Chip
                    radius="sm"
                    variant="flat"
                    onClose={selection.clear}
                    classNames={{
                      base: "shrink-0 font-mono",
                      closeButton: "mx-0.5",
                    }}
                  >
                    {selection.values.length} of {pictures.length} selected
                  </Chip>
                </>
              ) : (
                <>
                  <Button
                    radius="sm"
                    variant="flat"
                    onPress={() => setIsSelecting(true)}
                  >
                    <CheckCircleIcon className="text-lg" /> Select
                  </Button>

                  <div className="text-default-500 text-small font-mono">
                    {directory}
                  </div>
                </>
              )}

              {totalUnsavedChanges > 0 && (
                <Chip
                  variant="flat"
                  radius="sm"
                  className="ml-auto"
                  color="warning"
                >
                  {totalUnsavedChanges} unsaved change(s)
                </Chip>
              )}
            </div>

            <div className="flex size-full">
              <div className="size-full">
                <VirtualList
                  ref={listRef}
                  data={chunked}
                  components={{
                    Container: ListContainer,
                    Header: ListHeader,
                    Footer: ListFooter,
                  }}
                >
                  {(items) => (
                    <ListItem
                      key={items[0].path}
                      data={items}
                      columns={chunkSize}
                      onOpen={onSelectPicture}
                      isSelecting={isSelecting}
                      onToggleSelect={selection.toggle}
                      isSelected={items.map((it) => selection.isSelected(it))}
                      isCurrent={(item) => item.path === current?.path}
                      isChanged={(item) => {
                        const edit = edits.get(item.path);
                        return edit ? isChanged(item, edit) : false;
                      }}
                    />
                  )}
                </VirtualList>
              </div>

              {isSelecting && (
                <div className="w-150 border-l border-default-50 flex flex-col">
                  <div className="p-3 flex gap-3 items-center border-b border-default-50">
                    <Button
                      radius="sm"
                      variant="flat"
                      color="danger"
                      className="ml-auto"
                      isDisabled={!selection.values.length}
                      isLoading={isTrashing}
                      onPress={() => {
                        onTrash(selection.values.map((it) => it.path));
                        selection.clear();
                      }}
                    >
                      <TrashIcon className="text-lg" /> Move{" "}
                      {selection.values.length} selected to Trash
                    </Button>
                  </div>

                  <div className="p-3 flex gap-3 items-center border-b border-default-50">
                    <Input
                      type="number"
                      radius="sm"
                      label="Resize Width"
                      value={batchResizeWidth.toString()}
                      onValueChange={(value) => setBatchResizeWidth(+value)}
                    />
                    <XIcon className="text-lg text-default-500 shrink-0" />
                    <Input
                      type="number"
                      radius="sm"
                      label="Resize Height"
                      value={batchResizeHeight.toString()}
                      onValueChange={(value) => setBatchResizeHeight(+value)}
                    />
                  </div>

                  <div className="p-3 flex items-center gap-3">
                    <Button
                      radius="sm"
                      color="primary"
                      className="ml-auto"
                      isDisabled={!selection.values.length}
                      onPress={() => {
                        onEdit(
                          selection.values.map((it) => ({
                            path: it.path,
                            resizeW: batchResizeWidth,
                            resizeH: batchResizeHeight,
                          })),
                        );
                        selection.clear();
                      }}
                    >
                      <PaintbrushVerticalIcon className="text-lg" />
                      Apply to {selection.values.length} selected
                    </Button>

                    <Button
                      radius="sm"
                      variant="flat"
                      color="warning"
                      isDisabled={!selection.values.length}
                      onPress={() => {
                        onEdit(
                          selection.values.map((it) => ({
                            path: it.path,
                            resizeW: it.w,
                            resizeH: it.h,
                          })),
                        );
                        selection.clear();
                      }}
                    >
                      <RotateCcwIcon className="text-lg" /> Reset selected
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {!pictures?.length && !isLoading && (
          <div className="flex items-center gap-3 border-b border-default-50 p-3">
            <Button radius="sm" variant="flat" onPress={onClose}>
              <XIcon className="text-lg" /> Close
            </Button>

            <div className="text-default-500 text-small">
              There's nothing here . . .
            </div>
          </div>
        )}

        {isLoading && (
          <div className="flex size-full items-center justify-center">
            <Spinner size="lg" />
          </div>
        )}
      </DrawerContent>
    </Drawer>
  );
}

type ListItemProps = {
  data: Picture[];
  columns: number;
  isSelected: boolean[];
  isSelecting: boolean;
  onToggleSelect: (data: Picture, previouslySelected?: boolean) => void;
  isChanged: (data: Picture) => boolean;
  isCurrent: (data: Picture) => boolean;
  onOpen: (data: Picture) => void;
};

const ListItem = memo(
  ({
    data,
    onOpen,
    columns,
    onToggleSelect,
    isSelecting,
    ...props
  }: ListItemProps) => {
    return (
      <div
        className="grid gap-3"
        style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
      >
        {data.map((item, index) => {
          const isSelected = props.isSelected[index];
          const isChangedItem = props.isChanged(item);
          const isCurrent = props.isCurrent(item);

          return (
            <div
              key={item.path}
              onClick={() =>
                isSelecting ? onToggleSelect(item, isSelected) : onOpen(item)
              }
              className={cn(
                "relative isolate rounded-medium overflow-hidden border border-default-50 flex flex-col cursor-pointer",
                isCurrent && "border-warning-300 bg-warning-50",
                isSelected && "border-primary-300 bg-primary-50",
              )}
            >
              {isSelecting && (
                <Checkbox
                  radius="full"
                  isSelected={isSelected}
                  classNames={{
                    base: "absolute top-3 left-3 z-12",
                    wrapper: "bg-background mr-0",
                  }}
                />
              )}

              {item.thumbnail && (
                <Image
                  isBlurred
                  radius="none"
                  shadow="none"
                  width="100%"
                  className="h-60 object-contain"
                  src={convertFileSrc(item.thumbnail)}
                  classNames={{ wrapper: "overflow-hidden" }}
                />
              )}

              <div
                className={cn(
                  "flex p-3 items-center gap-3 border-t border-default-50",
                  isCurrent && "border-warning-300",
                  isSelected && "border-primary-300",
                )}
              >
                {isChangedItem && (
                  <div className="size-3 shrink-0 rounded-full bg-warning" />
                )}

                <ScrollShadow
                  hideScrollBar
                  orientation="horizontal"
                  className="text-default-500 text-tiny font-mono text-nowrap"
                >
                  {item.path}
                </ScrollShadow>
              </div>
            </div>
          );
        })}
      </div>
    );
  },
  (prev, next) =>
    prev.onOpen === next.onOpen &&
    prev.onToggleSelect === next.onToggleSelect &&
    prev.isChanged === next.isChanged &&
    prev.isCurrent === next.isCurrent &&
    prev.columns === next.columns &&
    prev.data.length === next.data.length &&
    prev.isSelecting === next.isSelecting &&
    prev.isSelected.length === next.isSelected.length &&
    !!prev.data.every((it, i) => it.path === next.data[i].path) &&
    !!prev.isSelected.every((it, i) => it === next.isSelected[i]),
);

function ListContainer(props: ListContainerProps) {
  return (
    <div {...props} className="flex flex-col gap-3 px-3 shrink-0 w-full" />
  );
}

function ListHeader(props: ListHeaderProps) {
  return <div {...props} className="h-3" />;
}

function ListFooter(props: ListFooterProps) {
  return <div {...props} className="h-3" />;
}
