/**
 * Cross-node validation for the exported HA step `id:` (node.data.id — a
 * field entirely separate from the node's own graph id). This can't live in
 * validateNodeData's per-node schema check, which never sees sibling nodes.
 */

import { beforeEach, describe, expect, it } from 'vitest';
import { NodeErrorKeys } from '@/lib/node-error-keys';
import { useFlowStore } from '../flow-store';

const DUPLICATE_ID_MESSAGE = NodeErrorKeys.DUPLICATE_ID;

function hasDuplicateIdError(errors: { message: string }[] | undefined): boolean {
  return errors?.some((e) => e.message === DUPLICATE_ID_MESSAGE) ?? false;
}

describe('Node ID duplicate validation', () => {
  beforeEach(() => {
    useFlowStore.getState().reset();
  });

  it('flags two nodes sharing the same data.id after validateAllNodes', () => {
    const { addNode, validateAllNodes } = useFlowStore.getState();
    addNode({
      id: 'n1',
      type: 'trigger',
      position: { x: 0, y: 0 },
      data: { trigger: 'state', id: 'dup' },
    });
    addNode({
      id: 'n2',
      type: 'trigger',
      position: { x: 0, y: 0 },
      data: { trigger: 'state', id: 'dup' },
    });

    validateAllNodes();

    const state = useFlowStore.getState();
    expect(hasDuplicateIdError(state.nodeErrors.get('n1'))).toBe(true);
    expect(hasDuplicateIdError(state.nodeErrors.get('n2'))).toBe(true);
  });

  it('clears the duplicate error on both nodes once one is renamed to a unique id', () => {
    const { addNode, updateNodeData, validateAllNodes } = useFlowStore.getState();
    addNode({
      id: 'n1',
      type: 'trigger',
      position: { x: 0, y: 0 },
      data: { trigger: 'state', id: 'dup' },
    });
    addNode({
      id: 'n2',
      type: 'trigger',
      position: { x: 0, y: 0 },
      data: { trigger: 'state', id: 'dup' },
    });
    validateAllNodes();
    expect(hasDuplicateIdError(useFlowStore.getState().nodeErrors.get('n1'))).toBe(true);

    // updateNodeData itself re-runs validateAllNodes whenever `id` changes —
    // no explicit validateAllNodes() call needed here.
    updateNodeData('n2', { id: 'unique' });

    const state = useFlowStore.getState();
    expect(hasDuplicateIdError(state.nodeErrors.get('n1'))).toBe(false);
    expect(hasDuplicateIdError(state.nodeErrors.get('n2'))).toBe(false);
  });

  it('does not flag a lone custom id or nodes with no id at all', () => {
    const { addNode, validateAllNodes } = useFlowStore.getState();
    addNode({
      id: 'n1',
      type: 'trigger',
      position: { x: 0, y: 0 },
      data: { trigger: 'state', id: 'solo' },
    });
    addNode({ id: 'n2', type: 'trigger', position: { x: 0, y: 0 }, data: { trigger: 'state' } });
    addNode({ id: 'n3', type: 'trigger', position: { x: 0, y: 0 }, data: { trigger: 'state' } });

    validateAllNodes();

    const state = useFlowStore.getState();
    expect(hasDuplicateIdError(state.nodeErrors.get('n1'))).toBe(false);
    expect(hasDuplicateIdError(state.nodeErrors.get('n2'))).toBe(false);
    expect(hasDuplicateIdError(state.nodeErrors.get('n3'))).toBe(false);
  });

  it.each([
    ['a string id', 'motion'],
    ['a list id', ['motion', 'door']],
  ])('does not flag a trigger condition referencing its trigger by %s', (_label, conditionId) => {
    const { addNode, validateAllNodes } = useFlowStore.getState();
    addNode({
      id: 't1',
      type: 'trigger',
      position: { x: 0, y: 0 },
      data: { trigger: 'state', entity_id: 'binary_sensor.motion', id: 'motion' },
    });
    addNode({
      id: 't2',
      type: 'trigger',
      position: { x: 0, y: 0 },
      data: { trigger: 'state', entity_id: 'binary_sensor.door', id: 'door' },
    });
    addNode({
      id: 'c1',
      type: 'condition',
      position: { x: 0, y: 0 },
      data: { condition: 'trigger', id: conditionId },
    });

    validateAllNodes();

    const state = useFlowStore.getState();
    expect(hasDuplicateIdError(state.nodeErrors.get('t1'))).toBe(false);
    expect(hasDuplicateIdError(state.nodeErrors.get('t2'))).toBe(false);
    expect(hasDuplicateIdError(state.nodeErrors.get('c1'))).toBe(false);
  });

  it('still flags two triggers sharing an id when a trigger condition references it', () => {
    const { addNode, validateAllNodes } = useFlowStore.getState();
    addNode({
      id: 't1',
      type: 'trigger',
      position: { x: 0, y: 0 },
      data: { trigger: 'state', entity_id: 'binary_sensor.motion', id: 'dup' },
    });
    addNode({
      id: 't2',
      type: 'trigger',
      position: { x: 0, y: 0 },
      data: { trigger: 'state', entity_id: 'binary_sensor.door', id: 'dup' },
    });
    addNode({
      id: 'c1',
      type: 'condition',
      position: { x: 0, y: 0 },
      data: { condition: 'trigger', id: 'dup' },
    });

    validateAllNodes();

    const state = useFlowStore.getState();
    expect(hasDuplicateIdError(state.nodeErrors.get('t1'))).toBe(true);
    expect(hasDuplicateIdError(state.nodeErrors.get('t2'))).toBe(true);
    expect(hasDuplicateIdError(state.nodeErrors.get('c1'))).toBe(false);
  });
});
