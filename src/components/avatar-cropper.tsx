"use client";

import Cropper, { type Area } from "react-easy-crop";
import { useEffect, useRef, useState } from "react";

type Props = { image: string; onCancel: () => void; onSave: (file: File) => void };

function cropToFile(imageUrl: string, area: Area): Promise<File> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => {
      const scale = Math.min(1, 512 / Math.max(area.width, area.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(area.width * scale));
      canvas.height = Math.max(1, Math.round(area.height * scale));
      const context = canvas.getContext("2d");
      if (!context) return reject(new Error("Photo editing is not available in this browser."));
      context.drawImage(image, area.x, area.y, area.width, area.height, 0, 0, canvas.width, canvas.height);
      canvas.toBlob((blob) => {
        if (!blob) return reject(new Error("Could not crop this photo."));
        resolve(new File([blob], "avatar.jpg", { type: "image/jpeg" }));
      }, "image/jpeg", 0.82);
    };
    image.onerror = () => reject(new Error("Could not open this photo."));
    image.src = imageUrl;
  });
}

export function AvatarCropper({ image, onCancel, onSave }: Props) {
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [area, setArea] = useState<Area | null>(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const dialogRef = useRef<HTMLElement | null>(null);
  const onCancelRef = useRef(onCancel);
  const savingRef = useRef(saving);

  useEffect(() => {
    onCancelRef.current = onCancel;
    savingRef.current = saving;
  }, [onCancel, saving]);

  useEffect(() => {
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const dialog = dialogRef.current;
    (dialog?.querySelector<HTMLElement>("button") || dialog)?.focus();
    function handleDialogKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !savingRef.current) {
        event.preventDefault();
        onCancelRef.current();
        return;
      }
      if (event.key !== "Tab" || !dialog) return;
      const focusable = Array.from(dialog.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      )).filter((element) => element.getClientRects().length > 0);
      if (!focusable.length) {
        event.preventDefault();
        dialog.focus();
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && (document.activeElement === first || !dialog.contains(document.activeElement))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (document.activeElement === last || !dialog.contains(document.activeElement))) {
        event.preventDefault();
        first.focus();
      }
    }
    document.addEventListener("keydown", handleDialogKeyDown);
    return () => {
      document.removeEventListener("keydown", handleDialogKeyDown);
      if (previousFocus?.isConnected) previousFocus.focus();
    };
  }, []);

  async function save() {
    if (!area || saving) return;
    setSaving(true);
    try {
      onSave(await cropToFile(image, area));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not crop this photo.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="modal-backdrop avatar-modal" role="presentation">
      <section ref={dialogRef} className="modal avatar-editor" role="dialog" aria-modal="true" aria-labelledby="crop-title" tabIndex={-1}>
        <div className="modal-head">
          <div><div className="eyebrow">PROFILE PHOTO</div><h2 id="crop-title">Adjust your photo</h2><p>Drag to reposition, then zoom and confirm your square crop.</p></div>
          <button className="icon-button" type="button" onClick={onCancel} aria-label="Cancel photo edit" disabled={saving}>×</button>
        </div>
        <div className="react-crop-stage"><Cropper image={image} crop={crop} zoom={zoom} aspect={1} cropShape="round" showGrid={false} onCropChange={setCrop} onZoomChange={setZoom} onCropComplete={(_, pixels) => setArea(pixels)} /></div>
        <label className="avatar-zoom-control">Zoom <input type="range" min={1} max={3} step={0.01} value={zoom} onChange={(event) => setZoom(Number(event.target.value))} /></label>
        {error && <p className="form-error" role="alert">{error}</p>}
        <div className="modal-actions"><button className="btn" type="button" onClick={onCancel} disabled={saving}>Cancel</button><button className="btn btn-primary" type="button" onClick={save} disabled={!area || saving}>{saving ? "Preparing…" : "Confirm photo"}</button></div>
      </section>
    </div>
  );
}
