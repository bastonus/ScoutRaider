/**
 * codeDrag.ts — Lecture et installation des codes glissés depuis la Marketplace
 * ou le hub de ressources vers le carnet.
 */
import type { ImplementedModuleId } from './ModuleEngine';
import { loadInstalledModuleIds, saveInstalledModuleIds } from './installedModules';

export interface DraggedCode {
  moduleId: ImplementedModuleId;
  sampleClear?: string;
  label?: string;
}

export const CODE_DRAG_MODULE_TYPE = 'application/x-scoutraider-module';
export const CODE_DRAG_RESOURCE_TYPE = 'application/x-scoutraider-resource';

export function isCodeDrag(dataTransfer: DataTransfer | null): boolean {
  if (!dataTransfer) return false;
  const types = Array.from(dataTransfer.types || []);
  // Les cartes de codes de la Marketplace et du hub exposent toujours le type
  // module dédié. Le type ressource seul peut aussi désigner une carte, un
  // routage, etc. : on ne le traite donc pas comme un code.
  return types.includes(CODE_DRAG_MODULE_TYPE);
}

export function readDraggedCode(dataTransfer: DataTransfer | null): DraggedCode | null {
  if (!dataTransfer) return null;

  try {
    const raw = dataTransfer.getData(CODE_DRAG_RESOURCE_TYPE);
    if (raw) {
      const parsed = JSON.parse(raw) as {
        kind?: string;
        id?: string;
        name?: string;
        sampleClear?: string;
      };
      if (parsed.kind === 'code' && typeof parsed.id === 'string' && parsed.id) {
        return {
          moduleId: parsed.id as ImplementedModuleId,
          sampleClear: parsed.sampleClear,
          label: parsed.name,
        };
      }
    }
  } catch {
    // payload non JSON : on tente le type module simple
  }

  const moduleId = dataTransfer.getData(CODE_DRAG_MODULE_TYPE);
  if (moduleId) {
    return {
      moduleId: moduleId as ImplementedModuleId,
      label: dataTransfer.getData('text/plain') || undefined,
    };
  }
  return null;
}

export function ensureModuleInstalled(moduleId: ImplementedModuleId): void {
  const installed = loadInstalledModuleIds();
  if (installed.includes(moduleId)) return;
  saveInstalledModuleIds([...installed, moduleId]);
  window.dispatchEvent(new CustomEvent('scoutraider:installed-modules-changed'));
}
