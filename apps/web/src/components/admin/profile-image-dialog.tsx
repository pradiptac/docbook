"use client";

import { Dialog } from "@base-ui/react/dialog";
import { X } from "lucide-react";
import { ProfileImageCard } from "@/components/media/profile-image-card";
import { initialsOf } from "@/lib/format-ist";

export type ProfileImageDialogTarget = {
  kind: "doctor" | "clinic";
  id: string;
  name: string;
  hasImage: boolean;
};

/** Super admin: change or remove a doctor's photo / clinic's logo. */
export function ProfileImageDialog({
  target,
  onClose,
}: {
  target: ProfileImageDialogTarget | null;
  onClose: () => void;
}) {
  const isDoctor = target?.kind === "doctor";
  return (
    <Dialog.Root
      open={target !== null}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Backdrop className="db-modal-backdrop fixed inset-0 z-50 bg-black/40" />
        <Dialog.Viewport className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center p-4">
          <Dialog.Popup className="db-modal-panel pointer-events-auto flex w-full max-w-lg flex-col gap-4 rounded-[16px] border border-border bg-background p-5 shadow-high outline-none">
            {target ? (
              <>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <Dialog.Title className="font-heading text-lg font-semibold">
                      {isDoctor ? "Profile photo" : "Clinic logo"}
                    </Dialog.Title>
                    <Dialog.Description className="truncate text-sm text-muted-foreground">
                      {target.name} · changes are recorded in the audit log
                    </Dialog.Description>
                  </div>
                  <Dialog.Close
                    aria-label="Close"
                    className="inline-flex size-9 items-center justify-center rounded-[8px] hover:bg-foreground/[.06]"
                  >
                    <X aria-hidden className="size-4" />
                  </Dialog.Close>
                </div>
                <ProfileImageCard
                  key={target.id}
                  endpoint={
                    isDoctor
                      ? `/api/v1/admin/doctors/${encodeURIComponent(target.id)}/photo`
                      : `/api/v1/admin/clinics/${encodeURIComponent(target.id)}/logo`
                  }
                  label={isDoctor ? "Photo" : "Logo"}
                  initials={initialsOf(target.name, isDoctor ? "Dr" : "Cl")}
                  hasImage={target.hasImage}
                  shape={isDoctor ? "circle" : "square"}
                  aspectPresets={
                    isDoctor
                      ? undefined
                      : [
                          { id: "1:1", label: "1:1", aspect: 1 },
                          { id: "3:1", label: "3:1", aspect: 3 },
                          { id: "free", label: "Free", aspect: null },
                        ]
                  }
                />
              </>
            ) : null}
          </Dialog.Popup>
        </Dialog.Viewport>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
