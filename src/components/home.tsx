import { useEffect, useRef, useState } from "react";
import { useStore } from "zustand";
import { Channel, convertFileSrc } from "@tauri-apps/api/core";
import { revealItemInDir } from "@tauri-apps/plugin-opener";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Cropper } from "react-cropper";
import { useHotkeys } from "react-hotkeys-hook";
import { addToast, useDisclosure } from "@heroui/react";
import { getPictures, moveToTrash, ocr, processPictures } from "@/commands";
import { isChanged, validateFileName } from "@/pictures";
import { store } from "@/utils";
import { EditorSidebar } from "@/components/editor-sidebar";
import { ExplorerDrawer } from "@/components/explorer-drawer";
import { Toolbar } from "@/components/toolbar";
import { ConfirmEditModal } from "@/components/confirm-edit-modal";
import { SettingsModal } from "@/components/settings-modal";
import type { ReactCropperElement } from "react-cropper";
import type { PartialExcept, Picture } from "@/types";

export function HomeScreen() {
  const queryClient = useQueryClient();
  const cropperRef = useRef<ReactCropperElement>(null);
  const globalStore = useStore(store);

  const [directory, setDirectory] = useState<string | null>();
  const [current, setCurrent] = useState<Picture | null>(null);
  const [edits, setEdits] = useState<Map<string, Picture>>(new Map());
  const [ocrResults, setOcrResults] = useState<Map<string, string>>(new Map());
  const [remaining, setRemaining] = useState(0);
  const [removed, setRemoved] = useState<string[]>([]);

  const explorerDrawer = useDisclosure();
  const confirmationModal = useDisclosure();
  const settingsModal = useDisclosure();

  const queryPictures = useQuery({
    enabled: !!directory,
    queryKey: ["pictures", directory],
    queryFn: async () => await getPictures(directory!),
  });

  const currentEdit = current ? (edits.get(current.path) ?? null) : null;
  const currentOcrResult = current ? (ocrResults.get(current.path) ?? "") : "";
  const isCurrentChanged = !!(
    current &&
    currentEdit &&
    isChanged(current, currentEdit)
  );

  const editedItems =
    queryPictures.data?.reduce<Picture[]>((acc, item) => {
      const edit = edits.get(item.path);
      if (edit && isChanged(item, edit)) acc.push(edit);
      return acc;
    }, []) ?? [];

  const totalUnsavedChanges = editedItems.length;
  const invalidNameCount = editedItems.filter(
    (item) => !!validateFileName(item.name),
  ).length;
  const mustKeepExplorerOpen =
    !!directory &&
    !current &&
    (queryPictures.isLoading || !!queryPictures.data?.length);

  const setCropperData = (data: Picture) => {
    cropperRef.current?.cropper.setAspectRatio(data.aspectRatio ?? 0);
    cropperRef.current?.cropper.setData({
      x: data.cropX,
      y: data.cropY,
      width: data.cropW,
      height: data.cropH,
      scaleX: data.flipH ? -1 : 1,
      scaleY: data.flipV ? -1 : 1,
    });
  };

  const onEdit = (items: PartialExcept<Picture, "path">[]) => {
    setEdits((oldEdits) => {
      if (!queryPictures.data?.length) return oldEdits;
      const newEdits = new Map(oldEdits);

      for (const item of items) {
        const existing =
          oldEdits.get(item.path) ??
          queryPictures.data.find((p) => p.path === item.path)!;
        newEdits.set(item.path, { ...existing, ...item });
      }

      return newEdits;
    });
  };

  // fn reference is not updated inside <Cropper />
  const onCropEnd = () => {
    if (!cropperRef.current?.cropper || !current) return;
    const data = cropperRef.current.cropper.getData();

    onEdit([
      {
        path: current.path,
        cropX: Math.round(data.x),
        cropY: Math.round(data.y),
        cropW: Math.round(data.width),
        cropH: Math.round(data.height),
      },
    ]);
  };

  // fn reference is not updated inside <Cropper />
  const onReady = () => {
    if (!cropperRef.current?.cropper || !current) return;
    const edit = edits.get(current.path);
    if (edit) setCropperData(edit);
  };

  const onFlipHorizontal = () => {
    if (!cropperRef.current?.cropper || !current) return;
    const newFlipH = !edits.get(current.path)?.flipH;

    cropperRef.current.cropper.scaleX(newFlipH ? -1 : 1);
    onEdit([{ path: current.path, flipH: newFlipH }]);
  };

  const onFlipVertical = () => {
    if (!cropperRef.current?.cropper || !current) return;
    const newFlipV = !edits.get(current.path)?.flipV;

    cropperRef.current.cropper.scaleY(newFlipV ? -1 : 1);
    onEdit([{ path: current.path, flipV: newFlipV }]);
  };

  const onAspectRatioChange = (ratio: number) => {
    if (!cropperRef.current?.cropper || !current) return;

    cropperRef.current.cropper.setAspectRatio(ratio);
    onEdit([{ path: current.path, aspectRatio: ratio }]);
    onCropEnd();
  };

  const onResetCurrent = () => {
    if (!current) return;
    onEdit([{ ...current, aspectRatio: 0 }]);
    setCropperData(current);
  };

  const resetAll = () => {
    setEdits(new Map());
    setCurrent(null);
  };

  const mutationMoveToTrash = useMutation({
    mutationFn: moveToTrash,
    onSuccess: (failed, vars) => {
      queryClient.setQueryData<Picture[]>(["pictures", directory], (old) => {
        if (!old) return old;

        const filtered = old.filter((it) => !vars.includes(it.path));
        const isCurrentRemoved = vars.some((it) => it === current?.path);

        if (isCurrentRemoved) {
          const currentIndex = old.findIndex((it) => it.path === current?.path);
          let newIndex = 0;

          if (currentIndex < filtered.length - 1) newIndex = currentIndex;
          else if (filtered.length > 0) newIndex = filtered.length - 1;

          setCurrent(filtered[newIndex] ?? null);
        }

        return filtered;
      });

      setRemoved((old) => old.concat(vars));

      addToast({
        timeout: 2000,
        title: "Move to Trash",
        color: "success",
        description: `${vars.length - failed.length} out of ${vars.length} files were moved to Trash successfully. ${failed.length} failed.`,
      });
    },
  });

  const mutationProcessPictures = useMutation({
    mutationFn: async ({ items }: { items: Picture[]; discard: boolean }) =>
      await processPictures(
        items,
        new Channel<string>(() => setRemaining((prev) => prev - 1)),
      ),
    onSuccess: (result, { items, discard }) => {
      if (directory)
        revealItemInDir(`${directory}/${globalStore.appName}-output`);
      resetAll();

      if (discard && result.succeeded.length > 0) {
        mutationMoveToTrash.mutate(result.succeeded);
      }

      addToast({
        timeout: 10000,
        title: "Edits Processed",
        color: result.failed.length ? "warning" : "success",
        description: `${result.succeeded.length} out of ${items.length} edits processed successfully. ${result.failed.length} failed.`,
      });
    },
  });

  const mutationOcr = useMutation({
    mutationFn: ocr,
    onSuccess: (res, path) =>
      setOcrResults((old) => {
        const newMap = new Map(old);
        newMap.set(path, res);
        return newMap;
      }),
  });

  const onConfirmProcess = (discardAfterEdit: boolean) => {
    if (!editedItems.length || invalidNameCount > 0) return;

    setRemaining(editedItems.length);
    mutationProcessPictures.mutate({
      items: editedItems,
      discard: discardAfterEdit,
    });
    confirmationModal.onClose();
  };

  const navigate = (delta: -1 | 1) => {
    if (!queryPictures.data?.length) return;
    const currentIndex = queryPictures.data.findIndex(
      (item) => item.path === current?.path,
    );
    const next = queryPictures.data[currentIndex + delta];
    if (currentIndex !== -1 && next) setCurrent(next);
  };

  useEffect(() => {
    if (mustKeepExplorerOpen && !explorerDrawer.isOpen) explorerDrawer.onOpen();
  }, [mustKeepExplorerOpen, explorerDrawer.isOpen]);

  useHotkeys("Ctrl + b", explorerDrawer.onOpen);
  useHotkeys("ArrowLeft", () => navigate(-1));
  useHotkeys("ArrowRight", () => navigate(1));
  useHotkeys("Delete", () => {
    if (current) mutationMoveToTrash.mutate([current.path]);
  });

  return (
    <>
      <div className="size-full overflow-auto flex">
        <div className="p-3 size-full">
          {current && (
            <Cropper
              ref={cropperRef}
              src={convertFileSrc(current.path)}
              className="size-full"
              responsive
              viewMode={1}
              autoCropArea={1}
              minCropBoxHeight={20}
              minCropBoxWidth={20}
              background={false}
              zoomable={false}
              // fns are not reactive; need to remount to update
              key={current.path}
              cropend={onCropEnd}
              ready={onReady}
            />
          )}
        </div>

        <EditorSidebar
          current={current}
          currentEdit={currentEdit}
          isCurrentChanged={isCurrentChanged}
          ocrResult={currentOcrResult}
          isTrashing={mutationMoveToTrash.isPending}
          isScanningOcr={mutationOcr.isPending}
          onEdit={onEdit}
          onTrash={(path) => mutationMoveToTrash.mutate([path])}
          onReset={onResetCurrent}
          onAspectRatioChange={onAspectRatioChange}
          onFlipHorizontal={onFlipHorizontal}
          onFlipVertical={onFlipVertical}
          onScanOcr={(path) => mutationOcr.mutate(path)}
        />
      </div>

      <Toolbar
        appName={globalStore.appName}
        directory={directory}
        remaining={remaining}
        removed={removed}
        totalUnsavedChanges={totalUnsavedChanges}
        isProcessing={mutationProcessPictures.isPending}
        onOpenSettings={settingsModal.onOpen}
        onOpenExplorer={explorerDrawer.onOpen}
        onOpenDirectory={(dir) => {
          setDirectory(dir);
          explorerDrawer.onOpen();
        }}
        onApplyEdits={confirmationModal.onOpen}
      />

      <ExplorerDrawer
        isOpen={explorerDrawer.isOpen}
        mustKeepOpen={mustKeepExplorerOpen}
        directory={directory}
        pictures={queryPictures.data}
        isLoading={queryPictures.isLoading}
        current={current}
        edits={edits}
        totalUnsavedChanges={totalUnsavedChanges}
        isTrashing={mutationMoveToTrash.isPending}
        onOpen={explorerDrawer.onOpen}
        onClose={explorerDrawer.onClose}
        onSelectPicture={setCurrent}
        onEdit={onEdit}
        onTrash={(paths) => mutationMoveToTrash.mutate(paths)}
      />

      <ConfirmEditModal
        isOpen={confirmationModal.isOpen}
        directory={directory}
        invalidNameCount={invalidNameCount}
        onClose={confirmationModal.onClose}
        onConfirm={onConfirmProcess}
      />

      <SettingsModal
        isOpen={settingsModal.isOpen}
        onOpenChange={settingsModal.onOpenChange}
      />
    </>
  );
}
