import { BaseEdge, getBezierPath, type EdgeProps } from '@xyflow/react';
import { memo } from 'react';
import type { FlowEdge } from './graphToFlow.ts';

/** Curva da âncora (lado direito do card) até o primeiro card do ramo, com um ponto na origem. */
export const BranchEdge = memo(function BranchEdge(props: EdgeProps<FlowEdge>) {
  const { id, sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition, data } = props;
  const [path] = getBezierPath({ sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition });
  return (
    <>
      <BaseEdge id={id} path={path} />
      <circle
        cx={sourceX}
        cy={sourceY}
        r={4.5}
        style={{ fill: 'var(--bg)', stroke: data?.quote ? 'var(--accent)' : 'var(--edge)', strokeWidth: 1.5 }}
      />
    </>
  );
});
