const VIEWPORT_INSET = 12;
const TRIGGER_GAP = 8;

const clamp = (value, min, max) => Math.max(min, Math.min(value, max));

export function getPatchCardPlacement(anchor, card, viewport) {
  const edge = VIEWPORT_INSET;
  const bottomEdge = viewport.height - edge;
  const rightEdge = viewport.width - edge;
  const left = clamp(anchor.left, edge, rightEdge - card.width);
  const belowTop = Math.max(edge, anchor.bottom + TRIGGER_GAP);
  const aboveBottom = Math.min(bottomEdge, anchor.top - TRIGGER_GAP);
  const below = Math.max(0, bottomEdge - belowTop);
  const above = Math.max(0, aboveBottom - edge);

  if (below >= card.height) return { left, top: belowTop, maxHeight: below };
  if (above >= card.height) return { left, top: aboveBottom - card.height, maxHeight: above };

  const right = anchor.right + TRIGGER_GAP;
  const besideLeft = anchor.left - TRIGGER_GAP - card.width;
  const availableHeight = Math.max(0, bottomEdge - edge);
  if (card.width <= rightEdge - right || besideLeft >= edge) {
    return {
      left: card.width <= rightEdge - right ? right : besideLeft,
      top: clamp(anchor.top, edge, bottomEdge - card.height),
      maxHeight: availableHeight,
    };
  }

  // Nothing fits at full height. Keep the trigger clear and scroll inside the card.
  return below >= above
    ? { left, top: belowTop, maxHeight: below }
    : { left, top: aboveBottom - above, maxHeight: above };
}

export function clampPatchCardPosition(position, card, viewport) {
  const edge = VIEWPORT_INSET;
  const maxHeight = Math.max(0, viewport.height - 2 * edge);
  return {
    left: clamp(position.left, edge, viewport.width - edge - card.width),
    top: clamp(position.top, edge, viewport.height - edge - Math.min(card.height,maxHeight)),
    maxHeight,
  };
}

export function getNestedPatchCardPlacement(anchor,card,viewport,parent) {
  const edge=VIEWPORT_INSET;
  const right=parent.right+TRIGGER_GAP;
  const left=parent.left-TRIGGER_GAP-card.width;
  if(right+card.width<=viewport.width-edge||left>=edge){
    return clampPatchCardPosition({
      left:right+card.width<=viewport.width-edge?right:left,
      top:anchor.top,
    },card,viewport);
  }
  // Prefer a gap outside the parent on narrow screens so both headings stay visible.
  const above=parent.top-edge-TRIGGER_GAP;
  const below=viewport.height-edge-parent.bottom-TRIGGER_GAP;
  const topEdge=parent.top-TRIGGER_GAP;
  const bottomEdge=parent.bottom+TRIGGER_GAP;
  if(Math.max(above,below)>=Math.min(card.height,140)){
    return {
      left:clamp(parent.left,edge,viewport.width-edge-card.width),
      top:below>=above?bottomEdge:topEdge-Math.min(above,card.height),
      maxHeight:Math.max(above,below),
    };
  }
  return getPatchCardPlacement(anchor,card,viewport);
}
