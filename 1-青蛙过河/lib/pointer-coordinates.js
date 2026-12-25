export function pointerToCanvasUV(event, canvas) {
  if (!event || !canvas) return null;
  if (Number.isFinite(event.canvasX) && Number.isFinite(event.canvasY)) {
    if (canvas.width > 0 && canvas.height > 0) {
      return {
        x: event.canvasX / canvas.width,
        y: event.canvasY / canvas.height,
      };
    }
  }
  if (!Number.isFinite(event.clientX) || !Number.isFinite(event.clientY)) return null;
  const rect = canvas.getBoundingClientRect();
  if (!(rect.width > 0 && rect.height > 0)) return null;
  return {
    x: (event.clientX - rect.left) / rect.width,
    y: (event.clientY - rect.top) / rect.height,
  };
}
