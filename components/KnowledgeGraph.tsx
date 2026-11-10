'use client';

import { useEffect, useRef } from 'react';
import * as d3 from 'd3';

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

/** 라벨 최대 글자 수 — 초과 시 말줄임표로 표시, hover 시 <title>로 전체 이름 노출 */
const MAX_LABEL_CHARS = 8;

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

    const simulation = d3.forceSimulation<Node>(nodesCopy)
      .force('link', d3.forceLink<Node, LinkDatum>(links)
        .id(d => d.id)
        .distance(120))
      .force('charge', d3.forceManyBody().strength(-300))
      .force('center', d3.forceCenter(width / 2, height / 2))
      .force('collision', d3.forceCollide(50));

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

    node.append('circle')
      .attr('r', (d) => {
        if (bridgeNodes.includes(d.id)) return 28;
        if (highlightNodes.includes(d.id)) return 26;
        return 22;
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

    // 라벨: 원 아래쪽에 배치.
    // 긴 이름(MAX_LABEL_CHARS 초과)은 말줄임표로 표시하고,
    // <title> 요소를 추가해 hover 시 전체 이름이 보이도록 한다.
    // 다른 화면(lensMode 포함)의 동작은 변경하지 않는다.
    node.append('text')
      .attr('text-anchor', 'middle')
      .attr('dominant-baseline', 'hanging')
      // 원 반지름 + 여백(4px)만큼 아래로 이동
      .attr('dy', (d) => {
        if (bridgeNodes.includes(d.id)) return 32;
        if (highlightNodes.includes(d.id)) return 30;
        return 26;
      })
      .attr('font-size', '10px')
      .attr('font-family', 'sans-serif')
      .attr('fill', (d) => lensMode && dimNodes.includes(d.id) ? '#AAAAAA' : '#2D2D2D')
      .attr('pointer-events', 'none')
      .text((d) =>
        d.name.length > MAX_LABEL_CHARS ? d.name.slice(0, MAX_LABEL_CHARS) + '…' : d.name
      )
      .append('title')
        .text((d) => d.name);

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
