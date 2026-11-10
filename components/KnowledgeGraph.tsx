'use client';

import { useEffect, useRef } from 'react';
import * as d3 from 'd3';
import { getNodeRadius, formatNodeName } from '@/lib/graph';
export { getNodeRadius, formatNodeName };

interface Node extends d3.SimulationNodeDatum {
  id: string;
  name: string;
  category: string;
}

interface LinkDatum {
  source: string | Node;
  target: string | Node;
  relation: string;
  weight: number;
}

interface Edge {
  from: string;
  to: string;
  relation: string;
  weight: number;
}

interface Props {
  nodes: Node[];
  edges: Edge[];
  highlightNodes?: string[];
  dimNodes?: string[];
  pathNodes?: string[];
  bridgeNodes?: string[];
  masteredNodes?: string[];   // 정복한 노드 ID 목록
  onNodeClick?: (node: Node) => void;
  lensMode?: boolean;
}

const CATEGORY_COLORS: { [key: string]: string } = {
  '미적분': '#534AB7',
  '선형대수': '#0F6E56',
  '통계': '#BA7517',
  '확률': '#993C1D',
  default: '#534AB7',
};

function getNodeId(n: string | Node): string {
  return typeof n === 'object' ? n.id : n;
}

export default function KnowledgeGraph({
  nodes,
  edges,
  highlightNodes = [],
  dimNodes = [],
  pathNodes = [],
  bridgeNodes = [],
  masteredNodes = [],
  onNodeClick,
  lensMode = false,
}: Props) {
  const svgRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    if (!svgRef.current || nodes.length === 0) return;

    const svg = d3.select(svgRef.current);
    svg.selectAll('*').remove();

    const width = svgRef.current.clientWidth || 600;
    const height = svgRef.current.clientHeight || 400;

    const g = svg.append('g');

    const zoom = d3.zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.3, 3])
      .on('zoom', (event) => {
        g.attr('transform', event.transform.toString());
      });
    svg.call(zoom);

    const nodesCopy: Node[] = nodes.map(n => ({ ...n }));

    const links: LinkDatum[] = edges.map(e => ({
      source: e.from,
      target: e.to,
      relation: e.relation,
      weight: e.weight,
    }));

    // 충돌 반경(collide)을 커진 노드 반지름에 맞춰 여유 있게 설정
    const simulation = d3.forceSimulation<Node>(nodesCopy)
      .force('link', d3.forceLink<Node, LinkDatum>(links)
        .id(d => d.id)
        .distance(130))
      .force('charge', d3.forceManyBody().strength(-350))
      .force('center', d3.forceCenter(width / 2, height / 2))
      .force('collision', d3.forceCollide<Node>((d) => {
        const isBridge = bridgeNodes.includes(d.id);
        const isHighlight = highlightNodes.includes(d.id);
        return getNodeRadius(d.name, isBridge, isHighlight) + 8;
      }));

    const link = g.append('g')
      .selectAll<SVGLineElement, LinkDatum>('line')
      .data(links)
      .join('line')
      .attr('stroke', (d) => {
        const s = getNodeId(d.source);
        const t = getNodeId(d.target);
        if (pathNodes.includes(s) && pathNodes.includes(t)) return '#D85A30';
        return '#DDDDDD';
      })
      .attr('stroke-width', (d) => {
        const s = getNodeId(d.source);
        const t = getNodeId(d.target);
        return pathNodes.includes(s) && pathNodes.includes(t) ? 2.5 : 1;
      })
      .attr('stroke-opacity', (d) => {
        if (!lensMode) return 0.6;
        const s = getNodeId(d.source);
        const t = getNodeId(d.target);
        if (pathNodes.includes(s) && pathNodes.includes(t)) return 1;
        if (highlightNodes.includes(s) && highlightNodes.includes(t)) return 0.5;
        return 0.1;
      });

    const node = g.append('g')
      .selectAll<SVGGElement, Node>('g')
      .data(nodesCopy)
      .join('g')
      .style('cursor', 'pointer')
      .call(
        d3.drag<SVGGElement, Node>()
          .on('start', (event, d) => {
            if (!event.active) simulation.alphaTarget(0.3).restart();
            d.fx = d.x;
            d.fy = d.y;
          })
          .on('drag', (event, d) => {
            d.fx = event.x;
            d.fy = event.y;
          })
          .on('end', (event, d) => {
            if (!event.active) simulation.alphaTarget(0);
            d.fx = null;
            d.fy = null;
          })
      )
      .on('click', (event, d) => {
        event.stopPropagation();
        onNodeClick?.(d);
      });

    // 원(Circle): 이름 길이에 따라 동적으로 반지름 확대 (최소 30, 최대 46)
    node.append('circle')
      .attr('r', (d) => {
        const isBridge = bridgeNodes.includes(d.id);
        const isHighlight = highlightNodes.includes(d.id);
        return getNodeRadius(d.name, isBridge, isHighlight);
      })
      .attr('fill', (d) => {
        if (lensMode && dimNodes.includes(d.id)) return '#F1EFE8';
        if (bridgeNodes.includes(d.id)) return '#EF9F27';
        if (highlightNodes.includes(d.id)) return '#D85A30';
        if (masteredNodes.includes(d.id)) return '#0F6E56'; // 정복: 초록
        return CATEGORY_COLORS[d.category] || CATEGORY_COLORS.default;
      })
      .attr('fill-opacity', (d) => lensMode && dimNodes.includes(d.id) ? 0.4 : 1)
      .attr('stroke', (d) => {
        if (bridgeNodes.includes(d.id)) return '#BA7517';
        if (highlightNodes.includes(d.id)) return '#993C1D';
        if (masteredNodes.includes(d.id)) return '#0A4F3D'; // 정복: 진한 초록 테두리
        return 'white';
      })
      .attr('stroke-width', 2);

    // hover 시 전체 이름 툴팁 표시
    node.append('title')
      .text((d) => d.name);

    // 라벨: 원 안 중앙에 배치 (줄바꿈 tspan 지원)
    // 질문 렌즈에서 흐려진(dim) 노드는 밝은 배경(#F1EFE8)이므로 짙은 회색, 일반 노드는 흰색으로 가독성 확보
    const textElements = node.append('text')
      .attr('text-anchor', 'middle')
      .attr('font-size', '11.5px')
      .attr('font-weight', '500')
      .attr('font-family', 'sans-serif')
      .attr('fill', (d) => {
        if (lensMode && dimNodes.includes(d.id)) return '#3D3D3D';
        return '#FFFFFF';
      })
      .attr('pointer-events', 'none');

    // 각 노드 텍스트마다 tspan을 생성해 원 내부 정중앙 수직 정렬
    textElements.each(function(d) {
      const textSel = d3.select(this);
      const { lines } = formatNodeName(d.name);
      const lineHeight = 14;
      const startY = -((lines.length - 1) * lineHeight) / 2;

      lines.forEach((lineText, idx) => {
        textSel.append('tspan')
          .attr('x', 0)
          .attr('y', startY + idx * lineHeight)
          .attr('dominant-baseline', 'central')
          .text(lineText);
      });
    });

    simulation.on('tick', () => {
      link
        .attr('x1', (d) => (d.source as Node).x ?? 0)
        .attr('y1', (d) => (d.source as Node).y ?? 0)
        .attr('x2', (d) => (d.target as Node).x ?? 0)
        .attr('y2', (d) => (d.target as Node).y ?? 0);

      node.attr('transform', d => `translate(${d.x ?? 0},${d.y ?? 0})`);
    });

    return () => { simulation.stop(); };
  }, [nodes, edges, highlightNodes, dimNodes, pathNodes, bridgeNodes, lensMode, masteredNodes, onNodeClick]);

  return (
    <svg
      ref={svgRef}
      width="100%"
      height="100%"
      className="bg-[#FAFAF8] rounded-xl"
    />
  );
}
