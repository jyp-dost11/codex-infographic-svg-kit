import type { PatchOperation, SemanticScene } from "../domain/schemas.js";
import { PatchSetSchema } from "../domain/schemas.js";

export function applyPatchOperations(
  scene: SemanticScene,
  rawPatch: unknown,
): SemanticScene {
  const patch = PatchSetSchema.parse(rawPatch);
  const next = structuredClone(scene) as SemanticScene;

  for (const operation of patch) {
    applyOperation(next, operation);
  }

  return next;
}

function applyOperation(scene: SemanticScene, operation: PatchOperation): void {
  switch (operation.op) {
    case "setThemeToken":
      scene.theme.tokens[operation.token] = operation.value;
      return;
    case "setLayoutVariant":
      scene.metadata.notes = [
        ...scene.metadata.notes,
        `layout:${operation.componentId}=${operation.variant}`,
      ];
      return;
    case "moveElement": {
      const element = findElement(scene, operation.elementId);
      element.bbox.x += operation.dx;
      element.bbox.y += operation.dy;
      return;
    }
    case "resizeElement": {
      const element = findElement(scene, operation.elementId);
      element.bbox.width *= operation.scale;
      element.bbox.height *= operation.scale;
      return;
    }
    case "setTypographyRole": {
      const element = findElement(scene, operation.elementId);
      element.role = operation.role;
      return;
    }
    case "toggleOptionalElement": {
      const element = findElement(scene, operation.elementId);
      if (element.locked) {
        throw new Error(`Cannot hide or show locked element "${element.id}".`);
      }
      element.visible = operation.visible;
      return;
    }
    case "replaceIcon": {
      const element = findElement(scene, operation.elementId);
      if (element.type !== "icon") {
        throw new Error(`Element "${element.id}" is not an icon.`);
      }
      element.content = { ...element.content, assetId: operation.assetId };
      return;
    }
  }
}

function findElement(scene: SemanticScene, elementId: string) {
  const element = scene.elements.find(
    (candidate) => candidate.id === elementId,
  );
  if (!element) {
    throw new Error(`Element "${elementId}" was not found.`);
  }
  return element;
}
