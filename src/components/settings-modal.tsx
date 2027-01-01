import { useStore } from "zustand";
import { appCacheDir } from "@tauri-apps/api/path";
import { openUrl, revealItemInDir } from "@tauri-apps/plugin-opener";
import { Button, Image, Modal, ModalContent } from "@heroui/react";
import { FolderIcon, HeartIcon } from "lucide-react";
import { store } from "@/utils";

type SettingsModalProps = {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
};

export function SettingsModal({ isOpen, onOpenChange }: SettingsModalProps) {
  const globalStore = useStore(store);

  return (
    <Modal
      size="2xl"
      radius="sm"
      hideCloseButton
      isOpen={isOpen}
      onOpenChange={onOpenChange}
    >
      <ModalContent className="bg-background border border-default-50">
        <div className="p-6 text-2xl font-semibold border-b border-default-50">
          Settings
        </div>

        <div className="p-6 flex items-center gap-3 border-b border-default-50">
          <Button
            radius="sm"
            variant="flat"
            onPress={async () => revealItemInDir(await appCacheDir())}
          >
            <FolderIcon className="text-lg" /> Locate app directory
          </Button>
        </div>

        <div className="p-6 flex gap-3">
          <div className="flex flex-col text-default-500 text-small w-full">
            <Image
              removeWrapper
              src="/icons/logo.png"
              width={88}
              height={88}
              className="mb-6"
            />

            <div className="text-medium text-foreground mb-0.5">
              <span className="capitalize">{globalStore.appName}</span> v
              {globalStore.appVersion}
            </div>

            <div>© {new Date().getFullYear()} Cyan Froste</div>

            <div className="text-tiny my-3">
              Licensed under Apache <br /> License 2.0 SPDX-License-Identifier:
              Apache-2.0
            </div>

            <button
              onClick={() =>
                openUrl(
                  "https://github.com/CyanFroste/picsalot/blob/master/LICENSE",
                )
              }
              className="self-start text-secondary-700 cursor-pointer"
            >
              View full license
            </button>
          </div>

          <div className="flex flex-col gap-3 items-end w-full">
            <Button
              radius="sm"
              variant="flat"
              onPress={() => openUrl("https://github.com/CyanFroste/picsalot")}
            >
              <img
                height="24"
                width="24"
                src="https://cdn.simpleicons.org/github/white"
                className="size-6"
              />
              View source code
            </Button>

            <Button
              radius="sm"
              variant="flat"
              title="Sponsor CyanFroste"
              onPress={() => openUrl("https://github.com/sponsors/CyanFroste")}
            >
              <HeartIcon className="text-lg text-pink-400" /> Sponsor
            </Button>
          </div>
        </div>
      </ModalContent>
    </Modal>
  );
}
