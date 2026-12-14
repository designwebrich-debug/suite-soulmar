import test from 'node:test';
import assert from 'node:assert/strict';
import { mergeConflictWorkspacePayloads } from '@/lib/sync-events';
import { OFFICIAL_PROFILES } from '@/lib/constants';
import type { EditorialFicha, WeeklyTask } from '@/types/soulmar';

function makeFicha(id: string, title: string, version: number, updatedAt: string): EditorialFicha {
  return {
    id,
    title,
    topic: 'Salud mental',
    originalIdea: '',
    hook: '',
    subtitle: '',
    description: '',
    hashtags: [],
    format: 'Reel',
    assigneeId: 'rich-moshe',
    reviewerId: 'mariana-caicedo',
    collaboratorIds: [],
    variantAssetIds: [],
    attachedAssetIds: [],
    stage: 'produccion',
    channels: {},
    version,
    createdAt: '2026-12-14T10:00:00.000Z',
    updatedAt,
  };
}

test('mergeConflictWorkspacePayloads preserves higher ficha version and unions distinct items', () => {
  const serverTask: WeeklyTask = {
    id: 'task-server',
    title: 'Tarea nube',
    assigneeId: 'mariana-caicedo',
    dueDate: '2026-12-14',
    status: 'pendiente',
    createdAt: '2026-12-14T10:00:00.000Z',
  };
  const localTask: WeeklyTask = {
    id: 'task-local',
    title: 'Tarea local',
    assigneeId: 'rich-moshe',
    dueDate: '2026-12-14',
    status: 'pendiente',
    createdAt: '2026-12-14T10:05:00.000Z',
  };

  const merged = mergeConflictWorkspacePayloads(
    {
      fichas: [
        makeFicha('f-1', 'Versión nube vieja', 2, '2026-12-14T10:00:00.000Z'),
        makeFicha('f-server-only', 'Nueva en nube', 1, '2026-12-14T10:10:00.000Z'),
      ],
      tasks: [serverTask],
      profiles: OFFICIAL_PROFILES,
    },
    {
      fichas: [
        makeFicha('f-1', 'Versión local más reciente', 3, '2026-12-14T10:05:00.000Z'),
        makeFicha('f-local-only', 'Nueva local', 1, '2026-12-14T10:06:00.000Z'),
      ],
      tasks: [localTask],
      profiles: [],
    }
  );

  assert.equal(merged.fichas.length, 3);
  const f1 = merged.fichas.find((f) => f.id === 'f-1');
  assert.equal(f1?.title, 'Versión local más reciente');
  assert.equal(f1?.version, 3);
  assert.equal(merged.tasks.length, 2);
  assert.equal(merged.profiles.length, 2);
});
